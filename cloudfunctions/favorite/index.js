// favorite 云函数：收藏管理
const cloud = require('wx-server-sdk');
const auth = require('./auth');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

const VALID_TYPES = ['enterprise', 'resource', 'cooperation', 'activity', 'news'];

exports.main = async (event) => {
  const { action } = event;
  const openid = auth.getOpenId();

  try {
    switch (action) {
      case 'toggle':
        return await toggle(openid, event);
      case 'check':
        return await check(openid, event);
      case 'list':
        return await list(openid, event);
      default:
        return auth.fail('未知操作');
    }
  } catch (e) {
    return auth.fail(e.message, e.code || 1);
  }
};

async function toggle(openid, event) {
  const { target_type, target_id } = event;
  if (!VALID_TYPES.includes(target_type) || !target_id) {
    return auth.fail('无效的收藏目标', 3);
  }
  const existing = await db.collection('favorites')
    .where({ user_openid: openid, target_type, target_id }).limit(1).get();

  if (existing.data.length) {
    await db.collection('favorites').doc(existing.data[0]._id).remove();
    // 收藏数 -1（对应集合的 fav_count）
    await decFavCount(target_type, target_id);
    return auth.ok({ faved: false });
  } else {
    await db.collection('favorites').add({
      data: { user_openid: openid, target_type, target_id, created_at: Date.now() }
    });
    await incFavCount(target_type, target_id);
    return auth.ok({ faved: true });
  }
}

async function check(openid, event) {
  const { target_type, target_id } = event;
  const existing = await db.collection('favorites')
    .where({ user_openid: openid, target_type, target_id }).limit(1).get();
  return auth.ok(!!existing.data.length);
}

async function list(openid, event) {
  const { target_type } = event;
  const page = event.page || 0;
  const pageSize = event.pageSize || 20;
  let cond = { user_openid: openid };
  if (target_type && VALID_TYPES.includes(target_type)) {
    cond.target_type = target_type;
  }
  const res = await db.collection('favorites')
    .where(cond)
    .orderBy('created_at', 'desc')
    .skip(page * pageSize)
    .limit(pageSize)
    .get();
  return auth.ok(res.data);
}

// 收藏数维护
const COLLECTION_MAP = {
  enterprise: 'enterprises',
  resource: 'resources',
  cooperation: 'cooperations',
  activity: 'activities',
  news: 'news'
};

async function incFavCount(type, id) {
  const coll = COLLECTION_MAP[type];
  if (!coll) return;
  await db.collection(coll).doc(id).update({ data: { fav_count: _.inc(1) } }).catch(() => {});
}

async function decFavCount(type, id) {
  const coll = COLLECTION_MAP[type];
  if (!coll) return;
  await db.collection(coll).doc(id).update({ data: { fav_count: _.inc(-1) } }).catch(() => {});
}
