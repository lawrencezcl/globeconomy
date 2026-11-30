# GlobeConomy / EarthCost — 会员与收费功能规格

> 版本：v1.0 · 日期：2026-11-30（Asia/Shanghai）  
> 状态：产品规格草案，供负责人决策  
> 来源：[会员收费方案调研](bc-82f2187e-1849-5747-83c3-f562cc44be11)  
> 依据：`docs/REQUIREMENTS.md`  
> 原则：**地球探索永远免费；付费买深度、工具与商业数据，不买「能不能转地球」**

---

## 0. 商业化总则

| 原则 | 说明 |
|------|------|
| **探索免费** | 三维地球、点选国家、核心宏观指标、基础对比必须对访客开放，否则产品差异化（地球优先）被付费墙摧毁 |
| **数据成本驱动分层** | 开放数据（WDI / IMF / ICP）支撑免费层；高成本商业数据（Numbeo 等城市 COL）与高边际成本能力（导出批量、API）进付费 |
| **信任先于变现** | 口径教育、数据出处、空态诚实——这些永远免费，否则付费后更易被质疑 |
| **双通道账号** | Cursor 私有/团队 App → Cursor identity；独立公网产品 → 自有账号 + 支付 |
| **许可边界清晰** | 「会员可看」≠「可导出/可 API」；Numbeo 等再分发条款单独约束导出与 API |

---

## 1. 免费 vs 会员价值分层

### 1.1 永远免费（Free Forever）

这些能力构成「地球选国」品牌承诺与获客漏斗，**不得**因转化压力缩进付费墙。

| 能力 | 理由 |
|------|------|
| 三维地球浏览、旋转、缩放、fly-to | 核心差异化；付费墙会直接杀死激活指标 |
| 国家搜索 / 列表 / 键盘可达路径 | 无障碍与小国可达性；合规与体验底线 |
| 国家详情卡：GDP、人均 GDP、增速、通胀、人口、ICP 价格水平（最新期） | 数据源免费开放；这是「宏观可信」的门面 |
| Choropleth 基础 4 指标切换 + 图例 | 地理叙事完整性 |
| 最多 **2 国** 基础对比 | 够用体验；深度对比进 Pro |
| 深链接分享（国家 + 指标 + 对比集合） | 病毒传播与 SEO |
| 数据出处、方法论页、CPI vs 价格水平教育气泡 | 信任资产；付费不可削弱 |
| 基础中/英 UI 切换 | 用户硬需求；语言不是付费点 |
| 政治边界/数据缺失免责声明 | 合规 |

### 1.2 软付费墙（Freemium Soft Gate）

免费可用但有额度/深度限制；升级解锁完整能力。**不阻断探索主路径**。

| 能力 | Free 限制 | Pro/Team |
|------|-----------|----------|
| 多国对比 | 2 国 | Pro 4 国；Team 可配置更高 |
| 历史序列 / sparklines | 近 5 年或仅预览 | 完整 10–20 年 + 下载 |
| 年份播放（choropleth scrub） | 试用 1–2 次/日 或仅演示年份 | 无限 |
| 收藏国家 / 对比集 | 本地临时（清缓存丢失）或 3 个 | 云同步无限 |
| 导出 CSV / PNG | 水印 + 日限 1–2 次 | 无水印 + 更高配额 |
| 区域/收入组筛选 | 基础大洲 | 完整收入组 + 自定义集合 |
| 广告（若独立站开启） | 可有克制非侵入广告 | 去广告 |

### 1.3 硬付费墙（Paid Only）— 与数据成本对齐

| 能力 | 进入付费原因 |
|------|----------------|
| **城市级 COL**（Numbeo 等）：COL Index、租金、餐饮、杂货、本地购买力 | API ≈ $260–$1,250/月 + 再分发限制；边际成本高 |
| 生活成本粗算器 / 家庭篮子估算（若基于付费城市数据） | 依赖城市 COL |
| **高级宏观包**：IMF 预测完整表、多口径 GDP 切换矩阵、ICP 细分类价格水平 | 差异化深度；仍可用开放数据但加工成本高 |
| **API 访问** | 带宽、缓存、合规审计、滥用防护成本 |
| 团队共享工作区、席位管理、SSO（远期） | B2B 价值 |
| 优先数据刷新 / SLA 缓存 | 运营成本 |

### 1.4 分层逻辑图（成本 × 差异化）

```
数据成本低 + 探索差异化高 → 永远免费（地球 + 官方宏观）
数据成本低 + 深度工具型 → 软墙（历史、导出、收藏）
数据成本高 / 许可严 → 硬墙（城市 COL、API、再分发）
信任与口径教育 → 永远免费
```

---

## 2. 建议套餐对照与价位

### 2.1 功能对照表

| 功能 | Free | Pro | Team |
|------|:----:|:---:|:----:|
| 地球浏览 + 搜索选国 | ✓ | ✓ | ✓ |
| 国家核心宏观 + ICP 价格水平 | ✓ | ✓ | ✓ |
| 基础 choropleth（4 指标） | ✓ | ✓ | ✓ |
| 对比国家数 | 2 | 4 | 8（可配置） |
| 历史序列完整长度 | 5 年预览 | 全长 | 全长 |
| 年份播放 | 日限试用 | ✓ | ✓ |
| 云端收藏国家/对比集 | — / 本地 3 | ✓ 无限 | 共享收藏夹 |
| CSV / PNG 导出 | 水印 + 日限 | ✓ 高配额 | ✓ 更高 + 批量 |
| 城市 COL（授权后） | — | ✓（个人配额） | ✓（组织配额） |
| 高级指标包 | — | ✓ | ✓ |
| 去广告 | — | ✓ | ✓ |
| API | — | 低配额（可选） | 标准/高配额 |
| 席位 | 1 | 1 | 3 起，可加购 |
| 发票 / 统一账单 | — | 个人发票 | 公司发票 + 管理后台 |
| 优先支持 | 社区 | 邮件 | 优先 + 专属渠道（远期） |

### 2.2 建议价位区间（USD / CNY）

> 定位：消费级探索工具 + 轻专业，**低于** Trading Economics / Mercer，**高于**「纯捐助」心理价。  
> 城市 COL 上线前可用偏低价；接入 Numbeo 后建议上调 Pro 或拆「COL 插件」。

| 套餐 | 月付（USD） | 年付（USD） | 月付（CNY） | 年付（CNY） | 计费说明 |
|------|-------------|-------------|-------------|-------------|----------|
| **Free** | $0 | $0 | ¥0 | ¥0 | — |
| **Pro** | **$6–9** /月 | **$48–72** /年（约 2 月免费） | **¥45–68** /月 | **¥348–528** /年 | 个人订阅 |
| **Team** | **$12–18** /席位/月 | **$120–180** /席位/年 | **¥88–128** /席位/月 | **¥880–1,280** /席位/年 | 最少 3 席；年付约 17% off |

**推荐默认标价（上线锚点）**

| 套餐 | 月付 | 年付 | 备注 |
|------|------|------|------|
| Pro | $7.99 ≈ ¥58 | $69/年 ≈ ¥499 | 年付主推 |
| Team | $14.99/席位/月 ≈ ¥108 | $149/席位/年 ≈ ¥1,080 | 含 3 席起；API 基础配额 |

**可选加购（M3+）**

| 加购项 | 建议价 | 说明 |
|--------|--------|------|
| 城市 COL 包（Pro） | +$3–5/月 或含入 Pro 涨价 | 覆盖 Numbeo 成本分摊 |
| API 超量包 | $0.001–0.01 / 次 或固定 $20–50/月 | 按调用阶梯 |
| 额外 Team 席位 | 同席位单价 | — |

### 2.3 计费周期与策略

| 项 | 建议 |
|----|------|
| 周期 | 月付 + 年付；**默认展示年付**（总价 + 折合月价） |
| 试用 | Pro **7 或 14 天**全功能试用（需账号）；或「城市 COL 试用 5 城」更省成本 |
| 优惠 | 年付 ≈ 省 2 个月；学生认证远期可考虑（防滥用） |
| 涨价 | 城市 COL 上线时提前 30 天通知存量；grandfather 旧价 1 个续费周期（可选） |
| Cursor App | 若仅团队内用：可用「席位映射 Cursor 身份」+ 组织统一付费；公网再开 Stripe |

---

## 3. 会员功能清单与优先级

| ID | 功能 | 描述 | 所属层级 | 优先级 | 依赖 |
|----|------|------|----------|--------|------|
| M-01 | **账号体系** | Cursor identity 或自有 OAuth/邮箱 | Free 可登录 | **P0**（M2） | 部署形态决策 |
| M-02 | **收藏国家** | 云端收藏、快速跳转、收藏夹分组 | Pro+ | **P0** | M-01 |
| M-03 | **收藏对比集** | 保存「JP+DE+SG」对比配置 | Pro+ | **P1** | M-02 |
| M-04 | **对比历史** | 最近对比记录、一键重开 | Pro+；Free 仅 session | **P1** | M-01 |
| M-05 | **历史序列完整版** | 10–20 年图表、多指标叠加 | Pro+ | **P0**（M2/M3） | ETL 历史包 |
| M-06 | **导出 CSV** | 当前卡/对比表导出；署名页脚 | Pro+；Free 限次水印 | **P1** | 许可检查 |
| M-07 | **导出 PNG/分享卡** | 无水印截图、品牌角标可选 | Pro+ | **P1** | — |
| M-08 | **城市 COL** | 城市钉、篮子拆分、相对基准城 | Pro/Team | **P0**（M3 商业化关键） | 授权数据 + 预算 |
| M-09 | **高级指标** | ICP 分类、IMF 预测、多口径 GDP | Pro+ | **P1** | 数据处理 |
| M-10 | **API 配额** | 只读 REST；按日/月配额 | Team 主推；Pro 可选 | **P2**（M4） | Key、限流、ToS |
| M-11 | **去广告** | 独立站广告位关闭 | Pro+ | **P2** | 是否上广告 |
| M-12 | **Team 工作区** | 共享收藏、角色（Admin/Member） | Team | **P2**（M4） | 组织模型 |
| M-13 | **用量仪表盘** | 导出次数、API 调用、COL 查询 | Pro/Team | **P2** | 计量 |
| M-14 | **订阅管理页** | 升级/降级/取消/发票 | 付费用户 | **P0**（M3） | 支付集成 |

---

## 4. 支付与订阅技术选项

### 4.1 按产品形态选型

| 形态 | 账号 | 支付建议 | 备注 |
|------|------|----------|------|
| **Cursor 私有/团队 App** | Cursor identity（`apps-identity`） | 早期可「组织统一开通权益」手动/后台；成熟后 Stripe Customer Portal 绑 Cursor user id | **不要自建登录页** |
| **独立公网（国际）** | Email magic link / OAuth（Google/GitHub/Apple） | **Stripe Billing**（订阅首选）或 **Lemon Squeezy**（Merchant of Record，税负更省心） | LS 适合早期、跨多国增值税 |
| **独立公网（中国大陆用户为主）** | 手机号/微信/邮箱 | 微信原生 / 支付宝（需商户资质）+ 国际用户仍走 Stripe/LS | 双支付栈；合规与主体要求高 |

### 4.2 推荐默认路径

1. **国际独立站 MVP 付费**：Lemon Squeezy（或 Stripe Tax）→ 快速合规收税  
2. **规模化后**：Stripe Billing + Customer Portal + Stripe Tax  
3. **国内**：在有主体与资质后再接微信/支付宝；未就绪前用国际卡支付 + CNY 标价展示  

### 4.3 Webhook 与订阅状态机

| 事件 | 动作 |
|------|------|
| `checkout.session.completed` / `order_created` | 创建/绑定 `subscription`，写入权益 |
| `invoice.paid` / `subscription_payment_success` | `status=active`，延长 `current_period_end` |
| `invoice.payment_failed` | `status=past_due`；宽限 N 天仍可读会员内容（建议 3 天） |
| `customer.subscription.updated` | 改套餐、席位、取消期末 |
| `customer.subscription.deleted` | `status=canceled`；降级 Free |
| `refund` | 回收权益；记审计日志 |

**服务端校验（每次敏感请求）**

```
Request → Auth (user_id)
       → Load entitlements(user_id | org_id)
       → Check feature flag + quota
       → Allow / 402 Payment Required / 429 Quota
```

禁止仅靠前端「是否会员」布尔值。

### 4.4 权益校验数据模型草稿

```text
User {
  id, email?, cursor_user_id?, locale, created_at
}

Organization {  // Team；个人可为 personal org
  id, name, plan_id, billing_email, seat_limit
}

OrgMember {
  org_id, user_id, role: admin|member
}

Plan {
  id: free|pro|team,
  features: jsonb,  // { compare_limit: 4, history_years: 20, col_access: true, api_daily: 0 }
  quotas: jsonb     // { export_daily: 50, col_queries_monthly: 500, api_monthly: 10000 }
}

Subscription {
  id, org_id,
  provider: stripe|lemon|wechat|manual,
  provider_customer_id, provider_subscription_id,
  status: trialing|active|past_due|canceled|expired,
  plan_id, current_period_start, current_period_end,
  cancel_at_period_end: bool
}

EntitlementCache {
  org_id, features, quotas, refreshed_at
}

UsageCounter {
  org_id, metric: export|col_query|api_call,
  period_ymd_or_ym, count
}

FavoriteCountry {
  user_id, iso3, list_id?, created_at
}

SavedCompare {
  user_id | org_id, country_isos[], indicator_ids[], title, created_at
}

ApiKey {
  id, org_id, hashed_key, name, scopes[], rate_limit, created_at, revoked_at?
}

AuditLog {
  actor_id, action, meta, created_at
}
```

**功能门控示例**

| Feature key | Free | Pro | Team |
|-------------|------|-----|------|
| `compare_limit` | 2 | 4 | 8 |
| `history_years` | 5 | 20 | 20 |
| `favorites_cloud` | false | true | true |
| `export_csv` | limited | true | true |
| `city_col` | false | true | true |
| `api_access` | false | optional | true |
| `ads_free` | false | true | true |

---

## 5. 与多语言的交叉

| 表面 | 要求 |
|------|------|
| **结账页** | 套餐名、权益子弹、价格、试用条款、续费声明使用当前 UI 语言 |
| **定价页** | 中/英完整对等；数字用 `Intl`；避免机翻套餐名 |
| **发票 / 收据** | 字段标签本地化；商户法定信息可固定注册地语言 |
| **邮件** | 按 `User.locale` 发模板；关键法律句可双语 |
| **会员中心** | 与产品 UI 同一套 i18n key |
| **货币策略** | 结算货币跟支付商（多为 USD）；界面可同时显示约合 CNY |
| **税务文案** | 「含税/另计增值税」按销售地规则切换 |

**i18n key 域建议**：`pricing.*`、`checkout.*`、`billing.*`、`mail.billing.*`、`entitlement.*`

---

## 6. 合规要点

### 6.1 退款

| 项 | 建议 |
|----|------|
| 政策 | 年付：**14 天内**未大量使用可全额退；月付：一般不退已用周期 |
| 城市 COL | 试用期内主要使用 COL 可按已消费部分处理——结账前展示 |
| 执行 | 支付商退款 API；Webhook 回收权益；邮件确认 |

### 6.2 数据许可：可看 vs 导出/API

| 数据 | 会员可看 | 导出 CSV/PNG | 对外 API |
|------|----------|--------------|----------|
| WDI / ICP / IMF（遵循署名） | ✓ Free+ | ✓ 通常可（署名） | 谨慎透传 |
| Natural Earth | ✓ | ✓ | ✓ Public Domain |
| **Numbeo 等商业 COL** | ✓ 授权范围内 UI | **默认禁止或需额外许可** | **默认禁止** |

**产品规则：** 城市 COL 以屏幕渲染 + 会话缓存为主；导出默认排除商业 COL 原始字段；API 分 `open_macro` 与 `restricted_col` 命名空间。

---

## 7. 分阶段上线

| 阶段 | 目标 | 会员/收费相关交付 | 明确不做 |
|------|------|-------------------|----------|
| **M1 无付费** | 地球宏观浏览器上线 | 无账号；全站免费；定价页可放「即将推出 Pro」 | 支付、COL、导出墙 |
| **M2 账号/收藏** | 留存与身份 | Cursor identity 或自有登录；收藏；对比历史；用量埋点 | 强制付费；不关地球功能 |
| **M3 订阅付费** | 首次收入 | Stripe/LS；Free/Pro；软墙；订阅管理；中英结账邮件；可选城市 COL | Team 复杂权限；公开 API |
| **M4 团队/API** | B2B 与平台 | Team 席位、共享收藏、ApiKey、配额、合同型 COL/API | 不为 API 放松 Numbeo 再分发 |

---

## 8. 成功指标与反模式

### 8.1 成功指标

| 类别 | 指标 | 健康方向 |
|------|------|----------|
| 漏斗 | 访客→首次选国；选国→对比；对比→注册 | 注册不挡选国 |
| 留存 | D1/D7；收藏用户周活 | 收藏用户留存显著高于访客 |
| 转化 | 注册→试用；试用→Pro | 年付占比 > 40% 为佳 |
| 收入 | MRR、ARPU、按功能触发的升级率 | COL 收入需可测 |
| 体验 | 付费墙曝光后仍完成选国的比率 | 墙后探索完成率不显著下降 |
| 成本 | COL API 成本 / COL 相关收入 | 需覆盖许可+调用 |

### 8.2 反模式（禁止）

- 地球旋转或点选前弹登录/付费  
- 核心 GDP/通胀/ICP 最新值进付费墙  
- 口径教育/数据出处仅会员可见  
- Free 对比不可用（0 国）  
- 未授权把 Numbeo 做成可下载数据库  
- 仅靠前端布尔值「解锁会员」  

---

## 9. 开放决策清单（产品负责人）

1. **部署与账号**：Cursor App Identity，还是独立公网自有账号？是否两套并行？  
2. **首次收费时机**：M2 只做账号，还是 M2 末尾直接试支付？  
3. **Pro 锚定价**：采纳 $7.99/月（$69/年）还是走低价/高价？  
4. **城市 COL**：M3 必上 Numbeo，还是永久官方 ICP？COL 含在 Pro 还是独立加购？  
5. **支付商**：Lemon Squeezy（MoR）还是 Stripe？国内微信/支付宝是否进路线图？  
6. **货币展示**：仅 USD 结算，还是界面双显 CNY？  
7. **试用模型**：14 天全功能 vs 城市 COL 限次试用？  
8. **Free 广告**：独立站是否上非侵入广告？  
9. **导出边界**：Pro 导出是否永远排除商业 COL 原始字段？  
10. **API**：M4 是否对外开放，还是仅 Team 合同客户？  
11. **Team 最小席位**：3 席是否合适？  
12. **grandfather**：涨价时旧用户是否锁价 1 个续费周期？  
13. **学生优惠**：是否做？  
14. **语言与结账**：MVP 付费是否必须中英发票/邮件齐全？  
15. **北极星指标**：更看重探索激活还是 MRR？  

---

## 附录 A — 一句话定价叙事

> **免费转地球、看懂各国宏观与官方价格水平；Pro 解锁深度历史、多国对比与收藏；城市生活成本与 API 在授权与合规前提下对 Pro/Team 开放。**

## 附录 B — 与需求文档的映射

| 需求文档 | 本规格 |
|----------|--------|
| MVP 不含账号、城市 COL | M1 对齐；账号→M2；COL/付费→M3 |
| Numbeo 成本与再分发风险 | §1 硬墙、§6 可看 vs 导出/API |
| 必须多语言 | §5 结账/发票/邮件本地化 |
| F-14 导出、F-16 城市、F-19/F-21–23 | §3 功能清单优先级 |
