# Vercel 原生 Git 集成自动部署指南（极简版）

本项目（`yangqiang5156/mark-demo`，主分支 `main`）直接采用 **Vercel 原生 GitHub 集成**部署：

- **无需配置 GitHub Actions**
- **无需创建 `VERCEL_TOKEN` 或配置任何 GitHub Secrets**
- 每次执行 `git push origin main`，Vercel 会在几十秒内**自动部署生产环境**
- 推送其他分支（如 `dev`）或发起 PR 时，自动生成独立预览链接

---

## 一、首次绑定（已完成可跳过）

> 当前账号下 `mark-demo` 项目已绑定 `yangqiang5156/mark-demo`（生产地址：`https://mark-demo-one.vercel.app`），直接看「二、日常更新」即可。如果是全新账号或另建项目，按以下步骤操作：

1. 登录 [Vercel 控制台](https://vercel.com/dashboard)。
2. 点击 **Add New… → Project**。
3. 在 **Import Git Repository** 中授权 GitHub，找到并导入 `yangqiang5156/mark-demo`。
4. 填写项目配置（纯静态 HTML/CSS/JS 站点）：
   - **Framework Preset**：`Other`
   - **Root Directory**：保持默认 `./`
   - **Build Command**：留空
   - **Output Directory**：留空
5. 点击 **Deploy**，等待几十秒即可获得 `*.vercel.app` 正式域名。

---

## 二、日常更新与预览

```bash
# 正式上线：推送到 main 分支后自动部署
git add .
git commit -m "chore: 更新作品内容"
git push origin main
```

**推荐工作流**：如果一次改动较多、不想没改完就上线，可以先在 `dev` 分支提交推送，查看 Vercel 自动生成的预览链接确认无误后，再合并到 `main` 发布生产。

---

## 三、公开访问与绑定自定义域名

### 1. 确保分享链接免登录公开访问
如果你希望直接把 `.vercel.app` 链接发给 HR 或合作方打开：
- 进入 Vercel 项目 → **Settings → Deployment Protection**。
- 核查 **Vercel Authentication / SSO Protection** 设置（按需要关闭对生产域名的登录保护，或绑定自定义域名——自定义域名默认不受该保护限制）。

### 2. 绑定自定义域名
1. 进入 Vercel 项目 → **Settings → Domains**。
2. 输入你的域名（如 `portfolio.example.com`），点击 **Add**。
3. 前往你的域名 DNS 服务商处，按提示添加 `CNAME`（子域名）或 `A` 记录（根域名）。
4. 生效后 Vercel 自动签发并续期免费 HTTPS 证书。

---

## 四、其他说明

- **版本回滚**：进入 Vercel 项目 → **Deployments** → 找到任意历史版本右侧 `…` → **Promote to Production** 即可秒级回滚。
- **自动忽略非网页文件**：仓库根目录已保留 `.vercelignore`（原生 Git 集成同样生效），自动排除 `README.md`、`DEPLOY_*.md`、`LICENSE` 等文档文件。
- **关于大视频文件**：不要把大体积 `.mp4` 直接提交到 GitHub 仓库，建议托管在 **Cloudflare R2** 或云对象存储，再将直链填入 `js/data.js`（详见 [README.md](./README.md)）。
