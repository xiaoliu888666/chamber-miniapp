const { callEnterprise, callUser } = require('../../../utils/api');
const { toast, avatarText, avatarColor } = require('../../../utils/util');

Page({
  data: {
    enterprise: null,
    members: [],
    isAdmin: false
  },

  onLoad() {
    this.loadData();
  },

  async loadData() {
    try {
      const [enterprise, user] = await Promise.all([
        callEnterprise('getMyEnterprise'),
        callUser('getMyInfo')
      ]);
      // 企业 logo 占位头像
      if (enterprise) {
        enterprise.logoText = avatarText(enterprise.name, 'enterprise');
        enterprise.logoColor = avatarColor(enterprise.name);
        enterprise.hasLogo = !!(enterprise.logo && enterprise.logo !== '');
      }
      this.setData({
        enterprise,
        isAdmin: (user.role === 'enterprise_admin' || user.role === 'chamber_admin') && enterprise && enterprise.admin_openid === user._openid
      });
      if (this.data.isAdmin) {
        const members = await callUser('getEnterpriseMembers');
        // 成员头像占位
        members.forEach(m => {
          m.avatarText = (m.nickname || '会').charAt(0);
          m.avatarColor = avatarColor(m.nickname || m._openid || '会员');
          m.hasAvatar = !!(m.avatar && m.avatar !== '');
        });
        this.setData({ members });
      }
    } catch (e) {
      console.error(e);
    }
  },

  onField(e) {
    const field = e.currentTarget.dataset.field;
    this.setData({ [`enterprise.${field}`]: e.detail.value });
  },

  async onSave() {
    const ent = this.data.enterprise;
    toast('保存中');
    try {
      await callEnterprise('update', {
        intro: ent.intro,
        main_business: ent.main_business,
        region: ent.region,
        offer_resources: ent.offer_resources,
        need_resources: ent.need_resources
      });
      toast('已保存', 'success');
    } catch (e) {
      toast(e.message || '保存失败');
    }
  },

  goApply() {
    wx.navigateTo({ url: '/pages/enterprise/apply/apply' });
  }
});
