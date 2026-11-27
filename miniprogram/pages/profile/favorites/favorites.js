const db = wx.cloud.database();
const { callFavorite } = require('../../../utils/api');

const TYPE_LABEL = {
  enterprise: '企业',
  resource: '资源',
  cooperation: '合作机会',
  activity: '活动',
  news: '资讯'
};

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
      const favs = await callFavorite('list', {});
      // 关联查询目标详情
      const enriched = await Promise.all(favs.map(async (f) => {
        const target = await this.loadTarget(f.target_type, f.target_id);
        return { ...f, target, label: TYPE_LABEL[f.target_type] || '' };
      }));
      this.setData({ list: enriched.filter(x => x.target), loading: false });
    } catch (e) {
      console.error(e);
      this.setData({ loading: false });
    }
  },

  async loadTarget(type, id) {
    const collMap = { enterprise: 'enterprises', resource: 'resources', cooperation: 'cooperations', activity: 'activities', news: 'news' };
    const coll = collMap[type];
    if (!coll) return null;
    try {
      const r = await db.collection(coll).doc(id).get();
      return r.data;
    } catch (e) {
      return null;
    }
  },

  goTarget(e) {
    const { type, id } = e.currentTarget.dataset;
    const pathMap = {
      enterprise: '/pages/enterprise/detail/detail',
      resource: '/pages/resource/detail/detail',
      cooperation: '/pages/cooperation/detail/detail',
      activity: '/pages/activity/detail/detail',
      news: '/pages/news/detail/detail'
    };
    wx.navigateTo({ url: `${pathMap[type]}?id=${id}` });
  }
});
