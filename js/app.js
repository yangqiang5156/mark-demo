/**
 * 个人作品展业网站交互主逻辑
 * ============================================================
 * 功能模块：
 * - 首屏个人名片、数据战绩、履历、技能、评价、联系方式渲染
 * - 平台分类筛选 Tab、关键词实时搜索、排序切换
 * - 作品详情沉浸式弹窗（微信公众号阅读器 / 视频分镜模拟播放 / 小红书多图轮播）
 * - URL Hash 深链接（#work=wx-01）支持直接分享单篇作品
 * - 一键复制（含 file:// 降级方案）与全局 Toast 轻提示
 * - 移动端底部导航滚动高亮与触摸滑动切图
 */

(function () {
  const DATA = window.PORTFOLIO_DATA;
  const CR = window.CoverRenderer;

  if (!DATA || !CR) {
    console.error('缺少 PORTFOLIO_DATA 或 CoverRenderer');
    return;
  }

  const esc = CR.escapeXml;

  // 应用状态
  const state = {
    platform: 'all',
    search: '',
    sort: 'featured',
    activeWork: null,
    xhsSlideIndex: 0,
    videoStepIndex: 0,
    videoViewMode: 'player',
    videoTimer: null
  };

  // DOM 缓存
  const els = {
    brandMark: document.getElementById('brand-mark'),
    brandName: document.getElementById('brand-name'),
    heroCard: document.getElementById('hero-card'),
    filterTabs: document.getElementById('filter-tabs'),
    searchInput: document.getElementById('search-input'),
    sortSelect: document.getElementById('sort-select'),
    resultCount: document.getElementById('result-count'),
    worksGrid: document.getElementById('works-grid'),
    experienceList: document.getElementById('experience-list'),
    skillsPanel: document.getElementById('skills-panel'),
    testimonialsGrid: document.getElementById('testimonials-grid'),
    contactCard: document.getElementById('contact-card'),
    footerCopy: document.getElementById('footer-copy'),
    modal: document.getElementById('work-modal'),
    modalHeaderLeft: document.getElementById('modal-header-left'),
    modalBody: document.getElementById('modal-body'),
    btnCloseModal: document.getElementById('btn-close-modal'),
    btnCopyWorkLink: document.getElementById('btn-copy-work-link'),
    btnShareTop: document.getElementById('btn-share-top'),
    btnShareMobile: document.getElementById('btn-share-mobile'),
    btnThemeToggle: document.getElementById('btn-theme-toggle'),
    toastContainer: document.getElementById('toast-container')
  };

  // ============================================================
  // 通用工具函数
  // ============================================================
  function showToast(message) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    els.toastContainer.appendChild(toast);
    requestAnimationFrame(() => {
      toast.classList.add('is-show');
    });
    setTimeout(() => {
      toast.classList.remove('is-show');
      setTimeout(() => toast.remove(), 220);
    }, 2400);
  }

  function copyText(text, successMsg) {
    const value = String(text || '');
    const done = () => showToast(successMsg || '已复制到剪贴板');

    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard
        .writeText(value)
        .then(done)
        .catch(() => fallbackCopy(value, done));
    } else {
      fallbackCopy(value, done);
    }
  }

  function fallbackCopy(value, onDone) {
    const ta = document.createElement('textarea');
    ta.value = value;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      onDone();
    } catch (err) {
      showToast('复制失败，请手动长按复制');
    }
    ta.remove();
  }

  function getShareUrl(workId) {
    const base = window.location.href.split('#')[0];
    return workId ? `${base}#work=${encodeURIComponent(workId)}` : base;
  }

  function getPlatformClass(work) {
    if (work.platform === 'video' && work.subPlatform === '微信视频号') {
      return 'video is-channel';
    }
    return work.platform;
  }

  /**
   * 安全过滤媒体/链接 URL
   * - 支持 https://、http://、//（自动补全为 https://）与本地相对路径
   * - allowDataImage=true 时仅额外放行 data:image/（用于 <img> 预览）
   * - 严格拒绝 javascript:、vbscript: 等危险协议
   */
  function sanitizeUrl(url, options) {
    const raw = String(url || '').trim();
    if (!raw) return '';
    if (raw.startsWith('//')) {
      return 'https:' + raw;
    }
    if (/^https?:\/\//i.test(raw)) {
      return raw;
    }
    if (options && options.allowDataImage && /^data:image\/(?:png|jpeg|jpg|webp|gif|svg\+xml)[;,]/i.test(raw)) {
      return raw;
    }
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(raw)) {
      return '';
    }
    return raw;
  }

  function normalizeImageEntry(entry) {
    if (!entry) return null;
    if (typeof entry === 'string') {
      const url = sanitizeUrl(entry, { allowDataImage: true });
      return url ? { url, caption: '' } : null;
    }
    if (typeof entry === 'object' && entry.url) {
      const url = sanitizeUrl(entry.url, { allowDataImage: true });
      return url ? { url, caption: String(entry.caption || '') } : null;
    }
    return null;
  }

  function getXhsMedia(work) {
    const rawImages = (work.xhs && Array.isArray(work.xhs.images) && work.xhs.images) || [];
    const photos = rawImages.map(normalizeImageEntry).filter(Boolean);
    if (photos.length > 0) {
      return { mode: 'images', items: photos };
    }
    const slides = (work.xhs && Array.isArray(work.xhs.slides) && work.xhs.slides) || [];
    return { mode: 'slides', items: slides };
  }

  function getWorkCoverImage(work) {
    const direct = sanitizeUrl(work.coverImage, { allowDataImage: true });
    if (direct) return direct;
    if (work.platform === 'xiaohongshu') {
      const media = getXhsMedia(work);
      if (media.mode === 'images' && media.items[0]) {
        return media.items[0].url;
      }
    }
    return '';
  }

  function getOriginalLinkLabel(work) {
    if (work.platform === 'wechat') return '查看公众号原文 ↗';
    if (work.platform === 'xiaohongshu') return '去小红书看原笔记 ↗';
    if (work.subPlatform === '微信视频号') return '去视频号看原视频 ↗';
    if (work.subPlatform === '抖音') return '去抖音看原视频 ↗';
    return '查看原平台作品 ↗';
  }

  function hasRealVideo(work) {
    const v = work && work.video;
    if (!v) return false;
    return Boolean(sanitizeUrl(v.videoUrl) || sanitizeUrl(v.embedUrl));
  }

  function renderXhsSlideHtml(work, media, slideIndex) {
    const total = media.items.length;
    if (!total) return '';
    if (media.mode === 'images') {
      const photo = media.items[slideIndex] || media.items[0];
      const safeHref = sanitizeUrl(photo.url);
      const openOrig = safeHref
        ? `<a class="xhs-photo-open" href="${esc(safeHref)}" target="_blank" rel="noopener noreferrer">查看原图 ↗</a>`
        : '';
      const caption = photo.caption
        ? `<div class="xhs-photo-caption">${esc(photo.caption)}</div>`
        : '';
      return `
        <div class="xhs-photo-card">
          <div class="xhs-photo-top">
            <span class="xhs-photo-page">${slideIndex + 1} / ${total}</span>
            ${openOrig}
          </div>
          <div class="xhs-photo-frame">
            <img src="${esc(photo.url)}" alt="${esc(work.title)} 第 ${slideIndex + 1} 张" loading="eager">
          </div>
          ${caption}
        </div>
      `;
    }
    return CR.renderXhsSlide(work, slideIndex);
  }

  function renderRealVideoPlayerHtml(work) {
    const v = work.video || {};
    const videoUrl = sanitizeUrl(v.videoUrl);
    const embedUrl = sanitizeUrl(v.embedUrl);
    const posterUrl = sanitizeUrl(v.posterUrl || getWorkCoverImage(work), { allowDataImage: true });
    const isHorizontal = v.aspectRatio === '16/9';
    const ratioClass = isHorizontal ? 'is-horizontal' : 'is-vertical';

    if (videoUrl) {
      return `
        <div class="real-video-shell ${ratioClass}">
          <video
            class="real-video-el"
            src="${esc(videoUrl)}"
            ${posterUrl ? `poster="${esc(posterUrl)}"` : ''}
            controls
            playsinline
            webkit-playsinline
            preload="metadata"
          >
            当前浏览器暂不支持原生视频播放。
          </video>
        </div>
      `;
    }

    if (embedUrl) {
      return `
        <div class="embed-video-shell ${ratioClass}">
          <iframe
            src="${esc(embedUrl)}"
            title="${esc(work.title)}"
            loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowfullscreen
            scrolling="no"
            frameborder="0"
          ></iframe>
        </div>
      `;
    }

    return '';
  }

  function renderVideoStoryboardHtml(work) {
    const steps = (work.video && work.video.storyboard) || [];
    if (!steps.length) return '';
    return `
      <div id="video-frame-container">
        ${CR.renderVideoFrame(work, state.videoStepIndex)}
      </div>

      <div class="video-controls-bar">
        <span style="font-size:12.5px;color:var(--text-tertiary);">点击下方时间轴节点，切换对应分镜画面与口播台词</span>
        <button type="button" class="btn btn-accent btn-sm" id="btn-video-autoplay">▶ 模拟连播分镜</button>
      </div>

      <div class="video-step-pills" id="video-step-pills">
        ${steps
          .map(
            (st, idx) => `
              <button type="button" class="video-step-btn${idx === state.videoStepIndex ? ' active' : ''}" data-step="${idx}">
                <div class="video-step-time">${esc(st.time)}</div>
                <div class="video-step-name">${esc(st.stage)}</div>
                <div class="video-step-purpose">${esc(st.purpose)}</div>
              </button>
            `
          )
          .join('')}
      </div>
    `;
  }

  function pauseModalMedia() {
    els.modalBody.querySelectorAll('video').forEach((v) => {
      try {
        v.pause();
      } catch (err) {
        // 忽略暂停异常
      }
    });
  }

  // ============================================================
  // 静态板块渲染
  // ============================================================
  function renderProfile() {
    const p = DATA.profile;
    els.brandMark.textContent = p.initials;
    els.brandName.textContent = p.name;
    els.footerCopy.textContent = `© 2026 ${p.name} · 个人作品展业网站`;

    // 将主标语在中文逗号处分为两段，后半段赋予暖橙至浅金渐变高光
    const parts = String(p.headline || '').split('，');
    const headlineHtml =
      parts.length >= 2
        ? `${esc(parts[0])}，<span class="hero-highlight">${esc(parts.slice(1).join('，'))}</span>`
        : esc(p.headline);

    const tagsHtml = p.tags.map((t) => `<span class="hero-tag">${esc(t)}</span>`).join('');
    const metricsHtml = DATA.metrics
      .map(
        (m, idx) => `
          <div class="metric-card${idx === 0 ? ' is-featured' : ''}">
            <div class="metric-value">${esc(m.value)}</div>
            <div class="metric-label">${esc(m.label)}</div>
            <div class="metric-sub">${esc(m.sub)}</div>
          </div>
        `
      )
      .join('');

    els.heroCard.innerHTML = `
      <div class="hero-left">
        <span class="hero-status">
          <span class="status-dot"></span>
          ${esc(p.statusBadge)}
        </span>

        <h1 class="hero-headline">${headlineHtml}</h1>

        <div class="hero-profile-row">
          <div class="hero-avatar">${CR.renderAvatar(p)}</div>
          <div>
            <div class="hero-name-line">
              <span class="hero-name">${esc(p.name)}</span>
              <span class="hero-en">${esc(p.englishName)}</span>
            </div>
            <p class="hero-meta">${esc(p.role)} ｜ ${esc(p.location)} ｜ ${esc(p.experienceYears)}</p>
          </div>
        </div>

        <p class="hero-bio">${esc(p.bio)}</p>
        <div class="hero-tags">${tagsHtml}</div>

        <div class="hero-cta">
          <a href="#works" class="btn btn-accent btn-lg">探索爆款作品集 ↓</a>
          <a href="#contact" class="btn btn-glass btn-lg">联系合作 / 预约面试</a>
          <button type="button" class="btn btn-glass-subtle btn-lg" id="btn-hero-copy-wx">复制微信号</button>
        </div>
      </div>

      <div class="hero-right">
        <div class="metrics-bento" aria-label="核心数据战绩">
          ${metricsHtml}
        </div>
        <div class="hero-platforms-bar" aria-label="覆盖内容平台">
          <span class="hero-platforms-label">深耕平台矩阵</span>
          <div class="hero-platforms-list">
            <span class="hero-platform-chip"><i style="background:#07C160;"></i>微信公众号</span>
            <span class="hero-platform-chip"><i style="background:#FE2C55;"></i>抖音</span>
            <span class="hero-platform-chip"><i style="background:#10B981;"></i>微信视频号</span>
            <span class="hero-platform-chip"><i style="background:#FF2442;"></i>小红书</span>
          </div>
        </div>
      </div>
    `;

    document.getElementById('btn-hero-copy-wx').addEventListener('click', () => {
      copyText(p.wechatId, `已复制微信号：${p.wechatId}`);
    });
  }

  function renderFilterTabs() {
    const counts = { all: DATA.works.length };
    for (const w of DATA.works) {
      counts[w.platform] = (counts[w.platform] || 0) + 1;
    }

    els.filterTabs.innerHTML = DATA.platforms
      .map((pl) => {
        const isActive = state.platform === pl.key;
        const dot =
          pl.key === 'all'
            ? ''
            : `<span class="tab-dot" style="background:${pl.color};"></span>`;
        return `
          <button
            type="button"
            role="tab"
            aria-selected="${isActive}"
            class="filter-tab${isActive ? ' active' : ''}"
            data-platform="${esc(pl.key)}"
          >
            ${dot}
            <span>${esc(pl.label)}</span>
            <span class="tab-count">${counts[pl.key] || 0}</span>
          </button>
        `;
      })
      .join('');
  }

  function getFilteredWorks() {
    const kw = state.search.trim().toLowerCase();
    let list = DATA.works.filter((w) => {
      if (state.platform !== 'all' && w.platform !== state.platform) return false;
      if (!kw) return true;
      const haystack = [
        w.title,
        w.summary,
        w.subPlatform,
        w.account,
        w.badge,
        ...(w.tags || [])
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(kw);
    });

    if (state.sort === 'heat') {
      list = [...list].sort((a, b) => (b.heatScore || 0) - (a.heatScore || 0));
    } else if (state.sort === 'date') {
      list = [...list].sort((a, b) => (b.dateTs || 0) - (a.dateTs || 0));
    } else {
      list = [...list].sort((a, b) => {
        if (Boolean(b.featured) !== Boolean(a.featured)) {
          return b.featured ? 1 : -1;
        }
        return (b.dateTs || 0) - (a.dateTs || 0);
      });
    }
    return list;
  }

  function renderWorks() {
    const list = getFilteredWorks();
    const total = DATA.works.length;
    els.resultCount.textContent =
      list.length === total
        ? `共展示 ${total} 篇代表作（公众号 / 抖音视频号 / 小红书）`
        : `已筛选出 ${list.length} / ${total} 篇作品`;

    if (list.length === 0) {
      els.worksGrid.innerHTML = `
        <div class="empty-state">
          <h3>没有找到匹配的作品</h3>
          <p>试试更换关键词，或重置筛选查看全部爆款内容。</p>
          <button type="button" class="btn btn-primary" id="btn-reset-filters">重置筛选条件</button>
        </div>
      `;
      document.getElementById('btn-reset-filters').addEventListener('click', () => {
        state.platform = 'all';
        state.search = '';
        state.sort = 'featured';
        els.searchInput.value = '';
        els.sortSelect.value = 'featured';
        renderFilterTabs();
        renderWorks();
      });
      return;
    }

    els.worksGrid.innerHTML = list
      .map((w) => {
        const isVideo = w.platform === 'video';
        const isXhs = w.platform === 'xiaohongshu';
        const xhsMedia = isXhs ? getXhsMedia(w) : null;
        const xhsCount = xhsMedia ? xhsMedia.items.length : w.slideCount || 0;
        const coverImgUrl = getWorkCoverImage(w);
        const previewStats = (w.stats || []).slice(0, 3);
        const actionText = isVideo
          ? hasRealVideo(w)
            ? '播放成片与复盘 →'
            : '查看视频分镜脚本 →'
          : isXhs
          ? xhsMedia.mode === 'images'
            ? `滑动查看 ${xhsCount} 张实拍 →`
            : `滑动查看 ${xhsCount} 图轮播 →`
          : '阅读文章精选与复盘 →';

        const videoOverlay = isVideo
          ? `
            <div class="video-play-overlay" aria-hidden="true">
              <span class="play-circle">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                  <polygon points="8 5 19 12 8 19 8 5"/>
                </svg>
              </span>
            </div>
            <span class="cover-bottom-pill">${esc(w.duration)}</span>
          `
          : '';

        const xhsBadge = isXhs
          ? `<span class="cover-bottom-pill">${xhsCount} ${xhsMedia.mode === 'images' ? '张实拍' : '图轮播'}</span>`
          : '';

        const coverVisual = coverImgUrl
          ? `<div class="work-cover-fallback">${CR.renderCardCover(w)}</div><img class="work-cover-img" src="${esc(coverImgUrl)}" alt="${esc(w.title)}" loading="lazy" onerror="this.remove()">`
          : CR.renderCardCover(w);

        return `
          <article class="work-card" tabindex="0" role="button" data-work-id="${esc(w.id)}" aria-label="查看作品：${esc(w.title)}">
            <div class="work-cover">
              ${coverVisual}
              <span class="cover-badge">${esc(w.badge)}</span>
              ${videoOverlay}
              ${xhsBadge}
            </div>

            <div class="work-body">
              <div class="work-meta-top">
                <span class="platform-pill ${getPlatformClass(w)}">${esc(w.subPlatform)}</span>
                <span class="work-date">${esc(w.date)}</span>
              </div>

              <h3 class="work-title">${esc(w.title)}</h3>
              <p class="work-summary">${esc(w.summary)}</p>

              <div class="work-tags">
                ${(w.tags || []).map((t) => `<span class="work-tag">#${esc(t)}</span>`).join('')}
              </div>

              <div class="work-stats-row">
                ${previewStats
                  .map(
                    (s) => `
                      <div class="work-stat">
                        <span class="work-stat-val">${esc(s.value)}</span>
                        <span class="work-stat-lbl">${esc(s.label)}</span>
                      </div>
                    `
                  )
                  .join('')}
              </div>

              <span class="work-card-action">${actionText}</span>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderExperience() {
    els.experienceList.innerHTML = DATA.experiences
      .map(
        (exp) => `
          <div class="timeline-card">
            <div class="timeline-top">
              <h3 class="timeline-role">${esc(exp.role)}</h3>
              <span class="timeline-period">${esc(exp.period)}</span>
            </div>
            <div class="timeline-org">
              <span class="timeline-type">${esc(exp.type)}</span>
              <span>${esc(exp.company)} · ${esc(exp.location)}</span>
            </div>
            <ul class="timeline-list">
              ${exp.highlights.map((h) => `<li>${esc(h)}</li>`).join('')}
            </ul>
            <div class="timeline-metrics">
              ${exp.metrics.map((m) => `<span class="timeline-metric-pill">${esc(m)}</span>`).join('')}
            </div>
          </div>
        `
      )
      .join('');

    els.skillsPanel.innerHTML = `
      <h3 class="skills-panel-title">核心技能与工具栈</h3>
      ${DATA.skills
        .map(
          (g) => `
            <div>
              <div class="skill-group-name">${esc(g.category)}</div>
              <div class="skill-chips">
                ${g.items.map((item) => `<span class="skill-chip">${esc(item)}</span>`).join('')}
              </div>
            </div>
          `
        )
        .join('')}
    `;

    els.testimonialsGrid.innerHTML = DATA.testimonials
      .map((t, idx) => {
        const toneClass = `tone-${idx % 3}`;
        const initial = String(t.author || '').trim().slice(0, 1) || '评';
        const tagHtml = t.tag ? `<span class="testimonial-tag">${esc(t.tag)}</span>` : '';
        return `
          <figure class="testimonial-card">
            <div class="testimonial-top">
              <svg class="testimonial-quote-icon" width="28" height="22" viewBox="0 0 32 24" fill="currentColor" aria-hidden="true">
                <path d="M0 14.4C0 6.8 4.4 1.8 12.6 0l1.4 2.8C9.2 4.4 7 7.4 6.6 11.4H12V24H0v-9.6zm18 0C18 6.8 22.4 1.8 30.6 0L32 2.8c-4.8 1.6-7 4.6-7.4 8.6H30V24H18v-9.6z"/>
              </svg>
              ${tagHtml}
            </div>
            <blockquote class="testimonial-quote">${esc(t.quote)}</blockquote>
            <figcaption class="testimonial-footer">
              <span class="testimonial-avatar ${toneClass}" aria-hidden="true">${esc(initial)}</span>
              <div class="testimonial-person">
                <div class="testimonial-author">${esc(t.author)}</div>
                <div class="testimonial-title">${esc(t.title)}</div>
              </div>
            </figcaption>
          </figure>
        `;
      })
      .join('');
  }

  function renderContact() {
    const p = DATA.profile;
    els.contactCard.innerHTML = `
      <div>
        <span class="section-eyebrow">Let's Work Together</span>
        <h2 class="contact-title">期待与你聊内容、聊增长、聊下一个爆款</h2>
        <p class="contact-desc">如果你正在寻找能兼顾内容质感与数据结果的伙伴，欢迎随时联系我获取更多完整案例与数据截图。</p>
        <div class="cooperation-list">
          ${DATA.cooperationDirections
            .map(
              (item) => `
                <div class="cooperation-item">
                  <h4>${esc(item.title)}</h4>
                  <p>${esc(item.desc)}</p>
                </div>
              `
            )
            .join('')}
        </div>
      </div>

      <div class="contact-actions-panel">
        <div class="contact-row">
          <div>
            <div class="contact-row-label">微信联系</div>
            <div class="contact-row-value">${esc(p.wechatId)}</div>
          </div>
          <button type="button" class="btn btn-copy-light" data-copy="${esc(p.wechatId)}" data-copy-msg="已复制微信号：${esc(p.wechatId)}">复制</button>
        </div>

        <div class="contact-row">
          <div>
            <div class="contact-row-label">电子邮箱</div>
            <div class="contact-row-value">${esc(p.email)}</div>
          </div>
          <button type="button" class="btn btn-copy-light" data-copy="${esc(p.email)}" data-copy-msg="已复制邮箱：${esc(p.email)}">复制</button>
        </div>

        <div class="contact-row">
          <div>
            <div class="contact-row-label">全网矩阵账号</div>
            <div class="contact-row-value" style="font-size:12.5px;font-weight:500;">${esc(p.matrixAccounts)}</div>
          </div>
        </div>

        <div class="contact-bottom-btns">
          <button type="button" class="btn btn-accent" id="btn-share-contact">复制主页分享链接</button>
          <button type="button" class="btn btn-outline" id="btn-print-contact">打印 / 导出 PDF</button>
        </div>
      </div>
    `;

    els.contactCard.querySelectorAll('[data-copy]').forEach((btn) => {
      btn.addEventListener('click', () => {
        copyText(btn.dataset.copy, btn.dataset.copyMsg);
      });
    });
    document.getElementById('btn-share-contact').addEventListener('click', () => {
      copyText(getShareUrl(''), '已复制主页链接，可直接发送给 HR 或合作方');
    });
    document.getElementById('btn-print-contact').addEventListener('click', () => {
      window.print();
    });
  }

  // ============================================================
  // 作品详情弹窗逻辑
  // ============================================================
  function stopVideoAutoPlay() {
    if (state.videoTimer) {
      clearInterval(state.videoTimer);
      state.videoTimer = null;
    }
    const toggleBtn = document.getElementById('btn-video-autoplay');
    if (toggleBtn) {
      toggleBtn.textContent = '▶ 模拟连播分镜';
    }
  }

  function renderSidePanel(work) {
    const origUrl = sanitizeUrl(work.originalUrl);
    const origBtnHtml = origUrl
      ? `<a class="btn btn-outline btn-original-link" href="${esc(origUrl)}" target="_blank" rel="noopener noreferrer" style="width:100%;">${esc(getOriginalLinkLabel(work))}</a>`
      : '';

    return `
      <aside class="modal-side">
        <div class="side-panel">
          <h4 class="side-panel-title">核心数据表现（模拟数据）</h4>
          <div class="detail-stats-grid">
            ${(work.stats || [])
              .map(
                (s) => `
                  <div class="detail-stat-item">
                    <div class="detail-stat-val">${esc(s.value)}</div>
                    <div class="detail-stat-lbl">${esc(s.label)}</div>
                  </div>
                `
              )
              .join('')}
          </div>
        </div>

        <div class="side-panel">
          <h4 class="side-panel-title">爆款创作复盘</h4>
          <div class="review-item">
            <span class="review-label">选题洞察</span>
            <p class="review-text">${esc(work.review.insight)}</p>
          </div>
          <div class="review-item">
            <span class="review-label">结构亮点</span>
            <p class="review-text">${esc(work.review.structure)}</p>
          </div>
          <div class="review-item">
            <span class="review-label">转化与影响</span>
            <p class="review-text">${esc(work.review.result)}</p>
          </div>
        </div>

        ${origBtnHtml}

        <button type="button" class="btn btn-primary" id="btn-side-copy-link" style="width:100%;">
          分享这篇作品链接
        </button>
      </aside>
    `;
  }

  function buildWechatModalContent(work) {
    const sections = (work.article && work.article.sections) || [];
    return `
      <div class="modal-grid">
        <div>
          <h3 class="modal-main-title" id="modal-title">${esc(work.title)}</h3>
          <div class="modal-meta-row">
            <span>公众号：${esc(work.account)}</span>
            <span>·</span>
            <span>${esc(work.date)}</span>
            <span>·</span>
            <span>${esc(work.readTime)}</span>
          </div>
          <div class="wx-article-box">
            <p class="wx-article-lead">${esc(work.article.lead)}</p>
            ${sections
              .map((sec) => {
                const imgUrl = sanitizeUrl(sec.image, { allowDataImage: true });
                const imgHtml = imgUrl
                  ? `<figure class="wx-section-figure"><img src="${esc(imgUrl)}" alt="${esc(sec.heading)}" loading="lazy" onerror="this.parentElement.remove()"></figure>`
                  : '';
                return `
                  <div class="wx-section">
                    <h4>${esc(sec.heading)}</h4>
                    <p>${esc(sec.body)}</p>
                    ${imgHtml}
                    ${sec.quote ? `<blockquote class="wx-quote">${esc(sec.quote)}</blockquote>` : ''}
                  </div>
                `;
              })
              .join('')}
          </div>
        </div>
        ${renderSidePanel(work)}
      </div>
    `;
  }

  function buildVideoModalContent(work) {
    const steps = (work.video && work.video.storyboard) || [];
    const realVideo = hasRealVideo(work);
    const hasStoryboard = steps.length > 0;
    const modeTabsHtml =
      realVideo && hasStoryboard
        ? `
          <div class="video-mode-tabs" role="tablist" aria-label="视频查看模式">
            <button type="button" role="tab" class="video-mode-tab${state.videoViewMode === 'player' ? ' active' : ''}" data-video-mode="player" aria-selected="${state.videoViewMode === 'player'}">▶ 播放成片</button>
            <button type="button" role="tab" class="video-mode-tab${state.videoViewMode === 'storyboard' ? ' active' : ''}" data-video-mode="storyboard" aria-selected="${state.videoViewMode === 'storyboard'}">分镜脚本拆解</button>
          </div>
        `
        : '';

    const stageContent = realVideo
      ? state.videoViewMode === 'storyboard' && hasStoryboard
        ? renderVideoStoryboardHtml(work)
        : renderRealVideoPlayerHtml(work)
      : renderVideoStoryboardHtml(work);

    return `
      <div class="modal-grid">
        <div class="video-player-wrap">
          <div>
            <h3 class="modal-main-title" id="modal-title">${esc(work.title)}</h3>
            <div class="modal-meta-row">
              <span>${esc(work.video.platformLabel)}</span>
              <span>·</span>
              <span>时长 ${esc(work.video.duration)}</span>
              <span>·</span>
              <span>${esc(work.video.bgm)}</span>
            </div>
          </div>

          ${modeTabsHtml}

          <div id="video-stage-content">
            ${stageContent}
          </div>
        </div>
        ${renderSidePanel(work)}
      </div>
    `;
  }

  function buildXhsModalContent(work) {
    const media = getXhsMedia(work);
    const count = media.items.length;
    const modeDesc = media.mode === 'images' ? '实拍图' : '图文';
    return `
      <div class="modal-grid">
        <div class="xhs-carousel-wrap">
          <div>
            <h3 class="modal-main-title" id="modal-title">${esc(work.title)}</h3>
            <div class="modal-meta-row">
              <span>小红书：@${esc(work.account)}</span>
              <span>·</span>
              <span>${esc(work.date)}</span>
              <span>·</span>
              <span>共 ${count} 页${modeDesc}（支持左右滑动 / 方向键切换）</span>
            </div>
          </div>

          <div class="xhs-stage" id="xhs-stage">
            <div id="xhs-slide-container">${renderXhsSlideHtml(work, media, state.xhsSlideIndex)}</div>
          </div>

          <div class="xhs-controls-bar">
            <button type="button" class="xhs-nav-btn" id="btn-xhs-prev" aria-label="上一页">‹ 上一页</button>
            <div class="xhs-dots" id="xhs-dots">
              ${media.items
                .map(
                  (_, idx) =>
                    `<button type="button" class="xhs-dot${idx === state.xhsSlideIndex ? ' active' : ''}" data-slide="${idx}" aria-label="切换到第 ${idx + 1} 页"></button>`
                )
                .join('')}
            </div>
            <button type="button" class="xhs-nav-btn" id="btn-xhs-next" aria-label="下一页">下一页 ›</button>
          </div>

          <div class="xhs-caption-box">
            <p>${esc(work.xhs.caption)}</p>
            <div class="xhs-hashtags">
              ${(work.xhs.hashtags || []).map((tag) => `<span class="xhs-hashtag">${esc(tag)}</span>`).join('')}
            </div>
          </div>
        </div>
        ${renderSidePanel(work)}
      </div>
    `;
  }

  function updateVideoStep(work, index) {
    const steps = (work.video && work.video.storyboard) || [];
    if (!steps.length) return;
    state.videoStepIndex = (index + steps.length) % steps.length;
    const container = document.getElementById('video-frame-container');
    if (container) {
      container.innerHTML = CR.renderVideoFrame(work, state.videoStepIndex);
    }
    document.querySelectorAll('.video-step-btn').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.step) === state.videoStepIndex);
    });
  }

  function bindVideoStoryboardEvents(work) {
    document.querySelectorAll('.video-step-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        stopVideoAutoPlay();
        updateVideoStep(work, Number(btn.dataset.step));
      });
    });

    const autoBtn = document.getElementById('btn-video-autoplay');
    if (autoBtn) {
      autoBtn.addEventListener('click', () => {
        if (state.videoTimer) {
          stopVideoAutoPlay();
          return;
        }
        autoBtn.textContent = '⏸ 暂停连播';
        state.videoTimer = setInterval(() => {
          updateVideoStep(work, state.videoStepIndex + 1);
        }, 2600);
      });
    }
  }

  function updateXhsSlide(work, index) {
    const media = getXhsMedia(work);
    const total = media.items.length;
    if (!total) return;
    state.xhsSlideIndex = (index + total) % total;
    const container = document.getElementById('xhs-slide-container');
    if (container) {
      container.innerHTML = renderXhsSlideHtml(work, media, state.xhsSlideIndex);
    }
    document.querySelectorAll('.xhs-dot').forEach((dot) => {
      dot.classList.toggle('active', Number(dot.dataset.slide) === state.xhsSlideIndex);
    });
  }

  function bindModalPlatformEvents(work) {
    const sideCopyBtn = document.getElementById('btn-side-copy-link');
    if (sideCopyBtn) {
      sideCopyBtn.addEventListener('click', () => {
        copyText(getShareUrl(work.id), '已复制该作品直达链接');
      });
    }

    if (work.platform === 'video') {
      document.querySelectorAll('.video-mode-tab').forEach((tab) => {
        tab.addEventListener('click', () => {
          const nextMode = tab.dataset.videoMode;
          if (!nextMode || nextMode === state.videoViewMode) return;
          stopVideoAutoPlay();
          pauseModalMedia();
          state.videoViewMode = nextMode;
          document.querySelectorAll('.video-mode-tab').forEach((btn) => {
            const active = btn.dataset.videoMode === nextMode;
            btn.classList.toggle('active', active);
            btn.setAttribute('aria-selected', String(active));
          });
          const stage = document.getElementById('video-stage-content');
          if (stage) {
            stage.innerHTML =
              nextMode === 'storyboard'
                ? renderVideoStoryboardHtml(work)
                : renderRealVideoPlayerHtml(work);
            if (nextMode === 'storyboard') {
              bindVideoStoryboardEvents(work);
            }
          }
        });
      });

      if (!hasRealVideo(work) || state.videoViewMode === 'storyboard') {
        bindVideoStoryboardEvents(work);
      }
    }

    if (work.platform === 'xiaohongshu') {
      const prevBtn = document.getElementById('btn-xhs-prev');
      const nextBtn = document.getElementById('btn-xhs-next');
      if (prevBtn) prevBtn.addEventListener('click', () => updateXhsSlide(work, state.xhsSlideIndex - 1));
      if (nextBtn) nextBtn.addEventListener('click', () => updateXhsSlide(work, state.xhsSlideIndex + 1));

      document.querySelectorAll('.xhs-dot').forEach((dot) => {
        dot.addEventListener('click', () => updateXhsSlide(work, Number(dot.dataset.slide)));
      });

      // 移动端左右触摸滑动切图
      const stage = document.getElementById('xhs-stage');
      if (stage) {
        let startX = 0;
        stage.addEventListener(
          'touchstart',
          (e) => {
            startX = e.changedTouches[0].clientX;
          },
          { passive: true }
        );
        stage.addEventListener(
          'touchend',
          (e) => {
            const dx = e.changedTouches[0].clientX - startX;
            if (Math.abs(dx) > 40) {
              updateXhsSlide(work, dx < 0 ? state.xhsSlideIndex + 1 : state.xhsSlideIndex - 1);
            }
          },
          { passive: true }
        );
      }
    }
  }

  function openWorkModal(workId, pushHash = true) {
    const work = DATA.works.find((w) => w.id === workId);
    if (!work) return;

    stopVideoAutoPlay();
    pauseModalMedia();
    state.activeWork = work;
    state.xhsSlideIndex = 0;
    state.videoStepIndex = 0;
    state.videoViewMode = hasRealVideo(work) ? 'player' : 'storyboard';

    els.modalHeaderLeft.innerHTML = `
      <span class="platform-pill ${getPlatformClass(work)}">${esc(work.subPlatform)}</span>
      <span class="modal-header-account">${esc(work.account)} · ${esc(work.badge)}</span>
    `;

    // 顶栏动态维护「查看原平台作品」快捷跳转按钮
    const prevOrigLink = document.getElementById('modal-original-link-top');
    if (prevOrigLink) prevOrigLink.remove();
    const topOrigUrl = sanitizeUrl(work.originalUrl);
    if (topOrigUrl && els.btnCopyWorkLink && els.btnCopyWorkLink.parentElement) {
      const link = document.createElement('a');
      link.id = 'modal-original-link-top';
      link.className = 'btn btn-outline btn-sm modal-original-top-btn';
      link.href = topOrigUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = getOriginalLinkLabel(work);
      els.btnCopyWorkLink.parentElement.insertBefore(link, els.btnCopyWorkLink);
    }

    if (work.platform === 'wechat') {
      els.modalBody.innerHTML = buildWechatModalContent(work);
    } else if (work.platform === 'video') {
      els.modalBody.innerHTML = buildVideoModalContent(work);
    } else {
      els.modalBody.innerHTML = buildXhsModalContent(work);
    }

    bindModalPlatformEvents(work);

    els.modal.hidden = false;
    document.body.classList.add('modal-open');
    els.modalBody.scrollTop = 0;
    requestAnimationFrame(() => {
      els.modal.classList.add('is-open');
    });

    if (pushHash && window.location.hash !== `#work=${work.id}`) {
      history.replaceState(null, '', `#work=${encodeURIComponent(work.id)}`);
    }
  }

  function closeWorkModal() {
    if (!state.activeWork) return;
    stopVideoAutoPlay();
    pauseModalMedia();
    state.activeWork = null;
    els.modal.classList.remove('is-open');
    document.body.classList.remove('modal-open');

    if (window.location.hash.startsWith('#work=')) {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }

    setTimeout(() => {
      if (!state.activeWork) {
        els.modal.hidden = true;
        // 关闭后清空内容，确保视频/B站 iframe 彻底停止播放
        els.modalBody.innerHTML = '';
        const topLink = document.getElementById('modal-original-link-top');
        if (topLink) topLink.remove();
      }
    }, 220);
  }

  // ============================================================
  // 全局事件绑定与滚动高亮
  // ============================================================
  function bindEvents() {
    // 平台筛选
    els.filterTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('.filter-tab');
      if (!btn) return;
      state.platform = btn.dataset.platform;
      renderFilterTabs();
      renderWorks();
    });

    // 搜索与排序
    els.searchInput.addEventListener('input', (e) => {
      state.search = e.target.value;
      renderWorks();
    });

    els.sortSelect.addEventListener('change', (e) => {
      state.sort = e.target.value;
      renderWorks();
    });

    // 点击或键盘打开作品卡片
    els.worksGrid.addEventListener('click', (e) => {
      const card = e.target.closest('.work-card');
      if (!card) return;
      openWorkModal(card.dataset.workId);
    });

    els.worksGrid.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const card = e.target.closest('.work-card');
      if (!card) return;
      e.preventDefault();
      openWorkModal(card.dataset.workId);
    });

    // 弹窗关闭与分享
    els.btnCloseModal.addEventListener('click', closeWorkModal);
    els.modal.addEventListener('click', (e) => {
      if (e.target === els.modal) closeWorkModal();
    });
    els.btnCopyWorkLink.addEventListener('click', () => {
      if (!state.activeWork) return;
      copyText(getShareUrl(state.activeWork.id), '已复制作品直达链接');
    });

    // 键盘快捷键：ESC 关闭弹窗，左右键切换小红书轮播
    document.addEventListener('keydown', (e) => {
      if (!state.activeWork) return;
      if (e.key === 'Escape') {
        closeWorkModal();
      } else if (state.activeWork.platform === 'xiaohongshu') {
        if (e.key === 'ArrowLeft') updateXhsSlide(state.activeWork, state.xhsSlideIndex - 1);
        if (e.key === 'ArrowRight') updateXhsSlide(state.activeWork, state.xhsSlideIndex + 1);
      }
    });

    // 顶栏深/浅主题一键切换（默认全站深色黑曜石画廊，记忆访客偏好）
    const applyThemeMeta = (theme) => {
      const isLight = theme === 'light';
      document.documentElement.setAttribute('data-theme', theme);
      const themeMeta = document.querySelector('meta[name="theme-color"]');
      if (themeMeta) {
        themeMeta.setAttribute('content', isLight ? '#FAF9F6' : '#08090D');
      }
      if (els.btnThemeToggle) {
        const label = isLight ? '切换暗夜画廊模式' : '切换浅色模式';
        els.btnThemeToggle.setAttribute('aria-label', label);
        els.btnThemeToggle.setAttribute('title', label);
      }
    };

    const currentTheme = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
    applyThemeMeta(currentTheme);

    if (els.btnThemeToggle) {
      els.btnThemeToggle.addEventListener('click', () => {
        const now = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
        const next = now === 'light' ? 'dark' : 'light';
        applyThemeMeta(next);
        try {
          localStorage.setItem('portfolio_theme', next);
        } catch (err) {
          // 忽略无痕模式存储异常
        }
        showToast(next === 'light' ? '已切换至浅色模式' : '已切换至暗夜画廊模式');
      });
    }

    // 顶部与移动端分享
    els.btnShareTop.addEventListener('click', () => {
      copyText(getShareUrl(''), '已复制主页链接，发给好友即可查看');
    });
    els.btnShareMobile.addEventListener('click', () => {
      copyText(getShareUrl(''), '已复制主页链接，发给好友即可查看');
    });

    // 监听 Hash 变化（支持浏览器前进/后退直达作品）
    window.addEventListener('hashchange', handleInitialHash);

    // 顶栏自适应深色首屏与浅色内容区滚动切换
    const header = document.querySelector('.site-header');
    const heroEl = document.getElementById('hero-section');
    if (header && heroEl) {
      const updateHeaderTone = () => {
        const rect = heroEl.getBoundingClientRect();
        const headerH = header.offsetHeight || 68;
        header.classList.toggle('is-scrolled', rect.bottom <= headerH + 8);
      };
      updateHeaderTone();
      window.addEventListener('scroll', updateHeaderTone, { passive: true });
      window.addEventListener('resize', updateHeaderTone, { passive: true });
    }

    // 滚动高亮桌面与移动端导航（基于参考线的 Scroll Spy，避免移动端高区块交集比例过小无法触发）
    const sections = ['works', 'experience', 'contact']
      .map((id) => document.getElementById(id))
      .filter(Boolean);

    if (sections.length) {
      let navClickLocked = false;
      let navClickLockTimer = null;
      let navIdleTimer = null;
      let scrollRafId = null;

      const setActiveNav = (id) => {
        document.querySelectorAll('[data-nav]').forEach((el) => {
          el.classList.toggle('active', el.dataset.nav === id);
        });
        document.querySelectorAll('[data-mobile-nav]').forEach((el) => {
          el.classList.toggle('active', el.dataset.mobileNav === id);
        });
      };

      const updateActiveNavByScroll = () => {
        scrollRafId = null;
        if (navClickLocked) return;

        const scrollBottom = window.scrollY + window.innerHeight;
        const docHeight = document.documentElement.scrollHeight;
        if (scrollBottom >= docHeight - 24) {
          setActiveNav(sections[sections.length - 1].id);
          return;
        }

        const headerH = header ? header.offsetHeight : 64;
        const probeY = headerH + 120;
        let currentId = sections[0].id;
        for (const sec of sections) {
          if (sec.getBoundingClientRect().top <= probeY) {
            currentId = sec.id;
          }
        }
        setActiveNav(currentId);
      };

      const releaseNavLock = (shouldSync) => {
        if (!navClickLocked) return;
        navClickLocked = false;
        if (navClickLockTimer) {
          clearTimeout(navClickLockTimer);
          navClickLockTimer = null;
        }
        if (navIdleTimer) {
          clearTimeout(navIdleTimer);
          navIdleTimer = null;
        }
        if (shouldSync) {
          updateActiveNavByScroll();
        }
      };

      const requestNavUpdate = () => {
        if (navClickLocked) {
          // 只要长距离平滑滚动还在进行，就续期空闲解锁计时器
          if (navIdleTimer) clearTimeout(navIdleTimer);
          navIdleTimer = setTimeout(() => releaseNavLock(true), 220);
          return;
        }
        if (scrollRafId !== null) return;
        scrollRafId = requestAnimationFrame(updateActiveNavByScroll);
      };

      // 点击导航项时立即高亮目标图标，锁定至平滑滚动结束（防止长距离滚动中途闪烁/回跳）
      document.querySelectorAll('[data-nav], [data-mobile-nav]').forEach((link) => {
        link.addEventListener('click', () => {
          const targetId = link.dataset.nav || link.dataset.mobileNav;
          if (!targetId) return;
          setActiveNav(targetId);
          navClickLocked = true;
          if (navClickLockTimer) clearTimeout(navClickLockTimer);
          if (navIdleTimer) clearTimeout(navIdleTimer);
          navClickLockTimer = setTimeout(() => releaseNavLock(true), 2400);
          navIdleTimer = setTimeout(() => releaseNavLock(true), 220);
        });
      });

      // 支持 scrollend 的浏览器在平滑滚动结束瞬间精准解锁
      window.addEventListener('scrollend', () => releaseNavLock(true), { passive: true });

      // 用户主动触摸或滚轮滑动时立即解除点击锁
      window.addEventListener('touchstart', () => releaseNavLock(false), { passive: true });
      window.addEventListener('wheel', () => releaseNavLock(false), { passive: true });

      window.addEventListener('scroll', requestNavUpdate, { passive: true });
      window.addEventListener('resize', requestNavUpdate, { passive: true });
      updateActiveNavByScroll();
    }
  }

  function handleInitialHash() {
    const hash = window.location.hash || '';
    if (hash.startsWith('#work=')) {
      const workId = decodeURIComponent(hash.slice('#work='.length));
      if (DATA.works.some((w) => w.id === workId)) {
        openWorkModal(workId, false);
      }
    }
  }

  // 初始化入口
  function init() {
    renderProfile();
    renderFilterTabs();
    renderWorks();
    renderExperience();
    renderContact();
    bindEvents();
    handleInitialHash();
  }

  init();
})();
