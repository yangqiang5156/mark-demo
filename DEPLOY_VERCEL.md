# 通过 GitHub Release 自动部署到 Vercel 操作指南

本文档介绍如何将本项目（`yangqiang5156/mark-demo`，主分支 `main`）配置为：**仅在发布 GitHub Release 后，通过 GitHub Actions 自动部署到 Vercel 生产环境**。

> **为什么要使用 GitHub Actions 而不是 Vercel 默认 Git 集成？**
>
> Vercel 默认绑定 GitHub 仓库后，**每次 `git push`** 都会触发自动部署。如果你的目标是“**只有正式发布 GitHub Release 时才上线生产环境**”，推荐使用 **GitHub Actions（监听 `release: [published]` 事件）+ Vercel CLI** 方案，既精准控制发布时机，又支持在 Actions 页面随时手动触发回滚或重部署。

---

## 一、前置准备

1. 已将本项目代码推送到 GitHub 仓库：`git@github.com:yangqiang5156/mark-demo.git`（分支 `main`）。
2. 拥有一个 [Vercel](https://vercel.com/) 账号（可直接用 GitHub 账号登录）。
3. 本地已安装 Node.js（建议 LTS 18+）与 npm，用于执行一次性的项目关联操作。

---

## 二、本地关联 Vercel 项目并获取 ID

在本地项目根目录 `/Users/markyang/courses-demo/mark-demo` 下执行以下命令：

```bash
# 1. 全局安装 Vercel CLI（如已安装可跳过）
npm i -g vercel

# 2. 登录 Vercel 账号（按终端提示在浏览器确认授权）
vercel login

# 3. 关联或创建 Vercel 项目
vercel link
```

执行 `vercel link` 时按如下提示选择：
- `Set up and deploy?` → 选择 `Y`（或按提示仅关联项目）
- `Which scope?` → 选择你的个人或团队 Scope
- `Link to existing project?` → 如果是首次创建选择 `N`
- `What’s your project’s name?` → 输入 `mark-demo`（也可自定义）
- `In which directory is your code located?` → 直接回车（默认为当前根目录 `./`）
- 提示未检测到构建框架（纯静态 HTML/CSS/JS）→ 全部保持默认即可

完成后，本地会生成 `.vercel/project.json` 文件，查看其内容：

```bash
cat .vercel/project.json
```

示例输出如下：

```json
{
  "projectId": "prj_xxxxxxxxxxxxxxxxxxxxxxxx",
  "orgId": "team_xxxxxxxxxxxxxxxxxxxxxxxx"
}
```

请记下这两个值：
- `orgId` → 对应后续 GitHub Secret `VERCEL_ORG_ID`
- `projectId` → 对应后续 GitHub Secret `VERCEL_PROJECT_ID`

### 重要：将 `.vercel` 加入 `.gitignore`

避免把本地项目关联缓存误提交到 Git 仓库：

```bash
grep -qxF '.vercel' .gitignore 2>/dev/null || echo '.vercel' >> .gitignore
```

---

## 三、创建 Vercel 访问令牌（`VERCEL_TOKEN`）

1. 登录 [Vercel 控制台](https://vercel.com/account/tokens)。
2. 点击右上角 **Create Token**。
3. 填写配置：
   - **Token Name**：例如 `github-actions-mark-demo`
   - **Scope**：选择你的项目所属 Scope（个人账号或团队）
   - **Expiration**：根据安全偏好选择（如 `1 year` 或 `No Expiration`，到期前需更新 Secret）
4. 点击 **Create**，立即复制生成的 Token（只显示一次）。

---

## 四、在 GitHub 仓库配置 Secrets

打开 GitHub 仓库 `yangqiang5156/mark-demo`：
路径：**Settings → Secrets and variables → Actions → New repository secret**

依次添加以下 **3 个 Repository secrets**：

| Secret 名称 | 填写内容 | 获取位置 |
| --- | --- | --- |
| `VERCEL_TOKEN` | Vercel 访问令牌 | Vercel 控制台 → Account Settings → Tokens |
| `VERCEL_ORG_ID` | 组织/账号 ID | `.vercel/project.json` 中的 `orgId` |
| `VERCEL_PROJECT_ID` | 项目 ID | `.vercel/project.json` 中的 `projectId` |

---

## 五、添加 GitHub Actions 工作流与忽略配置

### 1. 创建 `.github/workflows/deploy-vercel.yml`

在项目根目录创建 `.github/workflows/deploy-vercel.yml`，写入以下内容：

```yaml
name: Deploy to Vercel on Release

on:
  release:
    types: [published]
  # 可选：支持在 GitHub Actions 页面手动触发重新部署
  workflow_dispatch:

concurrency:
  group: vercel-production-${{ github.ref }}
  cancel-in-progress: false

jobs:
  deploy:
    name: Build & Deploy to Vercel
    runs-on: ubuntu-latest
    env:
      VERCEL_ORG_ID: ${{ secrets.VERCEL_ORG_ID }}
      VERCEL_PROJECT_ID: ${{ secrets.VERCEL_PROJECT_ID }}
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: 20

      - name: Install Vercel CLI
        run: npm install --global vercel@latest

      - name: Pull Vercel environment information
        run: vercel pull --yes --environment=production --token=${{ secrets.VERCEL_TOKEN }}

      - name: Build project artifacts
        run: vercel build --prod --token=${{ secrets.VERCEL_TOKEN }}

      - name: Deploy project artifacts to Vercel
        run: vercel deploy --prebuilt --prod --token=${{ secrets.VERCEL_TOKEN }}
```

### 2. （推荐）创建 `.vercelignore` 排除非网页文件

纯静态站点默认会把仓库根目录一起上传，建议新建 `.vercelignore` 排除文档、工作流和许可证文件：

```text
.git
.github
.vercel
README.md
DEPLOY_VERCEL.md
DEPLOY_CLOUDFLARE_PAGES.md
LICENSE
```

> 若后续新增了本地草稿目录或笔记文件，也可以一并写入 `.vercelignore`。

---

## 六、提交代码并发布 GitHub Release 触发部署

### 1. 推送配置到 `main` 分支

```bash
git add .gitignore .vercelignore .github/workflows/deploy-vercel.yml
git commit -m "ci: 添加 GitHub Release 自动部署 Vercel 工作流"
git push origin main
```

### 2. 创建 GitHub Release

#### 方式 A：GitHub 网页端操作
1. 打开仓库首页，点击右侧 **Releases → Draft a new release**（或点击 **Create a new release**）。
2. 在 **Choose a tag** 输入新版本号，例如 `v1.0.0`，选择 `Create new tag: v1.0.0 on publish`。
3. **Target** 确认选择 `main` 分支。
4. 填写 **Release title**（如 `v1.0.0 首次上线`）和更新说明。
5. 点击绿色按钮 **Publish release**（不要勾选 *Set as a pre-release* 或 *Save draft*，因为工作流监听的是 `published` 事件）。

#### 方式 B：使用 GitHub CLI（`gh`）命令行发布
```bash
gh release create v1.0.0 --target main --title "v1.0.0 首次上线" --notes "个人作品展业网站首次发布"
```

---

## 七、查看部署结果与绑定自定义域名

### 1. 查看部署日志与线上地址
1. 发布 Release 后，进入 GitHub 仓库的 **Actions** 页面。
2. 点击 **Deploy to Vercel on Release** → 最新运行记录 → **Build & Deploy to Vercel**。
3. 在 `Deploy project artifacts to Vercel` 步骤日志末尾，即可看到本次部署生成的正式链接（形如 `https://mark-demo.vercel.app`）。
4. 也可以登录 [Vercel 控制台](https://vercel.com/dashboard) 查看该项目的部署历史、回滚版本与访问统计。

### 2. 绑定自定义域名
1. 在 Vercel 控制台打开 `mark-demo` 项目。
2. 进入 **Settings → Domains**，输入你的域名（如 `portfolio.example.com`）并点击 **Add**。
3. 按页面提示前往你的域名 DNS 解析后台添加对应的 `CNAME`（子域名）或 `A` 记录（根域名）。
4. DNS 生效后，Vercel 会自动签发并续期免费 HTTPS 证书。

---

## 八、常见问题排查

1. **普通 `git push` 也触发了 Vercel 自动部署怎么办？**
   - 说明 Vercel 项目同时连接了 GitHub 默认 Git 集成。进入 Vercel 项目 → **Settings → Git → Connected Git Repository**，点击 **Disconnect** 断开默认 Git 集成（不影响 GitHub Actions 通过 CLI 部署）。
2. **报错 `Error: The specified token is not valid` 或权限不足**
   - 检查 GitHub Secret `VERCEL_TOKEN` 是否粘贴完整（无多余空格/换行）、是否已过期，以及创建 Token 时选择的 **Scope** 是否与 `VERCEL_ORG_ID` 一致。
3. **报错 `Could not retrieve Project Settings`**
   - 核对 `VERCEL_ORG_ID` 与 `VERCEL_PROJECT_ID` 是否填反，需严格对应 `.vercel/project.json` 中的 `orgId` 与 `projectId`。
4. **国内访问速度偏慢怎么办？**
   - Vercel 默认分配的 `.vercel.app` 域名在国内网络环境可能不稳定或被限速，建议绑定自定义域名，或同时配合 Cloudflare Pages（见 [DEPLOY_CLOUDFLARE_PAGES.md](./DEPLOY_CLOUDFLARE_PAGES.md)）作为双节点部署方案。
5. **不小心把 `.vercel` 提交到了仓库怎么办？**
   - 执行 `git rm -r --cached .vercel && git commit -m "chore: remove .vercel cache" && git push`，并确认 `.gitignore` 中已包含 `.vercel`。
