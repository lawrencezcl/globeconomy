# GlobeConomy

**https://globeconomy.world** — 以可交互三维地球为入口，查询并比较各国/地区的 GDP、CPI/通胀与生活成本（官方价格水平）数据。

**多语言（P0）：** `zh` + `en`（`/[locale]`）  
**后期：** 会员 Free / Pro / Team（见计费规格）  
**部署：** Cloudflare Workers（vinext）· **源码：** GitHub

## 文档

| 文档 | 内容 |
|------|------|
| [`docs/REQUIREMENTS.md`](./docs/REQUIREMENTS.md) | **总需求 v2.1（深度工作台 + 调研挂接）** |
| [`docs/UX-INTERACTION.md`](./docs/UX-INTERACTION.md) | Explore/Analyze 交互规格 |
| [`docs/research/`](./docs/research/) | 竞品 / 数据树 / 调研索引 |
| [`docs/I18N.md`](./docs/I18N.md) | 多语言架构 |
| [`docs/MEMBERSHIP.md`](./docs/MEMBERSHIP.md) | 会员与收费 |
| [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md) | Cloudflare + GitHub |

> 薄地球原型仅作技术验证。产品主目标是 **Deep MVP**：国家工作台、时间序列、ICP 价格结构、对比工作室、榜单与 Insights。竞品结论：深度 = **时间 · 分解 · 口径 · 带走 · 情景**。

## 本地运行

```bash
npm install
npm run dev
```

默认监听 `0.0.0.0:3456`。打开 `http://127.0.0.1:3456`（会按语言协商跳到 `/zh` 或 `/en`）。

生产预览：

```bash
npm run build
npm start
```

## 生产部署（摘要）

1. 将仓库放到 **GitHub**（Create repo / 新建远程后 push）  
2. `npx vinext check` → `npx vinext init`（Cloudflare Workers）  
3. 用 **Workers Builds** 连接该 GitHub 仓库，或 `npx @vinext/cloudflare deploy`  

细节见 [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md)。

## 当前能力（MVP 切片）

- next-intl 双语路由与语言切换（`GlobeConomy` / `globeconomy.world` 品牌文案）
- react-globe.gl 地球点选 + 搜索 + 国家详情面板
- Choropleth（人均 GDP / 价格水平 / GDP 总量 / CPI）与图例切换
- 最多 3 国对比（Free 额度，`lib/entitlements.ts` → `entitlements.compare`）
- 国家指标优先读 `data/economy.json`（WDI 快照），缺失时回退 mock
- 会员门控占位（城市 COL、导出等后期能力）

刷新 WDI 快照：`npm run data:fetch`（无需 API key）。vinext 生产配置由部署流程负责。请勿将任何 API key 写入仓库。
