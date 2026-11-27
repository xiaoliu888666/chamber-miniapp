const db = wx.cloud.database();
const _ = db.command;
const config = require('../../../config');

Page({
  data: {
    activeTab: 0,          // 0=资源 1=合作机会
    resourceTypes: config.resourceTypes,
    cooperationCategories: config.cooperationCategories,
    direction: '',         // '' | offer | need
    resourceType: '',
    category: '',
    resources: [],
    cooperations: [],
    resourcePage: 0,
    coopPage: 0,
    pageSize: 10,
    hasMoreRes: true,
    hasMoreCoop: true,
    loading: false
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 2 });
    }
  },

  onLoad() {
    this.loadResources(true);
  },

  onPullDownRefresh() {
    (this.data.activeTab === 0 ? this.loadResources(true) : this.loadCooperations(true))
      .then(() => wx.stopPullDownRefresh());
  },

  onReachBottom() {
    if (this.data.loading) return;
    if (this.data.activeTab === 0 && this.data.hasMoreRes) this.loadResources(false);
    else if (this.data.activeTab === 1 && this.data.hasMoreCoop) this.loadCooperations(false);
  },

  onTabTap(e) {
    const index = parseInt(e.currentTarget.dataset.index);
    this.setData({ activeTab: index });
    if (index === 1 && !this.data.cooperations.length) this.loadCooperations(true);
  },

  onTabChange(e) {
    this.setData({ activeTab: e.detail.value });
    if (e.detail.value === 1 && !this.data.cooperations.length) this.loadCooperations(true);
  },

  onDirectionChange(e) {
    this.setData({ direction: e.currentTarget.dataset.value });
    this.loadResources(true);
  },

  onResourceTypeChange(e) {
    this.setData({ resourceType: e.detail.value === '全部' ? '' : e.detail.value });
    this.loadResources(true);
  },

  onCategoryChange(e) {
    this.setData({ category: e.detail.value === '全部' ? '' : e.detail.value });
    this.loadCooperations(true);
  },

  async loadResources(reset) {
    if (this.data.loading) return;
    this.setData({ loading: true });
    const page = reset ? 0 : this.data.resourcePage;
    try {
      const cond = { status: 'approved' };
      if (this.data.direction) cond.direction = this.data.direction;
      if (this.data.resourceType) cond.type = this.data.resourceType;

      let res = await db.collection('resources')
        .where(cond)
        .skip(page * this.data.pageSize)
        .limit(this.data.pageSize)
        .get();

      res.data.sort((a, b) => (b.created_at || 0) - (a.created_at || 0));

      const resources = reset ? res.data : this.data.resources.concat(res.data);
      this.setData({
        resources,
        resourcePage: page + 1,
        hasMoreRes: res.data.length === this.data.pageSize,
        loading: false
      });
    } catch (e) {
      console.error(e);
      this.setData({ loading: false });
    }
  },

  async loadCooperations(reset) {
    if (this.data.loading) return;
    this.setData({ loading: true });
    const page = reset ? 0 : this.data.coopPage;
    try {
      const cond = { status: 'approved' };
      if (this.data.category) cond.category = this.data.category;

      let res = await db.collection('cooperations')
        .where(cond)
        .skip(page * this.data.pageSize)
        .limit(this.data.pageSize)
        .get();

      res.data.sort((a, b) => (b.created_at || 0) - (a.created_at || 0));

      const cooperations = reset ? res.data : this.data.cooperations.concat(res.data);
      this.setData({
        cooperations,
        coopPage: page + 1,
        hasMoreCoop: res.data.length === this.data.pageSize,
        loading: false
      });
    } catch (e) {
      console.error(e);
      this.setData({ loading: false });
    }
  },

  goResourceDetail(e) {
    wx.navigateTo({ url: `/pages/resource/detail/detail?id=${e.currentTarget.dataset.id}` });
  },
  goCooperationDetail(e) {
    wx.navigateTo({ url: `/pages/cooperation/detail/detail?id=${e.currentTarget.dataset.id}` });
  },
  goPublishResource() {
    wx.navigateTo({ url: '/pages/resource/publish/publish' });
  },
  goPublishCooperation() {
    wx.navigateTo({ url: '/pages/cooperation/publish/publish' });
  }
});
