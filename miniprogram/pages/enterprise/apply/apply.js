const config = require('../../../config');
const { callEnterprise } = require('../../../utils/api');
const { toast, showLoading, hideLoading } = require('../../../utils/util');

Page({
  data: {
    industries: config.industries,
    form: {
      name: '',
      industry: '',
      region: '',
      intro: '',
      main_business: '',
      contact_name: '',
      contact_phone: '',
      contact_wechat: '',
      contact_address: ''
    }
  },

  onField(e) {
    const field = e.currentTarget.dataset.field;
    this.setData({ [`form.${field}`]: e.detail.value });
  },

  onIndustryChange(e) {
    this.setData({ 'form.industry': this.data.industries[e.detail.value] });
  },

  async onSubmit() {
    const f = this.data.form;
    if (!f.name) return toast('请填写企业名称');
    if (!f.industry) return toast('请选择行业');
    if (!f.contact_name || !f.contact_phone) return toast('请填写联系人姓名和电话');

    showLoading('提交中');
    try {
      await callEnterprise('apply', {
        name: f.name,
        industry: f.industry,
        region: f.region,
        intro: f.intro,
        main_business: f.main_business,
        contact_name: f.contact_name,
        contact_phone: f.contact_phone,
        contact_wechat: f.contact_wechat,
        contact_address: f.contact_address
      });
      hideLoading();
      wx.showModal({
        title: '入驻成功',
        content: '您的企业已创建，即刻加入商会，您已成为企业管理员。',
        showCancel: false,
        success: () => wx.navigateBack()
      });
    } catch (e) {
      hideLoading();
      toast(e.message || '提交失败');
    }
  }
});
