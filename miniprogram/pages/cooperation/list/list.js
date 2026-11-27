const db = wx.cloud.database();
const config = require('../../../config');
const { timeAgo } = require('../../../utils/util');

Page({
  data: {
    categories: config.cooperationCategories,
    category: '',
    list: [],
    page: 0,
    pageSize: 10,
    hasMore: true,
    loading: false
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

  onCategoryChange(e) {
    this.setData({ category: e.detail.value === '全部' ? '' : e.detail.value });
    this.loadList(true);
  },

  async loadList(reset) {
    if (this.data.loading) return;
    this.setData({ loading: true });
    const page = reset ? 0 : this.data.page;
    try {
      const cond = { status: 'approved' };
      if (this.data.category) cond.category = this.data.category;
      let res = await db.collection('cooperations')
        .where(cond)
        .skip(page * this.data.pageSize)
        .limit(this.data.pageSize)
        .get();
      res.data.sort((a, b) => (b.created_at || 0) - (a.created_at || 0));
      const list = reset ? res.data : this.data.list.concat(res.data);
      this.setData({
        list: list.map(c => ({ ...c, timeText: timeAgo(c.created_at) })),
        page: page + 1,
        hasMore: res.data.length === this.data.pageSize,
        loading: false
      });
    } catch (e) {
      console.error(e);
      this.setData({ loading: false });
    }
  },

  goDetail(e) {
    wx.navigateTo({ url: `/pages/cooperation/detail/detail?id=${e.currentTarget.dataset.id}` });
  }
});
