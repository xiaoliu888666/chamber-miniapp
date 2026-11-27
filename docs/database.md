# 数据库设计与安全规则

> 约定：`_openid` 由云函数/系统自动注入，业务代码不手动写入。
> 时间字段统一用毫秒时间戳（`Date.now()`），金额统一用「分」。

## 集合清单（12 个）

### users（用户）
| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `_openid` | string | 系统注入，唯一 |
| `nickname` | string | 昵称 |
| `avatar` | string | 头像 URL |
| `phone` | string | 手机号 |
| `role` | string | member / enterprise_admin / chamber_admin |
| `enterprise_id` | string | 所属企业 doc id |
| `status` | string | active / disabled |
| `created_at` / `updated_at` | number | 时间戳 |

### enterprises（企业）
| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `name` | string | 企业名称 |
| `logo` | string | logo URL |
| `intro` | string | 企业简介 |
| `main_business` | string | 主营业务 |
| `industry` | string | 行业 |
| `region` | string | 地区 |
| `tags` | array | 标签 |
| `contact` | object | { name, phone, wechat, address } 受保护 |
| `offer_resources` | array | 可提供资源摘要（冗余） |
| `need_resources` | array | 所需资源摘要（冗余） |
| `admin_openid` | string | 企业管理员 openid |
| `member_openids` | array | 成员 openid 列表 |
| `status` | string | pending / approved / rejected |
| `view_count` | number | 浏览量 |
| `created_at` / `updated_at` | number | 时间戳 |

### resources（资源）
| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `title` | string | 标题 |
| `desc` | string | 描述 |
| `direction` | string | offer（我能提供）/ need（我需要） |
| `type` | string | 产品/客户/渠道/供应链/人脉/场地/专业服务 |
| `tags` | array | 标签 |
| `enterprise_id` / `enterprise_name` / `enterprise_logo` | string | 冗余展示 |
| `contact_hidden` | bool | 联系方式是否隐藏 |
| `status` | string | pending / approved / rejected / offline |
| `view_count` / `fav_count` | number | 浏览/收藏 |
| `created_at` | number | 时间戳 |
| `audit_by` / `audit_at` | string/number | 审核信息 |

### cooperations（合作机会）
| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `title` / `desc` | string | 标题/描述 |
| `category` | string | 采购/供应链/渠道/招商/招聘/投融资 |
| `amount` | string | 金额/预算（文本） |
| `tags` | array | 标签 |
| `deadline` | number | 截止时间戳 |
| `enterprise_id` / `enterprise_name` / `enterprise_logo` | string | 冗余 |
| `status` | string | pending / approved / rejected / closed |
| `applicant_count` | number | 申请数 |
| `view_count` / `fav_count` | number | 浏览/收藏 |
| `created_at` | number | 时间戳 |

### cooperation_applications（合作申请）
| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `cooperation_id` | string | 合作机会 id |
| `applicant_openid` | string | 申请人 openid |
| `applicant_enterprise_id` | string | 申请人企业 |
| `message` | string | 意向说明 |
| `status` | string | pending / accepted / rejected |
| `created_at` / `handled_at` | number | 时间戳 |

### activities（活动）
| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `title` / `desc` | string | 标题/描述 |
| `cover` | string | 封面 |
| `start_time` / `end_time` | number | 起止时间戳 |
| `location` | string | 地点 |
| `capacity` | number | 名额（0=不限） |
| `fee` | number | 费用（分） |
| `is_paid` | bool | 是否付费 |
| `signup_fields` | array | 自定义报名字段 [{label, required}] |
| `publisher_openid` / `enterprise_id` | string | 发布者 |
| `status` | string | pending / approved / rejected / cancelled |
| `signup_count` / `view_count` | number | 报名数/浏览 |
| `created_at` | number | 时间戳 |

### activity_signups（报名/接龙）
| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `activity_id` | string | 活动 id |
| `user_openid` | string | 报名人 openid |
| `enterprise_id` | string | 报名人企业 |
| `form_data` | object | 接龙字段值 |
| `order_id` | string | 付费订单 id |
| `status` | string | pending / paid / confirmed / cancelled |
| `checkin` | object | { checked, time, way } |
| `created_at` | number | 时间戳 |

### news（资讯）
| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `title` / `content` | string | 标题/正文 |
| `cover` | string | 封面 |
| `category` | string | 商会新闻/政策/行业资讯/企业动态 |
| `publisher_openid` / `publisher_role` | string | 发布者 |
| `status` | string | pending / approved / rejected |
| `view_count` / `fav_count` | number | 浏览/收藏 |
| `created_at` | number | 时间戳 |

### announcements（公告）
| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `title` / `content` | string | 标题/内容 |
| `is_top` | bool | 是否置顶 |
| `publisher_openid` | string | 发布者 |
| `status` | string | published / offline |
| `created_at` | number | 时间戳 |

### favorites（收藏）
| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `user_openid` | string | 收藏人 |
| `target_type` | string | enterprise/resource/cooperation/activity/news |
| `target_id` | string | 目标 id |
| `created_at` | number | 时间戳 |

### messages（站内消息）
| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `receiver_openid` | string | 接收人 |
| `type` | string | 申请/审核/活动/系统 |
| `title` / `content` | string | 标题/内容 |
| `link` | object | { type, id } |
| `is_read` | bool | 是否已读 |
| `created_at` | number | 时间戳 |

### orders（订单）
| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `order_no` | string | 唯一订单号 |
| `type` | string | activity / membership |
| `user_openid` | string | 下单人 |
| `related_id` | string | 关联对象（活动 id） |
| `amount` | number | 金额（分） |
| `status` | string | pending / paid / refunded / closed |
| `paid_at` | number | 支付时间 |
| `pay_transaction_id` | string | 微信交易号 |

---

## 安全规则

- **前端直连数据库**：仅「读」，且只暴露公开已审核内容。所有写操作走云函数。
- 公开集合（enterprises/resources/cooperations/activities/news/announcements）设为「所有用户可读」，但联系方式字段通过云函数 `field` 排除（前端查询不含 contact）。
- 私有集合（users/favorites/messages/orders/cooperation_applications/activity_signups）禁止前端直连，仅云函数访问。
- 云函数内通过 `_openid` + `role` 做权限校验，管理操作额外校验 `chamber_admin`。

> 实际部署时，建议在 CloudBase 控制台将私有集合权限设为「仅创建者可读写」或「所有用户不可读写（仅云函数）」，公开集合设为「所有用户可读」。
