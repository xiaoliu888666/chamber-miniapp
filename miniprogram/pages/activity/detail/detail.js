const db = wx.cloud.database();
const { callActivity, callFavorite } = require('../../../utils/api');
const { toast, formatDate, avatarText, avatarColor } = require('../../../utils/util');

Page({
  data: {
    id: '',
    act: null,
    isFav: false,
    startText: '',
    endText: '',
    feeText: '',
    signups: []
  },

  onLoad(options) {
    this.setData({ id: options.id });
    this.loadDetail();
  },

  async loadDetail() {
    try {
      const r = await db.collection('activities').doc(this.data.id).get();
      const act = r.data;
      act.coverText = avatarText(act.title, 'activity');
      act.coverColor = avatarColor(act.title);
      act.hasCover = !!(act.cover && act.cover !== '');
      this.setData({
        act,
        startText: formatDate(act.start_time),
        endText: formatDate(act.end_time),
        feeText: act.fee > 0 ? `¥${(act.fee / 100).toFixed(2)}` : '免费'
      });
      // 收藏状态检查失败不影响页面展示
      try {
        const fav = await callFavorite('check', { target_type: 'activity', target_id: this.data.id });
        this.setData({ isFav: !!fav });
      } catch (favErr) {
        console.warn('收藏状态查询失败（可能 favorites 集合未创建）', favErr);
      }
      // 加载报名名单
      this.loadSignups();
    } catch (e) {
      console.error(e);
      toast('活动不存在或已下架');
    }
  },

  // 加载报名名单（接龙展示姓名、单位、电话）
  async loadSignups() {
    try {
      const res = await db.collection('activity_signups')
        .where({ activity_id: this.data.id, status: db.command.in(['confirmed', 'paid']) })
        .limit(100)
        .get();
      const signups = res.data.map(s => {
        const fd = s.form_data || {};
        return {
          name: fd.name || '未命名',
          company: fd.company || '',
          phone: fd.phone || ''
        };
      });
      this.setData({ signups });
    } catch (e) {
      console.warn('报名名单加载失败', e);
      this.setData({ signups: [] });
    }
  },

  async onFav() {
    const r = await callFavorite('toggle', { target_type: 'activity', target_id: this.data.id });
    this.setData({ isFav: r.faved });
    toast(r.faved ? '已收藏' : '已取消收藏');
  },

  onSignup() {
    wx.navigateTo({ url: `/pages/activity/signup/signup?id=${this.data.id}` });
  },

  onViewSignups() {
    wx.navigateTo({ url: `/pages/admin/signup-list/signup-list?activity_id=${this.data.id}` });
  },

  // 分享给朋友/群
  onShareAppMessage() {
    const act = this.data.act;
    return {
      title: act ? act.title : '商会活动',
      path: `/pages/activity/detail/detail?id=${this.data.id}`,
      imageUrl: act && act.cover ? act.cover : ''
    };
  }
});
