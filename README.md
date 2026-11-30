# GlobeConomy

**https://globeconomy.world** — Deep MVP: 3D-globe economic geography workbench for GDP, inflation, labor, trade, and price-level comparison.

**多语言（P0）：** `zh` + `en`（`/[locale]`）  
**后期：** 会员 Free / Pro / Team（见计费规格）  
**部署：** Cloudflare Workers（vinext）· **源码：** GitHub

## 文档

| 文档 | 内容 |
|------|------|
| [`docs/REQUIREMENTS.md`](./docs/REQUIREMENTS.md) | **总需求 v2.1（深度工作台）** |
| [`docs/UX-INTERACTION.md`](./docs/UX-INTERACTION.md) | Explore/Analyze 交互规格 |
| [`docs/research/`](./docs/research/) | 竞品 / 数据树 / 调研索引 |
| [`docs/I18N.md`](./docs/I18N.md) | 多语言架构 |
| [`docs/MEMBERSHIP.md`](./docs/MEMBERSHIP.md) | 会员与收费 |
| [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md) | Cloudflare + GitHub |
| [`docs/OPEN_API_INTEGRATION_REPORT.md`](./docs/OPEN_API_INTEGRATION_REPORT.md) | GitHub 开放 API 调研与整合 |

> 薄地球原型仅作技术验证。产品主目标是 **Deep MVP**：国家工作台、时间序列、ICP 价格结构、对比工作室、榜单与 Insights。深度轴：**时间 · 分解 · 口径 · 带走 · 情景**。

## 本地运行

```bash
npm install
npm run data:deep   # optional: refresh WDI deep pack
npm run dev
```

默认监听 `0.0.0.0:3456`。打开 `http://127.0.0.1:3456`（语言协商到 `/zh` 或 `/en`）。

**Live pulse (demo):** Explore 页底部的 ticker 与 toast 通过 Server-Sent Events（`GET /api/pulse`）推送 **模拟实时** 微跳动与“发布”事件，锚定在静态 `data/deep.json`（WDI 快照）最新序列值上的随机游走；**不是** Bloomberg/行情级 live feed。验证 SSE：`curl -N http://127.0.0.1:3456/api/pulse`。

## 路由

| 路径 | 说明 |
|------|------|
| `/[locale]` | Explore：地球色阶、年份播放、榜单、Insights、预览侧栏 |
| `/[locale]/c/[iso]` | Analyze：国家工作台 6 tabs |
| `/[locale]/compare?c=USA,CHN,JPN` | Compare Studio |

URL 状态：`?metric=&year=&compare=`

## Deep MVP + Delight

- Explore / Analyze 双模式；点选预览 → 打开工作台
- ≥8 个可着色指标；年份滑杆 + 播放（尊重 `prefers-reduced-motion`）
- 国家工作台：概览（分位）/ 时间序列 / 价格结构 / 劳动 / 外部 / 来源
- 价格分类为 **illustrative proxy**（非官方 ICP World=100），UI 明确标注
- Rankings Top/Bottom + ≥6 Insights 预设
- 对比工作室（Free 默认 3 国）+ 分享深链
- **⌘K** 命令面板；玻璃 HUD + KPI 动效条
- **Demo live pulse** SSE ticker（`/api/pulse`）+ 国家高亮
- **World Heartbeat** 模式；点品牌名 5 次解锁 **Constellation** 弧线彩蛋
- **Live Ops**：Frankfurter FX · USGS 地震 · Open-Meteo · BBC 新闻 · ISS（`/api/live`）
- **Markets（财经）**：各地区股市 / 汇市 / 债市收益率（`/api/markets` + SSE，含 sparkline）· 分区财经 RSS 与示意宏观日历（`/api/finance-news`）· 指挥中心「财经」页
- **沉浸多维**：常驻 ambient 大气层 + Cinema 增强；底部 Dimension Pulse（股指/汇/债/震/ISS）；选中国家自动对齐财经区域
- **Cinema 层**：地震/天气/ISS 地球点位 + NASA GIBS 卫星 + 城市摄像头舱
- **Living now**：生活水平雷达 + 首都天气/汇率/震区/新闻切片
- 数据：`data/deep.json`（WDI 2000–2025 序列，218 国）

刷新深数据：`npm run data:deep`（无需 API key）。请勿将任何 API key 写入仓库。

## Performance notes

- Live globe layers throttle React updates (≈1 Hz for ISS trail / quakes), Cinema embeds lazy-mount until the tab is visible, and `/api/live` + `/api/cinema/*` use short CDN `Cache-Control` with **8s** upstream `AbortSignal` timeouts so one slow feed cannot block the bundle.

## 生产部署（摘要）

- **GitHub：** https://github.com/lawrencezcl/globeconomy  
- **Workers：** https://globeconomy.lawrencezcl.workers.dev  
- **自定义域：** `globeconomy.world`（需把 zone 挂到同一 Cloudflare 账号后再绑 Workers 自定义域）

本地一键部署：

```bash
npm run build:vinext
npm run deploy:vinext
```

细节见 [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md)。
