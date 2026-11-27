const db = wx.cloud.database();
const { callFavorite } = require('../../../utils/api');
const { toast, formatDate } = require('../../../utils/util');

Page({
  data: {
    id: '',
    news: null,
    isFav: false,
    timeText: ''
  },

  onLoad(options) {
    this.setData({ id: options.id });
    this.loadDetail();
  },

  async loadDetail() {
    try {
      const r = await db.collection('news').doc(this.data.id).get();
      this.setData({
        news: r.data,
        timeText: formatDate(r.data.created_at)
      });
      try {
        const fav = await callFavorite('check', { target_type: 'news', target_id: this.data.id });
        this.setData({ isFav: !!fav });
      } catch (favErr) {
        console.warn('收藏状态查询失败', favErr);
      }
    } catch (e) {
      console.error(e);
      toast('资讯不存在');
    }
  },

  async onFav() {
    const r = await callFavorite('toggle', { target_type: 'news', target_id: this.data.id });
    this.setData({ isFav: r.faved });
    toast(r.faved ? '已收藏' : '已取消收藏');
  }
});
