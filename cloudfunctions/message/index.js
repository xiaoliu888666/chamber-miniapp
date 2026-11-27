// message 云函数：站内消息管理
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
      case 'list':        // 消息列表
        return await list(openid, event);
      case 'markRead':    // 标记已读
        return await markRead(openid, event);
      case 'unreadCount': // 未读数
        return await unreadCount(openid);
      case 'markAllRead': // 全部已读
        return await markAllRead(openid);
      default:
        return auth.fail('未知操作');
    }
  } catch (e) {
    return auth.fail(e.message, e.code || 1);
  }
};

async function list(openid, event) {
  const page = event.page || 0;
  const pageSize = event.pageSize || 20;
  const res = await db.collection('messages')
    .where({ receiver_openid: openid })
    .orderBy('created_at', 'desc')
    .skip(page * pageSize)
    .limit(pageSize)
    .get();
  return auth.ok(res.data);
}

async function markRead(openid, event) {
  await db.collection('messages').doc(event.id).update({
    data: { is_read: true }
  });
  return auth.ok(true);
}

async function markAllRead(openid) {
  await db.collection('messages').where({ receiver_openid: openid, is_read: false }).update({
    data: { is_read: true }
  });
  return auth.ok(true);
}

async function unreadCount(openid) {
  const res = await db.collection('messages')
    .where({ receiver_openid: openid, is_read: false })
    .count();
  return auth.ok(res.total);
}
