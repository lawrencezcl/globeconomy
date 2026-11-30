# GlobeConomy · Open API 整合报告

> 调研日：2026-11-30（Asia/Shanghai）  
> 分支：`cursor/open-api-integrate-e21e`  
> 方法：GitHub 主题检索 + 对公开 HTTP 端点实测 + 两轮深度接入产品路径

---

## 1. 当前产品已用开放源（基线 + 本轮）

| 能力面 | 来源 | 状态 |
|--------|------|------|
| 宏观 WDI 快照 | World Bank 离线打包 `data/deep.json` | 已用 |
| 宏观实时 WDI | World Bank Open Data HTTP | **已整合** → `/api/country` |
| IMF WEO | IMF DataMapper JSON | **本轮整合** → country + Living |
| 欧元区通胀 | Eurostat HICP JSON-stat | **本轮整合** → country（EU） |
| FX | Frankfurter → Fawaz → **open.er-api** | **本轮加三级备援** |
| ECB 官方 EUR | ECB SDW EXR SDMX-JSON | **本轮整合** → Live sentiment + Markets |
| 股市/债 | Yahoo chart（非官方） | 已用 |
| 天气 / 空气 | Open-Meteo | 已用 → Living 加首都 AQI |
| 日出日落 | sunrise-sunset.org | **本轮整合** → Living |
| 英国电网碳 | Carbon Intensity API | **本轮整合** → Living（GBR） |
| 地震 | USGS GeoJSON | 已用 |
| 新闻 | BBC / Reuters RSS | 已用 |
| ISS | wheretheiss.at → Open Notify | **本轮主路径切换** |
| 加密 | CoinGecko → Coinbase | 已用 |
| 恐惧贪婪 | alternative.me | **本轮整合** |
| BTC 费率 | mempool.space | **本轮整合** |
| 空间天气 | NOAA SWPC Kp | **本轮整合** → Live Ops |
| 假日 | Nager.Date | 已用 |
| 国家元数据 | mledoze/countries | 已用 |

---

## 2. 深度搜刮 · Wave 2 候选与实测

| 源 | 实测 | 决策 |
|----|------|------|
| IMF DataMapper WEO | ✅ 200，~120KB/指标（路径过滤无效，内存缓存） | **已整合** |
| Eurostat Dissemination | ✅ HICP JSON-stat | **已整合（EU）** |
| ECB data-api EXR | ✅ USD/EUR spot | **已整合** |
| sunrise-sunset.org | ✅ | **已整合** |
| UK Carbon Intensity | ✅ | **已整合（GBR）** |
| alternative.me F&G | ✅ | **已整合** |
| mempool.space fees | ✅ | **已整合** |
| NOAA SWPC Kp | ✅ | **已整合** |
| open.er-api.com | ✅ USD base | **FX 三级备援** |
| wheretheiss.at | ✅ | **ISS 主路径** |
| Open-Meteo air current | ✅ | Living 首都 AQI |
| OpenAQ v3 | ❌ 401 需 Key | 延后 |
| Electricity Maps | ❌ 401 需 Key | 延后 |
| Binance public | ❌ 451 地理限制 | 不用 |
| GDELT DOC | ❌ 429 严限流 | 延后（Worker 侧需队列） |
| OECD SDMX | ❌ 查询维不全 / 403 | 延后 |
| UN Comtrade preview | ❌ 参数校验失败 | 延后 |
| REST Countries 云端 | ❌ deprecated | 继续 mledoze |
| Stooq | ❌ 超时 | 延后 |
| CryptoCompare | ❌ 401 | 延后 |
| CoinCap | ❌ DNS | 不用 |
| OWID CSV | ✅ 过大 | 不直拉；用 IMF/WB |
| disease.sh | ✅ | 主题偏离，未接入 |
| Wikidata SPARQL | ✅ | 体积/延迟不稳，延后 |

结构化清单补遗：[`docs/research/github-open-apis-wave2.json`](./research/github-open-apis-wave2.json)。

---

## 3. 本轮深度整合 · 已落地功能

1. **IMF WEO**：`/api/country/[iso].imfWeo` + Living `growth` 芯片（实际 GDP 增速，预测年标注）  
2. **Eurostat HICP**：EU 国家 country API 月度同比通胀  
3. **Living 加维**：首都 PM2.5/AQI、日照时长、GBR 电网碳强度  
4. **FX 三级备援**：Frankfurter → Fawaz CDN → open.er-api.com → mock  
5. **ECB 官方 EUR/USD**：Live Ops sentiment + Markets extras  
6. **Fear & Greed + mempool fees**：Crypto 脉冲 + Markets footer  
7. **NOAA Kp**：Live Ops 空间天气频道  
8. **ISS**：优先 wheretheiss.at，Open Notify 备援  
9. **SSE**：新增 `sentiment` / `spaceWeather` 轮询频道  

---

## 4. 仍延后（需 Key / 协议 / 连通性）

| 项目 | 原因 |
|------|------|
| FRED / OpenAQ / Electricity Maps | 需 API Key |
| GDELT | 5s 限流，需专用队列 |
| OECD / UN Comtrade | 查询协议重或参数面广 |
| 官方商品期货 | 无可靠无 Key 源 |

---

## 5. 诚实声明

开放源均为**延迟/非交易级**参考数据；IMF 当年及以后年份为 WEO **预测**；Eurostat 仅覆盖 EU geo；英国碳强度仅为 **GB 电网瞬时强度**，非国家足迹；Fear & Greed / mempool 为加密情绪与链上费率，非投资建议。

---

## 6. 研究子代理补遗（TOP 25 对齐）

完整结构化清单：[`docs/research/github-open-apis-top25.json`](./research/github-open-apis-top25.json)。
