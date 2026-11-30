# 全球经济与生活成本比较站

以可交互三维地球为入口，查询并比较各国/地区的 GDP、CPI/通胀与生活成本（官方价格水平）数据。

**多语言（P0）：** `zh-CN` + `en`（`/[locale]`）  
**后期：** 会员 Free / Pro / Team（见计费规格）  
**域名：** [globeconomy.world](https://globeconomy.world)  
**部署：** Cloudflare Workers（vinext）· **源码：** GitHub

## 文档

| 文档 | 内容 |
|------|------|
| [`docs/REQUIREMENTS.md`](./docs/REQUIREMENTS.md) | 总需求 v1.1 |
| [`docs/I18N.md`](./docs/I18N.md) | 多语言架构 |
| [`docs/MEMBERSHIP.md`](./docs/MEMBERSHIP.md) | 会员与收费 |
| [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md) | Cloudflare + GitHub |

## 本地运行

```bash
npm install
npm run dev -- -p 3456
```

打开 `http://127.0.0.1:3456`（会按语言协商跳到 `/zh-CN` 或 `/en`）。

## 生产部署（摘要）

1. 将仓库放到 **GitHub**（Create repo / 新建远程后 push）  
2. `npx vinext check` → `npx vinext init`（Cloudflare Workers）  
3. 用 **Workers Builds** 连接该 GitHub 仓库，或 `npx @vinext/cloudflare deploy`  

细节见 [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md)。

## 当前能力（脚手架）

- next-intl 双语路由与语言切换  
- react-globe.gl 地球点选 + 搜索骨架  
- 国家卡 mock 指标  
- `lib/entitlements.ts` 会员门控占位  

真实 WDI/ICP 数据与 vinext 生产配置将在后续迭代接入。
