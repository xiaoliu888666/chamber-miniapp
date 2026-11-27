const { callAdmin } = require('../../../utils/api');
const { toast, timeAgo } = require('../../../utils/util');

const TYPES = [
  { key: 'enterprise', label: '企业入驻' },
  { key: 'resource', label: '资源' },
  { key: 'cooperation', label: '合作机会' },
  { key: 'activity', label: '活动' },
  { key: 'news', label: '资讯' }
];

const TYPE_LABEL = { enterprise: '企业', resource: '资源', cooperation: '合作', activity: '活动', news: '资讯' };

Page({
  data: {
    types: TYPES,
    activeType: 'enterprise',
    list: [],
    loading: false
  },

  onLoad() {
    this.loadList();
  },

  onTypeChange(e) {
    this.setData({ activeType: e.detail.value });
    this.loadList();
  },

  onTypeTap(e) {
    this.setData({ activeType: e.currentTarget.dataset.key });
    this.loadList();
  },

  async loadList() {
    this.setData({ loading: true });
    try {
      const list = await callAdmin('pendingList', { type: this.data.activeType });
      this.setData({
        list: list.map(x => ({
          ...x,
          title: x.title || x.name,
          timeText: timeAgo(x.created_at),
          typeLabel: TYPE_LABEL[this.data.activeType]
        })),
        loading: false
      });
    } catch (e) {
      console.error(e);
      this.setData({ loading: false });
    }
  },

  async onApprove(e) {
    const { id } = e.currentTarget.dataset;
    await this.doAudit(id, 'approved');
  },

  async onReject(e) {
    const { id } = e.currentTarget.dataset;
    const r = await new Promise((resolve) => {
      wx.showModal({
        title: '驳回',
        editable: true,
        placeholderText: '请输入驳回原因（选填）',
        success: (res) => resolve(res.confirm ? res.content : null),
        fail: () => resolve(null)
      });
    });
    if (r === null) return;
    await this.doAudit(id, 'rejected', r);
  },

  async doAudit(id, status, reason) {
    try {
      await callAdmin('audit', { type: this.data.activeType, id, status, reason });
      toast(status === 'approved' ? '已通过' : '已驳回', 'success');
      this.loadList();
    } catch (e) {
      toast(e.message || '操作失败');
    }
  }
});
