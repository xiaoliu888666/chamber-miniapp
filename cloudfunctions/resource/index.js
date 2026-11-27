// resource 云函数：资源双向发布、审核、上下架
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
      case 'publish':     // 发布资源（提供/需求）
        return await publish(openid, event);
      case 'myList':      // 我的资源
        return await myList(openid, event);
      case 'audit':       // 商会管理员审核
        return await audit(openid, event);
      case 'offline':     // 下架
        return await offline(openid, event);
      case 'remove':      // 删除
        return await remove(openid, event);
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
    desc: String(event.desc || '').slice(0, 1000),
    direction: event.direction === 'need' ? 'need' : 'offer',
    type: event.type || '',
    tags: Array.isArray(event.tags) ? event.tags.slice(0, 10) : [],
    enterprise_id: enterprise.data._id,
    enterprise_name: enterprise.data.name,
    enterprise_logo: enterprise.data.logo,
    // 联系人信息（商机多多益善，直接展示联系方式）
    contact: {
      name: String(contact.name || '').slice(0, 50),
      phone: String(contact.phone || '').slice(0, 20)
    },
    contact_hidden: false,
    status: 'approved',
    view_count: 0,
    fav_count: 0,
    created_at: Date.now()
  };
  if (!data.title || !data.desc) return auth.fail('标题和描述为必填项', 3);
  const res = await db.collection('resources').add({ data });
  return auth.ok({ id: res._id });
}

async function myList(openid, event) {
  const user = await auth.requireUser(openid);
  if (!user.enterprise_id) return auth.ok([]);
  const res = await db.collection('resources')
    .where({ enterprise_id: user.enterprise_id })
    .orderBy('created_at', 'desc')
    .limit(100)
    .get();
  return auth.ok(res.data);
}

async function audit(openid, event) {
  await auth.requireRole(openid, 'chamber_admin');
  const { id, status } = event;
  if (!['approved', 'rejected'].includes(status)) return auth.fail('无效的审核状态', 3);
  await db.collection('resources').doc(id).update({
    data: { status, audit_by: openid, audit_at: Date.now() }
  });
  return auth.ok(true);
}

async function offline(openid, event) {
  await auth.requireRole(openid, 'chamber_admin');
  await db.collection('resources').doc(event.id).update({
    data: { status: 'offline', audit_by: openid, audit_at: Date.now() }
  });
  return auth.ok(true);
}

async function remove(openid, event) {
  const user = await auth.requireUser(openid);
  const res = await db.collection('resources').doc(event.id).get().catch(() => null);
  if (!res || !res.data) return auth.fail('资源不存在', 3);
  if (res.data.enterprise_id !== user.enterprise_id) {
    await auth.requireRole(openid, 'chamber_admin'); // 非本人，需管理员
  }
  await db.collection('resources').doc(event.id).remove();
  return auth.ok(true);
}
