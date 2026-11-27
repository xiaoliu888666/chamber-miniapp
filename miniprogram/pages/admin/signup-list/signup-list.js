const { callActivity } = require('../../../utils/api');
const { toast, formatDate } = require('../../../utils/util');

Page({
  data: {
    activityId: '',
    list: [],
    loading: true
  },

  onLoad(options) {
    this.setData({ activityId: options.activity_id });
    this.loadList();
  },

  async loadList() {
    try {
      const list = await callActivity('signupList', { activity_id: this.data.activityId });
      this.setData({
        list: list.map(s => ({
          ...s,
          checkinText: s.checkin && s.checkin.checked ? formatDate(s.checkin.time, 'HH:mm') : '',
          statusText: s.status === 'confirmed' ? '已确认' : s.status === 'paid' ? '已支付' : '待支付'
        })),
        loading: false
      });
    } catch (e) {
      console.error(e);
      toast(e.message || '加载失败');
      this.setData({ loading: false });
    }
  },

  async onCheckin(e) {
    const { id } = e.currentTarget.dataset;
    try {
      await callActivity('checkin', { signup_id: id });
      toast('签到成功', 'success');
      this.loadList();
    } catch (err) {
      toast(err.message || '签到失败');
    }
  }
});
