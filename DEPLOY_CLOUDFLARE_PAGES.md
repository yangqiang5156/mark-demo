# 通过 GitHub Release 自动部署到 Cloudflare Pages 操作指南

本文档介绍如何将本项目（`yangqiang5156/mark-demo`，主分支 `main`）配置为：**仅在发布 GitHub Release 后，通过 GitHub Actions 自动部署到 Cloudflare Pages**。

> **为什么要使用 Direct Upload + GitHub Actions 而不是默认 Git 集成？**
>
> Cloudflare Pages 默认绑定 GitHub 仓库后，**每次 `git push`** 都会触发构建部署。要实现“**仅在正式发布 GitHub Release 时上线**”，推荐使用 **Direct Upload 项目 + GitHub Actions（监听 `release: [published]` 事件）+ 官方 `cloudflare/wrangler-action@v3`** 方案。该方案还可与 Vercel 工作流并存，发布一次 Release 即可自动同步更新双平台。

---

## 一、前置准备

1. 已将本项目代码推送到 GitHub 仓库：`git@github.com:yangqiang5156/mark-demo.git`（分支 `main`）。
2. 拥有一个 [Cloudflare](https://dash.cloudflare.com/) 账号（免费版即可使用 Pages 与全球 CDN）。

---

## 二、在 Cloudflare 创建 Pages 项目（Direct Upload 模式）

请**不要**选择“Connect to Git”，而是使用 **Direct Upload** 方式创建项目（以下两种方式任选其一）：

### 方式 A：Cloudflare 网页控制台创建（推荐）
1. 登录 [Cloudflare 控制台](https://dash.cloudflare.com/)。
2. 左侧菜单进入 **Workers & Pages** → 点击 **Create**。
3. 切换到 **Pages** 选项卡，点击 **Use direct upload**（使用直接上传）→ **Get started**。
4. 填写项目名称：`mark-demo`（后续工作流中的 `--project-name` 需与此保持一致；若名称被占用可改用其他唯一名称，例如 `zhixia-portfolio`）。
5. 点击 **Create project** 完成初始化（页面提示上传文件时可暂不手动上传，直接退出即可，后续由 GitHub Actions 自动上传）。

### 方式 B：本地使用 Wrangler 命令行创建
```bash
# 1. 登录 Cloudflare（会打开浏览器授权）
npx wrangler login

# 2. 创建 Direct Upload Pages 项目
npx wrangler pages project create mark-demo --production-branch=main
```

> 若提示项目名已存在或被他人占用，请更换为唯一名称，并同步修改下文 YAML 中的 `--project-name=` 参数。

---

## 三、获取 Account ID 并创建 API Token

### 1. 获取 `CLOUDFLARE_ACCOUNT_ID`
1. 登录 Cloudflare 控制台，进入任意域名或 **Workers & Pages** 概览页。
2. 在页面右侧栏（或浏览器地址栏 `dash.cloudflare.com/<ACCOUNT_ID>/...` 中）即可复制 32 位十六进制字符串作为 **Account ID**。

### 2. 创建最小权限的 `CLOUDFLARE_API_TOKEN`
1. 点击右上角头像 → **My Profile** → 左侧选择 **API Tokens**。
2. 点击 **Create Token** → 拉到最下方找到 **Custom token**，点击 **Get started**。
3. 填写配置：
   - **Token name**：`github-actions-pages-mark-demo`
   - **Permissions（权限，遵循最小权限原则）**：
     - 第一栏：`Account`
     - 第二栏：`Cloudflare Pages`
     - 第三栏：`Edit`
   - **Account Resources**：`Include` → 选择你的 Cloudflare 账号
   - **TTL（可选）**：按安全需求设置有效期
4. 点击 **Continue to summary** → **Create Token**。
5. **立即复制生成的 Token**（页面关闭后不再显示）。

---

## 四、在 GitHub 仓库配置 Secrets

打开 GitHub 仓库 `yangqiang5156/mark-demo`：
路径：**Settings → Secrets and variables → Actions → New repository secret**

依次添加以下 **2 个 Repository secrets**：

| Secret 名称 | 填写内容 | 获取位置 |
| --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | 具备 `Cloudflare Pages: Edit` 权限的 Token | Cloudflare 控制台 → My Profile → API Tokens |
| `CLOUDFLARE_ACCOUNT_ID` | 32 位账户 ID | Cloudflare 控制台 → Workers & Pages 右侧栏 |

---

## 五、添加 GitHub Actions 工作流

在项目根目录创建 `.github/workflows/deploy-cloudflare-pages.yml`，写入以下内容：

```yaml
name: Deploy to Cloudflare Pages on Release

on:
  release:
    types: [published]
  # 可选：支持在 GitHub Actions 页面手动触发重新部署
  workflow_dispatch:

concurrency:
  group: cloudflare-pages-${{ github.ref }}
  cancel-in-progress: false

permissions:
  contents: read
  deployments: write

jobs:
  deploy:
    name: Publish to Cloudflare Pages
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Prepare static site files
        run: |
          rm -rf dist
          mkdir -p dist
          cp index.html dist/
          cp -r css js dist/
          # 如果以后新增了 assets/、images/、favicon.ico 等静态资源，
          # 请取消下面注释或按需补充复制命令：
          # [ -d assets ] && cp -r assets dist/ || true
          # [ -f favicon.ico ] && cp favicon.ico dist/ || true

      - name: Deploy to Cloudflare Pages
        uses: cloudflare/wrangler-action@v3
        with:
          apiToken: ${{ secrets.CLOUDFLARE_API_TOKEN }}
          accountId: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
          command: pages deploy dist --project-name=mark-demo --branch=main
```

### 为什么先整理到 `dist/` 目录再部署？
- 只上传网页真正需要的 `index.html`、`css/` 和 `js/`，避免把 `README.md`、`DEPLOY_*.md`、`LICENSE` 及 `.github/` 等仓库文件暴露到线上。
- **提醒**：如果你未来在项目中新增了图片目录（如 `assets/`、`images/`）或站点图标（如 `favicon.ico`），记得同步更新 `Prepare static site files` 步骤中的 `cp` 命令，否则线上会出现 404。

---

## 六、提交代码并发布 GitHub Release 触发部署

### 1. 推送工作流到 `main` 分支

```bash
git add .github/workflows/deploy-cloudflare-pages.yml
git commit -m "ci: 添加 GitHub Release 自动部署 Cloudflare Pages 工作流"
git push origin main
```

### 2. 创建 GitHub Release

#### 方式 A：GitHub 网页端操作
1. 打开仓库首页，点击右侧 **Releases → Draft a new release**（或 **Create a new release**）。
2. 在 **Choose a tag** 输入版本号（例如 `v1.0.0`），选择 `Create new tag: v1.0.0 on publish`。
3. **Target** 确认选择 `main` 分支。
4. 填写标题和发布说明，点击 **Publish release**（不要保存为草稿或勾选预发布）。

#### 方式 B：使用 GitHub CLI（`gh`）命令行发布
```bash
gh release create v1.0.0 --target main --title "v1.0.0 首次上线" --notes "个人作品展业网站首次发布"
```

> **与 Vercel 双平台并行部署**：如果项目中同时存在 `.github/workflows/deploy-vercel.yml` 和 `.github/workflows/deploy-cloudflare-pages.yml`，每次发布 Release 都会**自动并行触发两个平台同时上线**，互不干扰。

---

## 七、查看部署结果与绑定自定义域名

### 1. 查看部署日志与线上地址
1. 进入 GitHub 仓库的 **Actions** 页面 → **Deploy to Cloudflare Pages on Release** → 查看最新任务日志。
2. 成功后在日志末尾会打印类似 `https://xxxxxxxx.mark-demo.pages.dev` 的预览地址，以及正式生产地址 `https://mark-demo.pages.dev`（以你实际创建的项目名为准）。
3. 也可在 Cloudflare 控制台 → **Workers & Pages → mark-demo → Deployments** 查看所有历史版本并支持一键回滚。

### 2. 绑定自定义域名
1. 在 Cloudflare 控制台打开 **Workers & Pages → mark-demo**。
2. 切换到 **Custom domains** 选项卡，点击 **Set up a custom domain**。
3. 输入你的域名（例如 `portfolio.example.com`）：
   - 若域名已托管在 Cloudflare DNS，系统会自动添加解析并签发免费 HTTPS 证书。
   - 若域名托管在外部服务商（如阿里云/腾讯云/DNSPod），按提示添加一条指向 `mark-demo.pages.dev` 的 `CNAME` 记录即可，验证通过后自动开启 HTTPS。

---

## 八、常见问题排查

1. **报错 `Project not found` / `A project with this name does not exist`**
   - 确认已在 Cloudflare 创建了对应名称的 Pages 项目，且 YAML 中 `--project-name=mark-demo` 与控制台中的项目名称**完全一致**（区分大小写/连字符），同时 `CLOUDFLARE_ACCOUNT_ID` 属于该项目所在的账户。
2. **报错 `Authentication error [code: 10000]` 或 `403 Forbidden`**
   - 检查 `CLOUDFLARE_API_TOKEN` 是否粘贴完整、是否过期。
   - 确认 Token 权限包含 `Account → Cloudflare Pages → Edit`，且 `Account Resources` 包含了当前账号。
3. **上线后新增的图片/图标显示 404**
   - 检查 `.github/workflows/deploy-cloudflare-pages.yml` 中 `Prepare static site files` 步骤是否已复制对应文件或目录到 `dist/`。
4. **普通 `git push` 也触发了 Cloudflare 自动构建**
   - 如果此前曾通过 **Connect to Git** 绑定过该仓库，请进入 **Workers & Pages → 项目 → Settings → Builds & deployments**，将关联断开或关闭自动构建，避免与 Release 工作流重复部署。
5. **想临时不发 Release 手动测试一次部署**
   - 进入 GitHub 仓库 → **Actions → Deploy to Cloudflare Pages on Release** → 点击右侧 **Run workflow** → 选择 `main` 分支运行即可。
