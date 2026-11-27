// 全局配置中心
const ENV_ID = 'cloud1-d3go6dwqi80ab00d0';

// 微信支付：CloudBase 集成中心生成的支付 HTTP 云函数（实际名称以控制台为准）
const PAY_FUNCTION_NAME = 'wx-pay';
const PAY_ORDER_PATH = '/wx-pay/wxpay_order';

module.exports = {
  env: ENV_ID,
  version: '1.0.0',
  payFunctionName: PAY_FUNCTION_NAME,
  payOrderPath: PAY_ORDER_PATH,

  // 业务字典
  resourceTypes: ['产品', '客户', '渠道', '供应链', '人脉', '场地', '专业服务'],
  cooperationCategories: ['采购', '供应链', '渠道', '招商', '招聘', '投融资'],
  newsCategories: ['商会新闻', '政策', '行业资讯', '企业动态'],
  industries: [
    '制造业', '建筑业', '信息技术', '金融', '商贸零售', '物流', '餐饮',
    '文化传媒', '教育培训', '医疗健康', '农业', '专业服务', '其他'
  ],

  // 角色
  roles: {
    member: '普通会员',
    enterprise_admin: '企业管理员',
    chamber_admin: '商会管理员'
  },

  // 置顶企业（首页推荐和企业列表排在最前面）
  featuredEnterprises: [
    '苏州大卫木业有限公司',
    '宁波希禾儿童用品有限公司',
    '无锡三石电子有限公司',
    '上海维度化工科技有限公司',
    '上海申飞旅行社有限公司'
  ]
};
