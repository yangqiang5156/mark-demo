# 个人作品展业网站（mark-demo）

这是一个专为**自媒体创作者 / 新媒体从业者 / 职场新人**打造的纯静态前端个人作品展业网站。分享链接给 HR、面试官或品牌合作方后，对方可以在**电脑 Web 端**和**手机网页端**快速了解你的爆款作品、数据战绩、创作复盘与个人履历。

## 功能特点

- **三大平台作品集中展示（含完整模拟数据）**
  - **微信公众号**：10W+ 深度长文卡片与沉浸式长文阅读弹窗（精选段落、金句高亮、数据与复盘）
  - **微信视频号 / 抖音视频**：带播放量与时长角标的视频卡片、互动分镜脚本播放器（支持点击时间轴切换与模拟连播）
  - **小红书图文**：多图干货大字报卡片与轮播浏览器（支持按钮、圆点、键盘左右方向键及手机端触摸滑动翻页）
- **筛选、搜索与排序**：支持按平台切换（动态统计数量）、按标题/标签/平台关键词检索、按综合推荐/热度/时间排序。
- **个人履历与合作转化**：内置履历时间轴、核心技能标签组、前上级/合作方背书评价、一键复制微信号/邮箱/主页链接，以及“打印/导出 PDF”简历视图。
- **单篇作品直达分享**：每篇作品都支持独立深链接（例如 `#work=wx-01`），打开网址即可直达对应作品弹窗。
- **零外部依赖、双端自适应**：所有头像、图标、作品封面均由纯前端 SVG 生成，无需外链图片，支持直接双击打开或托管到任意静态平台。

## 目录结构

```text
mark-demo/
├── index.html       # 页面主结构与分享元信息
├── css/
│   └── styles.css   # 桌面端、平板与手机 H5 响应式样式 + 打印样式
├── js/
│   ├── data.js      # 所有个人资料、爆款作品、履历、技能数据（修改这里即可自定义）
│   ├── covers.js    # 纯前端 SVG 封面、头像、小红书图文与视频分镜渲染器
│   └── app.js       # 筛选、搜索、弹窗交互、轮播滑动与一键复制逻辑
└── README.md
```

## 本地预览

- **方式一（最简）**：直接用浏览器双击打开 `index.html`。
- **方式二（推荐）**：在当前目录下启动静态服务预览：

```bash
python3 -m http.server 8765
```

然后在浏览器访问 `http://localhost:8765`（手机可连接同一局域网后访问电脑 IP:8765）。

## 替换为你的真实数据

打开 `js/data.js`，按中文注释修改 `window.PORTFOLIO_DATA` 中的以下字段即可：

- `profile`：姓名、头衔、所在城市、简介、微信号、邮箱、全网账号矩阵名
- `metrics`：首屏 4 项核心数据指标
- `works`：公众号文章、抖音/视频号视频、小红书图文的内容、数据与创作复盘
- `experiences` / `skills` / `testimonials`：个人经历、技能标签与合作评价

## 配置真实视频、实拍图与原平台链接

网站原生支持以下真实媒体能力（**全部可选**，留空时自动回退到内置 SVG 封面和模拟预览）：

| 字段 | 位置 | 说明 |
| --- | --- | --- |
| `coverImage` | 每个作品顶层 | 真实封面图 URL（推荐对象存储直链或 `assets/xxx.jpg`），加载失败会自动回退 SVG 封面 |
| `originalUrl` | 每个作品顶层 | 公众号原文 / 抖音 / 视频号 / 小红书原作品链接，弹窗自动显示跳转按钮 |
| `video.videoUrl` | 视频作品 | MP4 视频直链（优先于 `embedUrl` 使用原生 `<video>` 播放） |
| `video.embedUrl` | 视频作品 | B 站等平台 `iframe` 嵌入地址，如 `https://player.bilibili.com/player.html?bvid=BVxxxx&high_quality=1&danmaku=0` |
| `video.posterUrl` | 视频作品 | 播放器预览封面图（不填则自动复用 `coverImage`） |
| `video.aspectRatio` | 视频作品 | 竖屏填 `'9/16'`（默认），横屏填 `'16/9'` |
| `xhs.images` | 小红书作品 | 实拍图列表，支持 `['url1', 'url2']` 或 `[{ url: 'url1', caption: '图注' }]` |
| `article.sections[i].image` | 公众号作品 | 可选正文插图 URL |

### 推荐视频托管方案：Cloudflare R2

不要把大体积 `.mp4` 直接提交到 GitHub 仓库（Cloudflare Pages 单文件上限 25MB）。推荐使用 **Cloudflare R2**（每月 10GB 免费存储 + 无限免费出口流量）：

1. 先用 `ffmpeg` 将视频压成网页秒开格式（H.264 + `faststart`）：

```bash
ffmpeg -i 原视频.mp4 -vcodec libx264 -crf 24 -preset fast -acodec aac -b:a 128k -movflags +faststart vd-01.mp4
```

2. 在 Cloudflare 控制台 → **R2 Object Storage** 创建 Bucket（如 `portfolio-media`），上传 `vd-01.mp4` 及封面图。
3. 在 Bucket 的 **Settings → Public Access → Custom Domains** 绑定自定义子域名（如 `media.example.com`），把获得的直链（如 `https://media.example.com/vd-01.mp4`）填入 `js/data.js` 的 `video.videoUrl`。

> 如果你填写了 `videoUrl` 或 `embedUrl`，弹窗内会自动出现「播放成片 / 分镜脚本拆解」切换胶囊，访客既能看真实成片也能看你的脚本复盘；关闭弹窗时会自动暂停并释放播放，避免后台继续出声。

## 免费上线部署

由于是纯静态网站，你可以直接推送到 GitHub 仓库后，使用以下任一平台零配置免费发布并获得可分享网址：

- **GitHub Pages**：仓库 Settings → Pages → 选择 `main` 分支根目录保存即可生成访问链接。
- **Vercel / Cloudflare Pages**：关联 GitHub 仓库，Framework Preset 选 `Other`，直接部署即可。
