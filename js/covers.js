/**
 * 纯前端 SVG 视觉封面、头像、小红书多图轮播与视频分镜预览渲染器
 * ============================================================
 * 设计目标：
 * - 零外链图片依赖，100% 本地秒开，永不裂图
 * - 针对公众号 / 短视频 / 小红书三大平台生成差异化高质感视觉
 * - 严格转义 XML 特殊字符并自动处理中文标题折行
 */

(function () {
  function escapeXml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * 按视觉宽度智能折行（保持连续英文/数字单词完整不断开）
   */
  function wrapText(text, maxUnits, maxLines) {
    const raw = String(text || '').replace(/\r/g, '');
    const paragraphs = raw.split('\n');
    const lines = [];

    const unitWidth = (str) => {
      let total = 0;
      for (const ch of str) {
        total += /[\u4e00-\u9fa5\u3000-\u303f\uff00-\uffef]/.test(ch) ? 1 : 0.56;
      }
      return total;
    };

    for (const para of paragraphs) {
      // 拆分为连续英文/数字块、空白或单个中文字符
      const tokens = para.match(/[A-Za-z0-9.+%-]+|\s+|./g) || [];
      let current = '';
      let units = 0;

      for (const tok of tokens) {
        const w = unitWidth(tok);
        if (units + w > maxUnits && current.trim().length > 0) {
          lines.push(current.trimEnd());
          current = tok.trimStart();
          units = unitWidth(current);
          if (lines.length >= maxLines) break;
        } else {
          current += tok;
          units += w;
        }
      }
      if (current.trim() && lines.length < maxLines) {
        lines.push(current.trimEnd());
      }
      if (lines.length >= maxLines) break;
    }

    const compactRaw = raw.replace(/\s+/g, '');
    const compactLines = lines.join('').replace(/\s+/g, '');
    if (lines.length === maxLines && compactRaw.length > compactLines.length) {
      const last = lines[maxLines - 1];
      lines[maxLines - 1] = last.slice(0, Math.max(1, last.length - 1)) + '…';
    }
    return lines;
  }

  /**
   * 渲染首屏个人头像 SVG
   */
  function renderAvatar(profile) {
    const initials = escapeXml((profile && profile.initials) || '林');
    return `
      <svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${escapeXml(profile.name)}头像">
        <defs>
          <linearGradient id="avatarGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#18181B"/>
            <stop offset="55%" stop-color="#27272A"/>
            <stop offset="100%" stop-color="#EA580C"/>
          </linearGradient>
        </defs>
        <rect width="120" height="120" rx="32" fill="url(#avatarGrad)"/>
        <circle cx="96" cy="24" r="22" fill="#FFFFFF" fill-opacity="0.1"/>
        <circle cx="24" cy="100" r="28" fill="#FB923C" fill-opacity="0.22"/>
        <!-- 简约人物剪影 -->
        <circle cx="60" cy="44" r="17" fill="#FAF9F6"/>
        <path d="M28 96c2-17 15-26 32-26s30 9 32 26" fill="#FAF9F6"/>
        <!-- 右下角印章 -->
        <rect x="74" y="76" width="34" height="22" rx="7" fill="#EA580C"/>
        <text x="91" y="91" text-anchor="middle" fill="#FFFFFF" font-size="11" font-weight="700" font-family="-apple-system, 'PingFang SC', sans-serif">${initials}</text>
      </svg>
    `;
  }

  /**
   * 微信公众号 16:9 杂志感封面
   */
  function renderWechatCover(work) {
    const id = work.id;
    const t = work.theme;
    const lines = wrapText(work.title, 15.5, 3);
    const titleSvg = lines
      .map(
        (line, idx) =>
          `<text x="36" y="${142 + idx * 40}" fill="#FFFFFF" font-size="28" font-weight="700" letter-spacing="0.3" font-family="-apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif">${escapeXml(line)}</text>`
      )
      .join('');

    return `
      <svg viewBox="0 0 640 380" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="bg-${id}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${t.bgStart}"/>
            <stop offset="100%" stop-color="${t.bgEnd}"/>
          </linearGradient>
        </defs>
        <rect width="640" height="380" fill="url(#bg-${id})"/>
        <!-- 装饰几何与网格线条 -->
        <circle cx="570" cy="70" r="140" fill="${t.accent}" fill-opacity="0.14"/>
        <circle cx="540" cy="340" r="120" fill="#FFFFFF" fill-opacity="0.06"/>
        <line x1="36" y1="92" x2="604" y2="92" stroke="#FFFFFF" stroke-opacity="0.16" stroke-width="1"/>
        <line x1="36" y1="292" x2="604" y2="292" stroke="#FFFFFF" stroke-opacity="0.16" stroke-width="1"/>

        <!-- 顶部栏目徽章 -->
        <rect x="36" y="38" width="136" height="32" rx="16" fill="#07C160"/>
        <text x="104" y="59" text-anchor="middle" fill="#FFFFFF" font-size="14" font-weight="700" font-family="-apple-system, 'PingFang SC', sans-serif">公众号 · 精选长文</text>
        <text x="190" y="59" fill="#FFFFFF" fill-opacity="0.82" font-size="15" font-weight="500" font-family="-apple-system, 'PingFang SC', sans-serif">${escapeXml(t.eyebrow)}</text>

        <!-- 主标题 -->
        ${titleSvg}

        <!-- 右侧视觉数字水印 -->
        <text x="604" y="254" text-anchor="end" fill="${t.accent}" fill-opacity="0.24" font-size="72" font-weight="800" font-family="-apple-system, 'PingFang SC', sans-serif">${escapeXml(t.bigNum)}</text>

        <!-- 底部账号与读完提示 -->
        <circle cx="48" cy="330" r="12" fill="#FFFFFF" fill-opacity="0.2"/>
        <text x="48" y="335" text-anchor="middle" fill="#FFFFFF" font-size="12" font-weight="700" font-family="-apple-system, 'PingFang SC', sans-serif">文</text>
        <text x="70" y="335" fill="#FFFFFF" fill-opacity="0.9" font-size="15" font-weight="600" font-family="-apple-system, 'PingFang SC', sans-serif">${escapeXml(work.account)}</text>
        <text x="604" y="335" text-anchor="end" fill="${t.accent}" font-size="15" font-weight="700" font-family="-apple-system, 'PingFang SC', sans-serif">${escapeXml(work.readTime)} →</text>
      </svg>
    `;
  }

  /**
   * 抖音 / 微信视频号封面
   */
  function renderVideoCover(work) {
    const id = work.id;
    const t = work.theme;
    const isDouyin = work.subPlatform === '抖音';
    const lines = wrapText(work.title, 12.2, 3);
    const titleSvg = lines
      .map(
        (line, idx) =>
          `<text x="36" y="${150 + idx * 42}" fill="#FFFFFF" font-size="29" font-weight="800" font-family="-apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif">${escapeXml(line)}</text>`
      )
      .join('');

    return `
      <svg viewBox="0 0 640 380" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="vbg-${id}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${t.bgStart}"/>
            <stop offset="100%" stop-color="${t.bgEnd}"/>
          </linearGradient>
        </defs>
        <rect width="640" height="380" fill="url(#vbg-${id})"/>
        <!-- 电影感斜光与虚线取景框 -->
        <polygon points="410,0 640,0 640,380 280,380" fill="#FFFFFF" fill-opacity="0.04"/>
        <rect x="20" y="20" width="600" height="340" rx="16" fill="none" stroke="#FFFFFF" stroke-opacity="0.14" stroke-dasharray="8 8"/>

        <!-- 平台标签 -->
        <rect x="36" y="38" width="112" height="32" rx="8" fill="${isDouyin ? '#FE2C55' : '#07C160'}"/>
        <text x="92" y="59" text-anchor="middle" fill="#FFFFFF" font-size="14" font-weight="700" font-family="-apple-system, 'PingFang SC', sans-serif">${escapeXml(work.subPlatform)}</text>
        <text x="162" y="59" fill="#FFFFFF" fill-opacity="0.82" font-size="14" font-weight="600" font-family="-apple-system, 'PingFang SC', sans-serif">REC ● ${escapeXml(t.eyebrow)}</text>

        <!-- 主标题 -->
        ${titleSvg}

        <!-- 底部高光播放指标 -->
        <rect x="36" y="294" width="188" height="38" rx="19" fill="#FFFFFF" fill-opacity="0.14"/>
        <text x="54" y="319" fill="${t.accent}" font-size="16" font-weight="800" font-family="-apple-system, 'PingFang SC', sans-serif">▶ ${escapeXml(t.bigNum)} 播放</text>

        <!-- 右侧声波装饰柱 -->
        <g transform="translate(460, 294)" fill="${t.accent}" fill-opacity="0.55">
          <rect x="0" y="16" width="7" height="22" rx="3.5"/>
          <rect x="13" y="6" width="7" height="32" rx="3.5"/>
          <rect x="26" y="12" width="7" height="26" rx="3.5"/>
          <rect x="39" y="2" width="7" height="36" rx="3.5"/>
          <rect x="52" y="14" width="7" height="24" rx="3.5"/>
        </g>

        <!-- 模拟底部进度条 -->
        <rect x="36" y="346" width="568" height="4" rx="2" fill="#FFFFFF" fill-opacity="0.2"/>
        <rect x="36" y="346" width="230" height="4" rx="2" fill="${t.accent}"/>
      </svg>
    `;
  }

  /**
   * 小红书图文封面（高对比度干货笔记大字报风格）
   */
  function renderXhsCover(work) {
    const id = work.id;
    const t = work.theme;
    const firstSlide = (work.xhs && work.xhs.slides && work.xhs.slides[0]) || {};
    const titleLines = wrapText(work.title, 12.5, 3);
    const titleSvg = titleLines
      .map(
        (line, idx) =>
          `<text x="52" y="${164 + idx * 44}" fill="#18181B" font-size="30" font-weight="800" font-family="-apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif">${escapeXml(line)}</text>`
      )
      .join('');

    const chips = (firstSlide.points || work.tags || []).slice(0, 3);
    const chipSvg = chips
      .map((chip, idx) => {
        const x = 52 + idx * 144;
        return `
          <rect x="${x}" y="294" width="132" height="34" rx="10" fill="${t.accent}" fill-opacity="0.12"/>
          <text x="${x + 66}" y="316" text-anchor="middle" fill="${t.accent}" font-size="14" font-weight="700" font-family="-apple-system, 'PingFang SC', sans-serif">✓ ${escapeXml(chip.slice(0, 6))}</text>
        `;
      })
      .join('');

    return `
      <svg viewBox="0 0 640 380" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="xbg-${id}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${t.bgStart}"/>
            <stop offset="100%" stop-color="${t.bgEnd}"/>
          </linearGradient>
        </defs>
        <rect width="640" height="380" fill="url(#xbg-${id})"/>
        <!-- 内嵌小红书纸张卡片 -->
        <rect x="26" y="24" width="588" height="332" rx="22" fill="#FFFFFF" stroke="${t.accent}" stroke-opacity="0.18" stroke-width="2"/>
        <!-- 柔和几何装饰，避开右上角数据徽章 -->
        <circle cx="546" cy="210" r="68" fill="${t.accent}" fill-opacity="0.06"/>
        <circle cx="580" cy="148" r="24" fill="${t.accent}" fill-opacity="0.08"/>

        <!-- 顶部小红书胶囊 -->
        <rect x="52" y="54" width="142" height="32" rx="16" fill="${t.accent}"/>
        <text x="123" y="75" text-anchor="middle" fill="#FFFFFF" font-size="13.5" font-weight="700" font-family="-apple-system, 'PingFang SC', sans-serif">小红书 · ${escapeXml(t.bigNum)}</text>
        <text x="208" y="75" fill="#52525B" font-size="14" font-weight="600" font-family="-apple-system, 'PingFang SC', sans-serif">${escapeXml(t.eyebrow)}</text>

        <!-- 荧光笔下划线 -->
        <rect x="50" y="156" width="260" height="16" rx="4" fill="${t.accent}" fill-opacity="0.16"/>

        <!-- 大标题 -->
        ${titleSvg}

        <!-- 关键词标签 -->
        ${chipSvg}
      </svg>
    `;
  }

  /**
   * 对外统一封面入口
   */
  function renderCardCover(work) {
    if (work.platform === 'wechat') return renderWechatCover(work);
    if (work.platform === 'video') return renderVideoCover(work);
    return renderXhsCover(work);
  }

  /**
   * 渲染小红书详情弹窗内的单页图文幻灯片（HTML 模板）
   */
  function renderXhsSlide(work, slideIndex) {
    const slides = (work.xhs && work.xhs.slides) || [];
    const total = slides.length;
    const s = slides[slideIndex] || slides[0];
    if (!s) return '';

    const isDark = s.type === 'cover' || s.type === 'summary';
    const textColor = s.fg || (isDark ? '#FFFFFF' : '#18181B');
    const accent = s.accent || work.theme.accent || '#FF2442';
    const titleHtml = escapeXml(s.title).replace(/\n/g, '<br>');

    if (s.type === 'cover') {
      const chipHtml = (s.points || [])
        .map(
          (p) =>
            `<span class="xhs-slide-chip" style="background:${s.chipBg || 'rgba(255,255,255,0.2)'};color:${textColor};">${escapeXml(p)}</span>`
        )
        .join('');
      return `
        <div class="xhs-slide-card is-cover" style="background:${s.bg};color:${textColor};">
          <div class="xhs-slide-top">
            <span class="xhs-slide-badge">${escapeXml(s.tag)}</span>
            <span class="xhs-slide-page">${slideIndex + 1} / ${total}</span>
          </div>
          <div class="xhs-slide-main">
            <h4 class="xhs-slide-title">${titleHtml}</h4>
            <p class="xhs-slide-sub">${escapeXml(s.subtitle)}</p>
          </div>
          <div class="xhs-slide-chips">${chipHtml}</div>
        </div>
      `;
    }

    const listHtml = (s.points || [])
      .map(
        (pt, idx) => `
          <div class="xhs-slide-point" style="border-color:${isDark ? 'rgba(255,255,255,0.16)' : 'rgba(24,24,27,0.08)'};background:${isDark ? 'rgba(255,255,255,0.08)' : '#FFFFFF'};">
            <span class="xhs-point-num" style="background:${accent};color:${isDark ? '#18181B' : '#FFFFFF'};">0${idx + 1}</span>
            <span class="xhs-point-text">${escapeXml(pt)}</span>
          </div>
        `
      )
      .join('');

    return `
      <div class="xhs-slide-card" style="background:${s.bg};color:${textColor};">
        <div class="xhs-slide-top">
          <span class="xhs-slide-badge" style="color:${accent};background:${isDark ? 'rgba(255,255,255,0.14)' : 'rgba(24,24,27,0.06)'};">${escapeXml(s.tag)}</span>
          <span class="xhs-slide-page" style="opacity:0.7;">${slideIndex + 1} / ${total}</span>
        </div>
        <h4 class="xhs-slide-heading">${titleHtml}</h4>
        <p class="xhs-slide-sub" style="opacity:0.78;">${escapeXml(s.subtitle)}</p>
        <div class="xhs-slide-list">${listHtml}</div>
        <div class="xhs-slide-footer" style="opacity:0.6;">@${escapeXml(work.account)} · 向左滑继续看</div>
      </div>
    `;
  }

  /**
   * 渲染视频详情弹窗的分镜画面预览
   */
  function renderVideoFrame(work, stepIndex) {
    const steps = (work.video && work.video.storyboard) || [];
    const step = steps[stepIndex] || steps[0];
    if (!step) return '';
    const t = work.theme;
    const progress = ((stepIndex + 1) / Math.max(steps.length, 1)) * 100;

    return `
      <div class="video-screen" style="background:linear-gradient(145deg, ${t.bgStart}, ${t.bgEnd});">
        <div class="video-screen-top">
          <span class="video-live-pill">
            <span class="video-rec-dot"></span>
            ${escapeXml(work.subPlatform)} · 分镜 ${stepIndex + 1}/${steps.length}
          </span>
          <span class="video-time-pill">${escapeXml(step.time)}</span>
        </div>

        <div class="video-screen-center">
          <span class="video-stage-tag" style="background:${t.accent};color:#18181B;">${escapeXml(step.stage)}</span>
          <p class="video-scene-desc">${escapeXml(step.scene)}</p>
        </div>

        <div class="video-subtitle-box">
          <span class="video-subtitle-label">口播字幕</span>
          <p class="video-subtitle-text">“${escapeXml(step.script)}”</p>
        </div>

        <div class="video-progress-track">
          <div class="video-progress-fill" style="width:${progress}%;background:${t.accent};"></div>
        </div>
      </div>
    `;
  }

  window.CoverRenderer = {
    escapeXml,
    renderAvatar,
    renderCardCover,
    renderXhsSlide,
    renderVideoFrame
  };
})();
