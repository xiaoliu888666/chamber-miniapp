const db = wx.cloud.database();
const config = require('../../../config');
const { avatarText, avatarColor } = require('../../../utils/util');

Page({
  data: {
    industries: config.industries,
    list: [],
    keyword: '',
    industry: '',
    region: '',
    page: 0,
    pageSize: 10,
    hasMore: true,
    loading: false,
    showIndustryFilter: false,
    errorMsg: '',
    debugInfo: ''
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 1 });
    }
  },

  onLoad() {
    this.loadList(true);
  },

  onPullDownRefresh() {
    this.loadList(true).then(() => wx.stopPullDownRefresh());
  },

  onReachBottom() {
    if (this.data.hasMore && !this.data.loading) {
      this.loadList(false);
    }
  },

  onKeywordInput(e) {
    this.setData({ keyword: e.detail.value });
  },

  onSearch() {
    this.loadList(true);
  },

  onIndustryChange(e) {
    this.setData({ industry: e.detail.value === '全部' ? '' : e.detail.value });
    this.loadList(true);
  },

  onRegionInput(e) {
    this.setData({ region: e.detail.value });
  },

  onRegionConfirm() {
    this.loadList(true);
  },

  async loadList(reset) {
    if (this.data.loading) return;
    this.setData({ loading: true });
    const page = reset ? 0 : this.data.page;
    try {
      const cond = { status: 'approved' };
      if (this.data.keyword) {
        cond.name = db.RegExp({ regexp: this.data.keyword, options: 'i' });
      }
      if (this.data.industry) cond.industry = this.data.industry;
      if (this.data.region) cond.region = db.RegExp({ regexp: this.data.region, options: 'i' });

      // 前端循环分页取全量（前端单次最多 20 条，循环直到取完）
      let all = [];
      let skip = 0;
      while (true) {
        const res = await db.collection('enterprises')
          .where(cond)
          .field({ name: true, logo: true, industry: true, region: true, tags: true, main_business: true, view_count: true, created_at: true })
          .skip(skip)
          .limit(20)
          .get();
        all = all.concat(res.data);
        if (res.data.length < 20) break;
        skip += 20;
        if (skip >= 1000) break; // 安全上限
      }

      // 先去重：按创建时间升序（先导入的在前），同名企业保留先导入的那条
      all.sort((a, b) => (a.created_at || 0) - (b.created_at || 0));
      const seen = new Set();
      const deduped = all.filter(item => {
        if (seen.has(item.name)) return false;
        seen.add(item.name);
        return true;
      });

      // 再排序：置顶企业优先，其余按创建时间倒序（最新在前）
      const featured = config.featuredEnterprises || [];
      deduped.sort((a, b) => {
        const af = featured.includes(a.name);
        const bf = featured.includes(b.name);
        if (af && !bf) return -1;
        if (!af && bf) return 1;
        return (b.created_at || 0) - (a.created_at || 0);
      });

      // 前端分页展示
      const pageList = deduped.slice(page * this.data.pageSize, (page + 1) * this.data.pageSize);
      const list = reset ? pageList : this.data.list.concat(pageList);
      // 无 logo 的企业生成占位头像
      list.forEach(item => {
        item.logoText = avatarText(item.name, 'enterprise');
        item.logoColor = avatarColor(item.name);
        item.hasLogo = !!(item.logo && item.logo !== '');
      });
      this.setData({
        list,
        page: page + 1,
        hasMore: (page + 1) * this.data.pageSize < deduped.length,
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
    wx.navigateTo({ url: `/pages/enterprise/detail/detail?id=${e.currentTarget.dataset.id}` });
  },

  goApply() {
    wx.navigateTo({ url: '/pages/enterprise/apply/apply' });
  }
});
