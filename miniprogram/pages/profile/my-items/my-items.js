const { callResource, callCooperation, callActivity } = require('../../../utils/api');
const { timeAgo } = require('../../../utils/util');

const STATUS_LABEL = {
  pending: '待审核',
  approved: '已上架',
  rejected: '已驳回',
  offline: '已下架',
  closed: '已关闭',
  cancelled: '已取消'
};

Page({
  data: {
    activeTab: 0,
    resources: [],
    cooperations: [],
    activities: [],
    mySignups: []
  },

  onLoad() {
    this.loadAll();
  },

  async loadAll() {
    try {
      const [resources, cooperations, activities, mySignups] = await Promise.all([
        callResource('myList'),
        callCooperation('myList'),
        callActivity('myList'),
        callActivity('mySignups')
      ]);
      const map = (arr) => arr.map(x => ({ ...x, statusText: STATUS_LABEL[x.status] || x.status, timeText: timeAgo(x.created_at) }));
      this.setData({
        resources: map(resources),
        cooperations: map(cooperations),
        activities: map(activities),
        mySignups: mySignups.map(x => ({
          ...x,
          title: x.activity ? x.activity.title : '',
          startText: x.activity ? timeAgo(x.activity.start_time) : ''
        }))
      });
    } catch (e) {
      console.error(e);
    }
  },

  onTab(e) {
    this.setData({ activeTab: e.detail.value });
  },

  onTabTap(e) {
    this.setData({ activeTab: parseInt(e.currentTarget.dataset.index) });
  }
});
