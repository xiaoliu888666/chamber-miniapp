const config = require('../../../config');
const { callCooperation } = require('../../../utils/api');
const { toast, showLoading, hideLoading } = require('../../../utils/util');

Page({
  data: {
    categories: config.cooperationCategories,
    isApply: false,          // 是否为申请模式
    cooperationId: '',
    form: {
      title: '',
      category: '',
      amount: '',
      desc: ''
    },
    applyMessage: ''
  },

  onLoad(options) {
    if (options.apply === 'true' && options.cooperation_id) {
      this.setData({ isApply: true, cooperationId: options.cooperation_id });
      wx.setNavigationBarTitle({ title: '申请合作' });
    }
  },

  onField(e) {
    this.setData({ [`form.${e.currentTarget.dataset.field}`]: e.detail.value });
  },

  onCategoryChange(e) {
    this.setData({ 'form.category': this.data.categories[e.detail.value] });
  },

  onApplyMessage(e) {
    this.setData({ applyMessage: e.detail.value });
  },

  async onSubmit() {
    if (this.data.isApply) {
      return this.submitApply();
    }
    const f = this.data.form;
    if (!f.title) return toast('请填写标题');
    if (!f.category) return toast('请选择合作分类');
    if (!f.desc) return toast('请填写需求描述');

    showLoading('发布中');
    try {
      await callCooperation('publish', {
        title: f.title,
        category: f.category,
        amount: f.amount,
        desc: f.desc
      });
      hideLoading();
      wx.showModal({
        title: '发布成功',
        content: '合作需求已发布，即刻公开展示。',
        showCancel: false,
        success: () => wx.navigateBack()
      });
    } catch (e) {
      hideLoading();
      toast(e.message || '发布失败');
    }
  },

  async submitApply() {
    if (!this.data.applyMessage) return toast('请填写合作意向说明');
    showLoading('提交中');
    try {
      await callCooperation('apply', {
        cooperation_id: this.data.cooperationId,
        message: this.data.applyMessage
      });
      hideLoading();
      wx.showModal({
        title: '申请成功',
        content: '您的申请已提交，对方企业处理后将通过消息通知您。',
        showCancel: false,
        success: () => wx.navigateBack()
      });
    } catch (e) {
      hideLoading();
      toast(e.message || '申请失败');
    }
  }
});
