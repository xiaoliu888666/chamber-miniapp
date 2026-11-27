// activity 云函数：活动发布、报名、签到、名单、审核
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
      case 'publish':      // 发布活动
        return await publish(openid, event);
      case 'signup':       // 报名（含付费报名，付费走 order 云函数）
        return await signup(openid, event);
      case 'mySignups':    // 我的报名
        return await mySignups(openid);
      case 'signupList':   // 活动报名名单（发布者/管理员）
        return await signupList(openid, event);
      case 'checkin':      // 签到
        return await checkin(openid, event);
      case 'audit':        // 商会管理员审核
        return await audit(openid, event);
      case 'myList':       // 我发布的活动
        return await myList(openid);
      default:
        return auth.fail('未知操作');
    }
  } catch (e) {
    return auth.fail(e.message, e.code || 1);
  }
};

async function publish(openid, event) {
  const { user } = await auth.requireEnterpriseAdmin(openid);
  const ent = await db.collection('enterprises').doc(user.enterprise_id).get().catch(() => null);
  const contact = (ent && ent.data && ent.data.contact) || {};
  const data = {
    title: String(event.title || '').slice(0, 100),
    desc: String(event.desc || '').slice(0, 2000),
    cover: event.cover || '',
    start_time: Number(event.start_time) || 0,
    end_time: Number(event.end_time) || 0,
    location: String(event.location || '').slice(0, 200),
    capacity: Number(event.capacity) || 0,
    fee: Number(event.fee) || 0,
    is_paid: !!(event.fee > 0),
    signup_fields: Array.isArray(event.signup_fields) ? event.signup_fields : [{ label: '姓名', required: true }, { label: '电话', required: true }],
    publisher_openid: openid,
    enterprise_id: user.enterprise_id,
    enterprise_name: (ent && ent.data && ent.data.name) || '',
    // 活动负责人：优先用活动填写值，否则回退到企业联系人
    contact: {
      name: String(event.contact_name || contact.name || '').slice(0, 50),
      phone: String(event.contact_phone || contact.phone || '').slice(0, 20)
    },
    status: 'approved',
    signup_count: 0,
    view_count: 0,
    created_at: Date.now()
  };
  if (!data.title || !data.start_time) return auth.fail('标题和开始时间为必填项', 3);
  const res = await db.collection('activities').add({ data });
  return auth.ok({ id: res._id });
}

// 报名（免费活动直接 confirmed；付费活动返回待支付状态）
async function signup(openid, event) {
  const user = await auth.requireUser(openid);
  const activityId = event.activity_id;
  const act = await db.collection('activities').doc(activityId).get().catch(() => null);
  if (!act || !act.data) return auth.fail('活动不存在', 3);
  if (act.data.status !== 'approved') return auth.fail('活动未开放报名', 3);
  if (act.data.end_time && Date.now() > act.data.end_time) return auth.fail('活动已结束', 3);

  // 名额校验
  if (act.data.capacity > 0 && act.data.signup_count >= act.data.capacity) {
    return auth.fail('活动名额已满', 2);
  }

  // 防重复报名
  const dup = await db.collection('activity_signups')
    .where({ activity_id: activityId, user_openid: openid }).limit(1).get();
  if (dup.data.length) return auth.fail('您已报名该活动', 2);

  const isPaid = act.data.is_paid && act.data.fee > 0;
  const data = {
    activity_id: activityId,
    user_openid: openid,
    enterprise_id: user.enterprise_id || '',
    form_data: event.form_data || {},
    order_id: '',
    status: isPaid ? 'pending' : 'confirmed',
    checkin: { checked: false, time: 0, way: '' },
    created_at: Date.now()
  };
  const res = await db.collection('activity_signups').add({ data });

  if (!isPaid) {
    await db.collection('activities').doc(activityId).update({ data: { signup_count: _.inc(1) } });
  }
  return auth.ok({ signup_id: res._id, need_pay: isPaid, activity_id: activityId });
}

async function mySignups(openid) {
  const res = await db.collection('activity_signups')
    .where({ user_openid: openid })
    .orderBy('created_at', 'desc')
    .limit(100)
    .get();
  const enriched = await Promise.all(res.data.map(async (s) => {
    const act = await db.collection('activities').doc(s.activity_id).get().catch(() => null);
    return { ...s, activity: act && act.data ? { title: act.data.title, start_time: act.data.start_time, location: act.data.location, cover: act.data.cover } : null };
  }));
  return auth.ok(enriched);
}

async function signupList(openid, event) {
  const user = await auth.requireUser(openid);
  const act = await db.collection('activities').doc(event.activity_id).get().catch(() => null);
  if (!act || !act.data) return auth.fail('活动不存在', 3);
  const isOwner = act.data.publisher_openid === openid;
  if (!isOwner && user.role !== 'chamber_admin') {
    return auth.fail('无权限查看名单', 403);
  }
  const res = await db.collection('activity_signups')
    .where({ activity_id: event.activity_id })
    .orderBy('created_at', 'asc')
    .limit(500)
    .get();
  const enriched = await Promise.all(res.data.map(async (s) => {
    const u = await auth.getUser(s.user_openid);
    return { ...s, nickname: u ? u.nickname : '', avatar: u ? u.avatar : '', phone: u ? u.phone : '' };
  }));
  return auth.ok(enriched);
}

// 签到（发布者/管理员操作，或扫码签到）
async function checkin(openid, event) {
  const user = await auth.requireUser(openid);
  const { signup_id } = event;
  const signup = await db.collection('activity_signups').doc(signup_id).get().catch(() => null);
  if (!signup || !signup.data) return auth.fail('报名记录不存在', 3);
  const act = await db.collection('activities').doc(signup.data.activity_id).get().catch(() => null);
  if (!act || !act.data) return auth.fail('活动不存在', 3);

  const isOwner = act.data.publisher_openid === openid;
  if (!isOwner && user.role !== 'chamber_admin') {
    return auth.fail('无权限签到', 403);
  }
  await db.collection('activity_signups').doc(signup_id).update({
    data: { checkin: { checked: true, time: Date.now(), way: 'manual' } }
  });
  return auth.ok(true);
}

async function audit(openid, event) {
  await auth.requireRole(openid, 'chamber_admin');
  const { id, status } = event;
  if (!['approved', 'rejected'].includes(status)) return auth.fail('无效的审核状态', 3);
  await db.collection('activities').doc(id).update({
    data: { status, audit_by: openid, audit_at: Date.now() }
  });
  return auth.ok(true);
}

async function myList(openid) {
  const user = await auth.requireUser(openid);
  if (!user.enterprise_id) return auth.ok([]);
  const res = await db.collection('activities')
    .where({ enterprise_id: user.enterprise_id })
    .orderBy('created_at', 'desc')
    .limit(100)
    .get();
  return auth.ok(res.data);
}
