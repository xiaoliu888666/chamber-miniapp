# 部署与上线指引

## 一、前置条件

| 事项 | 说明 | 状态 |
| --- | --- | --- |
| 微信小程序账号 | **企业主体**（接微信支付必须企业主体） | 需确认 |
| 微信支付商户号 | 开通 JSAPI 支付，绑定小程序 AppID | 需确认 |
| CloudBase 环境 | 微信开发者工具 → 云开发 创建环境，获取环境 ID | 需确认 |
| 微信开发者工具 | 最新版（建议 Nightly 版支持 `wechatide` CLI） | 需安装 |

## 二、配置步骤

### 1. 填写环境 ID（已完成）
- `miniprogram/config.js` 已填入环境 ID。
- `admin-web/src/api.js` 已填入环境 ID。

### 2. 配置 AppID（已完成）
- `project.config.json` 已填入真实小程序 AppID。

### 3. 部署云函数
在微信开发者工具中，对 `cloudfunctions/` 下的每个函数目录右键 → **上传并部署（云端安装依赖）**。共 11 个：
`user / enterprise / resource / cooperation / activity / news / favorite / message / order / admin / init`

> 每个函数目录已包含 `auth.js`（共享鉴权模块）和 `package.json`（`wx-server-sdk` 依赖）。

### 3.5 导入种子数据（企业名录 + 公告）
部署完 `init` 云函数后，在开发者工具的云函数列表中找到 `init` 函数 → 右键 **「云端测试」**（或在小程序控制台调用），传入 `{"action":"importAll"}`，即可把 67 家企业名录和公告一次性导入数据库。

> `init` 函数支持幂等导入（已存在的企业自动跳过），可重复调用。

### 4. 创建数据库集合
在云开发控制台 → 数据库中创建以下 12 个集合：
`users / enterprises / resources / cooperations / cooperation_applications / activities / activity_signups / news / announcements / favorites / messages / orders`

### 5. 设置数据库权限
- 公开集合（`enterprises / resources / cooperations / activities / news / announcements`）：**所有用户可读**（前端直连读）。
- 私有集合（`users / favorites / messages / orders / cooperation_applications / activity_signups`）：**仅云函数可读写**（所有用户不可读写）。

### 6. 配置首个商会管理员
部署后，用小程序首次登录（自动在 `users` 集合建档），然后在云开发控制台把该用户的 `role` 字段手动改为 `chamber_admin`。

### 7. 配置微信支付（可选，付费活动才需要）
1. 在 CloudBase 控制台 → 集成中心，开通「微信支付」并配置商户号密钥。
2. 记录生成的支付函数名（默认可能不是 `wx-pay`），更新 `miniprogram/config.js` 中的 `payFunctionName` 和 `payOrderPath`。
3. 商户密钥只在集成中心配置，绝不写入代码或聊天。

### 8. Web 管理后台（可选）
```bash
cd admin-web
npm install
npm run dev        # 本地开发
npm run build      # 构建（产物部署到 CloudBase 静态托管）
```
- 商会管理员账号需先在 CloudBase 认证中开通邮箱登录，并创建账号。
- Web 后台登录后调用 `admin` 云函数，需该账号对应的用户在 `users` 集合中 `role === chamber_admin`。

### 9. 订阅消息（可选）
在微信公众平台申请订阅消息模板，关键节点：合作申请、审核结果、报名成功、活动提醒。

## 三、上线前自检清单

- [ ] 环境 ID 已填写（小程序 + Web 后台）
- [ ] AppID 已替换
- [ ] 10 个云函数已部署
- [ ] 12 个集合已创建，权限已设置
- [ ] 首个商会管理员已指定
- [ ] 微信支付商户号已配置（如需付费活动）
- [ ] 隐私协议、内容安全（msgSecCheck/imgSecCheck）已接入
- [ ] 真机预览通过

## 四、目录结构

```
chamber-miniapp/
├── miniprogram/            # 小程序端（26 个页面 + 自定义 tabBar）
├── cloudfunctions/         # 云函数（10 个，含共享 auth.js）
│   └── common/auth.js      # 共享鉴权模块（部署时已复制到各函数）
├── admin-web/              # Web 管理后台（React + Vite）
└── docs/                   # 文档（database.md / deploy.md）
```
