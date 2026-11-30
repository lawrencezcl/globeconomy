# GlobeConomy 深度数据产品规格

> 版本：v1.0 · 日期：2026-11-30 · 状态：规格草案（不改产品代码）  
> 产品：**GlobeConomy**（globeconomy.world）  
> 背景：当前 MVP 仅有 GDP / CPI / 派生价格水平（`(GDP pc USD / GDP pc PPP)×100`），用户反馈「太浅」。本规格定义从 **M1.5 深度 MVP** 到 **M2 完整库** 的开放/半开放数据产品边界。  
> 原则：**官方可追溯 > 假精确**；宏观与生活成本分层；每指标必须可署名、可解释、可空缺。

---

## 0. 现状缺口与目标

| 维度 | 当前（M1） | 深度目标 |
|------|------------|----------|
| 宏观产出 | GDP、增速、人均 GDP/PPP | 结构（消费/投资/政府）、不变价、预测 |
| 价格 | CPI 指数/同比；派生 PLI | 官方 ICP PLI（World=100）+ 分类 PLI；通胀预测 |
| 劳动收入 | 无 | 失业率、劳动参与、劳动收入份额、GNI |
| 贸易外部 | 无 | 贸易开放度、经常账户、外债粗信号 |
| 财政货币 | 无 | 税收/支出/赤字/债务、广义货币粗信号 |
| 发展人类 | 仅人口 | HDI、预期寿命、入学/受教育年、贫困粗信号 |
| 生活成本 | 派生代理，易误解为「官方贵贱」 | ICP 分类 + OECD/Eurostat 区域深化；诚实半深度 |
| 时间 | 最新点 | 历史序列 + WEO 预测；vintage 可追溯 |
| 叙事 | 数字罗列 | 雷达、分位、购买力故事、分享卡 |

**明确不做（本规格范围内）：** 个人税务精算、实时外汇交易建议、未经授权的 Numbeo/Expatistan/Mercer 抓取、把 PPP 解读为「汇率低估/高估」。

---

## 1. 国家层指标树（必须分层）

字段约定：

- **可比**：跨国家可比性注意  
- **地图**：是否适合 choropleth（✓ 推荐 / △ 谨慎 / ✗ 不推荐）

### 1.1 宏观产出（Macro Output）

| 显示名 | 来源 / 代码 | 频率 | 单位 | 可比 | 地图 |
|--------|-------------|------|------|------|------|
| GDP（现价美元） | WDI `NY.GDP.MKTP.CD` | 年 | 现价美元 | 汇率法；受汇率与物价影响，比「体量」不比「生活水平」 | ✓ 适合总量地图 |
| GDP 实际增速 | WDI `NY.GDP.MKTP.KD.ZG`；WEO `NGDP_RPCH` | 年 | % | 口径接近；危机年波动大，色标用发散 | ✓ |
| GDP（不变价） | WDI `NY.GDP.MKTP.KD` | 年 | 2015 美元等 | 时间可比强；跨年基年变更需标注 | △ 不如人均 |
| 人均 GDP（现价美元） | WDI `NY.GDP.PCAP.CD` | 年 | 美元/人 | 非购买力；勿当「谁更富有」的唯一答案 | ✓ |
| 人均 GDP（PPP） | WDI `NY.GDP.PCAP.PP.CD` / `…PP.KD` | 年 | 国际元/人 | 空间生活水平主指标；ICP 修订会回溯 | ✓ **默认地图候选** |
| 人均 GDP 增速 | WDI `NY.GDP.PCAP.KD.ZG` | 年 | % | 同增速注意 | ✓ |
| 最终消费占 GDP | WDI `NE.CON.TOTL.ZS` | 年 | % GDP | 结构比，非福利 | △ |
| 资本形成占 GDP | WDI `NE.GDI.TOTL.ZS` | 年 | % GDP | 投资率；周期敏感 | △ |
| 政府消费占 GDP | WDI `NE.CON.GOVT.ZS` | 年 | % GDP | 口径含经常性政府消费 | △ |
| GDP 预测增速 | IMF WEO `NGDP_RPCH`（预测年） | 年（预测） | % | 预测非事实；必须标 vintage | ✓（预测层） |

### 1.2 价格与通胀（Prices & Inflation）

| 显示名 | 来源 / 代码 | 频率 | 单位 | 可比 | 地图 |
|--------|-------------|------|------|------|------|
| CPI 通胀（同比） | WDI `FP.CPI.TOTL.ZG`；IMF CPI `PC_PA` | 年/月 | % | **时间维度**「涨了多少」，**不能**回答「哪国更贵」 | ✓ |
| CPI 指数 | WDI `FP.CPI.TOTL`；IMF CPI `IX` | 年/月 | 指数（如 2010=100） | 各国基年不同，跨国比水平无意义；只比变化 | ✗ 水平图误导 |
| GDP 平减指数通胀 | WDI `NY.GDP.DEFL.KD.ZG` | 年 | % | 覆盖更广的产出价格；与 CPI 可并存作对照 | ✓ |
| 通胀预测 | WEO `PCPIPCH` | 年（预测） | % | 必须标「预测 + vintage」 | ✓ |
| 食品通胀（可选） | IMF CPI COICOP 细分 / 各国官方 | 月/年 | % | 篮子差异大；标注分类 | △ |

### 1.3 劳动与收入（Labor & Income）

| 显示名 | 来源 / 代码 | 频率 | 单位 | 可比 | 地图 |
|--------|-------------|------|------|------|------|
| 失业率（ILO 模型估计） | WDI `SL.UEM.TOTL.ZS`；ILOSTAT `UNE_DEAP_*` | 年 | % 劳动力 | 模型调和后跨国可比相对好；与行政登记失业率不同 | ✓ |
| 劳动参与率 | WDI `SL.TLF.CACT.ZS` | 年 | % 15+ | 定义（年龄、性别）需一致展示 | ✓ |
| 就业人口比 | WDI `SL.EMP.TOTL.SP.ZS` | 年 | % | 与失业率互补 | ✓ |
| 劳动收入占 GDP | ILOSTAT `LAP_2GDP` / SDG 10.4.1 | 年 | % GDP | 自雇推算敏感；适合叙事「蛋糕怎么分」 | ✓ |
| GNI 人均（Atlas） | WDI `NY.GNP.PCAP.CD` | 年 | 美元 | 收入概念；世界银行收入分组基础 | ✓ |
| GNI 人均（PPP） | WDI `NY.GNP.PCAP.PP.CD` | 年 | 国际元 | 与 GDP pc PPP 对照 | ✓ |
| 平均月薪（谨慎） | ILO 部分国家 / 官方统计 | 年 | 本币或 PPP | **覆盖不全、口径不一**；M2 可选且强警告 | △ / 多国缺失则 ✗ |

### 1.4 贸易与外部（Trade & External）

| 显示名 | 来源 / 代码 | 频率 | 单位 | 可比 | 地图 |
|--------|-------------|------|------|------|------|
| 贸易额占 GDP | WDI `NE.TRD.GNFS.ZS` | 年 | % GDP | 小国偏高属正常，勿解读为「更发达」 | ✓ |
| 商品服务出口占比 | WDI `NE.EXP.GNFS.ZS` | 年 | % GDP | 同上 | ✓ |
| 商品服务进口占比 | WDI `NE.IMP.GNFS.ZS` | 年 | % GDP | 同上 | ✓ |
| 经常账户余额占 GDP | WDI `BN.CAB.XOKA.GD.ZS`；WEO `BCA_NGDPD` | 年 | % GDP | 顺差/逆差叙事；资源国波动大 | ✓（发散色标） |
| 外汇储备（月进口） | WDI `FI.RES.TOTL.MO` | 年 | 月 | 覆盖与定义不一；粗信号 | △ |
| 外债存量占 GNI | WDI `DT.DOD.DECT.GN.ZS` | 年 | % | 主要为发展中经济体序列；高收入常缺失 | △ |

### 1.5 财政与货币（Fiscal & Monetary）

| 显示名 | 来源 / 代码 | 频率 | 单位 | 可比 | 地图 |
|--------|-------------|------|------|------|------|
| 税收收入占 GDP | WDI `GC.TAX.TOTL.GD.ZS` | 年 | % GDP | 中央 vs 一般政府口径因国而异 | △ |
| 政府支出占 GDP | WDI `GC.XPN.TOTL.GD.ZS` | 年 | % GDP | 同上；缺失较多 | △ |
| 现金盈余/赤字占 GDP | WDI `GC.BAL.CASH.GD.ZS` | 年 | % GDP | 覆盖不全；与 WEO 财政余额交叉校验 | △ |
| 中央政府债务占 GDP | WDI `GC.DOD.TOTL.GD.ZS`；WEO `GGXWDG_NGDP` | 年 | % GDP | 一般政府 vs 中央；合并范围差异大 | ✓（注明口径） |
| 广义货币增长 | WDI `FM.LBL.BMNY.ZG` | 年 | % | 与通胀叙事相关；制度差异大 | △ |
| 政策利率（可选） | IMF 利率类 / 各国央行 | 月 | % | 工具利率定义不一；半深度展示 | △ |

### 1.6 发展与人类（Development & Human）

| 显示名 | 来源 / 代码 | 频率 | 单位 | 可比 | 地图 |
|--------|-------------|------|------|------|------|
| 人口 | WDI `SP.POP.TOTL` | 年 | 人 | 用于人均与缩放；非「发展水平」 | ✓（总量） |
| 人类发展指数 HDI | UNDP HDR（DataPrism / CSV） | 年 | 0–1 | **每年整列回溯重算**；勿与旧报告排名混比 | ✓ |
| 预期寿命 | WDI `SP.DYN.LE00.IN`；HDR 分量 | 年 | 岁 | 跨国可比好 | ✓ |
| 平均受教育年数 | HDR / WDI 教育相关 | 年 | 年 | HDR 方法论统一 | ✓ |
| 预期受教育年数 | HDR | 年 | 年 | 同上 | ✓ |
| 贫困率（$3.00/天等） | WDI `SI.POV.*` | 年 | % | 调查年稀疏；最新年≠同年 | △（缺测多） |
| Gini（可选） | WDI `SI.POV.GINI` | 年 | 指数 | 调查口径/年差大 | △ |
| 城市化率 | WDI `SP.URB.TOTL.IN.ZS` | 年 | % | 定义因国而异 | ✓ |

### 1.7 价格水平 / PPP（ICP）

| 显示名 | 来源 / 代码 | 频率 | 单位 | 可比 | 地图 |
|--------|-------------|------|------|------|------|
| GDP 价格水平指数 PLI | ICP 2021 DataBank（World=100）；WDI `PA.NUS.PPPC.RF`（USA=1） | 基准年 + 外推 | 指数 | **跨空间贵贱主指标**；统计估计；不可用于汇率低估判断 | ✓ **核心** |
| 实际个人消费（AIC）PLI | ICP 分类 | 基准年 | World=100 | 比 GDP-PLI 更接近「居民消费贵不贵」 | ✓ |
| 食品饮料 PLI | ICP 支出分类 | 基准年 | World=100 | 分类可比；住房/教育等服务项更易偏差 | ✓ |
| 住房/租金相关 PLI | ICP | 基准年 | World=100 | 方法在亚太等区有周期调整；强 disclaimer | ✓ |
| 交通 / 通讯 / 教育 / 卫生 PLI | ICP 45 个支出标题子集 | 基准年 | World=100 | 选 4–6 个面向用户的分类即可 | ✓ |
| PPP 换算因子 | WDI `PA.NUS.PPP` | 年 | LCU/国际元 | 中间量；面板可展示，地图次要 | △ |
| **废弃默认**：派生 PLI | `(GDP pc USD)/(GDP pc PPP)×100` | — | USA≈100 | **可作 fallback**，UI 必须标「派生代理，非 ICP World=100」 | 仅无 ICP 时 |

**ICP 产品文案硬性要求：**

1. PPP/PLI 是统计估计，有抽样与分类误差。  
2. 禁止暗示「货币应升值/贬值」。  
3. 区分 **CPI（时间）** vs **PLI（空间）**。  
4. 标注参与国 vs 估算（imputed）经济体（ICP 2021：约 176 参与 + 19 估算）。

### 1.8 可选：金融压力 / 稳健（Financial Stress，可选层）

| 显示名 | 来源 | 频率 | 单位 | 可比 | 地图 |
|--------|------|------|------|------|------|
| 银行资本充足等 FSI | IMF Financial Soundness Indicators | 季 | % 等 | 报告国自愿、口径元数据差异大 | △ |
| 不良贷款率 | IMF FSI | 季 | % | 同上 | △ |
| 全球/区域市场压力 | OFR FSI（美/其他发达/新兴） | 日 | 指数 | **非国家多边形**；适合全球态势条，不适合国家 choropleth | ✗ 国家图 |
| 国家金融压力（研究型） | 文献型 FSI（覆盖有限、更新慢） | 季 | 指数 | 仅研究模式；默认产品可不进 | △ |

**产品建议：** M1.5 不进主路径；M2 以 IMF FSI 2–3 个核心指标 + 全局 OFR 态势条为上限，避免假「金融终端」感。

---

## 2. 城市 / 生活成本层：无 Numbeo 时的诚实半深度

### 2.1 开放 / 半开放替代清单

| 替代 | 粒度 | 能回答什么 | 不能回答什么 | 许可/获取 |
|------|------|------------|--------------|-----------|
| **ICP 分类 PLI** | 国家 | 食品、住房粗、交通等相对世界贵贱 | 城市内差异、具体房租美元 | WB DataBank / ICP；开放，需署名 |
| **OECD–Eurostat PPP/PLI** | OECD/EU+ 约 36–48 国 | 近年更密的分类价格水平（COICOP） | 全球南方大量国家 | OECD Data Explorer / Eurostat `prc_ppp_ind*`；开放 |
| **Eurostat HICP** | 欧+候选 | 欧元区/欧盟通胀与分类通胀 | 「巴黎比柏林贵多少」的水平比较 | Eurostat；开放 |
| **各国官方 CPI/房租指数** | 国家或首都调查 | 本国时间序列；部分有城市分项 | 跨城市全球统一篮子 | 逐国 ToS；ETL 成本高 |
| **开源「故事篮子」** | 概念层 | Big Mac、星巴克拿铁等**沟通隐喻** | 科学 COL；样本偏差 | 公开报道价 + 自采；必须标「示意」 |
| **Numbeo / Expatistan / Mercer** | 城市 | 用户期望的 COL | — | 付费/限制再分发；**禁止未授权抓取** |

### 2.2 「诚实的半深度」设计原则

1. **命名诚实**  
   - 用「官方价格水平（国家）」而非「生活成本指数」。  
   - 城市层未上线时，UI 写清：「目前提供国家级官方可比价格，不是城市房租排行。」

2. **精度诚实**  
   - 分类 PLI 显示为**整数或 1 位小数** + 置信文案：「约为世界平均的 x%」。  
   - 禁止伪造「东京月租 \$2,347」类未采购数据。

3. **结构半深度（推荐信息架构）**

```
国家卡 · 价格与生活
├─ 总览：AIC/GDP PLI（World=100）+ 一句话相对世界分位
├─ 分类条：食品 | 住房相关 | 交通 | 通讯 | 教育 | 卫生（ICP）
├─ 时间：CPI 通胀 sparkline（本国涨价，不是跨国贵贱）
└─ 边界提示：非城市 COL；OECD 国可切换「OECD 分类细化」
```

4. **区域增强，不假装全球城市**  
   - 对 OECD/EU 用户：叠加 Eurostat/OECD 分类 PLI（更新更勤）。  
   - 对非覆盖国：只显示 ICP +「无该区域细化」。

5. **可选示意篮子（Pro/实验）**  
   - 最多 3 个全球可辨商品作**叙事点缀**，与 ICP 分栏隔离，标签：`示意 · 非官方统计`。

6. **错误示范（禁止）**  
   - 用 CPI 水平给国家「贵贱」排名。  
   - 用派生 PLI 不标注就当 ICP。  
   - 把首都 CPI 当作全国 COL。  
   - 众包 scraped 数据混进「官方」徽章。

### 2.3 与会员边界的对齐

| 层级 | 生活成本内容 |
|------|----------------|
| Free | ICP GDP/AIC PLI + 3–6 个分类；CPI 通胀；口径教育 |
| Pro（采购后） | 城市 COL、租金、餐饮分项（Numbeo 等授权） |
| 无采购时 Pro | 历史长序列、OECD 细化、导出、更多对比位——**仍不造城市假数** |

---

## 3. 时间深度：历史、预测、修订 / Vintage

### 3.1 历史序列

| 需求 | 规格 |
|------|------|
| 默认展示窗 | 核心指标 **最近 20 年**（有则展示；不足则「自有数据年起」） |
| 深链/Pro | 可拉到 WDI 起点（多自 1960/1990） |
| UI | Sparkline 在国家卡；对比页用小多线图；choropleth **年份 scrub**（P1） |
| 元数据 | 每个点保留 `year`、`value`、`source`、`series_id` |

### 3.2 预测（IMF WEO）

| 项 | 规格 |
|------|------|
| 纳入指标 | 实际 GDP 增速、CPI 通胀、（可选）经常账户、一般政府债务 |
| 展示 | 实线=历史，虚线=预测；颜色/样式必须区分 |
| 标签 | `IMF WEO 预测 · {YYYY年M月} 发布` |
| 更新 | 仅随 **4 月 / 10 月** 旗舰库；1 月/7 月 Update **不**替换整库 |
| 免责 | 「预测会修订；非投资建议」 |

### 3.3 修订与 Vintage：是否对用户可见？

| 层级 | 对用户 | 对工程 |
|------|--------|--------|
| **M1.5** | 页脚/来源展开显示：`数据提取日` + `WEO vintage` + `ICP 周期（2021）`；**不**做完整修订浏览器 | ETL 保留 `fetched_at`、`release_id`；原始快照入对象存储 |
| **M2** | 高级用户可展开「本次相对上一快照的变更」；HDI 提示「全序列每年重算」 | 快照表 `observations(vintage_id, …)`；WEO 按 `WEO-YYYY-MM` 存档 |
| **默认隐藏细节** | 普通国家卡不堆「修订日志」以免噪音 | — |

**结论：**

- **必须对用户可见：** 来源、参考年、预测 vs 实际、ICP 周期、派生 vs 官方、提取/发布标识。  
- **应对高级用户可见（M2）：** WEO vintage 切换、重大修订说明。  
- **默认不必可见：** 逐点审计日志、内部 DQ 分数（可进 `/about/data`）。

### 3.4 特殊时间陷阱（产品文案）

- **HDI**：新报告会重算整列历史 → 分享卡写「HDR {年} 数据集」，勿写死旧排名。  
- **ICP**：基准年稀疏；2018–2020 部分标题有时序；2022–2023 GDP PPP 为外推 → 标注 `benchmark` / `extrapolated`。  
- **贫困/Gini**：观测年与「最新经济年」常不一致 → UI 逐指标显示年份，不强迫同一年。

---

## 4. 对比与叙事

### 4.1 双国雷达（默认 6 轴，可配置）

建议轴（均先做**世界分位或 z-score 归一**，避免量纲撕裂）：

1. 人均产出（GDP pc PPP）  
2. 价格水平（AIC 或 GDP PLI；轴标签写清「越高越贵」）  
3. 宏观稳定（低通胀更好 → 反向编码）  
4. 外部开放（贸易/GDP，说明小国偏高）  
5. 人类发展（HDI）  
6. 财政空间粗信号（债务/GDP，反向或中性展示并教育）

**规则：** 雷达最多同时 2 国（第三国用平行条形）；缺失轴灰显并排除计算。

### 4.2 相对世界分位

- 计算集：有该指标非空值的经济体（可开关「仅 ICP 参与国」）。  
- 展示：`高于约 72% 的经济体` / 百分位条；小样本指标显示 `n=`。  
- 收入组内分位（可选）：「在高收入组中的位置」。

### 4.3 购买力故事模板（可 i18n）

> **{国A}** 的人均产出（PPP）约为世界中位数的 **{x} 倍**；综合价格水平约为世界平均的 **{y}%**（ICP {周期}，{AIC/GDP}）。  
> 这意味着：同样花 **1 国际元** 的一篮子，在 {国A} 大约需要 **{z} 美元**（按市场汇率折算的价格水平解读，**不是**汇率预测）。  
> 近五年通胀年均约 **{π}%**（衡量的是**本国物价上涨**，不是相对 {国B} 更贵）。  
> 与 **{国B}** 比：产出分位 {pA} vs {pB}；价格分位 {qA} vs {qB}。  
> 数据：{来源列表} · 提取 {date} · {预测/实际标注}

**模板变量校验：** 任一分母缺失则整段降级为短句，禁止拼出假故事。

### 4.4 分享卡应含字段

| 字段 | 必填 |
|------|------|
| 品牌：GlobeConomy + 域名 | ✓ |
| 国家名（当前 locale）+ 旗标/ISO3 | ✓ |
| 1 个主指标名 + 值 + 单位 + 年份 | ✓ |
| 可选第二指标（如 PLI） | 推荐 |
| 世界分位或 vs 对比国一行 | 推荐 |
| 来源短署名（如 World Bank / IMF / ICP） | ✓ |
| 数据参考期 / WEO vintage（若含预测） | ✓ |
| 「非投资建议 · PPP≠汇率估值」微文案 | ✓ |
| 深链 URL（locale + countries + metric） | ✓ |
| 生成时间 | 推荐 |

视觉：单构图、无信息卡片堆叠；数字用表格字体；避免把分享卡做成仪表盘。

---

## 5. 数据工程

### 5.1 ETL 刷新策略

| 源 | 建议刷新 | 触发 |
|----|----------|------|
| World Bank WDI | 每周 1 次（年频数据） | cron + 手动 `data:fetch` |
| IMF WEO | 4 月、10 月发布后 48h 内 | 日历 + 版本探测 |
| IMF CPI | 每月 | cron |
| ICP DataBank | 新周期/修订公告时；平时季度校验 | 人工确认 + 脚本 |
| OECD/Eurostat PPP | 季度 | cron（区域增强） |
| UNDP HDI | 年报发布后 | 人工确认（注意全序列重算） |
| ILOSTAT | 月/季（模型估计更新时） | cron |
| Natural Earth 边界 | 低频；有版本钉扎 | 手动 |

流水线：`extract → validate (ISO3, range, yoy jump) → normalize → snapshot JSON/Parquet → CDN/Workers KV → 元数据 manifest`。

### 5.2 缓存

- **边缘：** 国家包 / 指标包静态化，Cache-Control 按日或按周。  
- **BFF：** 热门对比查询短缓存（分钟级）；付费 API key 仅服务端。  
- **客户端：** IndexedDB/内存缓存最近选国；切换指标不重复打爆源站。  
- **限流：** WB 单次点数限制、IMF APIM key、ILO 大查询 413 → 必须服务端聚合。

### 5.3 缺失与质量

| 策略 | 说明 |
|------|------|
| 逐指标最近可用年 | 面板显示 `2022*` 与「非统一年份」提示 |
| 不插值假装有数 | 禁止线性插值当官方值；地图用灰 |
| 派生标记 | `is_derived` / `is_imputed` / `is_forecast` |
| 异常值 | 增长率 >|50%| 等进入 DQ 队列，UI 可加「波动较大」 |
| 空态文案 | 「该经济体未公布 / 未参与 ICP / 仅有估算」三选一 |

### 5.4 政治实体与边界

- 主键：ISO 3166-1 alpha-3；显示名 CLDR（zh/en）。  
- 几何：Natural Earth **de facto**；页脚主权免责。  
- 港澳台、科索沃、巴勒斯坦等：若源有独立序列则**数据实体可呈现**，政治标签遵循产品合规决议（见 REQUIREMENTS 开放决策）。  
- WEO/WDI 聚合区（如「新兴市场」）可进筛选，不进默认点选多边形。  
- 国名变更与分裂：保留历史 ISO 映射表；旧序列不默默合并。

### 5.5 许可与署名清单（必须页脚 + `/about/data`）

| 数据集 | 许可/条款要点 | 建议署名 |
|--------|---------------|----------|
| World Bank WDI / ICP | 开放数据；CC BY 类实践；保留署名与准确性 | © World Bank · WDI / ICP 2021 |
| IMF WEO / CPI / FSI | 可复制发布但需准确署名；**商业再利用需联系** copyright@imf.org；标 vintage | Source: IMF, World Economic Outlook Database, {Month Year} |
| OECD | 遵循 OECD 数据条款 + 署名 | © OECD |
| Eurostat | 欧盟开放数据政策；署名 Eurostat | © Eurostat |
| ILOSTAT | 开放（多 CC BY 4.0 声明场景）；署名 ILO | © ILO · ILOSTAT |
| UNDP HDR / HDI | **CC BY 3.0 IGO**；每年重算提示 | © UNDP · Human Development Report Office |
| Natural Earth | Public Domain | Natural Earth |
| OFR FSI（若用） | 按 OFR 站点要求署名 | Office of Financial Research, OFR FSI |
| 派生指标 | 必须写明变换公式 | GlobeConomy derived from … |

**工程义务：** 发行物旁展示条款链接；重大变换（派生 PLI、分位、雷达归一）在方法论页写清；不宣称官方背书。

---

## 6. 指标集分期：M1.5 深度 MVP vs M2 完整库

### 6.1 深度 MVP（M1.5）— 最小指标集（约 26 个）

目标：在**仍零付费 COL** 前提下，让国家卡「够深、可叙事、可地图」，替换派生 PLI 为官方 ICP。

| # | ID | 显示名 | 层 | 源 | 地图默认？ |
|---|-----|--------|----|-----|-----------|
| 1 | `gdp_usd` | GDP（现价美元） | 产出 | WDI | 可选 |
| 2 | `gdp_growth` | GDP 实际增速 | 产出 | WDI | ✓ |
| 3 | `gdp_pc_usd` | 人均 GDP（美元） | 产出 | WDI | 可选 |
| 4 | `gdp_pc_ppp` | 人均 GDP（PPP） | 产出 | WDI | ✓ **主默认候选** |
| 5 | `gdp_growth_weo_f` | GDP 增速预测 | 产出 | WEO | 预测层 |
| 6 | `cpi_inflation` | CPI 通胀同比 | 价格 | WDI/IMF | ✓ |
| 7 | `cpi_inflation_weo_f` | 通胀预测 | 价格 | WEO | 预测层 |
| 8 | `pli_gdp_icp` | GDP 价格水平（World=100） | ICP | ICP/WDI | ✓ |
| 9 | `pli_aic_icp` | 实际个人消费价格水平 | ICP | ICP | ✓ |
| 10 | `pli_food` | 食品价格水平 | ICP | ICP | 可选 |
| 11 | `pli_housing` | 住房相关价格水平 | ICP | ICP | 可选 |
| 12 | `pli_transport` | 交通价格水平 | ICP | ICP | 可选 |
| 13 | `unemployment` | 失业率（ILO） | 劳动 | WDI/ILO | ✓ |
| 14 | `labor_participation` | 劳动参与率 | 劳动 | WDI | 可选 |
| 15 | `gni_pc_atlas` | 人均 GNI（Atlas） | 劳动/收入 | WDI | 可选 |
| 16 | `trade_gdp` | 贸易占 GDP | 贸易 | WDI | ✓ |
| 17 | `ca_gdp` | 经常账户占 GDP | 贸易 | WDI/WEO | ✓ |
| 18 | `tax_gdp` | 税收占 GDP | 财政 | WDI | 可选 |
| 19 | `gov_debt_gdp` | 政府债务占 GDP | 财政 | WDI/WEO | ✓ |
| 20 | `population` | 人口 | 发展 | WDI | 可选 |
| 21 | `hdi` | 人类发展指数 | 发展 | UNDP | ✓ |
| 22 | `life_expectancy` | 预期寿命 | 发展 | WDI/HDR | ✓ |
| 23 | `mean_schooling` | 平均受教育年数 | 发展 | HDR | 可选 |
| 24 | `ppp_factor` | PPP 换算因子 | ICP 辅助 | WDI | ✗ |
| 25 | `fx_atlas` | 官方汇率（Atlas 转换因子） | 辅助 | WDI `PA.NUS.ATLS` | ✗ |
| 26 | `price_level_derived` | 派生价格代理（fallback） | 兼容 | 派生 | 仅无 ICP 时 |

**M1.5 交付体验：**

- 国家卡 6 分组手风琴（对应 §1 层，金融压力折叠隐藏）。  
- Choropleth ≥ 6：人均 PPP、PLI、通胀、增速、HDI、债务或贸易。  
- 双国雷达 + 世界分位 + 购买力故事一段。  
- 历史 20 年 sparkline（产出/通胀/PLI 有则显示）。  
- WEO 预测虚线。  
- `/about/data` 署名清单上线。

### 6.2 完整库（M2）— 扩展指标集

在 M1.5 之上增加（合计约 **55–70** 个用户可见系列，仍可配置开关）：

**产出结构：** 不变价 GDP、人均增速、消费/投资/政府消费占比。  

**价格：** 月度 CPI 指数、食品通胀、GDP 平减通胀；OECD/Eurostat 分类 PLI（区域）。  

**劳动：** 就业人口比、劳动收入份额、青年失业率；谨慎引入部分薪资。  

**外部：** 进出口分项、储备月进口、外债/GNI。  

**财政货币：** 支出、现金余额、广义货币增长；可选政策利率。  

**发展：** 预期受教育年、Gini、贫困率、城市化、IHDI/GII（HDR）。  

**ICP 全分类：** 面向高级面板的 10–15 个支出标题 PLI。  

**金融可选：** IMF FSI 核心 2–3 个 + OFR 全球压力条。  

**城市（仅授权后）：** COL / 租金 / 餐饮 / 本地购买力；与官方层严格分徽标。  

**工程能力：** vintage 浏览、年份播放、CSV 导出、收入组筛选、实体映射完善。

### 6.3 与现有路线图对齐

| 阶段 | 数据深度 |
|------|----------|
| M1（已有） | GDP/CPI/派生 PLI/人口 |
| **M1.5（本规格）** | 官方 ICP + 劳动/贸易/财政/HDI + 预测与叙事 |
| M2 | 完整库 + 时间轴/账号；城市仍取决于采购 |
| M3 | 会员；城市 COL 作 Pro 卖点（若已采购） |

---

## 7. 验收标准（深度数据）

1. 任意国家卡可见指标均带：**来源、年份、单位、官方/派生/预测** 四态之一。  
2. CPI 与 PLI 在 UI 上**不可被同一图例混淆**（分组 + 首次教育气泡）。  
3. 无 Numbeo 时，产品文案与分享卡**不出现**未标注来源的城市房租精确值。  
4. WEO 预测必须显示 vintage；历史与预测视觉可区分。  
5. `/about/data` 含 §5.5 署名表与 ICP/HDI 特殊说明。  
6. M1.5 指标全集可在无付费源前提下由 ETL 自动/半自动更新。

---

## 8. 参考链接

- World Bank WDI API：https://datahelpdesk.worldbank.org/knowledgebase/articles/889392  
- ICP 2021 Data：https://www.worldbank.org/en/programs/icp/data  
- ICP DataBank：https://databank.worldbank.org/source/icp-2021  
- IMF Data API：https://data.imf.org/en/Resource-Pages/IMF-API  
- IMF WEO：https://data.imf.org/en/datasets/IMF.RES:WEO  
- OECD PPP：https://www.oecd.org/en/data/datasets/purchasing-power-parities.html  
- Eurostat PPP：https://ec.europa.eu/eurostat/web/purchasing-power-parities  
- ILOSTAT：https://ilostat.ilo.org/data/  
- UNDP HDR 下载与条款：https://hdr.undp.org/data-center/documentation-and-downloads  
- OFR FSI：https://www.financialresearch.gov/financial-stress-index/  
- 总需求：[`docs/REQUIREMENTS.md`](../REQUIREMENTS.md)

---

## 9. 变更记录

| 日期 | 变更 |
|------|------|
| 2026-11-30 | 初版：深度数据产品规格（指标树 / 半深度 COL / 时间 / 叙事 / ETL / M1.5·M2） |
