const config = require('../../../config');
const { callResource } = require('../../../utils/api');
const { toast, showLoading, hideLoading } = require('../../../utils/util');

Page({
  data: {
    resourceTypes: config.resourceTypes,
    direction: 'offer',
    form: {
      title: '',
      type: '',
      desc: ''
    }
  },

  onDirection(e) {
    this.setData({ direction: e.currentTarget.dataset.value });
  },

  onField(e) {
    this.setData({ [`form.${e.currentTarget.dataset.field}`]: e.detail.value });
  },

  onTypeChange(e) {
    this.setData({ 'form.type': this.data.resourceTypes[e.detail.value] });
  },

  async onSubmit() {
    const f = this.data.form;
    if (!f.title) return toast('请填写标题');
    if (!f.type) return toast('请选择资源类型');
    if (!f.desc) return toast('请填写描述');

    showLoading('发布中');
    try {
      await callResource('publish', {
        title: f.title,
        type: f.type,
        desc: f.desc,
        direction: this.data.direction
      });
      hideLoading();
      wx.showModal({
        title: '发布成功',
        content: '资源已发布，即刻公开展示。',
        showCancel: false,
        success: () => wx.navigateBack()
      });
    } catch (e) {
      hideLoading();
      toast(e.message || '发布失败');
    }
  }
});
