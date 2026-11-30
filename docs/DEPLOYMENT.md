# 部署与代码托管规格

> 版本：v1.1 · 日期：2026-11-30（Asia/Shanghai）  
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

### 1.1 域名

| 主机名 | 用途 |
|--------|------|
| `globeconomy.world` | 正式站点（apex） |
| `www.globeconomy.world` | 可选，301 → apex 或反向 |

**Cloudflare Zone 已创建**（2026-11-30，状态 `pending`，等 NS 生效）。

请到注册商（当前为阿里云 / HiChina）把域名 DNS 服务器改成：

| 必须改成的 NS |
|---------------|
| `brenna.ns.cloudflare.com` |
| `johnny.ns.cloudflare.com` |

原来的 `dns3.hichina.com` / `dns4.hichina.com` 要删掉或替换掉。  
改完后通常数分钟到 48 小时内 `status` 会变成 `active`。未 active 前，自定义域无法稳定对外。

| 层 | 选择 | 说明 |
|----|------|------|
| 源码托管 | **GitHub** | PR、Actions、与 Workers Builds 原生集成 |
| 运行时 | **Cloudflare Workers** | 边缘 SSR/RSC；绑定 KV/R2/D1 供后期会员与缓存 |
| Next 适配 | **vinext** | 官方推荐；保留 `app/` 与 `next.config`；`next dev` 可并存 |
| 备选 | OpenNext / 静态 Pages | 仅当 vinext 兼容缺口或纯静态导出时 |

**不做：** 以 Vercel 为生产主路径；不以 Cloudflare Pages 作为全栈 Next 首选（静态导出除外）。

---

## 2. GitHub 仓库

### 2.1 当前状态

本 Cloud Agent 会话的默认 git remote 可能仍指向 Cursor/Origin 临时仓。产品源码的**长期 source of truth 定为 GitHub**。

### 2.2 你需要完成的一次性操作

1. 在 Cursor 中用 **Create repo**（或 GitHub 上新建空库）创建正式 GitHub 仓库（建议名：`globeconomy` / `earthcost`，可改）。  
2. 将本地/云端分支推到 GitHub：

```bash
git remote add github https://github.com/<owner>/<repo>.git
# 若已用 origin 指向 GitHub，可跳过 add
git push -u github cursor/requirements-research-e21e
# 稳定后：main 设为默认分支并保护
```

3. 在 GitHub 安装/授权 **Cloudflare Workers and Pages** GitHub App，并授予该仓库访问权。  
   文档：https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/

### 2.3 仓库约定

| 项 | 约定 |
|----|------|
| 默认分支 | `main` |
| 功能分支 | `cursor/<name>-e21e`（Agent）或常规 `feat/*` |
| 密钥 | 不进 git；用 Cloudflare Secrets / GitHub Actions secrets |
| Node | 与 `package.json` engines 对齐（建议 ≥ 20） |

---

## 3. Cloudflare 部署路径

### 3.1 推荐：vinext → Workers

官方指南：https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/

在仓库根目录（现有 Next.js App Router 项目上）：

```bash
npx vinext check          # 兼容性检查
npx vinext init           # 选 Cloudflare Workers；非破坏性，保留 next dev
npm run dev:vinext        # 本地 workerd
npm run build:vinext
npx @vinext/cloudflare deploy
```

`vinext init` 会安装 Vite/vinext、生成 Cloudflare 配置（如 `cloudflare.config.ts`），并添加脚本。

### 3.2 CI：Workers Builds + GitHub

1. Cloudflare Dashboard → Workers & Pages → Create → **Import a Git repository**  
2. 选择 GitHub 上的本仓库  
3. 构建设置（vinext 落地后以 `package.json` 脚本为准），典型形如：

| 字段 | 建议值 |
|------|--------|
| Build command | `npm run build:vinext`（或 vinext 生成的 `build`） |
| Deploy | Workers Builds / `npx @vinext/cloudflare deploy`（按控制台向导） |
| Root directory | `/`（单仓） |

4. 生产：`main` 自动部署；Preview：PR 分支（Workers Previews，若账号/ Wrangler 版本支持）

### 3.3 本地手动发布（无 Builds 时）

```bash
npx @vinext/cloudflare deploy
# 或 cf / wrangler，以 vinext 生成配置为准
```

认证：本环境已有 Cloudflare MCP；本机用 `wrangler login` / API Token，**勿把 Token 写进聊天或仓库**。

---

## 4. 绑定与环境（随阶段启用）

| 阶段 | 绑定 | 用途 |
|------|------|------|
| M1 | （可无）或 **KV** 缓存宏观 JSON | 指标包、国名缓存 |
| M2 | **D1** 或外部 DB | 收藏、用户偏好（若自建账号） |
| M3 | Secrets：`STRIPE_*` / Lemon | 订阅 Webhook |
| 可选 | **R2** | 大体量历史指标、导出产物 |
| 可选 | Analytics Engine | 激活/选国漏斗 |

类型生成：`wrangler types`（或 vinext 文档等价命令）。服务端通过 `cloudflare:workers` 的 `env` 访问绑定。

会员门控仍走 `lib/entitlements.ts`；密钥只放 Workers Secrets。

---

## 5. 与多语言 / 会员的交叉

| 主题 | 部署注意 |
|------|----------|
| i18n | `/[locale]` SSR 在 Workers 上运行；`middleware`/`proxy` 需通过 vinext check |
| 静态国名/指标包 | 可放 `public/` 或 R2 + 短缓存 |
| 结账 Webhook | 独立 Route Handler；校验签名；幂等写 D1 |
| Cursor App Identity | 若同时用 Cursor publish-app，与 CF 公网部署是**两套分发**；公网主站以本 CF 路径为准 |

---

## 6. 检查清单（上线前）

- [ ] GitHub 仓库创建并设为默认 remote  
- [ ] `npx vinext check` 无阻塞项（或已记录豁免）  
- [ ] `vinext init` 完成且 `build:vinext` 通过  
- [ ] Workers Builds 已连 GitHub；`main` 绿建  
- [ ] `workers.dev` 或自定义域 HTTPS 可访问  
- [ ] 双语首页与语言切换在生产验证  
- [ ] Secrets 已配置（无密钥进 git）  
- [ ] 观察性：Workers Logs / Traces 按需开启  

---

## 7. 明确延后

- 现在不强制立刻执行 `vinext init`（可在脚手架功能稳定后做一次迁移提交）  
- 国内备案/独立中国区加速不在本规格内  
- Pages 静态导出仅作应急，不是主路径  

---

## 8. 参考链接

- Next.js on Workers（vinext）：https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/  
- Workers Builds GitHub：https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/  
- vinext：https://github.com/cloudflare/vinext  
- OpenNext 备选：https://developers.cloudflare.com/workers/framework-guides/web-apps/opennext/  
