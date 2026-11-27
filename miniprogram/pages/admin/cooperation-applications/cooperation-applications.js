const { callCooperation } = require('../../../utils/api');
const { toast, timeAgo } = require('../../../utils/util');

const STATUS_TEXT = { pending: '待处理', accepted: '已通过', rejected: '已拒绝' };

Page({
  data: {
    activeTab: 'pending',
    list: [],
    loading: false
  },

  onLoad() {
    this.loadList();
  },

  onTab(e) {
    this.setData({ activeTab: e.detail.value });
    this.loadList();
  },

  onTabTap(e) {
    this.setData({ activeTab: e.currentTarget.dataset.key });
    this.loadList();
  },

  async loadList() {
    this.setData({ loading: true });
    try {
      const status = this.data.activeTab === 'all' ? undefined : this.data.activeTab;
      const list = await callCooperation('applications', { status });
      this.setData({
        list: list.map(x => ({ ...x, statusText: STATUS_TEXT[x.status], timeText: timeAgo(x.created_at) })),
        loading: false
      });
    } catch (e) {
      console.error(e);
      toast(e.message || '加载失败');
      this.setData({ loading: false });
    }
  },

  async onAccept(e) {
    await this.handle(e, 'accepted');
  },

  async onReject(e) {
    await this.handle(e, 'rejected');
  },

  async handle(e, status) {
    const { id } = e.currentTarget.dataset;
    try {
      await callCooperation('handle', { id, status });
      toast(status === 'accepted' ? '已通过' : '已拒绝', 'success');
      this.loadList();
    } catch (err) {
      toast(err.message || '操作失败');
    }
  }
});
