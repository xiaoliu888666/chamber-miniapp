const config = require('./config');

App({
  onLaunch() {
    if (!wx.cloud) {
      console.error('当前微信基础库版本过低，请升级至 2.2.3 以上');
      return;
    }
    wx.cloud.init({
      env: config.env || undefined,
      traceUser: true
    });
    // 登录（首次调用 user 云函数会自动创建用户档案）
    this.login();
  },

  login() {
    return wx.cloud.callFunction({
      name: 'user',
      data: { action: 'login' }
    }).then(res => {
      const user = res.result && res.result.data;
      this.globalData.user = user || null;
      return user;
    }).catch(err => {
      console.error('登录失败', err);
      return null;
    });
  },

  globalData: {
    user: null,
    env: config.env
  }
});
