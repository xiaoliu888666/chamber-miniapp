// order 云函数：订单管理 + 支付状态同步
// 微信支付参数生成通过 CloudBase 集成中心生成的支付 HTTP 云函数完成（前端 wx.cloud.callHTTPFunction 调用）。
// 本函数负责：订单落库、支付成功后的业务状态同步、订单查询。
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
      case 'create':        // 创建订单（生成唯一订单号并落库）
        return await create(openid, event);
      case 'confirmPaid':   // 支付成功确认（业务状态同步，幂等）
        return await confirmPaid(openid, event);
      case 'getByNo':       // 查询订单
        return await getByNo(openid, event);
      case 'myOrders':      // 我的订单
        return await myOrders(openid);
      default:
        return auth.fail('未知操作');
    }
  } catch (e) {
    return auth.fail(e.message, e.code || 1);
  }
};

// 生成唯一订单号
function genOrderNo() {
  const now = new Date();
  const ts = now.getTime().toString();
  const rand = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
  return `CC${ts}${rand}`;
}

async function create(openid, event) {
  const user = await auth.requireUser(openid);
  const { type, related_id, amount, description, signup_id } = event;
  if (!type || !amount || amount <= 0) return auth.fail('无效的订单参数', 3);

  // 若已有该报名未支付的订单，直接复用
  if (signup_id) {
    const existing = await db.collection('orders')
      .where({ signup_id, user_openid: openid, status: 'pending' }).limit(1).get();
    if (existing.data.length) {
      return auth.ok(existing.data[0]);
    }
  }

  const order = {
    order_no: genOrderNo(),
    type,
    user_openid: openid,
    related_id: related_id || '',
    signup_id: signup_id || '',
    amount,
    description: description || '',
    status: 'pending',
    created_at: Date.now()
  };
  const res = await db.collection('orders').add({ data: order });
  return auth.ok({ ...order, _id: res._id });
}

// 支付成功确认（幂等）
async function confirmPaid(openid, event) {
  const { order_no } = event;
  if (!order_no) return auth.fail('缺少订单号', 3);
  const res = await db.collection('orders').where({ order_no }).limit(1).get();
  if (!res.data.length) return auth.fail('订单不存在', 3);
  const order = res.data[0];

  if (order.status === 'paid') return auth.ok({ status: 'paid', already: true });

  await db.collection('orders').doc(order._id).update({
    data: { status: 'paid', paid_at: Date.now(), pay_transaction_id: event.transaction_id || '' }
  });

  // 业务状态同步：活动报名确认 + 名额 +1
  if (order.type === 'activity' && order.signup_id) {
    const signup = await db.collection('activity_signups').doc(order.signup_id).get().catch(() => null);
    if (signup && signup.data && signup.data.status === 'pending') {
      await db.collection('activity_signups').doc(order.signup_id).update({
        data: { status: 'confirmed', order_id: order._id }
      });
      await db.collection('activities').doc(order.related_id).update({
        data: { signup_count: _.inc(1) }
      }).catch(() => {});
    }
  }
  return auth.ok({ status: 'paid' });
}

async function getByNo(openid, event) {
  const res = await db.collection('orders').where({ order_no: event.order_no }).limit(1).get();
  return auth.ok(res.data[0] || null);
}

async function myOrders(openid) {
  const res = await db.collection('orders')
    .where({ user_openid: openid })
    .orderBy('created_at', 'desc')
    .limit(100)
    .get();
  return auth.ok(res.data);
}
