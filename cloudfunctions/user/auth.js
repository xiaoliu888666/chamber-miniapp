// 云函数共享鉴权与工具模块（标准实现）
// 说明：CloudBase 云函数按目录独立部署，本模块作为标准源码，
// 各云函数通过复制本文件到自身目录（或云函数层）使用。
// 部署脚本（docs/deploy.md）会自动将本文件复制到各函数目录。
const cloud = require('wx-server-sdk');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

// 获取当前调用者 openid
function getOpenId() {
  const ctx = cloud.getWXContext();
  return ctx.OPENID;
}

// 查询用户档案（可能不存在）
async function getUser(openid) {
  const res = await db.collection('users').where({ _openid: openid }).limit(1).get();
  return res.data[0] || null;
}

// 断言用户已存在并返回，不存在抛错
async function requireUser(openid) {
  const user = await getUser(openid);
  if (!user) {
    const err = new Error('用户不存在');
    err.code = 401;
    throw err;
  }
  return user;
}

// 断言角色
async function requireRole(openid, roles) {
  const user = await requireUser(openid);
  const allowed = Array.isArray(roles) ? roles : [roles];
  if (!allowed.includes(user.role)) {
    const err = new Error('无权限执行此操作');
    err.code = 403;
    throw err;
  }
  return user;
}

// 断言是企业管理员（或商会管理员）并返回其企业
// 商会管理员也可以发布商机/活动（只要绑定了企业）
async function requireEnterpriseAdmin(openid) {
  const user = await requireUser(openid);
  if (user.role !== 'enterprise_admin' && user.role !== 'chamber_admin') {
    const err = new Error('请先入驻企业并获得管理员权限');
    err.code = 403;
    throw err;
  }
  if (!user.enterprise_id) {
    const err = new Error('尚未绑定企业');
    err.code = 400;
    throw err;
  }
  const ent = await db.collection('enterprises').doc(user.enterprise_id).get().catch(() => null);
  const enterprise = ent && ent.data;
  if (!enterprise || (enterprise.admin_openid !== openid && user.role !== 'chamber_admin')) {
    const err = new Error('企业管理员身份校验失败');
    err.code = 403;
    throw err;
  }
  return { user, enterprise };
}

// 统一成功返回
function ok(data) {
  return { code: 0, data };
}

// 统一失败返回
function fail(message, code = 1) {
  return { code, message };
}

module.exports = {
  cloud,
  db,
  _,
  getOpenId,
  getUser,
  requireUser,
  requireRole,
  requireEnterpriseAdmin,
  ok,
  fail
};
