const { callActivity } = require('../../../utils/api');
const { toast, showLoading, hideLoading } = require('../../../utils/util');

Page({
  data: {
    form: {
      title: '',
      location: '',
      capacity: '',
      fee: '',
      desc: '',
      contact_name: '',
      contact_phone: ''
    },
    startDate: '',
    startHour: '',
    endDate: '',
    endHour: '',
    hours: ['00', '01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11',
      '12', '13', '14', '15', '16', '17', '18', '19', '20', '21', '22', '23']
  },

  onField(e) {
    this.setData({ [`form.${e.currentTarget.dataset.field}`]: e.detail.value });
  },

  onStartDate(e) { this.setData({ startDate: e.detail.value }); },
  onStartHour(e) { this.setData({ startHour: this.data.hours[e.detail.value] }); },
  onEndDate(e) { this.setData({ endDate: e.detail.value }); },
  onEndHour(e) { this.setData({ endHour: this.data.hours[e.detail.value] }); },

  async onSubmit() {
    const f = this.data.form;
    if (!f.title) return toast('请填写活动标题');
    if (!this.data.startDate || !this.data.startHour) return toast('请选择开始时间');
    if (!f.contact_name || !f.contact_phone) return toast('请填写负责人和联系电话');

    const start = new Date(`${this.data.startDate}T${this.data.startHour}:00`).getTime();
    const end = this.data.endDate && this.data.endHour ? new Date(`${this.data.endDate}T${this.data.endHour}:00`).getTime() : start;
    if (end < start) return toast('结束时间不能早于开始时间');

    showLoading('发布中');
    try {
      await callActivity('publish', {
        title: f.title,
        location: f.location,
        capacity: f.capacity ? parseInt(f.capacity) : 0,
        fee: f.fee ? Math.round(parseFloat(f.fee) * 100) : 0,
        desc: f.desc,
        contact_name: f.contact_name,
        contact_phone: f.contact_phone,
        start_time: start,
        end_time: end,
        signup_fields: [{ label: '姓名', required: true }, { label: '电话', required: true }, { label: '单位', required: false }]
      });
      hideLoading();
      wx.showModal({
        title: '发布成功',
        content: '活动已发布，即刻公开展示。',
        showCancel: false,
        success: () => wx.navigateBack()
      });
    } catch (e) {
      hideLoading();
      toast(e.message || '发布失败');
    }
  }
});
