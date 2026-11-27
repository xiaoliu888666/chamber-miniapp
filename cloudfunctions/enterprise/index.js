// enterprise 云函数：入驻申请、资料维护、成员管理、审核
const cloud = require('wx-server-sdk');
const auth = require('./auth');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event) => {
  const { action } = event;
  const openid = auth.getOpenId();

  try {
    switch (action) {
      case 'apply':            // 提交入驻申请
        return await apply(openid, event);
      case 'update':           // 更新企业资料
        return await update(openid, event);
      case 'getMyEnterprise':  // 查询我的企业
        return await getMyEnterprise(openid);
      case 'list':             // 企业列表（公开，分页取全部）
        return await list(event);
      case 'audit':            // 商会管理员审核
        return await audit(openid, event);
      case 'addMember':        // 添加成员
        return await addMember(openid, event);
      case 'removeMember':     // 移除成员
        return await removeMember(openid, event);
      case 'contact':          // 申请联系（联系方式保护）
        return await contact(openid, event);
      default:
        return auth.fail('未知操作');
    }
  } catch (e) {
    return auth.fail(e.message, e.code || 1);
  }
};

// 提交入驻申请（免审核：直接创建并加入，立即成为企业管理员）
async function apply(openid, event) {
  const user = await auth.requireUser(openid);
  const existing = await db.collection('enterprises').where({ admin_openid: openid }).limit(1).get();
  if (existing.data.length) {
    // 已存在：若状态不是 approved（如旧的 pending），自动修复为已上架，而不是报错
    const ent = existing.data[0];
    if (ent.status !== 'approved') {
      await db.collection('enterprises').doc(ent._id).update({
        data: { status: 'approved', updated_at: Date.now() }
      });
      const newRole = (user.role === 'chamber_admin') ? 'chamber_admin' : 'enterprise_admin';
      await db.collection('users').where({ _openid: openid }).update({
        data: { role: newRole, enterprise_id: ent._id, updated_at: Date.now() }
      });
      return auth.ok({ id: ent._id, repaired: true });
    }
    return auth.fail('您已创建过企业，请勿重复申请', 2);
  }
  const data = {
    name: String(event.name || '').slice(0, 100),
    logo: event.logo || '',
    intro: String(event.intro || '').slice(0, 500),
    main_business: String(event.main_business || '').slice(0, 200),
    industry: event.industry || '',
    region: event.region || '',
    tags: Array.isArray(event.tags) ? event.tags.slice(0, 10) : [],
    contact: {
      name: String(event.contact_name || '').slice(0, 50),
      phone: String(event.contact_phone || '').slice(0, 20),
      wechat: String(event.contact_wechat || '').slice(0, 50),
      address: String(event.contact_address || '').slice(0, 200)
    },
    offer_resources: [],
    need_resources: [],
    admin_openid: openid,
    member_openids: [openid],
    status: 'approved',
    view_count: 0,
    created_at: Date.now(),
    updated_at: Date.now()
  };
  if (!data.name || !data.industry) {
    return auth.fail('企业名称和行业为必填项', 3);
  }
  const res = await db.collection('enterprises').add({ data });

  // 免审核：创建后立即将申请人升级为企业管理员并绑定企业
  // 若已是商会管理员则保留商会管理员角色，仅绑定企业
  const newRole = (user.role === 'chamber_admin') ? 'chamber_admin' : 'enterprise_admin';
  await db.collection('users').where({ _openid: openid }).update({
    data: { role: newRole, enterprise_id: res._id, updated_at: Date.now() }
  });

  return auth.ok({ id: res._id });
}

// 更新企业资料
async function update(openid, event) {
  const { enterprise } = await auth.requireEnterpriseAdmin(openid);
  const patch = { updated_at: Date.now() };
  const editable = ['name', 'logo', 'intro', 'main_business', 'industry', 'region', 'tags', 'offer_resources', 'need_resources'];
  editable.forEach(k => {
    if (event[k] !== undefined) patch[k] = event[k];
  });
  // 联系方式单独更新
  if (event.contact) {
    patch.contact = {
      name: String(event.contact.name || '').slice(0, 50),
      phone: String(event.contact.phone || '').slice(0, 20),
      wechat: String(event.contact.wechat || '').slice(0, 50),
      address: String(event.contact.address || '').slice(0, 200)
    };
  }
  await db.collection('enterprises').doc(enterprise._id).update({ data: patch });
  return auth.ok(true);
}

// 查询我的企业
async function getMyEnterprise(openid) {
  const user = await auth.requireUser(openid);
  if (!user.enterprise_id) return auth.ok(null);
  const res = await db.collection('enterprises').doc(user.enterprise_id).get().catch(() => null);
  return auth.ok(res && res.data ? res.data : null);
}

// 企业列表（公开，无需登录，分页取全部已通过企业）
// 云函数端单次最多可取 100 条（前端直连只有 20 条限制），通过分页循环取全量
async function list(event) {
  const pageSize = 100;
  const { keyword, industry, region, page = 0, pageSize: ps = 20 } = event || {};
  const cond = { status: 'approved' };
  if (keyword) cond.name = db.RegExp({ regexp: String(keyword), options: 'i' });
  if (industry) cond.industry = industry;
  if (region) cond.region = db.RegExp({ regexp: String(region), options: 'i' });

  // 分页循环取全量（云函数端每批 100 条）
  let all = [];
  let skip = 0;
  while (true) {
    const res = await db.collection('enterprises')
      .where(cond)
      .field({ name: true, logo: true, industry: true, region: true, tags: true, main_business: true, view_count: true, created_at: true })
      .skip(skip)
      .limit(pageSize)
      .get();
    all = all.concat(res.data);
    if (res.data.length < pageSize) break;
    skip += pageSize;
    if (skip >= 1000) break; // 安全上限
  }

  // 去重：按企业名，保留 created_at 更早（先导入）的那条
  all.sort((a, b) => (a.created_at || 0) - (b.created_at || 0));
  const seen = new Set();
  const deduped = all.filter(item => {
    if (seen.has(item.name)) return false;
    seen.add(item.name);
    return true;
  });

  // 返回分页结果
  const start = page * ps;
  const pageData = deduped.slice(start, start + ps);
  return auth.ok({
    list: pageData,
    total: deduped.length,
    hasMore: start + ps < deduped.length
  });
}

// 商会管理员审核
async function audit(openid, event) {
  await auth.requireRole(openid, 'chamber_admin');
  const { id, status, reason } = event;
  if (!['approved', 'rejected'].includes(status)) {
    return auth.fail('无效的审核状态', 3);
  }
  const patch = {
    status,
    audit_by: openid,
    audit_at: Date.now()
  };
  if (reason) patch.audit_reason = String(reason).slice(0, 200);
  await db.collection('enterprises').doc(id).update({ data: patch });

  // 审核通过后，将申请人升级为企业管理员
  if (status === 'approved') {
    const ent = await db.collection('enterprises').doc(id).get();
    await db.collection('users').where({ _openid: ent.data.admin_openid }).update({
      data: { role: 'enterprise_admin', enterprise_id: id, updated_at: Date.now() }
    });
    // 通知申请人
    await notify(ent.data.admin_openid, '审核', '企业入驻审核通过', '您的企业已通过审核，可开始发布资源与合作机会。');
  } else {
    const ent = await db.collection('enterprises').doc(id).get();
    await notify(ent.data.admin_openid, '审核', '企业入驻未通过', reason || '您的企业入驻申请未通过，请修改后重新提交。');
  }
  return auth.ok(true);
}

// 添加成员（企业管理员）
async function addMember(openid, event) {
  const { enterprise } = await auth.requireEnterpriseAdmin(openid);
  const memberOpenid = event.member_openid;
  if (!memberOpenid) return auth.fail('缺少成员标识', 3);
  const member = await auth.getUser(memberOpenid);
  if (!member) return auth.fail('该用户不存在', 3);
  if (member.enterprise_id) return auth.fail('该用户已属于其他企业', 3);

  await db.collection('enterprises').doc(enterprise._id).update({
    data: { member_openids: _.addToSet(memberOpenid), updated_at: Date.now() }
  });
  await db.collection('users').doc(member._id).update({
    data: { enterprise_id: enterprise._id, updated_at: Date.now() }
  });
  await notify(memberOpenid, '系统', '加入企业', `您已被「${enterprise.name}」添加为成员。`);
  return auth.ok(true);
}

// 移除成员
async function removeMember(openid, event) {
  const { enterprise } = await auth.requireEnterpriseAdmin(openid);
  const memberOpenid = event.member_openid;
  if (!memberOpenid || memberOpenid === openid) return auth.fail('无效的成员', 3);
  const member = await auth.getUser(memberOpenid);
  if (member && member.enterprise_id === enterprise._id) {
    await db.collection('users').doc(member._id).update({
      data: { enterprise_id: '', updated_at: Date.now() }
    });
  }
  await db.collection('enterprises').doc(enterprise._id).update({
    data: { member_openids: _.pull(memberOpenid), updated_at: Date.now() }
  });
  return auth.ok(true);
}

// 申请联系（联系方式保护：通过站内消息将双方联系方式互推）
async function contact(openid, event) {
  const user = await auth.requireUser(openid);
  const enterpriseId = event.enterprise_id;
  if (!enterpriseId) return auth.fail('缺少企业标识', 3);
  const ent = await db.collection('enterprises').doc(enterpriseId).get().catch(() => null);
  if (!ent || !ent.data) return auth.fail('企业不存在', 3);

  const me = user.enterprise_id ? await db.collection('enterprises').doc(user.enterprise_id).get().catch(() => null) : null;
  const myContact = me && me.data ? me.data.contact : { name: user.nickname, phone: user.phone };

  // 推送给对方企业管理员
  await notify(ent.data.admin_openid, '申请', '有人申请联系您', `${myContact.name || '一位会员'} 申请与「${ent.data.name}」建立联系。`, {
    type: 'enterprise',
    id: enterpriseId
  });
  // 推送对方联系方式给我
  await notify(openid, '申请', '联系方式已送达', `「${ent.data.name}」联系人：${ent.data.contact.name || '未留名'}，电话：${ent.data.contact.phone || '未留'}`, {
    type: 'enterprise',
    id: enterpriseId
  });
  return auth.ok(true);
}

async function notify(receiver, type, title, content, link) {
  await db.collection('messages').add({
    data: {
      receiver_openid: receiver,
      type,
      title,
      content,
      link: link || {},
      is_read: false,
      created_at: Date.now()
    }
  });
}
