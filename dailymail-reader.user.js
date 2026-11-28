// ==UserScript==
// @name         DailyMail Full Article Reader
// @namespace    http://tampermonkey.net/
// @version      1.13
// @description  Article-ranged progress, section dividers at every key point, guaranteed-smooth scrolling. Bottom song-style bar.
// @author       jimmytherat33
// @match        *://www.dailymail.com/*
// @match        *://www.dailymail.co.uk/*
// @downloadURL  https://raw.githubusercontent.com/jimmytherat33/dailymail-reader/main/dailymail-reader.user.js
// @updateURL    https://raw.githubusercontent.com/jimmytherat33/dailymail-reader/main/dailymail-reader.user.js
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  const ARTICLE_BODY_SEL = '[data-mol-fe-article-body]';
  const PARA_SEL = '.mol-para-with-font';
  const ARTICLE_URL_RE = /\/article-\d+/i;
  const PANEL_ID = 'dm-reader-panel';
  const BACKDROP_ID = 'dm-reader-backdrop';
  const BTN_ID = 'dm-reader-btn';
  const BAR_ID = 'dm-readbar';
  const FILL_ID = 'dm-readfill';
  const DOTS_ID = 'dm-readdots';
  const PCT_ID = 'dm-readpct';

  // Strict gate: article URLs only. Sidebar/homepage modules never qualify,
  // even if they contain article-body markup.
  function isArticlePage() {
    return ARTICLE_URL_RE.test(location.pathname);
  }

  // Scope to MAIN body: DailyMail pages can embed side/related modules with
  // similar markup — pick the body with the most non-empty paragraphs.
  function getMainBody() {
    const bodies = [...document.querySelectorAll(ARTICLE_BODY_SEL)];
    if (!bodies.length) return null;
    let best = null;
    let bestCount = 0;
    for (const ab of bodies) {
      const n = [...ab.querySelectorAll(PARA_SEL)]
        .filter((p) => (p.textContent || '').trim().length > 0).length;
      if (n > bestCount) { bestCount = n; best = ab; }
    }
    return best;
  }

  // Only activate the overlay when the main article is actually truncated:
  // hidden paras exist OR visible text is much shorter than full text.
  function isTruncated(ab) {
    const paras = [...ab.querySelectorAll(PARA_SEL)];
    let hidden = 0;
    for (const p of paras) {
      if ((p.textContent || '').trim().length === 0) continue;
      if (window.getComputedStyle(p).display === 'none') {
        hidden++;
        if (hidden > 2) return true;
      }
    }
    const full = (ab.textContent || '').length;
    const vis = (ab.innerText || '').length;
    return full > 3000 && full > vis * 1.4;
  }

  // Keep inline rich formatting (bold, links, highlights) while stripping
  // anything executable or layout-breaking. Returns safe inner HTML.
  function richHTML(p) {
    const clone = p.cloneNode(true);
    clone.querySelectorAll('script, iframe, style, noscript, template, button, form, input, video, audio, canvas').forEach((n) => n.remove());
    // strip event handlers and junk attributes; keep links working
    const walker = document.createTreeWalker(clone, NodeFilter.SHOW_ELEMENT);
    const els = [];
    while (walker.nextNode()) els.push(walker.currentNode);
    els.forEach((el) => {
      [...el.attributes].forEach((a) => {
        const name = a.name.toLowerCase();
        if (name.startsWith('on')) el.removeAttribute(a.name);
        else if (el.tagName === 'A' && (name === 'href' || name === 'title' || name === 'style')) return;
        else if ((el.tagName === 'B' || el.tagName === 'STRONG' || el.tagName === 'I' || el.tagName === 'EM' || el.tagName === 'U' || el.tagName === 'BR' || el.tagName === 'SPAN') && (name === 'style' || name === 'class')) return;
        else el.removeAttribute(a.name);
      });
      if (el.tagName === 'A') {
        el.target = '_blank'; el.rel = 'noopener';
        // blue clickable links, no underline (underline only on hover via CSS)
        el.style.color = '#0b57d0';
        el.style.textDecoration = 'none';
        el.style.cursor = 'pointer';
      }
    });
    return clone.innerHTML.trim();
  }

  // Scoped link styling for OUR panel/download only — no DailyMail selectors touched.
  function injectLinkStyle() {
    if (document.getElementById('dm-reader-link-style')) return;
    const st = document.createElement('style');
    st.id = 'dm-reader-link-style';
    st.textContent = '#dm-reader-panel a{color:#0b57d0 !important;text-decoration:none !important;cursor:pointer !important;}'
      + '#dm-reader-panel a:visited{color:#551a8b !important;}'
      + '#dm-reader-panel a:hover{text-decoration:underline !important;}'
      + '#dm-readbar{position:fixed;left:0;right:0;bottom:0;z-index:2147483647;background:rgba(18,18,20,.93);'
      + 'backdrop-filter:blur(8px);border-top:1px solid rgba(255,255,255,.12);display:flex;align-items:center;gap:10px;padding:10px 14px 12px;}'
      + '#dm-readdots{position:relative;flex:1;height:8px;border-radius:99px;background:rgba(255,255,255,.18);cursor:pointer;}'
      + '#dm-readfill{position:absolute;left:0;top:0;bottom:0;width:0%;border-radius:99px;background:linear-gradient(90deg,#0b57d0,#ff3b30);pointer-events:none;}'
      + '#dm-readdots button.dm-mark{position:absolute;top:50%;width:4px;height:16px;margin:-8px 0 0 -2px;border:none;border-radius:2px;'
      + 'background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.45);padding:0;cursor:pointer;}'
      + '#dm-readdots button.dm-mark:hover{transform:scaleY(1.3);}'
      + '#dm-readtip{position:fixed;z-index:2147483647;display:none;max-width:260px;background:#111;color:#fff;font-size:12px;line-height:1.4;'
      + 'padding:6px 10px;border-radius:8px;pointer-events:none;box-shadow:0 4px 14px rgba(0,0,0,.45);transform:translateX(-50%);}'
      + '#dm-readpct{font-size:11px;color:#fff;min-width:58px;text-align:right;font-variant-numeric:tabular-nums;}'
      + '#dm-reader-panel .dm-sep{display:flex;align-items:center;gap:10px;margin:2em 0 1.2em;}'
      + '#dm-reader-panel .dm-sep::before,#dm-reader-panel .dm-sep::after{content:"";flex:1;border-top:1px solid rgba(0,0,0,.22);}'
      + '#dm-reader-panel .dm-sep span{font-size:11px;letter-spacing:.12em;text-transform:uppercase;font-weight:700;opacity:.55;}';
    document.head.appendChild(st);
  }

  // Read-only extraction from the MAIN body only. nodes[] parallels nonEmpty[]/rich[].
  function getArticleData() {
    const ab = getMainBody();
    if (!ab) return null;
    const all = [...ab.querySelectorAll(PARA_SEL)].map((p) => ({
      node: p,
      text: (p.textContent || '').trim(),
      html: richHTML(p)
    })).filter((it) => it.text.length > 0);
    if (all.length < 3) return null;
    const title = (document.querySelector('h1') || {}).innerText?.trim()
      || document.title.replace(/\s*\|\s*Daily Mail.*$/, '').trim()
      || location.href;
    return {
      title,
      url: location.href,
      nonEmpty: all.map((it) => it.text),
      rich: all.map((it) => it.html || ''),
      nodes: all.map((it) => it.node),
      imgs: [...ab.querySelectorAll('img')]
        .map((i) => ({ src: i.currentSrc || i.src, alt: i.alt || '' }))
        .filter((m) => m.src && m.src.startsWith('http'))
    };
  }

  // ---- Top reading bar: progress + clickable key-point tags, on every article ----
  let dmData = null;

  // Evenly-spread key points across the article.
  function keyPoints(data) {
    const n = data.nonEmpty.length;
    const count = Math.min(7, n);
    const idxs = [];
    for (let k = 0; k < count; k++) idxs.push(Math.round(k * (n - 1) / Math.max(1, count - 1)));
    return [...new Set(idxs)].map((i) => ({
      i,
      frac: n > 1 ? i / (n - 1) : 0,
      label: data.nonEmpty[i].split(/\s+/).slice(0, 6).join(' ') + '…'
    }));
  }

  function readerOpen() {
    return !!document.getElementById(PANEL_ID);
  }

  // Hand-rolled smooth scroll (easeInOutCubic): DailyMail CSS/JS can defeat
  // native smooth scrolling, this cannot be overridden. Any manual wheel/
  // touch input cancels the animation instantly.
  let dmAnim = 0;
  function dmCancelScroll() { if (dmAnim) { cancelAnimationFrame(dmAnim); dmAnim = 0; } }
  function dmAnimate(getY, setY, targetY, dur) {
    dmCancelScroll();
    const startY = getY();
    const dist = targetY - startY;
    if (Math.abs(dist) < 2) return;
    dur = dur || 650;
    const t0 = performance.now();
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      setY(startY + dist * e);
      dmAnim = p < 1 ? requestAnimationFrame(step) : 0;
    };
    dmAnim = requestAnimationFrame(step);
  }

  function smoothTo(idx) {
    const overlay = document.getElementById(BACKDROP_ID);
    if (readerOpen() && overlay) {
      // overlay copy: ids dm-sec-<data index>
      const target = document.getElementById('dm-sec-' + idx);
      if (target) dmAnimate(() => overlay.scrollTop, (y) => { overlay.scrollTop = y; }, Math.max(0, target.offsetTop - 14));
    } else if (dmData && dmData.nodes[idx]) {
      const r = dmData.nodes[idx].getBoundingClientRect();
      const yNow = window.scrollY || document.documentElement.scrollTop;
      let y;
      if (r.height > 0) {
        y = yNow + r.top - 90;
      } else {
        // original is display:none — fall back to proportional article position
        const ab = getMainBody();
        if (!ab) return;
        const rb = ab.getBoundingClientRect();
        y = yNow + rb.top + (idx / Math.max(1, dmData.nodes.length - 1)) * rb.height - 90;
      }
      dmAnimate(() => window.scrollY || document.documentElement.scrollTop, (v) => window.scrollTo(0, v), y);
    }
  }

  // Smooth-seek the whole article to a fraction (song-style scrubbing).
  function seekFrac(frac) {
    frac = Math.min(1, Math.max(0, frac));
    const overlay = document.getElementById(BACKDROP_ID);
    if (readerOpen() && overlay) {
      dmAnimate(() => overlay.scrollTop, (y) => { overlay.scrollTop = y; }, frac * (overlay.scrollHeight - overlay.clientHeight));
    } else {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      dmAnimate(() => window.scrollY || document.documentElement.scrollTop, (v) => window.scrollTo(0, v), frac * max);
    }
  }

  function setupReadBar(data) {
    dmData = data;
    if (document.getElementById(BAR_ID)) return;
    injectLinkStyle();
    document.body.style.paddingBottom = '46px'; // keep footer content clear of the bar
    const bar = document.createElement('div');
    bar.id = BAR_ID;
    bar.innerHTML = `<div id="${DOTS_ID}"><div id="${FILL_ID}"></div></div><span id="${PCT_ID}">0%</span>`;
    document.body.appendChild(bar);
    const tip = document.createElement('div');
    tip.id = 'dm-readtip';
    document.body.appendChild(tip);
    const track = bar.querySelector('#' + DOTS_ID);
    // Click empty track = seek, like a song progress bar.
    track.addEventListener('click', (e) => {
      if (e.target !== track) return;
      const r = track.getBoundingClientRect();
      seekFrac((e.clientX - r.left) / r.width);
    });
    const showTip = (kp) => {
      const r = track.getBoundingClientRect();
      const x = Math.min(Math.max(r.left + kp.frac * r.width, 140), window.innerWidth - 140);
      tip.style.left = Math.round(x) + 'px';
      tip.style.bottom = '56px';
      tip.textContent = kp.label;
      tip.style.display = 'block';
    };
    const hideTip = () => { tip.style.display = 'none'; };
    keyPoints(data).forEach((kp) => {
      const b = document.createElement('button');
      b.className = 'dm-mark';
      b.style.left = (kp.frac * 100).toFixed(2) + '%';
      b.setAttribute('aria-label', kp.label);
      b.addEventListener('click', (e) => { e.stopPropagation(); smoothTo(kp.i); });
      // tooltip is pointer-events:none + absolutely positioned, so it can
      // never steal the hover or shift layout — no flicker possible.
      b.addEventListener('mouseenter', () => showTip(kp));
      b.addEventListener('mouseleave', hideTip);
      track.appendChild(b);
    });
    updateProgress();
  }

  // Progress is measured across the ARTICLE paragraphs only — never the whole
  // page, so footer/sidebar empty space after the article can't dilute it.
  // Throttled with rAF: scroll events only schedule, paint happens once/frame.
  let dmQueued = false;
  function updateProgress() {
    if (dmQueued) return;
    dmQueued = true;
    requestAnimationFrame(() => { dmQueued = false; paintProgress(); });
  }
  function paintProgress() {
    const fill = document.getElementById(FILL_ID);
    if (!fill) return;
    const pct = document.getElementById(PCT_ID);
    let r = 0;
    const overlay = document.getElementById(BACKDROP_ID);
    if (readerOpen() && overlay) {
      const items = overlay.querySelectorAll('[id^="dm-sec-"]');
      const first = items[0];
      const last = items[items.length - 1];
      if (first && last) {
        const top = first.offsetTop;
        const bottom = last.offsetTop + last.offsetHeight;
        const c = overlay.scrollTop + overlay.clientHeight / 2;
        r = (c - top) / Math.max(1, bottom - top);
      }
    } else {
      const ab = getMainBody();
      if (ab) {
        const y = window.scrollY || document.documentElement.scrollTop;
        const rb = ab.getBoundingClientRect();
        const top = rb.top + y;
        const bottom = rb.bottom + y;
        const c = y + window.innerHeight / 2;
        r = (c - top) / Math.max(1, bottom - top);
      }
    }
    r = Math.min(1, Math.max(0, r));
    fill.style.width = (r * 100).toFixed(1) + '%';
    if (pct) pct.textContent = Math.round(r * 100) + '% read';
  }

  // Anchor = the article COLUMN only — never the whole #content, so the
  // div.beta sidebar ("DON'T MISS" rail) stays visible and clickable.
  function getAnchor() {
    const ab = getMainBody();
    if (!ab) return document.getElementById('content') || document.body;
    // Climb until the parent also holds the .beta sidebar as a direct child —
    // current level is then the article-side column, beta stays a sibling outside.
    let el = ab;
    while (el.parentElement && el.parentElement !== document.body) {
      const parent = el.parentElement;
      const siblingIsBeta = [...parent.children].some(
        (c) => c !== el && c.classList && c.classList.contains('beta')
      );
      if (siblingIsBeta) return el;
      el = parent;
    }
    // Fallback: direct child of #content (excludes beta rail sibling).
    const content = document.getElementById('content');
    if (ab && content && content.contains(ab)) {
      let node = ab;
      while (node.parentElement && node.parentElement !== content) node = node.parentElement;
      if (!node.classList || !node.classList.contains('beta')) return node;
    }
    return ab.closest('.alpha, .article-main, .mol-article, main')
      || ab.parentElement
      || content
      || document.body;
  }

  function buildPanel(data) {
    if (document.getElementById(PANEL_ID)) return;
    injectLinkStyle();
    const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const anchor = getAnchor();
    const anchorIsBody = anchor === document.body;
    // Absolute overlay needs a positioned ancestor — only adjust the anchor, nothing else.
    if (!anchorIsBody && window.getComputedStyle(anchor).position === 'static') {
      anchor.style.position = 'relative';
    }
    // Overlay covers the anchor box only (header outside #content is untouched),
    // starting BELOW headline / author / byline so those stay visible.
    const overlay = document.createElement('div');
    overlay.id = BACKDROP_ID;
    if (anchorIsBody) {
      Object.assign(overlay.style, { position: 'fixed', inset: '0' });
    } else {
      const anchorRect = anchor.getBoundingClientRect();
      let topPx = 0;
      const keepVisible = anchor.querySelectorAll(
        '.article-page-headline, .author-section, .autho-section, .byline-section, h1'
      );
      keepVisible.forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.height > 0) topPx = Math.max(topPx, r.bottom - anchorRect.top + 8);
      });
      Object.assign(overlay.style, {
        position: 'absolute', top: Math.max(0, Math.round(topPx)) + 'px',
        left: '0', right: '0', bottom: '0'
      });
    }
    Object.assign(overlay.style, {
      background: 'rgba(0,0,0,.55)', zIndex: '9999', overflowY: 'auto', padding: '2em 1em'
    });
    overlay.addEventListener('click', (e) => { if (e.target === overlay) hideReader(); });
    overlay.addEventListener('scroll', updateProgress, { passive: true });
    // Centered card inside the content-area overlay.
    const panel = document.createElement('div');
    panel.id = PANEL_ID;
    Object.assign(panel.style, {
      maxWidth: '760px', margin: '0 auto',
      background: '#ffffff', color: '#111',
      boxShadow: '0 10px 50px rgba(0,0,0,.5)',
      padding: '22px 26px 40px', fontFamily: 'Georgia, serif', fontSize: '16px', lineHeight: '1.65',
      borderRadius: '12px'
    });
    const imgAt = { 8: [0], 17: [1, 2], 45: [3, 4] };
    let html = `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">`
      + `<strong style="font-size:15px">Full article (${data.nonEmpty.length} paras)</strong>`
      + `<span><button data-dm="dl" style="margin-right:6px;cursor:pointer">⬇ Download</button>`
      + `<button data-dm="close" style="cursor:pointer">✕ Close</button></span></div>`;
    html += `<h2 style="font-size:19px;line-height:1.35;margin:0 0 6px">${esc(data.title)}</h2>`;
    html += `<p style="font-size:12px;color:#555"><a href="${data.url}">${esc(data.url)}</a></p>`;
    // Rich rendering: sanitized inner HTML preserves bold, links, highlights.
    // A labeled divider line precedes every key-point section (except the first).
    const richList = data.rich && data.rich.length === data.nonEmpty.length ? data.rich : data.nonEmpty.map(esc);
    const kpLabel = {};
    keyPoints(data).forEach((k) => { kpLabel[k.i] = k.label; });
    richList.forEach((h, idx) => {
      if (idx !== 0 && kpLabel[idx]) html += `<div class="dm-sep"><span>${esc(kpLabel[idx])}</span></div>`;
      html += `<p id="dm-sec-${idx}" style="margin:0 0 1em">${h}</p>`;
      (imgAt[idx] || []).forEach((k) => {
        const m = data.imgs[k];
        if (m) html += `<figure style="margin:1em 0"><img src="${m.src}" loading="lazy" style="max-width:100%"><figcaption style="font-size:12px;color:#555">${esc(m.alt)}</figcaption></figure>`;
      });
    });
    panel.innerHTML = html;
    panel.querySelector('[data-dm="close"]').addEventListener('click', hideReader);
    panel.querySelector('[data-dm="dl"]').addEventListener('click', downloadCleanHTML);
    overlay.appendChild(panel);
    getAnchor().appendChild(overlay);
    // Start at top of the content area
    overlay.scrollTop = 0;
    updateProgress();
  }

  function hideReader() {
    document.getElementById(PANEL_ID)?.remove();
    document.getElementById(BACKDROP_ID)?.remove();
    updateProgress();
  }

  function toggleReader() {
    if (document.getElementById(PANEL_ID)) hideReader();
    else {
      const d2 = getArticleData();
      if (d2) buildPanel(d2);
    }
  }

  function downloadCleanHTML() {
    const data = getArticleData();
    if (!data) { alert('Article not loaded yet — wait a few seconds'); return; }
    const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const richList = data.rich && data.rich.length === data.nonEmpty.length ? data.rich : data.nonEmpty.map(esc);
    const body = richList.map((h) => `<p>${h}</p>`).join('\n');
    const figs = data.imgs.map((m) => `<figure><img src="${m.src}"><figcaption>${esc(m.alt)}</figcaption></figure>`).join('\n');
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(data.title)}</title></head><body><h1>${esc(data.title)}</h1><p><a href="${data.url}">${data.url}</a></p>${figs}${body}</body></html>`;
    const blob = new Blob([html], { type: 'text/html' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = location.pathname.split('/').pop().replace(/\.html?$/, '') + '-FULL.html';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }

  function ensureButton() {
    if (document.getElementById(BTN_ID)) return true;
    const ab = getMainBody();
    // No main body, or article already fully visible → stay completely idle.
    if (!ab || !isTruncated(ab)) return false;
    const data = getArticleData();
    if (!data) return false;
    const btn = document.createElement('button');
    btn.id = BTN_ID;
    btn.textContent = '📖 DM Full article';
    Object.assign(btn.style, {
      position: 'fixed', bottom: '16px', right: '16px', zIndex: '2147483645',
      padding: '10px 14px', fontSize: '14px', cursor: 'pointer',
      background: '#000', color: '#fff', border: 'none', borderRadius: '8px'
    });
    btn.addEventListener('click', toggleReader);
    document.body.appendChild(btn);
    return true;
  }

  if (!isArticlePage()) return;
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hideReader();
  });
  // Manual input always wins over scripted smooth scrolling.
  ['wheel', 'touchmove'].forEach((ev) => window.addEventListener(ev, dmCancelScroll, { passive: true }));
  window.addEventListener('scroll', updateProgress, { passive: true });
  window.addEventListener('resize', updateProgress);
  let tries = 0;
  const iv = setInterval(() => {
    tries++;
    updateProgress();
    const data = getArticleData();
    if (data) setupReadBar(data); // top bar with progress + key-point tags, every article
    const ab = getMainBody();
    if (ab && isTruncated(ab) && ensureButton()) {
      const d2 = getArticleData();
      if (d2) { buildPanel(d2); clearInterval(iv); }
    } else if (tries > 40) {
      clearInterval(iv); // fully-visible article: bar stays, no overlay
    }
  }, 1000);

  (function () {
    if (document.getElementById('dmr-author-badge')) return;
    const avatar = 'https://raw.githubusercontent.com/jimmytherat33/dailymail-reader/main/creator.png';
    const mount = () => {
      const a = document.createElement('a');
      a.id = 'dmr-author-badge';
      a.href = 'https://github.com/jimmytherat33/dailymail-reader';
      a.target = '_blank';
      a.rel = 'noopener';
      a.title = 'DailyMail Reader on GitHub - made by jimmytherat33';
      a.style.cssText = 'position:fixed;top:10px;left:10px;z-index:999997;display:flex;align-items:center;gap:7px;padding:4px 12px 4px 4px;background:rgba(15,15,15,.82);border:1px solid #0b57d0;border-radius:22px;color:#eee;font-family:Arial,sans-serif;text-decoration:none;box-shadow:0 3px 12px rgba(0,0,0,.45);';
      a.innerHTML = '<img src="' + avatar + '" alt="" style="width:30px;height:30px;border-radius:50%;object-fit:cover;border:1px solid #0b57d0;flex:0 0 auto;display:block;">' +
        '<span style="font-size:11px;line-height:1.15;"><b style="color:#5cb3ff;">DailyMail Reader</b><br><span style="color:#aaa;">made by jimmytherat33</span></span>';
      (document.body || document.documentElement).appendChild(a);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
    else mount();
  })();

})();
