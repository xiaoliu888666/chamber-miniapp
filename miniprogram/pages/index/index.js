const db = wx.cloud.database();
const _ = db.command;
const config = require('../../config');
const { timeAgo, avatarText, avatarColor } = require('../../utils/util');

// 前端循环分页取全量企业（前端单次最多 20 条，循环直到取完）
function loadAllEnterprises() {
  return (async () => {
    let all = [];
    let skip = 0;
    while (true) {
      const res = await db.collection('enterprises')
        .where({ status: 'approved' })
        .field({ name: true, logo: true, industry: true, region: true, tags: true, main_business: true, view_count: true, created_at: true })
        .skip(skip)
        .limit(20)
        .get();
      all = all.concat(res.data);
      if (res.data.length < 20) break;
      skip += 20;
      if (skip >= 1000) break;
    }
    return all;
  })().catch(() => []);
}

Page({
  data: {
    announcements: [],
    enterprises: [],
    cooperations: [],
    activities: [],
    news: [],
    loading: true
  },

  onShow() {
    // 更新 tabBar 选中态
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 0 });
    }
    this.loadData();
  },

  onPullDownRefresh() {
    this.loadData().then(() => wx.stopPullDownRefresh());
  },

  async loadData() {
    try {
      const now = Date.now();
      // 每个集合独立容错：某个集合不存在也不影响其他数据展示
      const safeGet = (promise) => promise.then(r => r.data || []).catch(() => []);

      const [announcements, enterprises, cooperations, activities, news] = await Promise.all([
        safeGet(db.collection('announcements').where({ status: 'published' }).limit(3).get()),
        loadAllEnterprises(),
        safeGet(db.collection('cooperations').where({ status: 'approved' }).limit(20).get()),
        safeGet(db.collection('activities').where({ status: 'approved', end_time: _.gt(now) }).limit(20).get()),
        safeGet(db.collection('news').where({ status: 'approved' }).limit(20).get())
      ]);
      // 前端排序：置顶企业优先，其余最新创建的排前面（避免 orderBy 需要索引导致报错）
      announcements.sort((a, b) => (b.is_top ? 1 : 0) - (a.is_top ? 1 : 0) || (b.created_at || 0) - (a.created_at || 0));
      const featured = config.featuredEnterprises || [];
      // 先去重：按创建时间升序，同名企业保留先导入的那条
      enterprises.sort((a, b) => (a.created_at || 0) - (b.created_at || 0));
      const seenEnt = new Set();
      const dedupEnterprises = enterprises.filter(item => {
        if (seenEnt.has(item.name)) return false;
        seenEnt.add(item.name);
        return true;
      });
      // 再排序：置顶优先，最新在前
      dedupEnterprises.sort((a, b) => {
        const af = featured.includes(a.name);
        const bf = featured.includes(b.name);
        if (af && !bf) return -1;
        if (!af && bf) return 1;
        return (b.created_at || 0) - (a.created_at || 0);
      });
      cooperations.sort((a, b) => (b.created_at || 0) - (a.created_at || 0));
      activities.sort((a, b) => (a.start_time || 0) - (b.start_time || 0));
      news.sort((a, b) => (b.created_at || 0) - (a.created_at || 0));
      // 首页推荐企业：展示前 6 家（置顶企业优先，两列三行）
      const topEnterprises = dedupEnterprises.slice(0, 6);
      const topCooperations = cooperations.slice(0, 4);
      const topActivities = activities.slice(0, 4);
      const topNews = news.slice(0, 5);
      // 生成占位头像/封面
      topEnterprises.forEach(e => {
        e.logoText = avatarText(e.name, 'enterprise');
        e.logoColor = avatarColor(e.name);
        e.hasLogo = !!(e.logo && e.logo !== '');
      });
      topActivities.forEach(a => {
        a.coverText = avatarText(a.title, 'activity');
        a.coverColor = avatarColor(a.title);
        a.hasCover = !!(a.cover && a.cover !== '');
      });
      this.setData({
        announcements,
        enterprises: topEnterprises,
        cooperations: topCooperations,
        activities: topActivities,
        news: topNews.map(n => ({ ...n, timeText: timeAgo(n.created_at) })),
        loading: false
      });
    } catch (e) {
      console.error('首页数据加载失败', e);
      this.setData({ loading: false });
    }
  },

  goSearch() {
    wx.navigateTo({ url: '/pages/search/search' });
  },
  goEnterpriseDetail(e) {
    wx.navigateTo({ url: `/pages/enterprise/detail/detail?id=${e.currentTarget.dataset.id}` });
  },
  goCooperationDetail(e) {
    wx.navigateTo({ url: `/pages/cooperation/detail/detail?id=${e.currentTarget.dataset.id}` });
  },
  goActivityDetail(e) {
    wx.navigateTo({ url: `/pages/activity/detail/detail?id=${e.currentTarget.dataset.id}` });
  },
  goNewsDetail(e) {
    wx.navigateTo({ url: `/pages/news/detail/detail?id=${e.currentTarget.dataset.id}` });
  },
  goNewsList() {
    wx.navigateTo({ url: '/pages/news/list/list' });
  },
  goEnterpriseList() {
    wx.switchTab({ url: '/pages/enterprise/list/list' });
  },
  goResourceList() {
    wx.switchTab({ url: '/pages/resource/list/list' });
  },
  goActivityList() {
    wx.switchTab({ url: '/pages/activity/list/list' });
  },
  // 金刚区快捷入口
  goQuick(e) {
    const type = e.currentTarget.dataset.type;
    const map = {
      enterprise: '/pages/enterprise/list/list',
      resource: '/pages/resource/list/list',
      cooperation: '/pages/cooperation/list/list',
      activity: '/pages/activity/list/list',
      news: '/pages/news/list/list',
      apply: '/pages/enterprise/apply/apply'
    };
    const url = map[type];
    if (!url) return;
    if (type === 'enterprise' || type === 'resource' || type === 'activity') {
      wx.switchTab({ url });
    } else {
      wx.navigateTo({ url });
    }
  }
});
