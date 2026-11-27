// user 云函数：登录注册、资料更新、绑定企业、角色查询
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
      case 'login':
        return await login(openid);
      case 'getMyInfo':
        return auth.ok(await auth.getUser(openid));
      case 'updateProfile':
        return await updateProfile(openid, event);
      case 'getEnterpriseMembers':
        return await getEnterpriseMembers(openid);
      default:
        return auth.fail('未知操作');
    }
  } catch (e) {
    return auth.fail(e.message, e.code || 1);
  }
};

// 首次登录自动建档
async function login(openid) {
  const existing = await auth.getUser(openid);
  if (existing) {
    return auth.ok(existing);
  }
  const now = Date.now();
  const user = {
    _openid: openid,
    nickname: '',
    avatar: '',
    phone: '',
    role: 'member',
    enterprise_id: '',
    status: 'active',
    created_at: now,
    updated_at: now
  };
  await db.collection('users').add({ data: user });
  return auth.ok(user);
}

// 更新个人资料
async function updateProfile(openid, event) {
  const user = await auth.requireUser(openid);
  const patch = { updated_at: Date.now() };
  if (event.nickname !== undefined) patch.nickname = String(event.nickname).slice(0, 50);
  if (event.avatar !== undefined) patch.avatar = String(event.avatar);
  if (event.phone !== undefined) patch.phone = String(event.phone).slice(0, 20);
  await db.collection('users').doc(user._id).update({ data: patch });
  return auth.ok(true);
}

// 查询所属企业成员列表（企业管理员用）
async function getEnterpriseMembers(openid) {
  const user = await auth.requireUser(openid);
  if (!user.enterprise_id) return auth.ok([]);
  const res = await db.collection('users')
    .where({ enterprise_id: user.enterprise_id, status: 'active' })
    .field({ nickname: true, avatar: true, role: true, phone: true, _openid: true })
    .limit(500)
    .get();
  return auth.ok(res.data);
}
