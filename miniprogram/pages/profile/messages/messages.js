const { callMessage } = require('../../../utils/api');
const { timeAgo } = require('../../../utils/util');

Page({
  data: {
    list: [],
    loading: true
  },

  onLoad() {
    this.loadList();
  },

  async loadList() {
    try {
      const list = await callMessage('list', {});
      this.setData({
        list: list.map(m => ({ ...m, timeText: timeAgo(m.created_at) })),
        loading: false
      });
    } catch (e) {
      console.error(e);
      this.setData({ loading: false });
    }
  },

  async onRead(e) {
    const { id, type, linkid } = e.currentTarget.dataset;
    try {
      await callMessage('markRead', { id });
      this.loadList();
      // 跳转关联对象
      if (type && linkid) {
        const pathMap = { enterprise: '/pages/enterprise/detail/detail', cooperation: '/pages/cooperation/detail/detail', activity: '/pages/activity/detail/detail' };
        const path = pathMap[type];
        if (path) wx.navigateTo({ url: `${path}?id=${linkid}` });
      }
    } catch (err) {
      console.error(err);
    }
  },

  async onMarkAll() {
    await callMessage('markAllRead');
    this.loadList();
  }
});
