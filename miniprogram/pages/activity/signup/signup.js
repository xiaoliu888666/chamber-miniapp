const db = wx.cloud.database();
const config = require('../../../config');
const { callActivity, callOrder } = require('../../../utils/api');
const { toast, showLoading, hideLoading } = require('../../../utils/util');

Page({
  data: {
    id: '',
    act: null,
    feeText: '',
    formData: {
      name: '',
      phone: '',
      company: ''
    }
  },

  onLoad(options) {
    this.setData({ id: options.id });
    this.loadActivity();
  },

  async loadActivity() {
    const r = await db.collection('activities').doc(this.data.id).get().catch(() => null);
    if (!r || !r.data) {
      toast('活动不存在');
      return;
    }
    this.setData({
      act: r.data,
      feeText: r.data.fee > 0 ? `¥${(r.data.fee / 100).toFixed(2)}` : '免费'
    });
  },

  onField(e) {
    this.setData({ [`formData.${e.currentTarget.dataset.field}`]: e.detail.value });
  },

  async onSubmit() {
    const fd = this.data.formData;
    if (!fd.name) return toast('请填写姓名');
    if (!fd.phone) return toast('请填写电话');

    showLoading('报名中');
    try {
      const res = await callActivity('signup', {
        activity_id: this.data.id,
        form_data: fd
      });
      hideLoading();

      if (res.need_pay) {
        // 付费活动：创建订单并支付
        await this.pay(res);
      } else {
        wx.showModal({
          title: '报名成功',
          content: '您已成功报名，活动开始前将通过消息提醒您。',
          showCancel: false,
          success: () => wx.navigateBack()
        });
      }
    } catch (e) {
      hideLoading();
      toast(e.message || '报名失败');
    }
  },

  async pay(signupRes) {
    showLoading('发起支付');
    try {
      // 1. 创建订单（云函数落库，返回唯一订单号）
      const order = await callOrder('create', {
        type: 'activity',
        related_id: this.data.id,
        signup_id: signupRes.signup_id,
        amount: this.data.act.fee,
        description: this.data.act.title
      });
      // 2. 调用集成中心支付函数下单，获取 wx.requestPayment 参数
      const payResult = await wx.cloud.callHTTPFunction({
        name: config.payFunctionName,
        path: config.payOrderPath,
        data: {
          out_trade_no: order.order_no,
          description: order.description,
          amount: { total: order.amount, currency: 'CNY' }
        }
      });
      const payment = payResult.data && (payResult.data.data || payResult.data);
      if (!payment) throw new Error('缺少支付参数');
      hideLoading();

      // 3. 拉起微信支付
      wx.requestPayment({
        timeStamp: payment.timeStamp,
        nonceStr: payment.nonceStr,
        package: payment.package,
        signType: payment.signType || 'RSA',
        paySign: payment.paySign,
        success: async () => {
          // 4. 支付成功，确认订单并同步业务状态（幂等）
          await callOrder('confirmPaid', { order_no: order.order_no });
          wx.showModal({
            title: '支付成功',
            content: '报名成功！',
            showCancel: false,
            success: () => wx.navigateBack()
          });
        },
        fail: (err) => {
          if (err.errMsg && err.errMsg.includes('cancel')) {
            toast('已取消支付');
          } else {
            toast('支付失败，请重试');
          }
        }
      });
    } catch (e) {
      hideLoading();
      toast(e.message || '发起支付失败');
    }
  }
});
