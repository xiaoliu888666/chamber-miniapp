// 云函数统一调用封装
// 统一返回 { code, data, message }，code === 0 表示成功
function call(name, action, data = {}) {
  return wx.cloud.callFunction({
    name,
    data: Object.assign({ action }, data)
  }).then(res => {
    const r = res.result || {};
    if (r.code !== 0) {
      const err = new Error(r.message || '操作失败');
      err.code = r.code;
      throw err;
    }
    return r.data;
  });
}

// 快捷方法
function callUser(action, data) { return call('user', action, data); }
function callEnterprise(action, data) { return call('enterprise', action, data); }
function callResource(action, data) { return call('resource', action, data); }
function callCooperation(action, data) { return call('cooperation', action, data); }
function callActivity(action, data) { return call('activity', action, data); }
function callNews(action, data) { return call('news', action, data); }
function callFavorite(action, data) { return call('favorite', action, data); }
function callMessage(action, data) { return call('message', action, data); }
function callOrder(action, data) { return call('order', action, data); }
function callAdmin(action, data) { return call('admin', action, data); }

module.exports = {
  call,
  callUser,
  callEnterprise,
  callResource,
  callCooperation,
  callActivity,
  callNews,
  callFavorite,
  callMessage,
  callOrder,
  callAdmin
};
