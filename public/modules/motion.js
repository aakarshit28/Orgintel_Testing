/**
 * ORGINTEL - Motion layer for the app shell.
 * Presentation only. It watches the DOM the app already renders and adds:
 *   - a sliding highlight behind the active sidebar tab
 *   - staggered entrances when a view changes (not on in-place updates)
 *   - count-up on headline numbers, a cursor spotlight on cards, a top load bar
 * It never touches application state. Delete the <script> tag in index.html to disable it.
 */

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const NUM = /^([+\-]?)(\d+(?:\.\d+)?)(%?)$/;

function init() {
  const content = document.getElementById('tab-content');
  const navMenu = document.getElementById('main-nav-menu');
  const header = document.getElementById('header-bar');
  if (!content || !navMenu) return;

  /* ---- Keep the sticky sidebar aligned under a header of any height ---- */
  if (header && 'ResizeObserver' in window) {
    const setH = () => document.documentElement.style.setProperty('--header-h', header.offsetHeight + 'px');
    new ResizeObserver(setH).observe(header);
    setH();
  }
  window.addEventListener('scroll', () => document.body.classList.toggle('om-scrolled', window.scrollY > 8), { passive: true });

  /* ---- Sidebar: stagger index + sliding active highlight ---- */
  const buttons = [...navMenu.querySelectorAll('.nav-btn')];
  buttons.forEach((b, i) => b.style.setProperty('--om-i', i));
  const glider = document.createElement('span');
  glider.className = 'om-glider';
  glider.setAttribute('aria-hidden', 'true');
  navMenu.prepend(glider);
  navMenu.classList.add('has-glider');

  function placeGlider() {
    const active = navMenu.querySelector('.nav-btn.active');
    if (!active) { glider.style.opacity = 0; return; }
    glider.style.opacity = '';
    glider.style.setProperty('--gx', active.offsetLeft + 'px');
    glider.style.setProperty('--gy', active.offsetTop + 'px');
    glider.style.setProperty('--gw', active.offsetWidth + 'px');
    glider.style.setProperty('--gh', active.offsetHeight + 'px');
    if (navMenu.scrollWidth > navMenu.clientWidth) {
      navMenu.scrollTo({ left: active.offsetLeft - (navMenu.clientWidth - active.offsetWidth) / 2, behavior: reduced ? 'auto' : 'smooth' });
    }
  }
  placeGlider();
  requestAnimationFrame(() => requestAnimationFrame(() => glider.classList.add('ready')));
  new MutationObserver(placeGlider).observe(navMenu, { attributes: true, attributeFilter: ['class'], subtree: true });
  window.addEventListener('resize', placeGlider);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeGlider);

  /* ---- View entrances ---- */
  const loadbar = document.createElement('div');
  loadbar.className = 'om-loadbar';
  loadbar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(loadbar);

  let lastKey = null;
  let enterTimer = 0;
  const viewKey = () => {
    const tab = navMenu.querySelector('.nav-btn.active');
    const quarter = document.getElementById('quarter-selector');
    const tenant = document.getElementById('tenant-selector');
    return [tab && tab.dataset.tab, quarter && quarter.value, tenant && tenant.value].join('|');
  };

  function onContentChange() {
    const key = viewKey();
    if (key === lastKey) return;              // same view re-rendered in place: stay still
    lastKey = key;
    content.setAttribute('data-enter', '');
    clearTimeout(enterTimer);
    enterTimer = setTimeout(() => content.removeAttribute('data-enter'), 1900);
    loadbar.classList.remove('run');
    void loadbar.offsetWidth;
    loadbar.classList.add('run');
    if (!reduced) countUp(content);
  }
  new MutationObserver(muts => {
    if (muts.some(m => m.target === content && m.addedNodes.length)) onContentChange();
  }).observe(content, { childList: true });
  if (content.children.length) onContentChange();

  /* ---- Count-up for headline numbers ---- */
  function countUp(scope) {
    scope.querySelectorAll('.ogpi-number, .diag-stat-val, .sim-metric-val, .drilldown-stat-val').forEach(el => {
      if (el.children.length) return;
      const m = el.textContent.trim().match(NUM);
      if (!m) return;
      const final = el.textContent;
      const to = parseFloat(m[2]);
      const decimals = (m[2].split('.')[1] || '').length;
      const t0 = performance.now();
      const dur = 1100;
      (function tick(now) {
        if (!el.isConnected) return;
        const k = Math.min(1, (now - t0) / dur);
        el.textContent = k < 1 ? m[1] + (to * easeOut(k)).toFixed(decimals) + m[3] : final;
        if (k < 1) requestAnimationFrame(tick);
      })(t0);
    });
  }

  /* ---- Photo avatars: fall back to initials if the image cannot load ---- */
  function initialsFor(img) {
    const name = (img.getAttribute('alt') || '').replace(/^(dr|mr|mrs|ms)\.?\s+/i, '').trim();
    const parts = name.split(/\s+/).filter(Boolean);
    return ((parts[0] || '?')[0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
  }
  function swapAvatar(img) {
    if (!img.isConnected || img.dataset.omSwapped) return;
    img.dataset.omSwapped = '1';
    const box = img.getBoundingClientRect();
    const size = Math.round(box.width || img.width || 32) || 32;
    const span = document.createElement('span');
    span.className = img.className + ' om-avatar';
    span.setAttribute('role', 'img');
    span.setAttribute('aria-label', img.getAttribute('alt') || 'User');
    span.textContent = initialsFor(img);
    span.style.width = span.style.height = size + 'px';
    span.style.fontSize = Math.max(10, Math.round(size * 0.38)) + 'px';
    img.replaceWith(span);
  }
  document.addEventListener('error', e => {
    const el = e.target;
    if (el && el.tagName === 'IMG') swapAvatar(el);
  }, true);
  const sweepAvatars = () => document.querySelectorAll('img').forEach(img => { if (img.complete && img.naturalWidth === 0) swapAvatar(img); });
  sweepAvatars();
  new MutationObserver(() => requestAnimationFrame(sweepAvatars)).observe(document.body, { childList: true, subtree: true });

  /* ---- Cursor spotlight on cards ---- */
  if (window.matchMedia('(pointer: fine)').matches) {
    document.addEventListener('pointermove', e => {
      const card = e.target.closest && e.target.closest('.glass-card');
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty('--sx', (e.clientX - r.left) + 'px');
      card.style.setProperty('--sy', (e.clientY - r.top) + 'px');
    }, { passive: true });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
