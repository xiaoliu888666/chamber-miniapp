const { callUser, callMessage, callEnterprise } = require('../../../utils/api');
const { toast } = require('../../../utils/util');

Page({
  data: {
    user: null,
    enterprise: null,
    unread: 0,
    roleText: ''
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 4 });
    }
    this.loadProfile();
  },

  async loadProfile() {
    try {
      const [user, enterprise, unread] = await Promise.all([
        callUser('getMyInfo'),
        callEnterprise('getMyEnterprise'),
        callMessage('unreadCount')
      ]);
      const roleMap = { member: '普通会员', enterprise_admin: '企业管理员', chamber_admin: '商会管理员' };
      this.setData({
        user,
        enterprise,
        unread,
        roleText: roleMap[user && user.role] || ''
      });
    } catch (e) {
      console.error(e);
    }
  },

  // 选择头像（微信头像能力）
  async onChooseAvatar(e) {
    const tempPath = e.detail.avatarUrl;
    if (!tempPath) return;
    try {
      wx.showLoading({ title: '上传中', mask: true });
      // 上传到云存储
      const cloudPath = `avatars/${Date.now()}_${Math.floor(Math.random() * 10000)}.png`;
      const up = await wx.cloud.uploadFile({ cloudPath, filePath: tempPath });
      wx.hideLoading();
      // 更新用户头像
      await callUser('updateProfile', { avatar: up.fileID });
      toast('头像已更新', 'success');
      this.loadProfile();
    } catch (err) {
      wx.hideLoading();
      console.error(err);
      toast('头像更新失败');
    }
  },

  // 编辑昵称
  onEditNickname() {
    wx.showModal({
      title: '修改昵称',
      editable: true,
      placeholderText: '请输入昵称',
      content: this.data.user ? (this.data.user.nickname || '') : '',
      success: async (res) => {
        if (res.confirm && res.content) {
          try {
            await callUser('updateProfile', { nickname: res.content });
            toast('昵称已更新', 'success');
            this.loadProfile();
          } catch (err) {
            toast(err.message || '更新失败');
          }
        }
      }
    });
  },

  goMyEnterprise() {
    wx.navigateTo({ url: '/pages/profile/my-enterprise/my-enterprise' });
  },
  goFavorites() {
    wx.navigateTo({ url: '/pages/profile/favorites/favorites' });
  },
  goMessages() {
    wx.navigateTo({ url: '/pages/profile/messages/messages' });
  },
  goMyItems() {
    wx.navigateTo({ url: '/pages/profile/my-items/my-items' });
  },
  goAdminAudit() {
    wx.navigateTo({ url: '/pages/admin/audit/audit' });
  },
  goApply() {
    wx.navigateTo({ url: '/pages/enterprise/apply/apply' });
  }
});
