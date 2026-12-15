/**
 * Injected into HTML decks when viewed inside DSH HTML Deck.
 * - editMode=true: inline text editing, element selection toolbar, reorder/duplicate/delete,
 *   image swap trigger, targeted AI edit trigger, undo/redo, clean HTML serialization.
 * - editMode=false: clean preview with image lightbox & gallery drill-down hooks.
 *
 * Every injected DOM node is marked with `data-dsh-deck-injected="1"` so serialization
 * strips 100% of editor artifacts before writing back to the user's HTML file.
 */
export function buildInjectedBridge({ deckId, editMode }) {
  const configJson = JSON.stringify({ deckId, editMode: Boolean(editMode) });
  return `
<style data-dsh-deck-injected="1">
  [data-dsh-deck-hover="1"] {
    outline: 1.5px dashed rgba(59, 130, 246, 0.7) !important;
    outline-offset: 2px !important;
  }
  [data-dsh-deck-selected="1"] {
    outline: 2px solid #2563eb !important;
    outline-offset: 3px !important;
  }
  img[data-dsh-deck-selected="1"] {
    cursor: grab !important;
    touch-action: none !important;
    user-select: none !important;
  }
  img[data-dsh-deck-selected="1"][data-dsh-dragging="1"] {
    cursor: grabbing !important;
  }
  [data-dsh-deck-editing="1"] {
    outline: 2px solid #16a34a !important;
    outline-offset: 3px !important;
    cursor: text !important;
  }
  [data-dsh-deck-quote-id] {
    outline: 2.5px solid var(--dsh-quote-color, #2563eb) !important;
    outline-offset: 3px !important;
    box-shadow: 0 0 0 4px color-mix(in srgb, var(--dsh-quote-color, #2563eb) 14%, transparent) !important;
  }
  #dsh-deck-quote-badges {
    position: fixed;
    inset: 0;
    pointer-events: none;
    z-index: 2147483635;
  }
  .dsh-deck-quote-badge {
    position: fixed;
    padding: 2px 7px;
    border-radius: 999px;
    color: #fff;
    font: 600 11px/1.3 system-ui, -apple-system, sans-serif;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.25);
    white-space: nowrap;
    pointer-events: none;
  }
  #dsh-deck-toolbar {
    position: fixed;
    z-index: 2147483640;
    display: none;
    box-sizing: border-box;
    max-width: calc(100vw - 16px);
    flex-wrap: wrap;
    align-items: center;
    gap: 4px;
    padding: 4px 6px;
    border-radius: 10px;
    background: rgba(15, 23, 42, 0.94);
    color: #f8fafc;
    font: 12px/1.2 system-ui, -apple-system, sans-serif;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.28);
    backdrop-filter: blur(8px);
    user-select: none;
  }
  #dsh-deck-toolbar button {
    all: unset;
    cursor: pointer;
    padding: 4px 8px;
    border-radius: 6px;
    color: #f8fafc;
    font-size: 12px;
    white-space: nowrap;
  }
  #dsh-deck-toolbar button:hover {
    background: rgba(255, 255, 255, 0.16);
  }
  #dsh-deck-toolbar button.dsh-ai-btn {
    background: #2563eb;
    color: #fff;
    font-weight: 600;
  }
  #dsh-deck-toolbar button.dsh-ai-btn:hover {
    background: #1d4ed8;
  }
  #dsh-deck-toolbar button.dsh-del-btn {
    color: #fca5a5;
  }
  #dsh-deck-toolbar .dsh-tag {
    color: #94a3b8;
    font-size: 11px;
    padding: 0 4px;
    max-width: 120px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  #dsh-deck-toolbar .dsh-zoom-wrap {
    display: none;
    align-items: center;
    gap: 5px;
    padding: 0 4px;
    border-left: 1px solid rgba(148, 163, 184, 0.25);
    border-right: 1px solid rgba(148, 163, 184, 0.25);
  }
  #dsh-deck-toolbar .dsh-zoom-wrap input[type="range"] {
    width: 68px;
    accent-color: #3b82f6;
    cursor: pointer;
    margin: 0;
  }
  #dsh-deck-toolbar .dsh-zoom-val {
    font-size: 10.5px;
    color: #cbd5e1;
    min-width: 30px;
    text-align: right;
  }
  #dsh-deck-lightbox {
    position: fixed;
    inset: 0;
    z-index: 2147483645;
    display: none;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    background: rgba(2, 6, 23, 0.88);
    padding: 24px;
    box-sizing: border-box;
    backdrop-filter: blur(6px);
  }
  #dsh-deck-lightbox img {
    max-width: 92vw;
    max-height: 82vh;
    object-fit: contain;
    border-radius: 8px;
    box-shadow: 0 12px 40px rgba(0, 0, 0, 0.5);
  }
  #dsh-deck-lightbox .dsh-lb-caption {
    margin-top: 12px;
    color: #e2e8f0;
    font: 14px/1.5 system-ui, -apple-system, sans-serif;
    text-align: center;
    max-width: 80vw;
  }
</style>
<script data-dsh-deck-injected="1">
(function () {
  const CFG = ${configJson};
  const CHANNEL = 'dsh-html-deck';
  let selectedEl = null;
  let hoveredEl = null;
  let editingEl = null;
  let copiedBlockHtml = '';
  let dirty = false;
  const undoStack = [];
  const redoStack = [];
  const MAX_HISTORY = 50;

  function post(type, payload) {
    try {
      window.parent.postMessage({ channel: CHANNEL, deckId: CFG.deckId, type, payload }, '*');
    } catch {}
  }

  function isInjected(el) {
    return !el || el.nodeType !== 1 || Boolean(el.closest('[data-dsh-deck-injected="1"]'));
  }

  function cssPath(el) {
    if (!el || el.nodeType !== 1) return '';
    const parts = [];
    let cur = el;
    while (cur && cur.nodeType === 1 && cur !== document.body && cur !== document.documentElement) {
      let part = cur.tagName.toLowerCase();
      if (cur.id) {
        part += '#' + cur.id;
        parts.unshift(part);
        break;
      }
      const parent = cur.parentElement;
      if (parent) {
        const siblings = Array.from(parent.children).filter((c) => c.tagName === cur.tagName);
        if (siblings.length > 1) {
          part += ':nth-of-type(' + (siblings.indexOf(cur) + 1) + ')';
        }
      }
      parts.unshift(part);
      cur = parent;
    }
    return parts.join(' > ');
  }

  function findSectionTitle(el) {
    const sec = el?.closest('section, article, [data-section]');
    if (!sec) return '';
    const heading = sec.querySelector('h1, h2, h3');
    return heading ? heading.textContent.trim().slice(0, 80) : '';
  }

  function cleanElementClone(root) {
    root.removeAttribute?.('data-dsh-editing');
    root.querySelectorAll('[data-dsh-deck-injected="1"]').forEach((n) => n.remove());
    root.querySelectorAll('[data-dsh-deck-hover]').forEach((n) => n.removeAttribute('data-dsh-deck-hover'));
    root.querySelectorAll('[data-dsh-deck-selected]').forEach((n) => n.removeAttribute('data-dsh-deck-selected'));
    root.querySelectorAll('[data-dsh-dragging]').forEach((n) => n.removeAttribute('data-dsh-dragging'));
    root.querySelectorAll('[data-dsh-deck-quote-id]').forEach((n) => {
      n.removeAttribute('data-dsh-deck-quote-id');
      n.style.removeProperty('--dsh-quote-color');
      if (n.getAttribute('style') === '') n.removeAttribute('style');
    });
    root.querySelectorAll('[data-dsh-deck-editing]').forEach((n) => {
      n.removeAttribute('data-dsh-deck-editing');
      n.removeAttribute('contenteditable');
    });
    return root;
  }

  function serializeCleanHtml() {
    const clone = document.documentElement.cloneNode(true);
    cleanElementClone(clone);
    const doctype = document.doctype
      ? '<!DOCTYPE ' + document.doctype.name + '>'
      : '<!DOCTYPE html>';
    return doctype + '\\n' + clone.outerHTML;
  }

  function cleanOuterHtml(el) {
    const clone = el.cloneNode(true);
    cleanElementClone(clone);
    clone.removeAttribute('data-dsh-deck-hover');
    clone.removeAttribute('data-dsh-deck-selected');
    clone.removeAttribute('data-dsh-deck-editing');
    clone.removeAttribute('contenteditable');
    return clone.outerHTML;
  }

  function extractOutline() {
    const items = [];
    const sections = Array.from(document.querySelectorAll('main > section, body > section, .report-section, section[id], article[id]'));
    if (sections.length > 0) {
      sections.forEach((sec, idx) => {
        if (isInjected(sec)) return;
        const h = sec.querySelector('h1, h2, h3');
        const label = (h ? h.textContent : sec.getAttribute('data-title') || ('Section ' + (idx + 1))).trim().slice(0, 60);
        items.push({ index: idx, tag: sec.tagName.toLowerCase(), label, selector: cssPath(sec), reorderable: true });
      });
    } else {
      const headings = Array.from(document.querySelectorAll('h1, h2, h3')).filter((h) => !isInjected(h));
      headings.forEach((h, idx) => {
        items.push({ index: idx, tag: h.tagName.toLowerCase(), label: h.textContent.trim().slice(0, 60), selector: cssPath(h), reorderable: false });
      });
    }
    post('outline', { items });
  }

  function getBodyCleanHtml() {
    const clone = document.body.cloneNode(true);
    cleanElementClone(clone);
    return clone.innerHTML;
  }

  function pushSnapshot() {
    const snap = getBodyCleanHtml();
    if (undoStack.length && undoStack[undoStack.length - 1] === snap) return;
    undoStack.push(snap);
    if (undoStack.length > MAX_HISTORY) undoStack.shift();
    redoStack.length = 0;
    postHistoryState();
  }

  function postHistoryState() {
    post('state', {
      dirty,
      canUndo: undoStack.length > 1,
      canRedo: redoStack.length > 0,
      scrollY: window.scrollY,
    });
  }

  function markDirty() {
    dirty = true;
    pushSnapshot();
    extractOutline();
  }

  const injectedStyle = document.querySelector('style[data-dsh-deck-injected="1"]');
  if (injectedStyle && document.head && injectedStyle.parentNode !== document.head) {
    document.head.appendChild(injectedStyle);
  }

  function restoreBodyHtml(html) {
    const savedScrollY = window.scrollY;
    stopEditing();
    clearSelection();
    const toolbar = document.getElementById('dsh-deck-toolbar');
    const lightbox = document.getElementById('dsh-deck-lightbox');
    const badgeLayer = document.getElementById('dsh-deck-quote-badges');
    document.body.innerHTML = html;
    if (injectedStyle && document.head && !injectedStyle.isConnected) {
      document.head.appendChild(injectedStyle);
    }
    if (toolbar) document.body.appendChild(toolbar);
    if (lightbox) document.body.appendChild(lightbox);
    if (badgeLayer) document.body.appendChild(badgeLayer);
    renderQuoteHighlights(activeQuotes);
    window.scrollTo(0, savedScrollY);
    dirty = true;
    extractOutline();
    postHistoryState();
  }

  function doUndo() {
    if (undoStack.length <= 1) return;
    const current = undoStack.pop();
    redoStack.push(current);
    restoreBodyHtml(undoStack[undoStack.length - 1]);
  }

  function doRedo() {
    if (!redoStack.length) return;
    const next = redoStack.pop();
    undoStack.push(next);
    restoreBodyHtml(next);
  }

  // ---- Lightbox (preview mode) ----
  const lightbox = document.createElement('div');
  lightbox.id = 'dsh-deck-lightbox';
  lightbox.setAttribute('data-dsh-deck-injected', '1');
  lightbox.innerHTML = '<img alt="" /><div class="dsh-lb-caption"></div>';
  lightbox.addEventListener('click', () => { lightbox.style.display = 'none'; });
  document.body.appendChild(lightbox);

  if (!CFG.editMode) {
    document.addEventListener('click', (e) => {
      const galleryTrigger = e.target.closest('[data-gallery-source], [data-gallery-path]');
      if (galleryTrigger) {
        e.preventDefault();
        post('open-gallery', {
          sourceId: galleryTrigger.getAttribute('data-gallery-source') || '',
          query: galleryTrigger.getAttribute('data-gallery-query') || '',
          subpath: galleryTrigger.getAttribute('data-gallery-path') || '',
        });
        return;
      }
      const img = e.target.closest('img');
      if (img && !isInjected(img)) {
        const lbImg = lightbox.querySelector('img');
        const lbCap = lightbox.querySelector('.dsh-lb-caption');
        lbImg.src = img.currentSrc || img.src;
        const fig = img.closest('figure');
        const cap = fig?.querySelector('figcaption')?.textContent?.trim() || img.alt || '';
        lbCap.textContent = cap;
        lightbox.style.display = 'flex';
      }
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') lightbox.style.display = 'none';
    });
    window.addEventListener('message', (e) => {
      const msg = e.data;
      if (!msg || msg.channel !== CHANNEL) return;
      if (msg.type === 'scroll-to' && msg.selector) {
        const target = document.querySelector(msg.selector);
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else if (msg.type === 'insert-snippet' && msg.html) {
      stopEditing();
      if (msg.css && msg.id && !document.querySelector('style[data-dsh-tpl-id="' + msg.id + '"]')) {
        const st = document.createElement('style');
        st.setAttribute('data-dsh-tpl-id', String(msg.id));
        st.textContent = String(msg.css);
        document.head.appendChild(st);
      }
      const wrapper = document.createElement('div');
      wrapper.innerHTML = String(msg.html).trim();
      const children = Array.from(wrapper.children);
      if (children.length === 0) return;
      const primary = children.find((c) => !(c.tagName.toLowerCase() === 'svg' && c.getAttribute('aria-hidden') === 'true')) || children[0];
      const isSection = primary.tagName === 'SECTION';
      let anchor = selectedEl;
      if (isSection && anchor) {
        anchor = anchor.closest('section') || anchor;
      }
      const frag = document.createDocumentFragment();
      for (const ch of children) frag.appendChild(ch);
      if (anchor && anchor.parentNode && anchor !== document.body && !isInjected(anchor)) {
        anchor.after(frag);
      } else {
        const container = document.querySelector('main') || document.body;
        const toolbarNode = document.getElementById('dsh-deck-toolbar');
        if (container === document.body && toolbarNode) container.insertBefore(frag, toolbarNode);
        else container.appendChild(frag);
      }
      markDirty();
      primary.scrollIntoView({ behavior: 'smooth', block: 'center' });
      selectElement(primary, false);
    } else if (msg.type === 'sync-quotes') {
      renderQuoteHighlights(msg.quotes || []);
    } else if (msg.type === 'restore-scroll' && typeof msg.scrollY === 'number') {
        window.scrollTo(0, msg.scrollY);
      }
    });
    extractOutline();
    post('ready', { editMode: false });
    return;
  }

  let activeQuotes = [];
  const badgeLayer = document.createElement('div');
  badgeLayer.id = 'dsh-deck-quote-badges';
  badgeLayer.setAttribute('data-dsh-deck-injected', '1');
  document.body.appendChild(badgeLayer);

  function positionQuoteBadges() {
    badgeLayer.innerHTML = '';
    for (const q of activeQuotes) {
      let el = null;
      try { el = q.selector ? document.querySelector(q.selector) : null; } catch {}
      if (!el || isInjected(el)) continue;
      const rect = el.getBoundingClientRect();
      if (rect.bottom < -20 || rect.top > window.innerHeight + 20) continue;
      const badge = document.createElement('div');
      badge.className = 'dsh-deck-quote-badge';
      badge.style.background = q.color || '#2563eb';
      badge.style.top = Math.max(4, rect.top - 10) + 'px';
      badge.style.left = Math.max(4, Math.min(window.innerWidth - 110, rect.left + 4)) + 'px';
      badge.textContent = 'HTML引用' + q.num;
      badgeLayer.appendChild(badge);
    }
  }

  function renderQuoteHighlights(quotes) {
    activeQuotes = Array.isArray(quotes) ? quotes : [];
    document.querySelectorAll('[data-dsh-deck-quote-id]').forEach((n) => {
      n.removeAttribute('data-dsh-deck-quote-id');
      n.style.removeProperty('--dsh-quote-color');
      if (n.getAttribute('style') === '') n.removeAttribute('style');
    });
    for (const q of activeQuotes) {
      let el = null;
      try { el = q.selector ? document.querySelector(q.selector) : null; } catch {}
      if (!el || isInjected(el)) continue;
      el.setAttribute('data-dsh-deck-quote-id', String(q.id || q.num));
      el.style.setProperty('--dsh-quote-color', q.color || '#2563eb');
    }
    positionQuoteBadges();
  }

  // ---- Edit Mode Flag & Toolbar ----
  document.documentElement.setAttribute('data-dsh-editing', '1');
  const toolbar = document.createElement('div');
  toolbar.id = 'dsh-deck-toolbar';
  toolbar.setAttribute('data-dsh-deck-injected', '1');
  toolbar.innerHTML = [
    '<span class="dsh-tag" data-role="tag"></span>',
    '<button data-act="parent" title="选中父级块">⬉ 父级</button>',
    '<button data-act="up" title="上移 (Alt+↑)">↑</button>',
    '<button data-act="down" title="下移 (Alt+↓)">↓</button>',
    '<button data-act="dup" title="复制块 (Ctrl+D / Ctrl+C+V)">复制</button>',
    '<button data-act="tbl-add-row" data-tbl="1" style="display:none" title="在下方新增一行">+行</button>',
    '<button data-act="tbl-del-row" data-tbl="1" style="display:none" title="删除当前行">-行</button>',
    '<button data-act="tbl-add-col" data-tbl="1" style="display:none" title="在右侧新增一列">+列</button>',
    '<button data-act="tbl-del-col" data-tbl="1" style="display:none" title="删除当前列">-列</button>',
    '<button data-act="swap-img" style="display:none" title="从图源替换图片">🖼️ 换图</button>',
    '<span class="dsh-zoom-wrap" data-role="zoom-wrap" title="直接拖动图片调位置，拖动滑块调缩放"><span style="font-size:11px;color:#94a3b8;">缩放</span><input type="range" data-role="zoom-slider" min="1" max="3" step="0.05" value="1" /><span class="dsh-zoom-val" data-role="zoom-val">1.0×</span><button data-act="zoom-reset" title="重置位置与缩放">↺</button></span>',
    '<button data-act="save-tpl" title="将此块存为可复用模板">⭐ 存模板</button>',
    '<button data-act="ai" class="dsh-ai-btn" title="将此元素引用到左侧原生对话输入框">❝ 引用到对话</button>',
    '<button data-act="del" class="dsh-del-btn" title="删除此块 (Delete)">删除</button>',
  ].join('');
  document.body.appendChild(toolbar);

  // Direct on-image drag-to-pan + inline toolbar zoom slider
  const zoomWrap = toolbar.querySelector('[data-role="zoom-wrap"]');
  const zoomSlider = toolbar.querySelector('[data-role="zoom-slider"]');
  const zoomVal = toolbar.querySelector('[data-role="zoom-val"]');
  let imgDrag = null;
  let justDraggedImg = false;

  function readImageCropState(img) {
    let x = 50, y = 50, z = 1;
    const frame = img.closest('.frame');
    const fx = frame?.style.getPropertyValue('--x');
    const fy = frame?.style.getPropertyValue('--y');
    const fz = frame?.style.getPropertyValue('--z');
    if (fx && fy) {
      x = parseFloat(fx);
      y = parseFloat(fy);
    } else {
      const pos = img.style.objectPosition || getComputedStyle(img).objectPosition || '50% 50%';
      const parts = pos.trim().split(/\\s+/);
      if (parts.length >= 2) {
        const px = parseFloat(parts[0]);
        const py = parseFloat(parts[1]);
        if (!Number.isNaN(px)) x = px;
        if (!Number.isNaN(py)) y = py;
      }
    }
    if (fz) {
      const pz = parseFloat(fz);
      if (!Number.isNaN(pz)) z = pz;
    } else if (img.style.transform) {
      const m = img.style.transform.match(/scale\\(([^)]+)\\)/);
      if (m && !Number.isNaN(parseFloat(m[1]))) z = parseFloat(m[1]);
    }
    return {
      x: Math.max(0, Math.min(100, Number.isNaN(x) ? 50 : x)),
      y: Math.max(0, Math.min(100, Number.isNaN(y) ? 50 : y)),
      z: Math.max(1, Math.min(3, Number.isNaN(z) ? 1 : z)),
    };
  }

  function applyImageCropState(img, st) {
    if (!img || img.tagName !== 'IMG') return;
    const fx = Math.round(st.x * 10) / 10 + '%';
    const fy = Math.round(st.y * 10) / 10 + '%';
    const frame = img.closest('.frame');
    if (frame && (frame.style.getPropertyValue('--x') || frame.style.getPropertyValue('--y') || frame.style.getPropertyValue('--z'))) {
      frame.style.setProperty('--x', fx);
      frame.style.setProperty('--y', fy);
      frame.style.setProperty('--z', String(Number(st.z.toFixed(2))));
    } else {
      img.style.objectFit = 'cover';
      img.style.objectPosition = fx + ' ' + fy;
      img.style.transformOrigin = fx + ' ' + fy;
      img.style.transform = st.z <= 1.001 ? '' : ('scale(' + st.z.toFixed(2) + ')');
      if (st.z > 1.001 && img.parentElement && getComputedStyle(img.parentElement).overflow === 'visible') {
        img.parentElement.style.overflow = 'hidden';
      }
    }
  }

  function syncZoomToolbar(img) {
    if (!img || img.tagName !== 'IMG') return;
    const st = readImageCropState(img);
    zoomSlider.value = String(st.z);
    zoomVal.textContent = st.z.toFixed(1) + '×';
  }

  zoomSlider.addEventListener('pointerdown', (e) => e.stopPropagation());
  zoomSlider.addEventListener('click', (e) => e.stopPropagation());
  zoomSlider.addEventListener('input', (e) => {
    e.stopPropagation();
    if (!selectedEl || selectedEl.tagName !== 'IMG') return;
    const st = readImageCropState(selectedEl);
    st.z = Math.max(1, Math.min(3, parseFloat(zoomSlider.value) || 1));
    zoomVal.textContent = st.z.toFixed(1) + '×';
    applyImageCropState(selectedEl, st);
  });
  zoomSlider.addEventListener('change', () => {
    if (selectedEl && selectedEl.tagName === 'IMG') markDirty();
  });

  document.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.altKey || isInjected(e.target)) return;
    if (e.target.tagName !== 'IMG' || e.target !== selectedEl) return;
    e.preventDefault();
    const rect = selectedEl.getBoundingClientRect();
    const st = readImageCropState(selectedEl);
    imgDrag = {
      img: selectedEl,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      baseX: st.x,
      baseY: st.y,
      z: st.z,
      width: Math.max(40, rect.width),
      height: Math.max(40, rect.height),
      moved: false,
    };
    selectedEl.setPointerCapture?.(e.pointerId);
    selectedEl.setAttribute('data-dsh-dragging', '1');
  }, true);

  document.addEventListener('pointermove', (e) => {
    if (!imgDrag) return;
    const dx = e.clientX - imgDrag.startX;
    const dy = e.clientY - imgDrag.startY;
    if (!imgDrag.moved && Math.hypot(dx, dy) < 3) return;
    imgDrag.moved = true;
    e.preventDefault();
    // Natural grab physics: dragging right pulls image right (shows more of left -> x decreases)
    const speed = 100 / Math.max(1, imgDrag.z * 0.75);
    const nextX = Math.max(0, Math.min(100, imgDrag.baseX - (dx / imgDrag.width) * speed));
    const nextY = Math.max(0, Math.min(100, imgDrag.baseY - (dy / imgDrag.height) * speed));
    applyImageCropState(imgDrag.img, { x: nextX, y: nextY, z: imgDrag.z });
  }, true);

  function finishImgDrag() {
    if (!imgDrag) return;
    const { img, pointerId, moved } = imgDrag;
    imgDrag = null;
    img.removeAttribute('data-dsh-dragging');
    try { img.releasePointerCapture?.(pointerId); } catch {}
    if (moved) {
      justDraggedImg = true;
      setTimeout(() => { justDraggedImg = false; }, 120);
      markDirty();
    }
  }
  document.addEventListener('dragstart', (e) => {
    if (e.target && e.target.tagName === 'IMG' && e.target === selectedEl) {
      e.preventDefault();
    }
  }, true);
  document.addEventListener('pointerup', finishImgDrag, true);
  document.addEventListener('pointercancel', finishImgDrag, true);

  function collectRulesFromList(ruleList, nodes, collected, seen) {
    for (const rule of Array.from(ruleList || [])) {
      if (rule.type === 1 && rule.selectorText) {
        if (rule.selectorText.includes(':root')) {
          if (!seen.has(rule.cssText)) { seen.add(rule.cssText); collected.push(rule.cssText); }
          continue;
        }
        const matched = nodes.some((n) => {
          try { return n.matches(rule.selectorText); } catch { return false; }
        });
        if (matched && !seen.has(rule.cssText)) {
          seen.add(rule.cssText);
          collected.push(rule.cssText);
        }
      } else if (rule.cssRules && rule.cssRules.length > 0 && rule.conditionText) {
        const inner = [];
        const innerSeen = new Set();
        collectRulesFromList(rule.cssRules, nodes, inner, innerSeen);
        if (inner.length > 0) {
          const atName = rule.type === 4 ? '@media' : (rule.constructor?.name === 'CSSContainerRule' ? '@container' : '@supports');
          const wrapped = atName + ' ' + rule.conditionText + ' { ' + inner.join(' ') + ' }';
          if (!seen.has(wrapped)) { seen.add(wrapped); collected.push(wrapped); }
        }
      }
    }
  }

  function extractMatchingCss(el) {
    const collected = [];
    const seen = new Set();
    const nodes = [el, ...el.querySelectorAll('*')];
    for (const sheet of Array.from(document.styleSheets || [])) {
      if (sheet.ownerNode?.getAttribute?.('data-dsh-deck-injected') === '1') continue;
      let rules;
      try { rules = sheet.cssRules; } catch { continue; }
      collectRulesFromList(rules, nodes, collected, seen);
    }
    return collected.join('\\n').slice(0, 64000);
  }

  function bundleReferencedSymbols(el, html) {
    const refs = new Set();
    el.querySelectorAll('use').forEach((u) => {
      const href = u.getAttribute('href') || u.getAttribute('xlink:href') || '';
      if (href.startsWith('#') && href.length > 1) refs.add(href.slice(1));
    });
    if (refs.size === 0) return html;
    const defsParts = [];
    for (const id of refs) {
      if (el.querySelector('#' + CSS.escape(id))) continue;
      const sym = document.getElementById(id);
      if (sym && (sym.tagName.toLowerCase() === 'symbol' || sym.closest('svg'))) {
        defsParts.push(sym.outerHTML);
      }
    }
    if (defsParts.length === 0) return html;
    return '<svg aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden"><defs>' + defsParts.join('') + '</defs></svg>\\n' + html;
  }

  function findTableCell(el) {
    return el ? el.closest('td, th') : null;
  }

  function tableHasSpans(table) {
    return Boolean(table.querySelector('[colspan]:not([colspan="1"]), [rowspan]:not([rowspan="1"])'));
  }

  function positionToolbar(el) {
    if (!el || !el.isConnected) {
      toolbar.style.display = 'none';
      return;
    }
    const rect = el.getBoundingClientRect();
    toolbar.style.display = 'flex';
    const tagEl = toolbar.querySelector('[data-role="tag"]');
    if (tagEl) {
      const semantic = el.getAttribute('data-deck-block') || el.getAttribute('data-deck-role');
      tagEl.textContent = semantic ? ('[' + semantic + ']') : ('<' + el.tagName.toLowerCase() + '>');
    }
    const isImg = el.tagName === 'IMG';
    const swapBtn = toolbar.querySelector('[data-act="swap-img"]');
    if (swapBtn) swapBtn.style.display = isImg ? 'inline-block' : 'none';
    if (zoomWrap) {
      zoomWrap.style.display = isImg ? 'inline-flex' : 'none';
      if (isImg) syncZoomToolbar(el);
    }
    const inTable = Boolean(findTableCell(el));
    toolbar.querySelectorAll('[data-tbl="1"]').forEach((b) => {
      b.style.display = inTable ? 'inline-block' : 'none';
    });
    const tbRect = toolbar.getBoundingClientRect();
    let top = rect.top - tbRect.height - 8;
    if (top < 8) top = Math.min(window.innerHeight - tbRect.height - 8, rect.bottom + 8);
    let left = Math.max(8, Math.min(rect.left, window.innerWidth - tbRect.width - 8));
    toolbar.style.top = Math.max(8, top) + 'px';
    toolbar.style.left = left + 'px';
  }

  function stopEditing() {
    if (!editingEl) return;
    editingEl.removeAttribute('contenteditable');
    editingEl.removeAttribute('data-dsh-deck-editing');
    editingEl = null;
  }

  function clearSelection() {
    if (selectedEl) {
      selectedEl.removeAttribute('data-dsh-deck-selected');
      selectedEl = null;
    }
    toolbar.style.display = 'none';
  }

  function isTextEditable(el) {
    if (!el || el.nodeType !== 1) return false;
    const tag = el.tagName;
    if (['H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'P', 'LI', 'TD', 'TH', 'FIGCAPTION', 'BLOCKQUOTE', 'SPAN', 'STRONG', 'EM', 'A', 'LABEL', 'DT', 'DD', 'CAPTION'].includes(tag)) {
      return true;
    }
    if (tag === 'DIV') {
      return Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim().length > 0);
    }
    return false;
  }

  function selectElement(el, startTextEdit) {
    if (!el || isInjected(el) || el === document.body || el === document.documentElement) return;
    if (editingEl && editingEl !== el) stopEditing();
    if (selectedEl && selectedEl !== el) selectedEl.removeAttribute('data-dsh-deck-selected');
    selectedEl = el;
    selectedEl.setAttribute('data-dsh-deck-selected', '1');
    positionToolbar(selectedEl);
    if (startTextEdit && isTextEditable(el)) {
      editingEl = el;
      el.setAttribute('contenteditable', 'true');
      el.setAttribute('data-dsh-deck-editing', '1');
      el.focus();
    }
    post('selection', {
      selector: cssPath(el),
      tagName: el.tagName.toLowerCase(),
      sectionTitle: findSectionTitle(el),
      textPreview: (el.textContent || '').trim().slice(0, 160),
      isImage: el.tagName === 'IMG',
      imgSrc: el.tagName === 'IMG' ? el.getAttribute('src') || '' : '',
    });
  }

  toolbar.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn || !selectedEl) return;
    e.preventDefault();
    e.stopPropagation();
    const act = btn.getAttribute('data-act');
    if (act === 'parent') {
      if (selectedEl.parentElement && selectedEl.parentElement !== document.body) {
        selectElement(selectedEl.parentElement, false);
      }
    } else if (act === 'up') {
      const prev = selectedEl.previousElementSibling;
      if (prev && !isInjected(prev)) {
        selectedEl.parentNode.insertBefore(selectedEl, prev);
        markDirty();
        positionToolbar(selectedEl);
      }
    } else if (act === 'down') {
      const next = selectedEl.nextElementSibling;
      if (next && !isInjected(next)) {
        selectedEl.parentNode.insertBefore(next, selectedEl);
        markDirty();
        positionToolbar(selectedEl);
      }
    } else if (act === 'dup') {
      stopEditing();
      const copy = selectedEl.cloneNode(true);
      copy.removeAttribute('data-dsh-deck-selected');
      copy.removeAttribute('data-dsh-deck-hover');
      copy.removeAttribute('data-dsh-deck-editing');
      copy.removeAttribute('contenteditable');
      selectedEl.after(copy);
      markDirty();
      selectElement(copy, false);
    } else if (act === 'del') {
      const target = selectedEl;
      stopEditing();
      clearSelection();
      target.remove();
      markDirty();
    } else if (act === 'tbl-add-row') {
      const cell = findTableCell(selectedEl);
      const row = cell?.closest('tr');
      if (!row) return;
      stopEditing();
      const newRow = document.createElement('tr');
      const cells = Array.from(row.children).filter((c) => c.tagName === 'TD' || c.tagName === 'TH');
      for (const c of cells) {
        const nc = document.createElement('td');
        nc.textContent = '新数据';
        newRow.appendChild(nc);
      }
      if (row.parentElement?.tagName === 'THEAD') {
        const tbody = row.closest('table')?.querySelector('tbody');
        if (tbody) tbody.prepend(newRow);
        else row.after(newRow);
      } else {
        row.after(newRow);
      }
      markDirty();
      selectElement(newRow.firstElementChild || newRow, true);
    } else if (act === 'tbl-del-row') {
      const cell = findTableCell(selectedEl);
      const row = cell?.closest('tr');
      const table = row?.closest('table');
      if (!row || !table) return;
      if (table.querySelectorAll('tr').length <= 1) {
        post('notice', { message: '表格至少保留 1 行' });
        return;
      }
      stopEditing();
      clearSelection();
      row.remove();
      markDirty();
    } else if (act === 'tbl-add-col') {
      const cell = findTableCell(selectedEl);
      const row = cell?.closest('tr');
      const table = row?.closest('table');
      if (!cell || !row || !table) return;
      if (tableHasSpans(table)) {
        post('notice', { message: '该表格包含合并单元格，建议引用给 AI 调整列' });
        return;
      }
      stopEditing();
      const colIdx = cell.cellIndex;
      let focusCell = null;
      for (const tr of Array.from(table.querySelectorAll('tr'))) {
        const isHeader = tr.parentElement?.tagName === 'THEAD' || Array.from(tr.children).every((c) => c.tagName === 'TH');
        const nc = document.createElement(isHeader ? 'th' : 'td');
        nc.textContent = isHeader ? '新列' : '—';
        const ref = tr.children[colIdx];
        if (ref) ref.after(nc);
        else tr.appendChild(nc);
        if (tr === row) focusCell = nc;
      }
      markDirty();
      if (focusCell) selectElement(focusCell, true);
    } else if (act === 'tbl-del-col') {
      const cell = findTableCell(selectedEl);
      const row = cell?.closest('tr');
      const table = row?.closest('table');
      if (!cell || !row || !table) return;
      if (tableHasSpans(table)) {
        post('notice', { message: '该表格包含合并单元格，建议引用给 AI 删除列' });
        return;
      }
      const colCount = row.children.length;
      if (colCount <= 1) {
        post('notice', { message: '表格至少保留 1 列' });
        return;
      }
      stopEditing();
      clearSelection();
      const colIdx = cell.cellIndex;
      for (const tr of Array.from(table.querySelectorAll('tr'))) {
        const target = tr.children[colIdx];
        if (target) target.remove();
      }
      markDirty();
    } else if (act === 'save-tpl') {
      stopEditing();
      const semantic = selectedEl.getAttribute('data-deck-block');
      const suggestedName = semantic || findSectionTitle(selectedEl) || (selectedEl.textContent || '').trim().slice(0, 20) || ('<' + selectedEl.tagName.toLowerCase() + '> 模板');
      const rawHtml = cleanOuterHtml(selectedEl);
      post('save-snippet', {
        suggestedName,
        tagName: semantic || selectedEl.tagName.toLowerCase(),
        html: bundleReferencedSymbols(selectedEl, rawHtml),
        css: extractMatchingCss(selectedEl),
      });
    } else if (act === 'zoom-reset') {
      if (selectedEl.tagName !== 'IMG') return;
      const frame = selectedEl.closest('.frame');
      if (frame) {
        frame.style.removeProperty('--x');
        frame.style.removeProperty('--y');
        frame.style.removeProperty('--z');
      }
      selectedEl.style.removeProperty('object-position');
      selectedEl.style.removeProperty('transform');
      selectedEl.style.removeProperty('transform-origin');
      syncZoomToolbar(selectedEl);
      markDirty();
    } else if (act === 'swap-img') {
      post('pick-image', {
        selector: cssPath(selectedEl),
        currentSrc: selectedEl.getAttribute('src') || '',
        alt: selectedEl.getAttribute('alt') || '',
      });
    } else if (act === 'ai') {
      stopEditing();
      post('quote-to-chat', {
        selector: cssPath(selectedEl),
        tagName: selectedEl.tagName.toLowerCase(),
        sectionTitle: findSectionTitle(selectedEl),
        textPreview: (selectedEl.textContent || '').trim().slice(0, 240),
        outerHTML: cleanOuterHtml(selectedEl).slice(0, 6000),
      });
    }
  });

  document.addEventListener('mouseover', (e) => {
    const el = e.target;
    if (isInjected(el) || el === document.body || el === document.documentElement) return;
    if (hoveredEl && hoveredEl !== el) hoveredEl.removeAttribute('data-dsh-deck-hover');
    hoveredEl = el;
    if (el !== selectedEl) el.setAttribute('data-dsh-deck-hover', '1');
  });

  document.addEventListener('mouseout', (e) => {
    if (hoveredEl && hoveredEl === e.target) {
      hoveredEl.removeAttribute('data-dsh-deck-hover');
      hoveredEl = null;
    }
  });

  function resolveClickTarget(raw, shiftKey) {
    if (!raw || raw.nodeType !== 1) return null;
    // Snap SVG inner shapes (<path>/<circle>/<g>/<use>) to the enclosing <svg> unless Shift is held
    if (!shiftKey) {
      const svgParent = raw.closest('svg');
      if (svgParent && svgParent !== raw) return svgParent;
    }
    return raw;
  }

  document.addEventListener('click', (e) => {
    if (isInjected(e.target)) return;
    if (justDraggedImg) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      return;
    }
    // Hold Alt + Click in edit mode to temporarily interact with original page JS (<details>, modals, etc.)
    if (e.altKey) return;
    const target = resolveClickTarget(e.target, e.shiftKey);
    if (!target || target === document.body || target === document.documentElement) return;
    // Always stop page's own JS click listeners in edit mode so modals/popups don't hijack editing!
    e.stopPropagation();
    e.stopImmediatePropagation();
    const interactiveControl = Boolean(target.closest('a, button, summary, input, select'));
    if (interactiveControl || !isTextEditable(target)) {
      e.preventDefault();
    }
    selectElement(target, true);
  }, true);

  let inputTimer = null;
  document.addEventListener('input', () => {
    if (!editingEl) return;
    dirty = true;
    clearTimeout(inputTimer);
    inputTimer = setTimeout(() => {
      pushSnapshot();
      extractOutline();
    }, 400);
  });

  window.addEventListener('scroll', () => {
    if (selectedEl) positionToolbar(selectedEl);
    positionQuoteBadges();
  }, { passive: true });
  window.addEventListener('resize', () => {
    if (selectedEl) positionToolbar(selectedEl);
    positionQuoteBadges();
  });

  function deleteSelectedBlock() {
    if (!selectedEl || isInjected(selectedEl)) return;
    const target = selectedEl;
    stopEditing();
    clearSelection();
    target.remove();
    markDirty();
  }

  function duplicateSelectedBlock() {
    if (!selectedEl || isInjected(selectedEl)) return;
    stopEditing();
    const copy = selectedEl.cloneNode(true);
    cleanElementClone(copy);
    copy.removeAttribute('data-dsh-deck-selected');
    copy.removeAttribute('data-dsh-deck-hover');
    copy.removeAttribute('data-dsh-deck-editing');
    copy.removeAttribute('contenteditable');
    selectedEl.after(copy);
    markDirty();
    selectElement(copy, false);
  }

  function moveSelectedBlock(dir) {
    if (!selectedEl || isInjected(selectedEl)) return;
    if (dir === 'up') {
      const prev = selectedEl.previousElementSibling;
      if (prev && !isInjected(prev)) {
        selectedEl.parentNode.insertBefore(selectedEl, prev);
        markDirty();
        positionToolbar(selectedEl);
      }
    } else if (dir === 'down') {
      const next = selectedEl.nextElementSibling;
      if (next && !isInjected(next)) {
        selectedEl.parentNode.insertBefore(next, selectedEl);
        markDirty();
        positionToolbar(selectedEl);
      }
    }
  }

  function pasteCopiedBlock() {
    if (!copiedBlockHtml) return false;
    const wrapper = document.createElement('div');
    wrapper.innerHTML = copiedBlockHtml;
    const copy = wrapper.firstElementChild;
    if (!copy) return false;
    stopEditing();
    const isSection = copy.tagName === 'SECTION';
    let anchor = selectedEl;
    if (isSection && anchor) anchor = anchor.closest('section') || anchor;
    if (anchor && anchor.parentNode && anchor !== document.body && !isInjected(anchor)) {
      anchor.after(copy);
    } else {
      const container = document.querySelector('main') || document.body;
      const toolbarNode = document.getElementById('dsh-deck-toolbar');
      if (container === document.body && toolbarNode) container.insertBefore(copy, toolbarNode);
      else container.appendChild(copy);
    }
    markDirty();
    copy.scrollIntoView({ behavior: 'smooth', block: 'center' });
    selectElement(copy, false);
    return true;
  }

  window.addEventListener('keydown', (e) => {
    const mod = e.metaKey || e.ctrlKey;
    const key = e.key.toLowerCase();
    const activeTag = document.activeElement?.tagName;
    const inFormControl = activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT';
    if (inFormControl && !(mod && key === 's')) return;

    if (mod && key === 's') {
      e.preventDefault();
      post('save-request', { html: serializeCleanHtml() });
      return;
    }

    if (e.key === 'Escape') {
      // Two-step Escape (Figma/PPT style): first exits text typing while keeping block selected; second clears selection
      if (editingEl) {
        stopEditing();
        if (selectedEl) positionToolbar(selectedEl);
      } else {
        clearSelection();
      }
      return;
    }

    if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && selectedEl) {
      e.preventDefault();
      moveSelectedBlock(e.key === 'ArrowUp' ? 'up' : 'down');
      return;
    }

    // Block-level shortcuts only fire when not actively typing inside contentEditable
    if (editingEl) return;

    if (mod && !e.shiftKey && key === 'z') {
      e.preventDefault();
      doUndo();
    } else if (mod && ((e.shiftKey && key === 'z') || key === 'y')) {
      e.preventDefault();
      doRedo();
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedEl) {
      e.preventDefault();
      deleteSelectedBlock();
    } else if (mod && key === 'd' && selectedEl) {
      e.preventDefault();
      duplicateSelectedBlock();
    } else if (mod && key === 'c' && selectedEl) {
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed && sel.toString().trim()) return;
      e.preventDefault();
      copiedBlockHtml = cleanOuterHtml(selectedEl);
      const label = selectedEl.getAttribute('data-deck-block') || ('<' + selectedEl.tagName.toLowerCase() + '>');
      post('notice', { message: '已复制块 ' + label + '，按 Ctrl+V 粘贴' });
    } else if (mod && key === 'v' && copiedBlockHtml) {
      e.preventDefault();
      pasteCopiedBlock();
    }
  });

  window.addEventListener('message', (e) => {
    const msg = e.data;
    if (!msg || msg.channel !== CHANNEL) return;
    if (msg.type === 'request-html') {
      post('html-snapshot', { requestId: msg.requestId, html: serializeCleanHtml() });
    } else if (msg.type === 'mark-saved') {
      dirty = false;
      postHistoryState();
    } else if (msg.type === 'undo') {
      doUndo();
    } else if (msg.type === 'redo') {
      doRedo();
    } else if (msg.type === 'scroll-to' && msg.selector) {
      const target = document.querySelector(msg.selector);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        selectElement(target, false);
      }
    } else if (msg.type === 'reorder-section' && msg.selector && (msg.dir === 'up' || msg.dir === 'down')) {
      const target = document.querySelector(msg.selector);
      if (!target) return;
      if (msg.dir === 'up' && target.previousElementSibling && !isInjected(target.previousElementSibling)) {
        target.parentNode.insertBefore(target, target.previousElementSibling);
        markDirty();
      } else if (msg.dir === 'down' && target.nextElementSibling && !isInjected(target.nextElementSibling)) {
        target.parentNode.insertBefore(target.nextElementSibling, target);
        markDirty();
      }
    } else if (msg.type === 'replace-image' && msg.src) {
      const img = (msg.selector ? document.querySelector(msg.selector) : null) || (selectedEl?.tagName === 'IMG' ? selectedEl : null);
      if (img && img.tagName === 'IMG') {
        img.setAttribute('src', msg.src);
        if (msg.alt) img.setAttribute('alt', msg.alt);
        markDirty();
      }
    } else if (msg.type === 'insert-snippet' && msg.html) {
      stopEditing();
      if (msg.css && msg.id && !document.querySelector('style[data-dsh-tpl-id="' + msg.id + '"]')) {
        const st = document.createElement('style');
        st.setAttribute('data-dsh-tpl-id', String(msg.id));
        st.textContent = String(msg.css);
        document.head.appendChild(st);
      }
      const wrapper = document.createElement('div');
      wrapper.innerHTML = String(msg.html).trim();
      const children = Array.from(wrapper.children);
      if (children.length === 0) return;
      const primary = children.find((c) => !(c.tagName.toLowerCase() === 'svg' && c.getAttribute('aria-hidden') === 'true')) || children[0];
      const isSection = primary.tagName === 'SECTION';
      let anchor = selectedEl;
      if (isSection && anchor) {
        anchor = anchor.closest('section') || anchor;
      }
      const frag = document.createDocumentFragment();
      for (const ch of children) frag.appendChild(ch);
      if (anchor && anchor.parentNode && anchor !== document.body && !isInjected(anchor)) {
        anchor.after(frag);
      } else {
        const container = document.querySelector('main') || document.body;
        const toolbarNode = document.getElementById('dsh-deck-toolbar');
        if (container === document.body && toolbarNode) container.insertBefore(frag, toolbarNode);
        else container.appendChild(frag);
      }
      markDirty();
      primary.scrollIntoView({ behavior: 'smooth', block: 'center' });
      selectElement(primary, false);
    } else if (msg.type === 'sync-quotes') {
      renderQuoteHighlights(msg.quotes || []);
    } else if (msg.type === 'restore-scroll' && typeof msg.scrollY === 'number') {
      window.scrollTo(0, msg.scrollY);
    }
  });

  pushSnapshot();
  extractOutline();
  post('ready', { editMode: true });
})();
</script>
`;
}

export function injectBridgeIntoHtml(html, options) {
  const snippet = buildInjectedBridge(options);
  const bodyClose = html.lastIndexOf('</body>');
  if (bodyClose !== -1) {
    return html.slice(0, bodyClose) + snippet + html.slice(bodyClose);
  }
  return html + snippet;
}
