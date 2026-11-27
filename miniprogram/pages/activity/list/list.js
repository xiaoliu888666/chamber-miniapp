const db = wx.cloud.database();
const _ = db.command;
const { formatDate, avatarText, avatarColor } = require('../../../utils/util');

Page({
  data: {
    list: [],
    page: 0,
    pageSize: 10,
    hasMore: true,
    loading: false,
    errorMsg: '',
    debugInfo: ''
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 3 });
    }
  },

  onLoad() {
    this.loadList(true);
  },

  onPullDownRefresh() {
    this.loadList(true).then(() => wx.stopPullDownRefresh());
  },

  onReachBottom() {
    if (this.data.hasMore && !this.data.loading) this.loadList(false);
  },

  async loadList(reset) {
    if (this.data.loading) return;
    this.setData({ loading: true });
    const page = reset ? 0 : this.data.page;
    try {
      const now = Date.now();
      let res = await db.collection('activities')
        .where({ status: 'approved', end_time: _.gt(now) })
        .skip(page * this.data.pageSize)
        .limit(this.data.pageSize)
        .get();

      // 前端排序（避免 orderBy 需要索引导致报错）
      res.data.sort((a, b) => (a.start_time || 0) - (b.start_time || 0));

      const list = reset ? res.data : this.data.list.concat(res.data);
      list.forEach(a => {
        a.coverText = avatarText(a.title, 'activity');
        a.coverColor = avatarColor(a.title);
        a.hasCover = !!(a.cover && a.cover !== '');
      });
      this.setData({
        list: list.map(a => ({
          ...a,
          startText: formatDate(a.start_time, 'MM月DD日 HH:mm'),
          feeText: a.fee > 0 ? `¥${(a.fee / 100).toFixed(2)}` : '免费'
        })),
        page: page + 1,
        hasMore: res.data.length === this.data.pageSize,
        loading: false,
        errorMsg: '',
        debugInfo: ''
      });
    } catch (e) {
      console.error(e);
      this.setData({
        loading: false,
        errorMsg: '加载失败，请下拉重试'
      });
    }
  },

  goDetail(e) {
    wx.navigateTo({ url: `/pages/activity/detail/detail?id=${e.currentTarget.dataset.id}` });
  },

  goPublish() {
    wx.navigateTo({ url: '/pages/activity/publish/publish' });
  }
});
