// cooperation 云函数：合作机会发布、申请、处理、关闭、审核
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
      case 'publish':        // 发布合作需求
        return await publish(openid, event);
      case 'myList':         // 我发布的机会
        return await myList(openid, event);
      case 'apply':          // 申请合作
        return await apply(openid, event);
      case 'applications':   // 我收到的申请
        return await applications(openid, event);
      case 'handle':         // 处理申请（接受/拒绝）
        return await handle(openid, event);
      case 'audit':          // 商会管理员审核
        return await audit(openid, event);
      case 'close':          // 关闭机会
        return await close(openid, event);
      default:
        return auth.fail('未知操作');
    }
  } catch (e) {
    return auth.fail(e.message, e.code || 1);
  }
};

async function publish(openid, event) {
  const { user } = await auth.requireEnterpriseAdmin(openid);
  const enterprise = await db.collection('enterprises').doc(user.enterprise_id).get();
  const contact = (enterprise.data && enterprise.data.contact) || {};
  const data = {
    title: String(event.title || '').slice(0, 100),
    desc: String(event.desc || '').slice(0, 2000),
    category: event.category || '',
    amount: String(event.amount || '').slice(0, 100),
    tags: Array.isArray(event.tags) ? event.tags.slice(0, 10) : [],
    deadline: event.deadline ? Number(event.deadline) : 0,
    enterprise_id: enterprise.data._id,
    enterprise_name: enterprise.data.name,
    enterprise_logo: enterprise.data.logo,
    // 联系人信息（商机多多益善，直接展示联系方式）
    contact: {
      name: String(contact.name || '').slice(0, 50),
      phone: String(contact.phone || '').slice(0, 20)
    },
    status: 'approved',
    applicant_count: 0,
    view_count: 0,
    fav_count: 0,
    created_at: Date.now()
  };
  if (!data.title || !data.desc || !data.category) return auth.fail('标题、描述和分类为必填项', 3);
  const res = await db.collection('cooperations').add({ data });
  return auth.ok({ id: res._id });
}

async function myList(openid) {
  const user = await auth.requireUser(openid);
  if (!user.enterprise_id) return auth.ok([]);
  const res = await db.collection('cooperations')
    .where({ enterprise_id: user.enterprise_id })
    .orderBy('created_at', 'desc')
    .limit(100)
    .get();
  return auth.ok(res.data);
}

// 申请合作
async function apply(openid, event) {
  const user = await auth.requireUser(openid);
  const coopId = event.cooperation_id;
  const coop = await db.collection('cooperations').doc(coopId).get().catch(() => null);
  if (!coop || !coop.data) return auth.fail('合作机会不存在', 3);
  if (coop.data.status !== 'approved') return auth.fail('该机会已关闭或未上架', 3);

  // 防重复申请
  const dup = await db.collection('cooperation_applications')
    .where({ cooperation_id: coopId, applicant_openid: openid }).limit(1).get();
  if (dup.data.length) return auth.fail('您已申请过该合作机会', 2);

  const data = {
    cooperation_id: coopId,
    applicant_openid: openid,
    applicant_enterprise_id: user.enterprise_id || '',
    message: String(event.message || '').slice(0, 500),
    status: 'pending',
    created_at: Date.now()
  };
  await db.collection('cooperation_applications').add({ data });
  await db.collection('cooperations').doc(coopId).update({
    data: { applicant_count: _.inc(1) }
  });

  // 通知发布方
  await notify(coop.data.enterprise_id ? (await getAdmin(coop.data.enterprise_id)) : coop.data.enterprise_id,
    '申请', '收到新的合作申请', `您发布的「${coop.data.title}」收到一条新的合作申请。`, { type: 'cooperation', id: coopId });
  return auth.ok(true);
}

async function getAdmin(enterpriseId) {
  const ent = await db.collection('enterprises').doc(enterpriseId).get().catch(() => null);
  return ent && ent.data ? ent.data.admin_openid : '';
}

// 我收到的申请（企业管理员）
async function applications(openid, event) {
  const { enterprise } = await auth.requireEnterpriseAdmin(openid);
  const coopIds = await db.collection('cooperations')
    .where({ enterprise_id: enterprise._id }).field({ _id: true }).limit(100).get();
  const ids = coopIds.data.map(c => c._id);
  if (!ids.length) return auth.ok([]);

  let cond = { cooperation_id: _.in(ids) };
  if (event.status && ['pending', 'accepted', 'rejected'].includes(event.status)) {
    cond.status = event.status;
  }
  const res = await db.collection('cooperation_applications')
    .where(cond).orderBy('created_at', 'desc').limit(200).get();

  // 关联申请人信息
  const enriched = await Promise.all(res.data.map(async (a) => {
    const coop = await db.collection('cooperations').doc(a.cooperation_id).get().catch(() => null);
    const applicant = a.applicant_openid ? await auth.getUser(a.applicant_openid) : null;
    return {
      ...a,
      cooperation_title: coop && coop.data ? coop.data.title : '',
      applicant_nickname: applicant ? applicant.nickname : '',
      applicant_phone: applicant ? applicant.phone : ''
    };
  }));
  return auth.ok(enriched);
}

// 处理申请
async function handle(openid, event) {
  await auth.requireEnterpriseAdmin(openid);
  const { id, status } = event;
  if (!['accepted', 'rejected'].includes(status)) return auth.fail('无效的处理状态', 3);
  const app = await db.collection('cooperation_applications').doc(id).get().catch(() => null);
  if (!app || !app.data) return auth.fail('申请不存在', 3);

  await db.collection('cooperation_applications').doc(id).update({
    data: { status, handled_at: Date.now() }
  });

  // 通知申请人
  await notify(app.data.applicant_openid, '申请',
    status === 'accepted' ? '合作申请已通过' : '合作申请未通过',
    status === 'accepted' ? '恭喜！您的合作申请已通过，请留意消息中心获取联系方式。' : '很抱歉，您的合作申请未通过。');
  return auth.ok(true);
}

async function audit(openid, event) {
  await auth.requireRole(openid, 'chamber_admin');
  const { id, status } = event;
  if (!['approved', 'rejected'].includes(status)) return auth.fail('无效的审核状态', 3);
  await db.collection('cooperations').doc(id).update({
    data: { status, audit_by: openid, audit_at: Date.now() }
  });
  return auth.ok(true);
}

async function close(openid, event) {
  const user = await auth.requireUser(openid);
  const coop = await db.collection('cooperations').doc(event.id).get().catch(() => null);
  if (!coop || !coop.data) return auth.fail('机会不存在', 3);
  if (coop.data.enterprise_id !== user.enterprise_id) {
    await auth.requireRole(openid, 'chamber_admin');
  }
  await db.collection('cooperations').doc(event.id).update({ data: { status: 'closed' } });
  return auth.ok(true);
}

async function notify(receiver, type, title, content, link) {
  if (!receiver) return;
  await db.collection('messages').add({
    data: {
      receiver_openid: receiver, type, title, content,
      link: link || {}, is_read: false, created_at: Date.now()
    }
  });
}
