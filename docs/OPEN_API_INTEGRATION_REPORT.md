# GlobeConomy · Open API 整合报告

> 调研日：2026-11-30（Asia/Shanghai）  
> 分支：`cursor/open-api-integrate-e21e`  
> 方法：GitHub 主题检索 + 对公开 HTTP 端点实测 + 深度接入产品路径

---

## 1. 当前产品已用开放源（基线）

| 能力面 | 来源 | 状态 |
|--------|------|------|
| 宏观 WDI 快照 | World Bank 离线打包 `data/deep.json` | 已用 |
| FX | Frankfurter（ECB） | 已用 → **本轮加 Fawaz 备援** |
| 股市/债 | Yahoo chart（非官方） | 已用 |
| 天气 / 空气 | Open-Meteo | 已用 |
| 地震 | USGS GeoJSON | 已用 |
| 新闻 | BBC / CNBC / FT / Reuters RSS | 已用 |
| ISS | Open Notify | 已用 |
| 加密 | Coinbase spot | 已用 → **本轮切 CoinGecko 主路径** |

---

## 2. GitHub 主题检索 · 高价值候选

| 主题 | 代表仓库 | Stars（约） | 许可 | 可否无 Key | GlobeConomy 场景 | 决策 |
|------|----------|-------------|------|------------|------------------|------|
| 公开 API 索引 | `public-apis/public-apis` | 502k | MIT | 目录 | 发现源 | 调研索引 |
| FX | `lineofflight/frankfurter` | 2.1k | MIT | 是 | 汇市 / Living FX | **已用+加固** |
| FX CDN | `fawazahmed0/exchange-api` | 2.7k | CC0 | 是 | Frankfurter 故障切换、宽货币 | **已整合** |
| 加密 | `man-c/pycoingecko` + CoinGecko HTTP | 1.1k | MIT | 轻量免 Key | Live Ops 多币 + 24h% | **已整合** |
| 假日日历 | `nager/Nager.Date` | 1.4k | MIT | 是 | 财经事件轨 / Living | **已整合** |
| 国家元数据 | `mledoze/countries` | 6.3k | ODbL | 静态 CDN | 国家面板 enrichment | **已整合** |
| 天气 | `open-meteo/open-meteo` | 6.7k | AGPL | 是（非商用条款注意） | Living / Cinema | 已用 |
| 股市库 | `ranaroussi/yfinance` | 26k | Apache-2.0 | 非官方 | 与现 Yahoo chart 同类 | 保持现网 |
| 宏观 FRED | `mortada/fredapi` | 1.7k | Apache-2.0 | **需 Key** | US 宏观序列 | 延后（密钥） |
| REST Countries | `apilayer/restcountries` | 2.2k | MPL | 云端已弃用 | — | **改用 mledoze** |
| Fixer | `fixerAPI/fixer` | 2.5k | MIT | 现多为付费 | — | 不用 |
| 油价 | oilpriceapi 等 | — | — | 需 Key | 商品 | 延后 |

### 实测结果（本机）

- ✅ Frankfurter / frankfurter.dev、Fawaz CDN、Open-Meteo、CoinGecko、Nager.Date、Coinbase、Open Notify、mledoze CDN  
- ❌ REST Countries 云端（deprecated）  
- ❌ World Bank 实时 API（超时）、Stooq（超时）、metals.live（TLS 失败）、oilpriceapi（401）

---

## 3. 本轮深度整合 · 已落地功能

1. **FX 双源**：`lib/markets/fx.ts` — Frankfurter → frankfurter.dev → Fawaz CDN → mock  
2. **CoinGecko 加密盘**：Live Ops 展示 BTC/ETH/SOL/XRP/BNB + **24h %**（Coinbase 备援）  
3. **Nager 公共假日**：财经日历新增 `holiday` 事件；Living 返回未来假日  
4. **国家元数据 API**：`GET /api/country/[iso]`（mledoze + Nager）  
5. **Living 降载**：复用 Live 缓存的新闻/地震，去掉每次全量 BBC 下载；FX 走统一双源  
6. **SSE 降频**：live stream ISS 8s / 轮询 12s；markets stream 45s  
7. **链接安全**：RSS `http(s)` 白名单 + UI 拒渲染危险 scheme  

---

## 4. 建议后续（需 Key / 协议注意）

| 项目 | 原因 |
|------|------|
| FRED / OECD SDMX | 需 API Key；适合 Pro 宏观层 |
| IMF DataMapper | 覆盖面好但客户端复杂 |
| Stooq / 自建 yfinance Worker | 边缘连通性不稳 |
| 官方 ICP / Numbeo | 许可与商业条款限制 |

---

## 5. 诚实声明

开放源均为**延迟/非交易级**参考数据；商品期货仍无免费可靠无 Key 源，继续用 FX 代理并标明非油价/金价。

---

## 6. 研究子代理补遗（TOP 25 对齐）

完整结构化清单：[`docs/research/github-open-apis-top25.json`](./research/github-open-apis-top25.json)。

相对本轮已落地项，补遗结论：

| 候选 | 动作 |
|------|------|
| Fawaz / Nager / CoinGecko / mledoze | 已整合（与研究报告最高杠杆项一致） |
| World Bank Open Data HTTP | **跟进整合**：`/api/country/[iso].macro` 拉 GDP/通胀/失业/贸易 |
| Natural Earth | 产品已内置 `ne_110m` GeoJSON，无需再拉 |
| REST Countries | 云端弃用，继续以 mledoze 为准 |
| FRED / TickDB / AllTick | 需 Key → 仍延后 |
| opensdmx / IMF WEO 静态包 | 下一迭代候选（无 Key 但体积/协议更重） |
