// news 云函数：资讯/公告发布、审核
const cloud = require('wx-server-sdk');
const auth = require('./auth');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event) => {
  const { action } = event;
  const openid = auth.getOpenId();

  try {
    switch (action) {
      case 'publishNews':    // 发布资讯（商会管理员或企业管理员）
        return await publishNews(openid, event);
      case 'publishAnnouncement': // 发布公告（仅商会管理员）
        return await publishAnnouncement(openid, event);
      case 'audit':          // 审核资讯
        return await audit(openid, event);
      default:
        return auth.fail('未知操作');
    }
  } catch (e) {
    return auth.fail(e.message, e.code || 1);
  }
};

async function publishNews(openid, event) {
  const user = await auth.requireUser(openid);
  // 商会管理员直接发布，企业管理员需审核
  const isAdmin = user.role === 'chamber_admin';
  const data = {
    title: String(event.title || '').slice(0, 100),
    content: String(event.content || '').slice(0, 10000),
    cover: event.cover || '',
    category: event.category || '行业资讯',
    publisher_openid: openid,
    publisher_role: user.role,
    status: isAdmin ? 'approved' : 'pending',
    view_count: 0,
    fav_count: 0,
    created_at: Date.now()
  };
  if (!data.title || !data.content) return auth.fail('标题和内容为必填项', 3);
  const res = await db.collection('news').add({ data });
  return auth.ok({ id: res._id });
}

async function publishAnnouncement(openid, event) {
  await auth.requireRole(openid, 'chamber_admin');
  const data = {
    title: String(event.title || '').slice(0, 100),
    content: String(event.content || '').slice(0, 2000),
    is_top: !!event.is_top,
    publisher_openid: openid,
    status: 'published',
    created_at: Date.now()
  };
  if (!data.title) return auth.fail('公告标题为必填项', 3);
  const res = await db.collection('announcements').add({ data });
  return auth.ok({ id: res._id });
}

async function audit(openid, event) {
  await auth.requireRole(openid, 'chamber_admin');
  const { id, status } = event;
  if (!['approved', 'rejected'].includes(status)) return auth.fail('无效的审核状态', 3);
  await db.collection('news').doc(id).update({
    data: { status, audit_by: openid, audit_at: Date.now() }
  });
  return auth.ok(true);
}
