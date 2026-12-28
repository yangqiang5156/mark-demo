# Cloudflare Pages 原生 Git 集成自动部署指南（极简版）

本文档按 **2026 年最新 Cloudflare 控制台简体中文界面（附英文对照）** 编写。本项目（`yangqiang5156/mark-demo`，主分支 `main`）直接采用 **Cloudflare Pages 原生 GitHub 集成**部署：

- **无需配置 GitHub Actions**
- **无需创建 API Token、Account ID 或任何 GitHub Secrets**
- 每次执行 `git push origin main`，Cloudflare 会在几十秒内**自动部署生产环境**
- 推送其他分支（如 `dev`）或发起 PR 时，自动生成独立预览链接

> **语言切换提示**：登录控制台后，可在页面右上角语言选择器中切换为 **简体中文**。下文菜单与按钮均采用 **简体中文（English）** 双语对照。

---

## 一、首次绑定仓库（只需做一次）

> **重要避坑**：2026 新版 Cloudflare 控制台中，**构建 → 计算 → Workers 和 Pages → `+ 创建应用程序` → `来自 Git 仓库`** 默认会创建 **`*.workers.dev`**（Workers 静态资产），而 `*.workers.dev` 在中国大陆多数网络无法直接打开。若要使用 **`*.pages.dev`**（老版 Cloudflare Pages），请通过下方直达链接或页面底部入口进入。

1. 登录 [Cloudflare 控制台](https://dash.cloudflare.com/) 后，直接打开以下任一官方 **Pages** 创建直达链接（**推荐，最快**）：
   - **Pages 创建首页**：https://dash.cloudflare.com/?to=/:account/pages/new
   - **直接通过 GitHub 导入**：https://dash.cloudflare.com/?to=/:account/pages/new/provider/github
   - *备选（从控制台菜单进入）*：左侧 **构建 → 计算 → Workers 和 Pages**（[直达链接](https://dash.cloudflare.com/?to=/:account/workers-and-pages)）→ **`+ 创建应用程序`（`Create application`）→ `来自 Git 仓库` → `使用 GitHub 继续`** → 在下一步页面拉到**最底部**，点击小字链接 **想要部署 Pages？开始使用**（`Looking to deploy Pages? Get started` / `Continue to Pages`）切回 Pages 创建页。
2. 选择 **导入现有 Git 存储库**（`Import an existing Git repository`），授权你的 GitHub 账号并选择仓库 `yangqiang5156/mark-demo`，点击 **开始设置**（`Begin setup`）。
3. 填写构建配置（纯静态 HTML/CSS/JS 站点无需构建）：
   - **项目名称**（`Project name`）：`mark-demo`（若被他人占用，可能会分配 `mark-demo-xxx.pages.dev`，也可换个唯一名称）
   - **生产分支**（`Production branch`）：`main`
   - **框架预设**（`Framework preset`）：`无（None）`
   - **构建命令**（`Build command`）：**留空**
   - **构建输出目录**（`Build output directory`）：`/` 或 **留空**
4. 点击 **保存并部署**（`Save and Deploy`），等待几十秒即可获得 `https://mark-demo.pages.dev`（以实际项目名为准）。

---

## 二、日常更新与预览

```bash
# 正式上线：推送到 main 分支后自动部署
git add .
git commit -m "chore: 更新作品内容"
git push origin main
```

**推荐工作流**：如果一次改动较多、不想没改完就上线，可以先推送到 `dev` 分支，Cloudflare 会自动生成一个独立的分支预览链接（如 `dev.mark-demo.pages.dev`），确认无误后再合并到 `main` 发布生产。

---

## 三、查看部署历史、回滚与绑定自定义域

### 1. 查看部署与一键回滚
进入 **计算（Workers）→ Workers 和 Pages → `mark-demo` → 部署**（`Deployments`），即可查看每次 `git push` 触发的部署记录、访问任意版本预览链接或一键回滚到历史版本。

### 2. 绑定自定义域
1. 进入 **计算（Workers）→ Workers 和 Pages → `mark-demo`**。
2. 切换到 **自定义域**（`Custom domains`）选项卡。
3. 点击 **设置自定义域**（`Set up a custom domain`）。
4. 输入你要绑定的域名（如 `portfolio.example.com` 或 `example.com`），点击 **继续**（`Continue`）。
5. 按域名类型完成解析：
   - **根域名（Apex Domain，如 `example.com`）**：需先将该域名接入 Cloudflare DNS（在域名注册商处修改名称服务器 Nameservers 指向 Cloudflare），随后系统会自动添加记录并签发免费 HTTPS 证书。
   - **子域名（Subdomain，如 `portfolio.example.com`）**：
     - 域名已在 Cloudflare DNS 托管：确认后自动添加 `CNAME` 记录。
     - 域名在外部 DNS 服务商（阿里云/腾讯云/DNSPod 等）：添加一条 `CNAME` 记录指向 `mark-demo.pages.dev`。

> **防坑提醒（`522` 错误）**：切勿跳过控制台 **设置自定义域** 步骤而直接在 DNS 后台手配 `CNAME` 指向 `*.pages.dev`，否则访问该域名会触发 **`522` 错误**。

---

## 四、常见问题与注意事项

1. **之前已按“直接上传（Direct Upload）”建了同名项目怎么办？**
   - Cloudflare **不支持**把“直接上传”项目原地切换为“Git 集成”。请进入该旧项目删除后再按第一节重新导入 Git 仓库（或换个新项目名创建）。
2. **如何暂停自动部署或切换生产分支？**
   - 进入 **Workers 和 Pages → `mark-demo` → 设置（`Settings`）→ 构建和部署（`Builds & deployments`）**，即可随时修改生产分支或管理自动构建开关。
3. **单文件大小限制**
   - Cloudflare Pages 单个静态文件上限为 **25 MiB**，切勿把大体积 `.mp4` 视频直接提交到 Git 仓库。展示视频推荐托管至 **Cloudflare R2**（每月 10GB 免费存储 + 无限免费出口流量），再将直链填入 `js/data.js`（详见 [README.md](./README.md)）。
4. **文档文件会不会影响网页浏览？**
   - 网站默认入口仍是 `index.html`，完全不影响访问者正常浏览；如果你介意他人通过手动输入 `/README.md` 访问仓库说明文件，平时可将非网页文档放到独立分支或仅保留必要说明。
