// admin 云函数：审核中心、用户权限、内容下架、数据统计（仅商会管理员）
const cloud = require('wx-server-sdk');
const auth = require('./auth');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

const COLLECTIONS = {
  enterprise: 'enterprises',
  resource: 'resources',
  cooperation: 'cooperations',
  activity: 'activities',
  news: 'news'
};

exports.main = async (event) => {
  const { action } = event;
  const openid = auth.getOpenId();

  try {
    switch (action) {
      case 'pendingList':   // 待审核列表（按类型）
        return await pendingList(openid, event);
      case 'audit':         // 通用审核
        return await audit(openid, event);
      case 'userList':      // 用户列表
        return await userList(openid, event);
      case 'setRole':       // 设置用户角色
        return await setRole(openid, event);
      case 'disableUser':   // 禁用用户
        return await disableUser(openid, event);
      case 'stats':         // 数据统计
        return await stats(openid);
      case 'contentList':   // 内容管理列表
        return await contentList(openid, event);
      default:
        return auth.fail('未知操作');
    }
  } catch (e) {
    return auth.fail(e.message, e.code || 1);
  }
};

// 待审核列表
async function pendingList(openid, event) {
  await auth.requireRole(openid, 'chamber_admin');
  const type = event.type || 'enterprise';
  const coll = COLLECTIONS[type];
  if (!coll) return auth.fail('无效类型', 3);
  const res = await db.collection(coll)
    .where({ status: 'pending' })
    .orderBy('created_at', 'desc')
    .limit(100)
    .get();
  return auth.ok(res.data);
}

// 通用审核
async function audit(openid, event) {
  await auth.requireRole(openid, 'chamber_admin');
  const { type, id, status, reason } = event;
  const coll = COLLECTIONS[type];
  if (!coll) return auth.fail('无效类型', 3);
  if (!['approved', 'rejected'].includes(status)) return auth.fail('无效状态', 3);

  const patch = { status, audit_by: openid, audit_at: Date.now() };
  if (reason) patch.audit_reason = String(reason).slice(0, 200);
  await db.collection(coll).doc(id).update({ data: patch });

  // 企业审核通过后升级申请人为企业管理员（但不降级商会管理员）
  if (type === 'enterprise' && status === 'approved') {
    const ent = await db.collection('enterprises').doc(id).get();
    if (ent.data && ent.data.admin_openid) {
      const adminUser = await auth.getUser(ent.data.admin_openid);
      // 已是商会管理员则保留角色，仅绑定企业；否则升级为企业管理员
      const newRole = (adminUser && adminUser.role === 'chamber_admin') ? 'chamber_admin' : 'enterprise_admin';
      await db.collection('users').where({ _openid: ent.data.admin_openid }).update({
        data: { role: newRole, enterprise_id: id, updated_at: Date.now() }
      });
    }
  }
  return auth.ok(true);
}

// 用户列表
async function userList(openid, event) {
  await auth.requireRole(openid, 'chamber_admin');
  const page = event.page || 0;
  const pageSize = event.pageSize || 20;
  const res = await db.collection('users')
    .orderBy('created_at', 'desc')
    .skip(page * pageSize)
    .limit(pageSize)
    .get();
  return auth.ok(res.data);
}

// 设置角色
async function setRole(openid, event) {
  await auth.requireRole(openid, 'chamber_admin');
  const { user_id, role } = event;
  if (!['member', 'enterprise_admin', 'chamber_admin'].includes(role)) {
    return auth.fail('无效角色', 3);
  }
  await db.collection('users').doc(user_id).update({
    data: { role, updated_at: Date.now() }
  });
  return auth.ok(true);
}

// 禁用用户
async function disableUser(openid, event) {
  await auth.requireRole(openid, 'chamber_admin');
  await db.collection('users').doc(event.user_id).update({
    data: { status: 'disabled', updated_at: Date.now() }
  });
  return auth.ok(true);
}

// 内容管理列表
async function contentList(openid, event) {
  await auth.requireRole(openid, 'chamber_admin');
  const type = event.type || 'resource';
  const coll = COLLECTIONS[type];
  if (!coll) return auth.fail('无效类型', 3);
  const cond = {};
  if (event.status) cond.status = event.status;
  const res = await db.collection(coll)
    .where(cond)
    .orderBy('created_at', 'desc')
    .skip((event.page || 0) * 20)
    .limit(20)
    .get();
  return auth.ok(res.data);
}

// 数据统计
async function stats(openid) {
  await auth.requireRole(openid, 'chamber_admin');
  const [enterprises, users, resources, cooperations, activities, news, orders] = await Promise.all([
    db.collection('enterprises').count(),
    db.collection('users').count(),
    db.collection('resources').count(),
    db.collection('cooperations').count(),
    db.collection('activities').count(),
    db.collection('news').count(),
    db.collection('orders').where({ status: 'paid' }).get()
  ]);

  const paidAmount = orders.data.reduce((sum, o) => sum + (o.amount || 0), 0);
  const pendingEnterprise = await db.collection('enterprises').where({ status: 'pending' }).count();
  const pendingResource = await db.collection('resources').where({ status: 'pending' }).count();
  const pendingCooperation = await db.collection('cooperations').where({ status: 'pending' }).count();
  const pendingActivity = await db.collection('activities').where({ status: 'pending' }).count();
  const pendingNews = await db.collection('news').where({ status: 'pending' }).count();

  return auth.ok({
    enterprises: enterprises.total,
    users: users.total,
    resources: resources.total,
    cooperations: cooperations.total,
    activities: activities.total,
    news: news.total,
    paidOrders: orders.data.length,
    paidAmount,
    pending: {
      enterprise: pendingEnterprise.total,
      resource: pendingResource.total,
      cooperation: pendingCooperation.total,
      activity: pendingActivity.total,
      news: pendingNews.total
    }
  });
}
