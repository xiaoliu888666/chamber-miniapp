const db = wx.cloud.database();
const { callFavorite, callEnterprise } = require('../../../utils/api');
const { toast } = require('../../../utils/util');

Page({
  data: {
    id: '',
    res: null,
    isFav: false
  },

  onLoad(options) {
    this.setData({ id: options.id });
    this.loadDetail();
  },

  async loadDetail() {
    try {
      const r = await db.collection('resources').doc(this.data.id).get();
      this.setData({ res: r.data });
      try {
        const fav = await callFavorite('check', { target_type: 'resource', target_id: this.data.id });
        this.setData({ isFav: !!fav });
      } catch (favErr) {
        console.warn('收藏状态查询失败', favErr);
      }
    } catch (e) {
      console.error(e);
      toast('资源不存在或已下架');
    }
  },

  async onFav() {
    const r = await callFavorite('toggle', { target_type: 'resource', target_id: this.data.id });
    this.setData({ isFav: r.faved });
    toast(r.faved ? '已收藏' : '已取消收藏');
  },

  async onContact() {
    wx.showModal({
      title: '申请联系',
      content: '申请后双方联系方式将通过站内消息互推，是否继续？',
      success: async (r) => {
        if (r.confirm) {
          await callEnterprise('contact', { enterprise_id: this.data.res.enterprise_id });
          toast('申请已发送');
        }
      }
    });
  },

  goEnterprise() {
    wx.navigateTo({ url: `/pages/enterprise/detail/detail?id=${this.data.res.enterprise_id}` });
  },

  // 分享给朋友/群
  onShareAppMessage() {
    const res = this.data.res;
    return {
      title: res ? res.title : '资源共享',
      path: `/pages/resource/detail/detail?id=${this.data.id}`
    };
  }
});
