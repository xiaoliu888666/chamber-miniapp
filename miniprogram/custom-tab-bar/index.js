Component({
  data: {
    selected: 0,
    list: [
      { pagePath: '/pages/index/index', text: '首页', icon: '⌂' },
      { pagePath: '/pages/enterprise/list/list', text: '企业', icon: '企' },
      { pagePath: '/pages/resource/list/list', text: '商机', icon: '商' },
      { pagePath: '/pages/activity/list/list', text: '活动', icon: '活' },
      { pagePath: '/pages/profile/index/index', text: '我的', icon: '我' }
    ]
  },
  methods: {
    switchTab(e) {
      const { path, index } = e.currentTarget.dataset;
      wx.switchTab({ url: path });
      this.setData({ selected: index });
    }
  }
});
