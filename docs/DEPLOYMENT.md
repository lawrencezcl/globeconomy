# 部署与代码托管规格

> 版本：v1.2 · 日期：2026-11-30（Asia/Shanghai）  
> 决策：**生产部署 → Cloudflare Workers**；**代码仓库 → GitHub**  
> 运行时适配：**vinext**（Cloudflare 对 Next.js 的推荐路径）  
> **生产域名：`globeconomy.world`**（用户已注册）  
> Cloudflare 账号已连通本 Agent（`whoami` 可用）

---

## 1. 目标架构

```
开发者 push → GitHub (source of truth)
                 ↓
        Cloudflare Workers Builds（GitHub App）
                 ↓
     vinext build → Worker + 静态资源
                 ↓
        https://globeconomy.world  （及 www）
```

| 层 | 选择 | 说明 |
|----|------|------|
| 源码托管 | **GitHub** | PR、Actions、与 Workers Builds 原生集成 |
| 运行时 | **Cloudflare Workers** | 边缘 SSR/RSC；绑定 KV/R2/D1 供后期会员与缓存 |
| Next 适配 | **vinext** | 官方推荐；保留 `app/` 与 `next.config`；`next dev` 可并存 |
| 备选 | OpenNext / 静态 Pages | 仅当 vinext 兼容缺口或纯静态导出时 |

**不做：** 以 Vercel 为生产主路径；不以 Cloudflare Pages 作为全栈 Next 首选（静态导出除外）。

---

## 2. 生产域名与 DNS（Cloudflare Zone）

### 2.1 主机名

| 主机名 | 用途 |
|--------|------|
| `globeconomy.world` | 正式站点（apex） |
| `www.globeconomy.world` | 可选，301 → apex 或反向 |

### 2.2 账号内 Zone 状态（MCP 实测）

| 项 | 值 |
|----|-----|
| Zone | **已在本 Cloudflare 账号** |
| 名称 | `globeconomy.world` |
| `status` | **`pending`**（等注册商 NS 生效；`activated_on` 仍为空） |
| 分配的 Cloudflare NS | `brenna.ns.cloudflare.com` · `johnny.ns.cloudflare.com` |
| 原注册商 NS | `dns3.hichina.com` · `dns4.hichina.com` |
| 原注册商 | Alibaba Cloud Computing Ltd. / HiChina（阿里云） |
| Workers 自定义域 | 尚未挂载（zone 未 active 前不要依赖公网解析） |

Agent **无法替你改注册商 nameserver**。必须在阿里云域名控制台完成 NS 切换。

### 2.3 把域名接到 Cloudflare（已完成 / 复核用）

官方：https://developers.cloudflare.com/dns/zone-setups/full-setup/setup/

1. 登录 [Cloudflare Dashboard](https://dash.cloudflare.com/) → **Domains** → **Onboard a domain**。  
2. 输入 apex：`globeconomy.world`，选择方案（当前为 Free）。  
3. 复核 DNS 记录（邮件 MX/TXT、既有 A/CNAME；Workers 自定义域之后由控制台自动写入）。  
4. 记下分配的两个 Cloudflare nameserver（本域见上表）。

> 本账号已完成建站；若面板里看不到该域，确认登录的是同一账号（`whoami` 对应邮箱）。

### 2.4 你必须在注册商做的 NS 操作（阿里云 / HiChina）

1. 登录阿里云域名控制台，打开 `globeconomy.world`。  
2. 若开启了 **DNSSEC**，先在注册商侧关闭（NS 切换期间开着 DNSSEC 会导致解析失败）。  
3. 将 DNS 服务器改为 Cloudflare 分配的：

| 必须改成的 NS |
|---------------|
| `brenna.ns.cloudflare.com` |
| `johnny.ns.cloudflare.com` |

4. 删除或替换原来的 `dns3.hichina.com` / `dns4.hichina.com`。  
5. 保存后等待生效：通常数分钟到 **48 小时**。Cloudflare 邮件 / 域 Overview 显示 **Active** 即成功。  
6. 可选自检（本机）：

```bash
dig NS globeconomy.world @1.1.1.1
dig NS globeconomy.world @8.8.8.8
```

期望答案为 `brenna` / `johnny`。Zone `status` 变为 `active` 后，再挂 Workers 自定义域。

### 2.5 Workers 自定义域（zone Active 之后）

官方：Workers → 项目 → **Domains & Routes** / Custom domains。

1. 先部署 Worker（见 §4；脚本名 `globeconomy`，见 `cloudflare.config.ts`）。  
2. Dashboard → **Workers & Pages** → 选中 Worker → **Triggers / Domains** → **Add Custom Domain**。  
3. 添加 `globeconomy.world`（及可选 `www.globeconomy.world`）。  
4. 域已在本账号 Cloudflare DNS 时，控制台会自动创建/更新 DNS 并签发证书；状态变为 Active 即可用 HTTPS。  
5. 若暂时只用 `*.workers.dev` 预览，可跳过自定义域，但生产以 `globeconomy.world` 为准。

API 对照（只读/运维参考，勿把 Token 写进仓库）：`GET/PUT /accounts/{account_id}/workers/domains`。

---

## 3. GitHub 仓库

### 3.1 当前状态

本 Cloud Agent 会话的默认 git remote 可能仍指向 Cursor/Origin 临时仓。产品源码的**长期 source of truth 定为 GitHub**。

### 3.2 你需要完成的一次性操作

1. 在 Cursor 中用 **Create repo**（或 GitHub 上新建空库）创建正式 GitHub 仓库（建议名：`globeconomy` / `earthcost`，可改）。  
2. 将本地/云端分支推到 GitHub：

```bash
git remote add github https://github.com/<owner>/<repo>.git
# 若已用 origin 指向 GitHub，可跳过 add
git push -u github main
# 稳定后：main 设为默认分支并保护
```

3. 在 GitHub 安装/授权 **Cloudflare Workers and Pages** GitHub App，并授予该仓库访问权。  
   文档：https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/

### 3.3 仓库约定

| 项 | 约定 |
|----|------|
| 默认分支 | `main` |
| 功能分支 | `cursor/<name>-…`（Agent）或常规 `feat/*` |
| 密钥 | 不进 git；用 Cloudflare Secrets / GitHub Actions secrets；禁止把聊天里粘贴过的 key 写入仓库或 CLI argv |
| Node | 与 `package.json` engines 对齐（建议 ≥ 20） |

---

## 4. Cloudflare 部署路径（vinext）

### 4.1 兼容性与 init 状态（本仓库实测）

| 步骤 | 结果 |
|------|------|
| `npx vinext check` | **96% compatible**；0 blocking issues；`turbopack.rules` 为 partial（已用 `postcss.config.mjs` 兜底 Tailwind） |
| `npx vinext init --platform=cloudflare` | **已执行**；保留 `npm run dev`（Next）；新增 `dev:vinext` / `build:vinext` / `start:vinext` / `deploy:vinext` |
| 生成物 | `vite.config.ts`、`cloudflare.config.ts`、`postcss.config.mjs`；Worker 名 `globeconomy` |

官方指南：https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/

本地常用命令：

```bash
npx vinext check
npm run dev:vinext        # Vite + workerd
npm run build:vinext
npm run deploy:vinext     # 等价 vinext-cloudflare deploy；需本机已 login，勿在命令行粘贴 Token
```

TypeScript：将 `.cloudflare/types` 加入 `tsconfig.json` 的 `include`（Worker types 由 `cf workers types` / 构建生成）。

### 4.2 CI：Workers Builds + GitHub（主路径）

生产发布以 **Cloudflare Workers Builds** 连接 GitHub 为准（不是本仓库里的 Actions 真正去 deploy）。

1. Cloudflare Dashboard → Workers & Pages → Create → **Import a Git repository**  
2. 选择 GitHub 上的本仓库（先完成 §3.2 App 授权）  
3. 构建设置（以 `package.json` 为准）：

| 字段 | 建议值 |
|------|--------|
| Build command | `npm run build:vinext` |
| Deploy / 输出 | 按控制台 vinext / Workers 向导（或 `npm run deploy:vinext`） |
| Root directory | `/`（单仓） |
| 生产分支 | `main` |

4. Preview：对 PR 分支开启 Workers Previews（若账号支持）。  
5. 仓库内 `.github/workflows/workers-builds-placeholder.yml` 仅为说明占位，**不替代** Dashboard 里的 Git 集成。

### 4.3 本地手动发布（无 Builds 时）

```bash
npm run deploy:vinext
```

认证：Cloudflare MCP（本环境）或本机 `wrangler login` / `cf` login。**禁止**把 API Token 写进聊天、`.env` 提交、workflow 明文或命令行参数。

---

## 5. 绑定与环境（随阶段启用）

| 阶段 | 绑定 | 用途 |
|------|------|------|
| M1 | （可无）或 **KV** 缓存宏观 JSON | 指标包、国名缓存 |
| M2 | **D1** 或外部 DB | 收藏、用户偏好（若自建账号） |
| M3 | Secrets：支付侧 webhook 等 | 订阅 Webhook |
| 可选 | **R2** | 大体量历史指标、导出产物 |
| 可选 | Analytics Engine | 激活/选国漏斗 |

类型生成：`cf workers types` / `wrangler types`（以 vinext 文档为准）。服务端通过 bindings / `env` 访问。

会员门控仍走 `lib/entitlements.ts`；密钥只放 Workers Secrets。

### 5.1 安全与忽略规则

已在 `.gitignore` 覆盖：`.env*`、`.vercel`、`.wrangler/`、`.dev.vars*`、`.vinext/`、`.cloudflare/`、`/dist/`、`*.pem`。  
切勿提交：API Token、Account 专用 secret、支付 webhook secret、任意聊天中出现过的 key。

---

## 6. 与多语言 / 会员的交叉

| 主题 | 部署注意 |
|------|----------|
| i18n | `/[locale]` SSR 在 Workers 上运行；`proxy.ts`（Next 16）已通过 vinext check |
| 静态国名/指标包 | 可放 `public/` 或 R2 + 短缓存 |
| 结账 Webhook | 独立 Route Handler；校验签名；幂等写 D1 |
| Cursor App Identity | 若同时用 Cursor publish-app，与 CF 公网部署是**两套分发**；公网主站以本 CF 路径为准 |

---

## 7. 检查清单（上线前）

- [ ] 阿里云 NS 已改为 `brenna` / `johnny`；Cloudflare Zone = **Active**  
- [ ] GitHub 正式仓创建并授权 Cloudflare GitHub App  
- [x] `npx vinext check` 无阻塞项（turbopack.rules partial 已记录）  
- [x] `vinext init`（Cloudflare）已完成；本地再确认 `build:vinext`  
- [ ] Workers Builds 已连 GitHub；`main` 绿建  
- [ ] Worker 自定义域 `globeconomy.world`（及可选 www）HTTPS 可访问  
- [ ] 双语首页与语言切换在生产验证  
- [ ] Secrets 已配置（无密钥进 git）  
- [ ] 观察性：Workers Logs / Traces 按需开启  

---

## 8. 明确延后

- 国内备案 / 独立中国区加速不在本规格内  
- Pages 静态导出仅作应急，不是主路径  
- Zone 未 Active 前不依赖公网自定义域；可用 `workers.dev` 做联调  

---

## 9. 参考链接

- DNS Full setup（改 NS）：https://developers.cloudflare.com/dns/zone-setups/full-setup/setup/  
- Next.js on Workers（vinext）：https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/  
- Workers Builds GitHub：https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/  
- vinext：https://github.com/cloudflare/vinext  
- OpenNext 备选：https://developers.cloudflare.com/workers/framework-guides/web-apps/opennext/  
