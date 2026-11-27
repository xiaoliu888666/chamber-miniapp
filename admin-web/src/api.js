// CloudBase Web SDK 封装
import cloudbase from '@cloudbase/js-sdk';

// 环境 ID
const ENV_ID = 'cloud1-d3go6dwqi80ab00d0';

let app = null;
let auth = null;

export function initCloud() {
  if (app) return app;
  app = cloudbase.init({ env: ENV_ID });
  auth = app.auth({ persistence: 'local' });
  return app;
}

export function getApp() {
  return initCloud();
}

export function getAuth() {
  initCloud();
  return auth;
}

// 调用云函数（admin 域）
export async function callAdmin(action, data = {}) {
  const app = getApp();
  const res = await app.callFunction({
    name: 'admin',
    data: { action, ...data }
  });
  const r = res.result || {};
  if (r.code !== 0) {
    throw new Error(r.message || '操作失败');
  }
  return r.data;
}

// 登录（邮箱密码）
export async function login(email, password) {
  const a = getAuth();
  await a.signInWithEmailAndPassword(email, password);
}

// 登出
export async function logout() {
  const a = getAuth();
  await a.signOut();
}

// 是否已登录
export async function isLoggedIn() {
  try {
    const a = getAuth();
    const state = await a.getLoginState();
    return !!state;
  } catch (e) {
    return false;
  }
}
