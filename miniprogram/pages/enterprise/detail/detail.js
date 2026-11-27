const db = wx.cloud.database();
const { callEnterprise, callFavorite } = require('../../../utils/api');
const { toast, avatarText, avatarColor } = require('../../../utils/util');

Page({
  data: {
    id: '',
    ent: null,
    isFav: false
  },

  onLoad(options) {
    this.setData({ id: options.id });
    this.loadDetail();
  },

  async loadDetail() {
    try {
      const res = await db.collection('enterprises').doc(this.data.id).get();
      const ent = res.data;
      ent.logoText = avatarText(ent.name, 'enterprise');
      ent.logoColor = avatarColor(ent.name);
      ent.hasLogo = !!(ent.logo && ent.logo !== '');
      this.setData({ ent });
      // 收藏状态（失败不影响展示）
      try {
        const fav = await callFavorite('check', { target_type: 'enterprise', target_id: this.data.id });
        this.setData({ isFav: !!fav });
      } catch (favErr) {
        console.warn('收藏状态查询失败', favErr);
      }
    } catch (e) {
      console.error(e);
      toast('企业不存在或已下架');
    }
  },

  async onFav() {
    const res = await callFavorite('toggle', { target_type: 'enterprise', target_id: this.data.id });
    this.setData({ isFav: res.faved });
    toast(res.faved ? '已收藏' : '已取消收藏');
  },

  async onContact() {
    wx.showModal({
      title: '申请联系',
      content: '申请后，双方的联系方式将通过站内消息互推，是否继续？',
      success: async (r) => {
        if (r.confirm) {
          await callEnterprise('contact', { enterprise_id: this.data.id });
          toast('申请已发送，请查看消息中心');
        }
      }
    });
  },

  onCooperation() {
    wx.navigateTo({ url: `/pages/cooperation/publish/publish?enterprise_id=${this.data.id}` });
  }
});
