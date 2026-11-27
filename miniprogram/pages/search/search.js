const db = wx.cloud.database();

Page({
  data: {
    keyword: '',
    searching: false,
    result: {
      enterprises: [],
      resources: [],
      cooperations: [],
      activities: [],
      news: []
    },
    total: 0
  },

  onKeyword(e) {
    this.setData({ keyword: e.detail.value });
  },

  async onSearch() {
    const kw = this.data.keyword.trim();
    if (!kw) return;
    this.setData({ searching: true });
    const reg = db.RegExp({ regexp: kw, options: 'i' });
    try {
      const [enterprises, resources, cooperations, activities, news] = await Promise.all([
        db.collection('enterprises').where({ status: 'approved', name: reg }).limit(5).get(),
        db.collection('resources').where({ status: 'approved', title: reg }).limit(5).get(),
        db.collection('cooperations').where({ status: 'approved', title: reg }).limit(5).get(),
        db.collection('activities').where({ status: 'approved', title: reg }).limit(5).get(),
        db.collection('news').where({ status: 'approved', title: reg }).limit(5).get()
      ]);
      const result = {
        enterprises: enterprises.data,
        resources: resources.data,
        cooperations: cooperations.data,
        activities: activities.data,
        news: news.data
      };
      const total = Object.values(result).reduce((sum, arr) => sum + arr.length, 0);
      this.setData({ result, total, searching: false });
    } catch (e) {
      console.error(e);
      this.setData({ searching: false });
    }
  },

  goEnterprise(e) { wx.navigateTo({ url: `/pages/enterprise/detail/detail?id=${e.currentTarget.dataset.id}` }); },
  goResource(e) { wx.navigateTo({ url: `/pages/resource/detail/detail?id=${e.currentTarget.dataset.id}` }); },
  goCooperation(e) { wx.navigateTo({ url: `/pages/cooperation/detail/detail?id=${e.currentTarget.dataset.id}` }); },
  goActivity(e) { wx.navigateTo({ url: `/pages/activity/detail/detail?id=${e.currentTarget.dataset.id}` }); },
  goNews(e) { wx.navigateTo({ url: `/pages/news/detail/detail?id=${e.currentTarget.dataset.id}` }); }
});
