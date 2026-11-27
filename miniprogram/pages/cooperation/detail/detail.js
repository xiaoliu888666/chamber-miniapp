const db = wx.cloud.database();
const { callFavorite, callCooperation } = require('../../../utils/api');
const { toast, formatDate } = require('../../../utils/util');

Page({
  data: {
    id: '',
    coop: null,
    isFav: false,
    deadlineText: ''
  },

  onLoad(options) {
    this.setData({ id: options.id });
    this.loadDetail();
  },

  async loadDetail() {
    try {
      const r = await db.collection('cooperations').doc(this.data.id).get();
      const coop = r.data;
      this.setData({
        coop,
        deadlineText: coop.deadline ? formatDate(coop.deadline) : '长期有效'
      });
      try {
        const fav = await callFavorite('check', { target_type: 'cooperation', target_id: this.data.id });
        this.setData({ isFav: !!fav });
      } catch (favErr) {
        console.warn('收藏状态查询失败', favErr);
      }
    } catch (e) {
      console.error(e);
      toast('合作机会不存在或已下架');
    }
  },

  async onFav() {
    const r = await callFavorite('toggle', { target_type: 'cooperation', target_id: this.data.id });
    this.setData({ isFav: r.faved });
    toast(r.faved ? '已收藏' : '已取消收藏');
  },

  onApply() {
    wx.navigateTo({ url: `/pages/cooperation/publish/publish?apply=true&cooperation_id=${this.data.id}` });
  },

  goEnterprise() {
    wx.navigateTo({ url: `/pages/enterprise/detail/detail?id=${this.data.coop.enterprise_id}` });
  },

  // 分享给朋友/群
  onShareAppMessage() {
    const coop = this.data.coop;
    return {
      title: coop ? coop.title : '合作机会',
      path: `/pages/cooperation/detail/detail?id=${this.data.id}`
    };
  }
});
