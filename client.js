window.__ModuleLoader__.load({
  id: '@local/dsh-html-deck',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useState, useEffect, useRef, useCallback } = React;

    const TAB_ID = 'dsh-html-deck';
    const TAB_KIND = 'html-deck';
    const CHANNEL = 'dsh-html-deck';

    const CSS = `
.hd-root{box-sizing:border-box;height:100%;width:100%;display:flex;flex-direction:column;background:var(--dsw-alias-bg-base,#0f172a);color:var(--dsw-alias-label-primary,#f8fafc);font-size:12.5px;line-height:1.45;overflow:hidden}
.hd-topbar{flex:none;display:flex;align-items:center;gap:6px;padding:7px 10px;border-bottom:1px solid var(--dsw-alias-border-l1,rgba(148,163,184,.2));background:var(--dsw-alias-bg-layer-1,rgba(15,23,42,.55));flex-wrap:wrap}
.hd-group{display:flex;align-items:center;gap:5px}
.hd-spacer{flex:1}
.hd-root button,.hd-root select,.hd-root input,.hd-root textarea{font:inherit;color:inherit;box-sizing:border-box}
.hd-btn{display:inline-flex;align-items:center;gap:4px;padding:4px 8px;border-radius:7px;border:1px solid var(--dsw-alias-border-l1,rgba(148,163,184,.25));background:transparent;cursor:pointer;white-space:nowrap}
.hd-btn:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2,rgba(148,163,184,.14))}
.hd-btn:disabled{opacity:.45;cursor:default}
.hd-root .hd-btn-primary{background:var(--dsw-alias-brand-primary,#2563eb);color:var(--dsw-alias-bg-base,#fff);border-color:var(--dsw-alias-brand-primary,#2563eb);font-weight:500}
.hd-root .hd-btn-primary:hover:not(:disabled){filter:brightness(1.08);background:var(--dsw-alias-brand-primary,#2563eb);color:var(--dsw-alias-bg-base,#fff)}
.hd-root .hd-btn-active{background:color-mix(in srgb,var(--dsw-alias-brand-primary,#2563eb) 18%,transparent);border-color:var(--dsw-alias-brand-primary,#2563eb);color:var(--dsw-alias-brand-primary,#60a5fa)}
.hd-root .hd-btn-danger{color:var(--dsw-alias-state-error-primary,#f87171)}
.hd-select,.hd-input{border:1px solid var(--dsw-alias-border-l1,rgba(148,163,184,.25));border-radius:7px;background:var(--dsw-alias-bg-base,#0f172a);padding:4px 8px}
.hd-select{max-width:210px}
.hd-dot{display:inline-block;width:6px;height:6px;border-radius:50%;background:#f59e0b}
.hd-body{flex:1;min-height:0;display:flex;position:relative;overflow:hidden}
.hd-outline{width:204px;flex:none;border-right:1px solid var(--dsw-alias-border-l1,rgba(148,163,184,.2));display:flex;flex-direction:column;background:var(--dsw-alias-bg-layer-1,rgba(15,23,42,.35));overflow:hidden}
.hd-outline-head{padding:8px 10px;font-weight:600;font-size:12px;color:var(--dsw-alias-label-secondary,#94a3b8);display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid var(--dsw-alias-border-l1,rgba(148,163,184,.15))}
.hd-outline-list{flex:1;overflow:auto;padding:6px}
.hd-outline-item{display:flex;align-items:center;gap:3px;padding:5px 7px;border-radius:6px;cursor:pointer;font-size:12px}
.hd-outline-item:hover{background:var(--dsw-alias-bg-layer-2,rgba(148,163,184,.14))}
.hd-outline-label{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hd-mini-btn{border:0;background:transparent;cursor:pointer;padding:2px 4px;border-radius:4px;opacity:.7;font-size:11px}
.hd-mini-btn:hover{opacity:1;background:var(--dsw-alias-bg-layer-2,rgba(148,163,184,.2))}
.hd-col{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column;overflow:hidden}
.hd-stage{flex:1;min-height:140px;min-width:0;display:flex;flex-direction:column;background:#1e293b;position:relative}
.hd-iframe{flex:1;width:100%;height:100%;border:0;background:#fff}
.hd-empty{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:24px;text-align:center;color:var(--dsw-alias-label-secondary,#94a3b8);background:var(--dsw-alias-bg-base,#0f172a)}
.hd-empty h2{margin:0;color:var(--dsw-alias-label-primary,#f8fafc);font-size:16px}
.hd-splitter{flex:none;height:6px;cursor:row-resize;background:var(--dsw-alias-bg-layer-1,rgba(15,23,42,.5));border-top:1px solid var(--dsw-alias-border-l1,rgba(148,163,184,.25));display:flex;align-items:center;justify-content:center}
.hd-splitter::after{content:'';width:36px;height:2px;border-radius:999px;background:var(--dsw-alias-border-l1,rgba(148,163,184,.45))}
.hd-splitter:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary,#2563eb) 18%,transparent)}
.hd-drawer{flex:none;min-height:140px;max-height:70%;background:var(--dsw-alias-bg-base,#0f172a);display:flex;flex-direction:column;overflow:hidden}
.hd-drawer-head{flex:none;padding:7px 12px;border-bottom:1px solid var(--dsw-alias-border-l1,rgba(148,163,184,.18));display:flex;align-items:center;gap:8px;font-weight:600;flex-wrap:wrap}
.hd-drawer-body{flex:1;min-height:0;overflow:auto;padding:10px 12px;display:flex;flex-direction:column;gap:10px}
.hd-field{display:flex;flex-direction:column;gap:4px}
.hd-field label{font-size:11.5px;color:var(--dsw-alias-label-secondary,#94a3b8)}
.hd-media-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(122px,1fr));gap:8px}
.hd-media-card{border:1px solid var(--dsw-alias-border-l1,rgba(148,163,184,.22));border-radius:8px;overflow:hidden;cursor:pointer;background:var(--dsw-alias-bg-layer-1,rgba(15,23,42,.5));display:flex;flex-direction:column}
.hd-media-card:hover{border-color:var(--dsw-alias-brand-primary,#2563eb)}
.hd-media-card img{width:100%;height:88px;object-fit:cover;display:block;background:#020617}
.hd-media-name{padding:4px 6px;font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hd-tpl-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}
.hd-tpl-card{border:1px solid var(--dsw-alias-border-l1,rgba(148,163,184,.24));border-radius:10px;overflow:hidden;cursor:pointer;background:var(--dsw-alias-bg-layer-1,rgba(15,23,42,.4));display:flex;flex-direction:column;transition:border-color .15s}
.hd-tpl-card:hover{border-color:var(--dsw-alias-brand-primary,#2563eb)}
.hd-tpl-thumb{position:relative;width:100%;height:102px;overflow:hidden;background:#f8fafc;border-bottom:1px solid var(--dsw-alias-border-l1,rgba(148,163,184,.18))}
.hd-tpl-thumb iframe{position:absolute;top:0;left:0;width:760px;height:365px;border:0;transform:scale(0.28);transform-origin:top left;pointer-events:none;background:#f8fafc}
.hd-tpl-meta{padding:7px 9px;display:flex;align-items:center;gap:6px}
.hd-tpl-meta-text{flex:1;min-width:0}
.hd-tpl-title{font-weight:600;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hd-tpl-desc{font-size:11px;color:var(--dsw-alias-label-secondary,#94a3b8);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hd-row-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.hd-modal-backdrop{position:absolute;inset:0;z-index:30;background:rgba(2,6,23,.52);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;padding:16px}
.hd-modal{width:min(380px,100%);border-radius:12px;border:1px solid var(--dsw-alias-border-l1,rgba(148,163,184,.3));background:var(--dsw-alias-bg-base,#0f172a);color:var(--dsw-alias-label-primary,#f8fafc);box-shadow:0 16px 40px rgba(0,0,0,.38);overflow:hidden;display:flex;flex-direction:column}
.hd-modal-head{padding:11px 14px;border-bottom:1px solid var(--dsw-alias-border-l1,rgba(148,163,184,.2));display:flex;align-items:center;justify-content:space-between;font-weight:600;font-size:13px}
.hd-modal-body{padding:14px;display:flex;flex-direction:column;gap:12px}
.hd-modal-actions{display:flex;justify-content:flex-end;gap:8px}
.hd-toast{position:absolute;bottom:12px;right:12px;z-index:20;padding:7px 11px;border-radius:8px;background:rgba(15,23,42,.94);color:#f8fafc;border:1px solid rgba(148,163,184,.3);font-size:12px;box-shadow:0 6px 20px rgba(0,0,0,.35)}
.hd-error{color:var(--dsw-alias-state-error-primary,#f87171);font-size:12px;padding:5px 10px}
.hd-card-row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 9px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1,rgba(148,163,184,.2));background:var(--dsw-alias-bg-layer-1,rgba(15,23,42,.4))}
.hd-card-row-meta{min-width:0;flex:1}
.hd-card-row-title{font-weight:500;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hd-card-row-sub{font-size:11px;color:var(--dsw-alias-label-secondary,#94a3b8);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hd-qdock{display:inline-flex;flex-wrap:nowrap;align-items:center;gap:4px;max-width:280px;overflow-x:auto;scrollbar-width:none;padding:0 4px;font-size:11.5px;vertical-align:middle}
.hd-qdock::-webkit-scrollbar{display:none}
.hd-qpill{display:inline-flex;align-items:center;gap:4px;padding:1px 6px;border-radius:999px;border:1px solid var(--q-color,#2563eb);background:color-mix(in srgb,var(--q-color,#2563eb) 12%,var(--dsw-alias-bg-base,#fff));color:var(--q-color,#2563eb);cursor:pointer;line-height:1.4;flex:none;white-space:nowrap}
.hd-qpill-dot{width:6px;height:6px;border-radius:50%;background:var(--q-color,#2563eb);flex:none}
.hd-qpill-num{font-weight:600;flex:none}
.hd-qpill-x{border:0;background:transparent;color:inherit;cursor:pointer;padding:0 1px;opacity:.7;font-size:11px;line-height:1}
.hd-qpill-x:hover{opacity:1}
.hd-qclear{border:0;background:transparent;color:var(--dsw-alias-label-secondary,#64748b);cursor:pointer;font-size:11px;padding:1px 5px;border-radius:5px;flex:none;white-space:nowrap}
.hd-qclear:hover{background:var(--dsw-alias-bg-layer-2,rgba(148,163,184,.16))}
.hd-doc-btn{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:7px;border:1px solid var(--dsw-alias-border-l1,rgba(148,163,184,.3));background:color-mix(in srgb,var(--dsw-alias-brand-primary,#2563eb) 10%,transparent);color:var(--dsw-alias-brand-primary,#2563eb);font-size:12px;font-weight:500;line-height:1.5;cursor:pointer;white-space:nowrap}
.hd-doc-btn:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-brand-primary,#2563eb) 18%,transparent)}
.hd-doc-btn:disabled{opacity:.55;cursor:default}
`;

    const QUOTE_COLORS = ['#2563eb', '#059669', '#d97706', '#7c3aed', '#e11d48', '#0891b2'];

    const PLACEHOLDER_IMG = 'data:image/svg+xml;utf8,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="300" viewBox="0 0 480 300">'
      + '<rect width="480" height="300" fill="#e2e8f0"/>'
      + '<text x="50%" y="48%" dominant-baseline="middle" text-anchor="middle" fill="#64748b" font-family="sans-serif" font-size="18">点击图片 → 换图</text>'
      + '<text x="50%" y="60%" dominant-baseline="middle" text-anchor="middle" fill="#94a3b8" font-family="sans-serif" font-size="13">支持本地目录 / 远端 Flask 图源</text>'
      + '</svg>',
    );

    const BUILTIN_TEMPLATES = [
      {
        id: 'builtin-kpi',
        name: 'KPI 指标卡片行',
        desc: '展示核心指标提升（如 mAP、FPS、显存、耗时）',
        css: `.hd-tpl-sec{background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:22px 26px;margin:20px 0;color:#0f172a}.hd-tpl-sec h2{margin:0 0 14px;font-size:19px;padding-bottom:8px;border-bottom:1px solid #e2e8f0}.hd-tpl-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px}.hd-tpl-kpi{background:#f0f9ff;border:1px solid #bae6fd;border-radius:10px;padding:14px 16px}.hd-tpl-kpi-val{font-size:24px;font-weight:700;color:#0369a1;line-height:1.2}.hd-tpl-kpi-lbl{font-size:12px;color:#475569;margin-top:4px}`,
        html: `<section class="hd-tpl-sec"><h2>核心指标进展</h2><div class="hd-tpl-kpis"><div class="hd-tpl-kpi"><div class="hd-tpl-kpi-val">+2.4%</div><div class="hd-tpl-kpi-lbl">mAP@0.5 提升</div></div><div class="hd-tpl-kpi"><div class="hd-tpl-kpi-val">-18%</div><div class="hd-tpl-kpi-lbl">单帧推理耗时</div></div><div class="hd-tpl-kpi"><div class="hd-tpl-kpi-val">62 FPS</div><div class="hd-tpl-kpi-lbl">TensorRT FP16 吞吐</div></div><div class="hd-tpl-kpi"><div class="hd-tpl-kpi-val">-35%</div><div class="hd-tpl-kpi-lbl">误检 Badcase 数量</div></div></div></section>`,
      },
      {
        id: 'builtin-table',
        name: '实验对比表格',
        desc: '标准实验结果表，点单元格可直接 +行 / +列',
        css: `.hd-tpl-sec{background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:22px 26px;margin:20px 0;color:#0f172a}.hd-tpl-sec h2{margin:0 0 14px;font-size:19px;padding-bottom:8px;border-bottom:1px solid #e2e8f0}.hd-tpl-tbl{width:100%;border-collapse:collapse;font-size:13px}.hd-tpl-tbl th,.hd-tpl-tbl td{border:1px solid #cbd5e1;padding:9px 12px;text-align:left}.hd-tpl-tbl th{background:#f8fafc;font-weight:600}`,
        html: `<section class="hd-tpl-sec"><h2>实验结果对比</h2><table class="hd-tpl-tbl"><thead><tr><th>方案版本</th><th>关键改动</th><th>mAP@0.5</th><th>耗时 (ms)</th><th>备注</th></tr></thead><tbody><tr><td>Baseline</td><td>原始模型</td><td>78.2%</td><td>18.5</td><td>基线参考</td></tr><tr><td>优化 A</td><td>改进数据增强与难例采样</td><td>79.8%</td><td>18.5</td><td>小目标召回明显提升</td></tr><tr><td>优化 B</td><td>轻量化 Neck + FP16 导出</td><td>80.6%</td><td>14.2</td><td>当前推荐版本</td></tr></tbody></table></section>`,
      },
      {
        id: 'builtin-grid4',
        name: '多图对比网格（4图 Badcase）',
        desc: '2×2 响应式看图对比，点图片一键从图源替换',
        css: `.hd-tpl-sec{background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:22px 26px;margin:20px 0;color:#0f172a}.hd-tpl-sec h2{margin:0 0 14px;font-size:19px;padding-bottom:8px;border-bottom:1px solid #e2e8f0}.hd-tpl-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:14px}.hd-tpl-card{border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;background:#f8fafc}.hd-tpl-card img{width:100%;height:160px;object-fit:cover;display:block}.hd-tpl-card-body{padding:10px 12px;font-size:12.5px}.hd-tpl-card-body strong{display:block;margin-bottom:4px}.hd-tpl-card-body p{margin:0;color:#475569}`,
        html: `<section class="hd-tpl-sec"><h2>典型 Badcase / 效果对比</h2><div class="hd-tpl-grid"><div class="hd-tpl-card"><img src="${PLACEHOLDER_IMG}" alt="对比图 1" /><div class="hd-tpl-card-body"><strong>Case 1 · 遮挡漏检</strong><p>填写简短原因或优化前后差异说明。</p></div></div><div class="hd-tpl-card"><img src="${PLACEHOLDER_IMG}" alt="对比图 2" /><div class="hd-tpl-card-body"><strong>Case 2 · 小目标误检</strong><p>填写简短原因或优化前后差异说明。</p></div></div><div class="hd-tpl-card"><img src="${PLACEHOLDER_IMG}" alt="对比图 3" /><div class="hd-tpl-card-body"><strong>Case 3 · 强逆光场景</strong><p>填写简短原因或优化前后差异说明。</p></div></div><div class="hd-tpl-card"><img src="${PLACEHOLDER_IMG}" alt="对比图 4" /><div class="hd-tpl-card-body"><strong>Case 4 · 优化后修复</strong><p>填写简短原因或优化前后差异说明。</p></div></div></div></section>`,
      },
      {
        id: 'builtin-split',
        name: '图文左右分栏',
        desc: '左图右要点，适合重点方案或典型案例拆解',
        css: `.hd-tpl-sec{background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:22px 26px;margin:20px 0;color:#0f172a}.hd-tpl-sec h2{margin:0 0 14px;font-size:19px;padding-bottom:8px;border-bottom:1px solid #e2e8f0}.hd-tpl-split{display:grid;grid-template-columns:minmax(220px,340px) 1fr;gap:20px;align-items:start}@media(max-width:700px){.hd-tpl-split{grid-template-columns:1fr}}.hd-tpl-split img{width:100%;height:220px;object-fit:cover;border-radius:10px;border:1px solid #e2e8f0}`,
        html: `<section class="hd-tpl-sec"><h2>重点方案拆解</h2><div class="hd-tpl-split"><img src="${PLACEHOLDER_IMG}" alt="示意图" /><div><h3 style="margin:0 0 8px">核心思路</h3><p style="margin:0 0 10px;color:#334155">一句话概括本阶段的核心改动与预期收益。</p><ul style="margin:0;padding-left:18px;color:#334155"><li>要点 1：定位主要瓶颈来源</li><li>要点 2：具体策略与参数调整</li><li>要点 3：后续待验证项</li></ul></div></div></section>`,
      },
      {
        id: 'builtin-callout',
        name: '重点结论提示框',
        desc: '醒目的高亮结论块，可插在任意章节里',
        css: `.hd-tpl-callout{margin:14px 0;padding:12px 16px;border-radius:10px;background:#fef3c7;border-left:4px solid #d97706;color:#78350f;font-size:13.5px;line-height:1.6}`,
        html: `<div class="hd-tpl-callout"><strong>核心结论：</strong>这里写本页最关键的一句话结论、风险提示或下一步计划。</div>`,
      },
    ];

    // Shared per-session state between conversation.composer.dock and right-sidebar HTML Deck tab
    const sessionInputActions = new Map();
    const sessionPreferredDeck = new Map();
    const sessionScrollHandlers = new Map();
    const deckEventListeners = new Set();
    const quotesBySession = new Map();
    const quoteListeners = new Set();

    function getSessionQuotes(sessionId) {
      const key = sessionId || 'default';
      return quotesBySession.get(key) || [];
    }

    function emitQuotes(sessionId) {
      const key = sessionId || 'default';
      const list = getSessionQuotes(key);
      for (const fn of quoteListeners) fn(key, list);
      api({
        action: 'set_quotes',
        sessionId: key,
        quotes: list.map(({ num, label, deckId, filePath, selector, sectionTitle, textPreview, outerHTML }) => ({
          num, label, deckId, filePath, selector, sectionTitle, textPreview, outerHTML,
        })),
      }).catch(() => {});
    }

    function addSessionQuote(sessionId, deck, sel) {
      const key = sessionId || 'default';
      const cur = getSessionQuotes(key);
      // Reuse existing quote if the exact same element in the same deck is already quoted
      const existing = cur.find((q) => q.deckId === deck.id && q.selector === sel.selector);
      if (existing) return existing;
      const nextNum = cur.reduce((m, q) => Math.max(m, q.num), 0) + 1;
      const color = QUOTE_COLORS[(nextNum - 1) % QUOTE_COLORS.length];
      const shortText = (sel.textPreview || sel.sectionTitle || sel.tagName || '').trim().slice(0, 22);
      const quote = {
        id: `${Date.now()}-${nextNum}`,
        num: nextNum,
        label: `HTML引用${nextNum}`,
        shortText,
        color,
        deckId: deck.id,
        filePath: deck.filePath,
        selector: sel.selector,
        sectionTitle: sel.sectionTitle || '',
        textPreview: sel.textPreview || '',
        outerHTML: sel.outerHTML || '',
      };
      quotesBySession.set(key, [...cur, quote]);
      emitQuotes(key);
      return quote;
    }

    function removeSessionQuote(sessionId, quoteId) {
      const key = sessionId || 'default';
      const next = getSessionQuotes(key).filter((q) => q.id !== quoteId);
      quotesBySession.set(key, next);
      emitQuotes(key);
    }

    function clearSessionQuotes(sessionId) {
      const key = sessionId || 'default';
      quotesBySession.set(key, []);
      emitQuotes(key);
    }

    function notifyDeckRegistered(ev) {
      if (ev.sessionId) sessionPreferredDeck.set(ev.sessionId, ev.deckId);
      sessionPreferredDeck.set('*', ev.deckId);
      for (const fn of deckEventListeners) fn(ev);
    }

    async function api(payload) {
      const res = await fetch('/api/html-deck', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        const err = new Error(json?.error?.message || `HTTP ${res.status}`);
        err.code = json?.error?.code;
        err.details = json?.error;
        throw err;
      }
      return json;
    }

    function formatElementQuote(deck, sel) {
      const labelBase = sel.sectionTitle
        ? `${sel.sectionTitle} (<${sel.tagName}>)`
        : `<${sel.tagName}>`;
      const snippet = sel.textPreview ? ` "${sel.textPreview.slice(0, 28)}${sel.textPreview.length > 28 ? '…' : ''}"` : '';
      const summary = `HTML · ${labelBase}${snippet}`;
      const lines = [
        `[HTML 汇报局部引用]`,
        `文件：${deck.filePath}`,
      ];
      if (sel.sectionTitle) lines.push(`章节：${sel.sectionTitle}`);
      if (sel.selector) lines.push(`选择器：${sel.selector}`);
      if (sel.outerHTML) {
        lines.push('当前 HTML 片段：');
        lines.push('```html');
        lines.push(String(sel.outerHTML).slice(0, 4000));
        lines.push('```');
      }
      return { text: lines.join('\n'), summary };
    }

    function DeckIcon(props) {
      return h(
        'svg',
        {
          width: props?.size || 16,
          height: props?.size || 16,
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.8,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          ...props,
        },
        h('rect', { x: 3, y: 4, width: 18, height: 14, rx: 2 }),
        h('path', { d: 'M8 21h8M12 18v3M7 9h5M7 13h3' }),
        h('rect', { x: 14, y: 8.5, width: 4, height: 5, rx: 0.8 }),
      );
    }

    function buildTemplatePreviewDoc(tpl) {
      return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
        html,body{margin:0;padding:10px 14px;background:#f8fafc;font-family:system-ui,-apple-system,sans-serif;color:#0f172a;overflow:hidden}
        *{box-sizing:border-box}
        ${tpl.css || ''}
      </style></head><body>${tpl.html || ''}</body></html>`;
    }

    function DeckTabTitle() {
      return h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 5 } }, h(DeckIcon, { size: 14 }), 'HTML 汇报');
    }

    function ComposerInputBridge({ sessionId, inputActions, useInput }) {
      const key = sessionId || 'default';
      const [quotes, setQuotes] = useState(() => getSessionQuotes(key));
      const draft = typeof useInput === 'function' ? useInput((s) => s?.draft || '') : '';
      const draftRef = useRef(draft);
      draftRef.current = draft;

      useEffect(() => {
        if (!sessionId || !inputActions) return;
        sessionInputActions.set(sessionId, inputActions);
        return () => {
          if (sessionInputActions.get(sessionId) === inputActions) {
            sessionInputActions.delete(sessionId);
          }
        };
      }, [sessionId, inputActions]);

      useEffect(() => {
        setQuotes(getSessionQuotes(key));
        const listener = (changedKey, list) => {
          if (changedKey === key) setQuotes(list);
        };
        quoteListeners.add(listener);
        return () => quoteListeners.delete(listener);
      }, [key]);

      function stripTagsFromDraft(labels) {
        if (!inputActions || typeof inputActions.setDraft !== 'function') return;
        let next = String(draftRef.current || '');
        let changed = false;
        for (const label of labels) {
          const token = `【${label}】`;
          if (next.includes(token)) {
            next = next.split(token).join('');
            changed = true;
          }
        }
        if (changed) {
          inputActions.setDraft(next.replace(/[ \t]{2,}/g, ' ').trim());
        }
      }

      if (!quotes.length) return null;
      return h(
        'div',
        { className: 'hd-qdock' },
        h('style', null, CSS),
        quotes.map((q) => h(
          'span',
          {
            key: q.id,
            className: 'hd-qpill',
            style: { '--q-color': q.color },
            title: `${q.label}${q.shortText ? ` · ${q.shortText}` : ''}（点击在右侧定位）`,
            onClick: () => {
              const scrollFn = sessionScrollHandlers.get(key);
              if (scrollFn) scrollFn(q.selector);
            },
          },
          h('span', { className: 'hd-qpill-dot' }),
          h('span', { className: 'hd-qpill-num' }, String(q.num)),
          h(
            'button',
            {
              type: 'button',
              className: 'hd-qpill-x',
              title: `移除 ${q.label}`,
              onClick: (e) => {
                e.stopPropagation();
                removeSessionQuote(key, q.id);
                stripTagsFromDraft([q.label]);
              },
            },
            '×',
          ),
        )),
        quotes.length > 1 && h(
          'button',
          {
            type: 'button',
            className: 'hd-qclear',
            title: '清空所有 HTML 引用',
            onClick: () => {
              const labels = quotes.map((q) => q.label);
              clearSessionQuotes(key);
              stripTagsFromDraft(labels);
            },
          },
          '清空',
        ),
      );
    }

    function OpenInHtmlDeckAction({ absolutePath, sessionId, sidebarRight }) {
      const [busy, setBusy] = useState(false);
      if (!absolutePath || !/\.html?$/i.test(String(absolutePath))) return null;

      async function handleOpen() {
        if (busy) return;
        setBusy(true);
        try {
          const res = await api({
            action: 'register_deck',
            filePath: String(absolutePath),
            sessionId: sessionId || undefined,
          });
          notifyDeckRegistered({
            id: `manual-${Date.now()}`,
            deckId: res.deck.id,
            title: res.deck.title,
            sessionId: sessionId || null,
          });
          if (sessionId && typeof sidebarRight?.openTabIn === 'function') {
            sidebarRight.openTabIn(sessionId, TAB_KIND);
          } else if (typeof sidebarRight?.openTab === 'function') {
            sidebarRight.openTab(TAB_KIND);
          }
        } catch {}
        finally {
          setBusy(false);
        }
      }

      return h(
        'button',
        {
          type: 'button',
          className: 'hd-doc-btn',
          disabled: busy,
          onClick: handleOpen,
          title: '添加到 HTML 汇报并在可编辑分屏中打开',
        },
        h('style', null, CSS),
        h(DeckIcon, { size: 13 }),
        busy ? '打开中…' : '添加到 HTML Deck',
      );
    }

    function DeckAutoOpener({ sidebarRight }) {
      const seenEventId = useRef('');
      const mountedAt = useRef(Date.now());

      useEffect(() => {
        let cancelled = false;
        async function poll() {
          if (document.visibilityState !== 'visible') return;
          try {
            const res = await fetch('/api/html-deck', { credentials: 'same-origin' });
            if (!res.ok) return;
            const data = await res.json();
            const ev = data?.lastEvent;
            if (!cancelled && ev && ev.id && ev.id !== seenEventId.current && ev.at >= mountedAt.current - 5000) {
              seenEventId.current = ev.id;
              notifyDeckRegistered(ev);
              try {
                if (ev.sessionId && typeof sidebarRight?.openTabIn === 'function') {
                  sidebarRight.openTabIn(ev.sessionId, TAB_KIND);
                } else if (typeof sidebarRight?.openTab === 'function') {
                  sidebarRight.openTab(TAB_KIND);
                }
              } catch {}
            }
          } catch {}
        }
        const timer = setInterval(poll, 2500);
        return () => {
          cancelled = true;
          clearInterval(timer);
        };
      }, [sidebarRight]);

      return null;
    }

    function HtmlDeckTabBody({ sessionId, t: guideText }) {
      const [openingGuide, setOpeningGuide] = useState(false);
      const [decks, setDecks] = useState([]);
      const [mediaSources, setMediaSources] = useState([]);
      const [snippets, setSnippets] = useState([]);
      const [activeId, setActiveId] = useState('');
      const [editMode, setEditMode] = useState(true);
      const [showOutline, setShowOutline] = useState(false);
      const [outline, setOutline] = useState([]);
      const [dirty, setDirty] = useState(false);
      const [canUndo, setCanUndo] = useState(false);
      const [canRedo, setCanRedo] = useState(false);
      const [saving, setSaving] = useState(false);
      const [reloadTick, setReloadTick] = useState(0);
      const [drawer, setDrawer] = useState(null); // null | 'add' | 'media' | 'templates'
      const [drawerHeight, setDrawerHeight] = useState(270);
      const [showAddSource, setShowAddSource] = useState(false);
      const [toast, setToast] = useState('');
      const [error, setError] = useState('');

      const colRef = useRef(null);
      function startResizeDrawer(e) {
        e.preventDefault();
        const startY = e.clientY;
        const startH = drawerHeight;
        const maxH = Math.max(200, (colRef.current?.clientHeight || 600) * 0.68);
        function onMove(ev) {
          const next = Math.max(150, Math.min(maxH, startH + (startY - ev.clientY)));
          setDrawerHeight(Math.round(next));
        }
        function onUp() {
          window.removeEventListener('mousemove', onMove);
          window.removeEventListener('mouseup', onUp);
        }
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
      }

      // Save-as-template draft & save-conflict state
      const [pendingSnippet, setPendingSnippet] = useState(null);
      const [snippetName, setSnippetName] = useState('');
      const [conflictHtml, setConflictHtml] = useState(null);
      const [externalChanged, setExternalChanged] = useState(false);
      const [backupsOpen, setBackupsOpen] = useState(false);
      const [backups, setBackups] = useState([]);

      // Add/open deck form + workspace HTML scan
      const [newTitle, setNewTitle] = useState('');
      const [newPath, setNewPath] = useState('');
      const [createMissing, setCreateMissing] = useState(true);
      const [scannedHtml, setScannedHtml] = useState([]);
      const [scanningHtml, setScanningHtml] = useState(false);

      // Media picker / gallery drawer state
      const [pickTarget, setPickTarget] = useState(null);
      const [selectedSourceId, setSelectedSourceId] = useState('');
      const [mediaQuery, setMediaQuery] = useState('');
      const [mediaItems, setMediaItems] = useState([]);
      const [mediaLoading, setMediaLoading] = useState(false);
      const [srcName, setSrcName] = useState('');
      const [srcKind, setSrcKind] = useState('local');
      const [srcTarget, setSrcTarget] = useState('');
      const [srcGalleryUrl, setSrcGalleryUrl] = useState('');

      const iframeRef = useRef(null);
      const pendingSaveResolve = useRef(null);
      const lastMtimeRef = useRef(0);
      const lastHashRef = useRef('');
      const lastScrollRef = useRef(0);
      const toastTimerRef = useRef(null);

      const activeDeck = decks.find((d) => d.id === activeId) || null;

      const notify = useCallback((msg) => {
        setToast(msg);
        clearTimeout(toastTimerRef.current);
        toastTimerRef.current = setTimeout(() => setToast(''), 2800);
      }, []);

      const refreshList = useCallback(async (selectId) => {
        try {
          const data = await api({ action: 'list' });
          const list = data.decks || [];
          setDecks(list);
          setMediaSources(data.mediaSources || []);
          setSnippets(data.snippets || []);
          setActiveId((prev) => {
            if (selectId && list.some((d) => d.id === selectId)) return selectId;
            if (prev && list.some((d) => d.id === prev)) return prev;
            const preferred = (sessionId && sessionPreferredDeck.get(sessionId))
              || list.find((d) => sessionId && d.sessionId === sessionId)?.id
              || sessionPreferredDeck.get('*');
            if (preferred && list.some((d) => d.id === preferred)) return preferred;
            return list[0]?.id || '';
          });
          setSelectedSourceId((prev) => {
            if (prev && (data.mediaSources || []).some((m) => m.id === prev)) return prev;
            return data.mediaSources?.[0]?.id || '';
          });
        } catch (err) {
          setError(err.message);
        }
      }, [sessionId]);

      useEffect(() => {
        refreshList();
        const onEv = (ev) => {
          if (!ev.sessionId || ev.sessionId === sessionId) {
            setDirty(false);
            setEditMode(true);
            refreshList(ev.deckId).then(() => setReloadTick((t) => t + 1));
            notify(`已载入新汇报：${ev.title}`);
          }
        };
        deckEventListeners.add(onEv);
        return () => deckEventListeners.delete(onEv);
      }, [refreshList, sessionId, notify]);

      useEffect(() => {
        if (drawer !== 'add') return;
        let cancelled = false;
        setScanningHtml(true);
        api({ action: 'scan_html' })
          .then((res) => { if (!cancelled) setScannedHtml(res.files || []); })
          .catch(() => {})
          .finally(() => { if (!cancelled) setScanningHtml(false); });
        return () => { cancelled = true; };
      }, [drawer]);

      const postToIframe = useCallback((type, extra = {}) => {
        const win = iframeRef.current?.contentWindow;
        if (!win) return;
        win.postMessage({ channel: CHANNEL, type, ...extra }, '*');
      }, []);

      const saveHtmlString = useCallback(async (html, force = false) => {
        if (!activeId) return;
        setSaving(true);
        setError('');
        try {
          const res = await api({
            action: 'save_deck',
            id: activeId,
            html,
            baseMtimeMs: force ? undefined : (lastMtimeRef.current || undefined),
            baseHash: force ? undefined : (lastHashRef.current || undefined),
            force,
          });
          lastMtimeRef.current = res.mtimeMs || 0;
          lastHashRef.current = res.contentHash || '';
          setConflictHtml(null);
          setExternalChanged(false);
          setDirty(false);
          postToIframe('mark-saved');
          notify(force ? '已覆盖保存（旧版已自动备份）' : '已保存到原 HTML 文件');
        } catch (err) {
          if (err?.code === 'CONFLICT') {
            setConflictHtml(html);
            setExternalChanged(true);
          } else {
            setError(err.message);
          }
        } finally {
          setSaving(false);
        }
      }, [activeId, postToIframe, notify]);

      async function openBackupsModal() {
        if (!activeId) return;
        try {
          const res = await api({ action: 'list_backups', id: activeId });
          setBackups(res.backups || []);
          setBackupsOpen(true);
        } catch (err) {
          setError(err.message);
        }
      }

      async function handleRestoreBackup(backupId) {
        if (!activeId) return;
        try {
          const res = await api({ action: 'restore_backup', id: activeId, backupId });
          lastMtimeRef.current = res.mtimeMs || 0;
          lastHashRef.current = res.contentHash || '';
          setBackupsOpen(false);
          setDirty(false);
          setExternalChanged(false);
          setReloadTick((t) => t + 1);
          notify('已回滚到所选历史版本');
        } catch (err) {
          setError(err.message);
        }
      }

      const triggerSave = useCallback(() => {
        if (!activeId) return;
        const requestId = String(Date.now());
        pendingSaveResolve.current = requestId;
        postToIframe('request-html', { requestId });
      }, [activeId, postToIframe]);

      const syncQuotesToIframe = useCallback(() => {
        const key = sessionId || 'default';
        const list = getSessionQuotes(key)
          .filter((q) => !activeId || q.deckId === activeId)
          .map(({ id, num, color, selector }) => ({ id, num, color, selector }));
        postToIframe('sync-quotes', { quotes: list });
      }, [sessionId, activeId, postToIframe]);

      useEffect(() => {
        const key = sessionId || 'default';
        sessionScrollHandlers.set(key, (selector) => postToIframe('scroll-to', { selector }));
        const listener = (changedKey) => {
          if (changedKey === key) syncQuotesToIframe();
        };
        quoteListeners.add(listener);
        return () => {
          sessionScrollHandlers.delete(key);
          quoteListeners.delete(listener);
        };
      }, [sessionId, postToIframe, syncQuotesToIframe]);

      const quoteSelectionToChat = useCallback((sel) => {
        if (!activeDeck || !sel) return;
        const key = sessionId || 'default';
        const quote = addSessionQuote(key, activeDeck, sel);
        const tagText = `【${quote.label}】`;
        const actions = (sessionId && sessionInputActions.get(sessionId))
          || sessionInputActions.values().next().value;
        if (actions && typeof actions.captureInsertion === 'function' && typeof actions.insertText === 'function') {
          const span = actions.captureInsertion();
          const ok = actions.insertText(tagText, span);
          if (ok) {
            notify(dirty
              ? `已添加 ${tagText}（提示：右侧有未保存修改，让 AI 改文件前建议先点保存）`
              : `已添加 ${tagText}（同色框已标注在页面上）`);
            return;
          }
        }
        navigator.clipboard?.writeText(tagText);
        notify(`已添加 ${tagText} 并复制到剪贴板`);
      }, [activeDeck, sessionId, dirty, notify]);

      // Listen to messages from iframe bridge
      useEffect(() => {
        function onMessage(e) {
          const msg = e.data;
          if (!msg || msg.channel !== CHANNEL || (activeId && msg.deckId !== activeId)) return;
          if (msg.type === 'ready') {
            if (lastScrollRef.current > 0) {
              postToIframe('restore-scroll', { scrollY: lastScrollRef.current });
            }
            syncQuotesToIframe();
          } else if (msg.type === 'outline') {
            setOutline(msg.payload?.items || []);
          } else if (msg.type === 'state') {
            setDirty(Boolean(msg.payload?.dirty));
            setCanUndo(Boolean(msg.payload?.canUndo));
            setCanRedo(Boolean(msg.payload?.canRedo));
            if (typeof msg.payload?.scrollY === 'number') lastScrollRef.current = msg.payload.scrollY;
          } else if (msg.type === 'html-snapshot') {
            if (pendingSaveResolve.current && msg.payload?.html) {
              pendingSaveResolve.current = null;
              saveHtmlString(msg.payload.html);
            }
          } else if (msg.type === 'save-request' && msg.payload?.html) {
            saveHtmlString(msg.payload.html);
          } else if (msg.type === 'quote-to-chat') {
            quoteSelectionToChat(msg.payload);
          } else if (msg.type === 'save-snippet') {
            setPendingSnippet(msg.payload || null);
            setSnippetName(msg.payload?.suggestedName || '自定义模板');
          } else if (msg.type === 'notice' && msg.payload?.message) {
            notify(msg.payload.message);
          } else if (msg.type === 'pick-image') {
            setPickTarget(msg.payload || null);
            setDrawer('media');
          } else if (msg.type === 'open-gallery') {
            setPickTarget(null);
            if (msg.payload?.sourceId) setSelectedSourceId(msg.payload.sourceId);
            if (msg.payload?.query) setMediaQuery(msg.payload.query);
            setDrawer('media');
          }
        }
        window.addEventListener('message', onMessage);
        return () => window.removeEventListener('message', onMessage);
      }, [activeId, postToIframe, saveHtmlString, quoteSelectionToChat]);

      // Poll disk hash/mtime: auto hot-reload when clean, warn immediately when dirty!
      useEffect(() => {
        if (!activeId) return;
        let cancelled = false;
        setExternalChanged(false);
        async function initMtime() {
          try {
            const res = await api({ action: 'check_mtime', id: activeId });
            if (!cancelled) {
              lastMtimeRef.current = res.mtimeMs || 0;
              lastHashRef.current = res.contentHash || '';
            }
          } catch {}
        }
        initMtime();
        const timer = setInterval(async () => {
          if (saving) return;
          try {
            const res = await api({ action: 'check_mtime', id: activeId });
            if (cancelled) return;
            const changed = (res.contentHash && lastHashRef.current && res.contentHash !== lastHashRef.current)
              || (!lastHashRef.current && res.mtimeMs && lastMtimeRef.current && res.mtimeMs > lastMtimeRef.current + 50);
            if (!changed) return;
            if (dirty) {
              setExternalChanged(true);
            } else {
              lastMtimeRef.current = res.mtimeMs || 0;
              lastHashRef.current = res.contentHash || '';
              setExternalChanged(false);
              setReloadTick((t) => t + 1);
              notify('检测到文件已更新，已热刷新');
            }
          } catch {}
        }, 2000);
        return () => {
          cancelled = true;
          clearInterval(timer);
        };
      }, [activeId, dirty, saving, notify]);

      const loadMedia = useCallback(async (sourceId, query) => {
        if (!sourceId) {
          setMediaItems([]);
          return;
        }
        setMediaLoading(true);
        setError('');
        try {
          const res = await api({ action: 'list_media', sourceId, query, limit: 120 });
          setMediaItems(res.items || []);
        } catch (err) {
          setError(err.message);
          setMediaItems([]);
        } finally {
          setMediaLoading(false);
        }
      }, []);

      useEffect(() => {
        if (drawer === 'media' && selectedSourceId) {
          loadMedia(selectedSourceId, mediaQuery);
        }
      }, [drawer, selectedSourceId, mediaQuery, loadMedia]);

      async function createQuickstart() {
        if (openingGuide || saving) return;
        if (dirty || externalChanged) {
          notify(guideText('saveFirst'));
          return;
        }
        setOpeningGuide(true);
        setError('');
        try {
          const { deck } = await api({ action: 'create_quickstart', sessionId: sessionId || undefined });
          lastScrollRef.current = 0;
          setDecks((items) => [deck, ...items.filter((item) => item.id !== deck.id)]);
          setActiveId(deck.id);
          setEditMode(true);
          setDrawer(null);
          notify(guideText('opened'));
        } catch (err) {
          setError(err.message);
        } finally {
          setOpeningGuide(false);
        }
      }

      const guideButton = h('button', {
        type: 'button', className: 'hd-btn', disabled: openingGuide || saving,
        onClick: createQuickstart, title: guideText('hint'),
      }, guideText(openingGuide ? 'creating' : 'create'));

      async function handleAddDeck(e) {
        e.preventDefault();
        setError('');
        try {
          const res = await api({
            action: 'register_deck',
            title: newTitle.trim() || undefined,
            filePath: newPath.trim(),
            createIfMissing: createMissing,
            sessionId: sessionId || undefined,
          });
          setNewTitle('');
          setNewPath('');
          setDrawer(null);
          await refreshList(res.deck.id);
          notify(`已打开：${res.deck.title}`);
        } catch (err) {
          setError(err.message);
        }
      }

      async function handleDeleteDeck() {
        if (!activeDeck) return;
        setError('');
        try {
          await api({ action: 'delete_deck', id: activeDeck.id });
          await refreshList();
          notify('已从列表移除（原文件保留在磁盘）');
        } catch (err) {
          setError(err.message);
        }
      }

      async function handleAddMediaSource(e) {
        e.preventDefault();
        setError('');
        try {
          const res = await api({
            action: 'add_media_source',
            name: srcName.trim() || undefined,
            kind: srcKind,
            pathOrUrl: srcTarget.trim(),
            galleryUrl: srcGalleryUrl.trim() || undefined,
          });
          setSrcName('');
          setSrcTarget('');
          setSrcGalleryUrl('');
          await refreshList();
          setSelectedSourceId(res.mediaSource.id);
          notify(`已添加图源：${res.mediaSource.name}`);
        } catch (err) {
          setError(err.message);
        }
      }

      async function handleDeleteMediaSource(id) {
        try {
          await api({ action: 'delete_media_source', id });
          await refreshList();
        } catch (err) {
          setError(err.message);
        }
      }

      async function handleSaveSnippet(e) {
        e.preventDefault();
        if (!pendingSnippet || !snippetName.trim()) return;
        setError('');
        try {
          const res = await api({
            action: 'add_snippet',
            name: snippetName.trim(),
            html: pendingSnippet.html,
            css: pendingSnippet.css || '',
          });
          setPendingSnippet(null);
          setSnippetName('');
          await refreshList();
          notify(`已收藏模板：${res.snippet.name}`);
        } catch (err) {
          setError(err.message);
        }
      }

      async function handleDeleteSnippet(id) {
        try {
          await api({ action: 'delete_snippet', id });
          await refreshList();
          notify('已删除模板');
        } catch (err) {
          setError(err.message);
        }
      }

      function handleInsertSnippet(tpl) {
        if (!activeDeck) return;
        if (!editMode) {
          notify('请先切换到「✏️ 编辑」模式再插入模板');
          return;
        }
        postToIframe('insert-snippet', { id: tpl.id, html: tpl.html, css: tpl.css || '' });
        notify(`已插入模板：${tpl.name}（记得保存）`);
      }

      const iframeSrc = activeDeck
        ? `/api/html-deck/view/${encodeURIComponent(activeDeck.id)}/?edit=${editMode ? '1' : '0'}&v=${reloadTick}`
        : '';

      const standaloneUrl = activeDeck
        ? `/api/html-deck/view/${encodeURIComponent(activeDeck.id)}/?raw=1`
        : '';

      const activeSource = mediaSources.find((m) => m.id === selectedSourceId) || null;

      return h(
        'div',
        { className: 'hd-root' },
        h('style', null, CSS),

        // ---- Compact Top Toolbar ----
        h(
          'div',
          { className: 'hd-topbar' },
          h(
            'div',
            { className: 'hd-group' },
            activeDeck && h(
              'button',
              { className: `hd-btn ${showOutline ? 'hd-btn-active' : ''}`, onClick: () => setShowOutline((v) => !v), title: '显示/隐藏章节大纲' },
              '大纲',
            ),
            h(
              'select',
              {
                className: 'hd-select',
                value: activeId,
                onChange: (e) => {
                  setDirty(false);
                  setActiveId(e.target.value);
                  setReloadTick((t) => t + 1);
                },
              },
              decks.length === 0
                ? h('option', { value: '' }, '暂无 HTML 汇报')
                : decks.map((d) => h('option', { key: d.id, value: d.id }, d.title)),
            ),
            h(
              'button',
              { className: `hd-btn ${drawer === 'add' ? 'hd-btn-active' : ''}`, onClick: () => setDrawer(drawer === 'add' ? null : 'add') },
              '+ 导入/新建',
            ),
          ),

          activeDeck && h(
            'div',
            { className: 'hd-group' },
            h(
              'button',
              {
                className: `hd-btn ${editMode ? 'hd-btn-active' : ''}`,
                onClick: () => { setEditMode(true); setReloadTick((t) => t + 1); },
                title: '点击文字直接编辑，点元素可引用到左侧对话',
              },
              '✏️ 编辑',
            ),
            h(
              'button',
              {
                className: `hd-btn ${!editMode ? 'hd-btn-active' : ''}`,
                onClick: () => { setEditMode(false); setReloadTick((t) => t + 1); },
              },
              '👁️ 预览',
            ),
            editMode && h('button', { className: 'hd-btn', disabled: !canUndo, onClick: () => postToIframe('undo'), title: '撤销 (Ctrl+Z)' }, '↩'),
            editMode && h('button', { className: 'hd-btn', disabled: !canRedo, onClick: () => postToIframe('redo'), title: '重做 (Ctrl+Y)' }, '↪'),
            editMode && h(
              'button',
              { className: `hd-btn ${dirty ? 'hd-btn-primary' : ''}`, disabled: saving, onClick: triggerSave, title: '保存回原 HTML (Ctrl+S)' },
              dirty && h('span', { className: 'hd-dot' }),
              saving ? '保存中…' : '保存',
            ),
            externalChanged && h(
              'button',
              {
                className: 'hd-btn',
                style: { borderColor: '#f59e0b', color: '#d97706', fontWeight: 600 },
                onClick: triggerSave,
                title: '磁盘上的文件已被外部更新，点此决定刷新还是覆盖保存',
              },
              '⚠️ 磁盘已更新',
            ),
            h('button', { className: 'hd-btn', onClick: openBackupsModal, title: '查看或恢复最近 5 次保存前的自动备份' }, '历史'),
          ),

          h('div', { className: 'hd-spacer' }),

          h(
            'div',
            { className: 'hd-group' },
            activeDeck && h(
              'button',
              {
                className: `hd-btn ${drawer === 'templates' ? 'hd-btn-active' : ''}`,
                onClick: () => { setPendingSnippet(null); setDrawer(drawer === 'templates' ? null : 'templates'); },
                title: '插入内置或收藏的 section/组件模板',
              },
              '🧩 模板',
            ),
            h(
              'button',
              {
                className: `hd-btn ${drawer === 'media' ? 'hd-btn-active' : ''}`,
                onClick: () => { setPickTarget(null); setDrawer(drawer === 'media' ? null : 'media'); },
              },
              '🖼️ 图源',
            ),
            activeDeck && h(
              'button',
              { className: 'hd-btn', onClick: () => window.open(standaloneUrl, '_blank', 'noopener'), title: '在新标签页全屏打开纯净 HTML' },
              '↗ 全屏',
            ),
            activeDeck && h(
              'button',
              { className: 'hd-btn hd-btn-danger', onClick: handleDeleteDeck, title: '从列表移除（不删磁盘文件）' },
              '移除',
            ),
          ),
        ),

        error && h('div', { className: 'hd-error' }, error),

        // ---- Main Body ----
        h(
          'div',
          { className: 'hd-body' },

          showOutline && activeDeck && h(
            'aside',
            { className: 'hd-outline' },
            h(
              'div',
              { className: 'hd-outline-head' },
              h('span', null, `大纲 (${outline.length})`),
              h('button', { className: 'hd-mini-btn', onClick: () => setReloadTick((t) => t + 1), title: '重新加载文件' }, '↻'),
            ),
            h(
              'div',
              { className: 'hd-outline-list' },
              outline.length === 0
                ? h('div', { style: { padding: '8px', fontSize: 12, opacity: 0.65 } }, '未检测到 section 或标题')
                : outline.map((item) => h(
                    'div',
                    {
                      key: `${item.index}-${item.selector}`,
                      className: 'hd-outline-item',
                      onClick: () => postToIframe('scroll-to', { selector: item.selector }),
                    },
                    h('span', { className: 'hd-outline-label', title: item.label }, item.label),
                    editMode && item.reorderable && h(
                      'button',
                      {
                        className: 'hd-mini-btn',
                        title: '上移章节',
                        onClick: (e) => { e.stopPropagation(); postToIframe('reorder-section', { selector: item.selector, dir: 'up' }); },
                      },
                      '↑',
                    ),
                    editMode && item.reorderable && h(
                      'button',
                      {
                        className: 'hd-mini-btn',
                        title: '下移章节',
                        onClick: (e) => { e.stopPropagation(); postToIframe('reorder-section', { selector: item.selector, dir: 'down' }); },
                      },
                      '↓',
                    ),
                  )),
            ),
          ),

          h(
            'div',
            { className: 'hd-col', ref: colRef },
            h(
              'div',
              { className: 'hd-stage' },
              activeDeck
                ? h('iframe', {
                    ref: iframeRef,
                    key: `${activeDeck.id}-${editMode ? 'edit' : 'view'}-${reloadTick}`,
                    className: 'hd-iframe',
                    src: iframeSrc,
                    title: activeDeck.title,
                  })
                : h(
                    'div',
                    { className: 'hd-empty' },
                    h('h2', null, 'HTML 汇报分屏编辑器'),
                    h('div', { style: { maxWidth: 360 } }, '直接在左侧对话让 AI 生成 HTML 汇报（会自动弹出），或点下方手动导入工作区里已有的 HTML 文件。'),
                    h('button', { className: 'hd-btn hd-btn-primary', onClick: () => setDrawer('add') }, '+ 导入或新建 HTML'),
                    drawer !== 'add' && guideButton,
                  ),
            ),

            drawer && h('div', { className: 'hd-splitter', onMouseDown: startResizeDrawer, title: '上下拖动调整抽屉高度' }),

            // Bottom Drawer: Import / Create HTML
            drawer === 'add' && h(
              'aside',
              { className: 'hd-drawer', style: { height: drawerHeight } },
              h(
                'div',
                { className: 'hd-drawer-head' },
                h('span', null, '导入或新建 HTML 汇报'),
                guideButton,
                h('div', { className: 'hd-spacer' }),
                h('button', { className: 'hd-mini-btn', onClick: () => setDrawer(null) }, '✕'),
              ),
              h(
                'div',
                { className: 'hd-drawer-body' },
                h(
                  'form',
                  { className: 'hd-row-bar', onSubmit: handleAddDeck },
                  h('input', {
                    className: 'hd-input',
                    style: { flex: '2 1 240px' },
                    required: true,
                    placeholder: '输入 HTML 绝对路径，如 /path/to/report.html',
                    value: newPath,
                    onChange: (e) => setNewPath(e.target.value),
                  }),
                  h('input', {
                    className: 'hd-input',
                    style: { flex: '1 1 130px' },
                    placeholder: '标题（可选）',
                    value: newTitle,
                    onChange: (e) => setNewTitle(e.target.value),
                  }),
                  h(
                    'label',
                    { style: { display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11.5 } },
                    h('input', { type: 'checkbox', checked: createMissing, onChange: (e) => setCreateMissing(e.target.checked) }),
                    '不存在则新建',
                  ),
                  h('button', { type: 'submit', className: 'hd-btn hd-btn-primary' }, '打开'),
                ),
                h('strong', { style: { fontSize: 12 } }, '工作区最近生成的 HTML（点击一键导入）'),
                scanningHtml
                  ? h('div', { style: { fontSize: 12, opacity: 0.7 } }, '扫描工作区中…')
                  : scannedHtml.length === 0
                    ? h('div', { style: { fontSize: 12, opacity: 0.65 } }, '暂未扫描到工作区内的 HTML 文件')
                    : h(
                        'div',
                        { className: 'hd-tpl-grid' },
                        scannedHtml.slice(0, 12).map((f) => h(
                          'div',
                          {
                            key: f.filePath,
                            className: 'hd-card-row',
                            style: { cursor: 'pointer' },
                            onClick: async () => {
                              try {
                                const res = await api({ action: 'register_deck', filePath: f.filePath, sessionId: sessionId || undefined });
                                setDrawer(null);
                                await refreshList(res.deck.id);
                                notify(`已打开：${res.deck.title}`);
                              } catch (err) { setError(err.message); }
                            },
                          },
                          h(
                            'div',
                            { className: 'hd-card-row-meta' },
                            h('div', { className: 'hd-card-row-title' }, f.name),
                            h('div', { className: 'hd-card-row-sub', title: f.filePath }, f.filePath),
                          ),
                          h('span', { style: { fontSize: 11, opacity: 0.85 } }, '导入'),
                        )),
                      ),
              ),
            ),

            // Bottom Drawer: Templates (Horizontal Grid with Live Visual Mini-Previews!)
            drawer === 'templates' && h(
              'aside',
              { className: 'hd-drawer', style: { height: drawerHeight } },
              h(
                'div',
                { className: 'hd-drawer-head' },
                h('span', null, '🧩 章节与组件模板库（点击卡片直接插入）'),
                h('div', { className: 'hd-spacer' }),
                h('button', { className: 'hd-mini-btn', onClick: () => setDrawer(null) }, '✕'),
              ),
              h(
                'div',
                { className: 'hd-drawer-body' },
                h('strong', { style: { fontSize: 12 } }, '内置常用模板'),
                h(
                  'div',
                  { className: 'hd-tpl-grid' },
                  BUILTIN_TEMPLATES.map((tpl) => h(
                    'div',
                    { key: tpl.id, className: 'hd-tpl-card', onClick: () => handleInsertSnippet(tpl), title: `点击插入：${tpl.name}` },
                    h(
                      'div',
                      { className: 'hd-tpl-thumb' },
                      h('iframe', { sandbox: '', tabIndex: -1, srcDoc: buildTemplatePreviewDoc(tpl), title: tpl.name }),
                    ),
                    h(
                      'div',
                      { className: 'hd-tpl-meta' },
                      h(
                        'div',
                        { className: 'hd-tpl-meta-text' },
                        h('div', { className: 'hd-tpl-title' }, tpl.name),
                        h('div', { className: 'hd-tpl-desc' }, tpl.desc),
                      ),
                      h('span', { style: { fontSize: 11, opacity: 0.85, flex: 'none' } }, '+ 插入'),
                    ),
                  )),
                ),

                h('strong', { style: { fontSize: 12, marginTop: 4 } }, `我收藏的模板 (${snippets.length})`),
                snippets.length === 0
                  ? h('div', { style: { fontSize: 12, opacity: 0.65 } }, '在页面中选中任意好看的块，点悬浮条上的「⭐ 存模板」即可收藏到这里并生成缩略预览。')
                  : h(
                      'div',
                      { className: 'hd-tpl-grid' },
                      snippets.map((tpl) => h(
                        'div',
                        { key: tpl.id, className: 'hd-tpl-card', onClick: () => handleInsertSnippet(tpl), title: `点击插入：${tpl.name}` },
                        h(
                          'div',
                          { className: 'hd-tpl-thumb' },
                          h('iframe', { sandbox: '', tabIndex: -1, srcDoc: buildTemplatePreviewDoc(tpl), title: tpl.name }),
                        ),
                        h(
                          'div',
                          { className: 'hd-tpl-meta' },
                          h(
                            'div',
                            { className: 'hd-tpl-meta-text' },
                            h('div', { className: 'hd-tpl-title' }, tpl.name),
                            h('div', { className: 'hd-tpl-desc' }, tpl.css ? '含样式 · 跨网页复用' : '纯 HTML 块'),
                          ),
                          h('button', {
                            type: 'button',
                            className: 'hd-mini-btn hd-btn-danger',
                            onClick: (e) => { e.stopPropagation(); handleDeleteSnippet(tpl.id); },
                          }, '删'),
                        ),
                      )),
                    ),
              ),
            ),

            // Bottom Drawer: Media Sources & Horizontal Image Grid
            drawer === 'media' && h(
              'aside',
              { className: 'hd-drawer', style: { height: drawerHeight } },
              h(
                'div',
                { className: 'hd-drawer-head' },
                h('span', null, pickTarget ? '🖼️ 点击图片替换选中图' : '🖼️ 图源与图库'),
                mediaSources.length > 0 && h(
                  'select',
                  { className: 'hd-select', value: selectedSourceId, onChange: (e) => setSelectedSourceId(e.target.value) },
                  mediaSources.map((s) => h('option', { key: s.id, value: s.id }, `${s.name} (${s.kind === 'remote_http' ? 'Flask/HTTP' : '本地'})`)),
                ),
                mediaSources.length > 0 && h('input', {
                  className: 'hd-input',
                  style: { width: 150 },
                  placeholder: '筛选文件名…',
                  value: mediaQuery,
                  onChange: (e) => setMediaQuery(e.target.value),
                }),
                activeSource?.galleryUrl && h(
                  'button',
                  { className: 'hd-btn', onClick: () => window.open(activeSource.galleryUrl, '_blank', 'noopener') },
                  '↗ 完整图库',
                ),
                h(
                  'button',
                  { className: `hd-btn ${showAddSource ? 'hd-btn-active' : ''}`, onClick: () => setShowAddSource((v) => !v) },
                  showAddSource ? '收起管理' : '+ 管理图源',
                ),
                h('div', { className: 'hd-spacer' }),
                h('button', { className: 'hd-mini-btn', onClick: () => setDrawer(null) }, '✕'),
              ),
              h(
                'div',
                { className: 'hd-drawer-body' },
                showAddSource && h(
                  'div',
                  { style: { display: 'flex', flexDirection: 'column', gap: 8, padding: 10, borderRadius: 8, border: '1px solid var(--dsw-alias-border-l1,rgba(148,163,184,.25))', background: 'var(--dsw-alias-bg-layer-1,rgba(15,23,42,.4))' } },
                  h(
                    'form',
                    { className: 'hd-row-bar', onSubmit: handleAddMediaSource },
                    h('input', { className: 'hd-input', style: { flex: '1 1 120px' }, placeholder: '名称（如 评测样本）', value: srcName, onChange: (e) => setSrcName(e.target.value) }),
                    h(
                      'select',
                      { className: 'hd-select', value: srcKind, onChange: (e) => setSrcKind(e.target.value) },
                      h('option', { value: 'local' }, '本地目录'),
                      h('option', { value: 'remote_http' }, '远端 Flask/HTTP'),
                    ),
                    h('input', {
                      className: 'hd-input',
                      style: { flex: '2 1 200px' },
                      required: true,
                      placeholder: srcKind === 'local' ? '/path/to/images' : 'http://127.0.0.1:5050',
                      value: srcTarget,
                      onChange: (e) => setSrcTarget(e.target.value),
                    }),
                    h('input', {
                      className: 'hd-input',
                      style: { flex: '1 1 140px' },
                      placeholder: '可选：完整图库 URL',
                      value: srcGalleryUrl,
                      onChange: (e) => setSrcGalleryUrl(e.target.value),
                    }),
                    h('button', { type: 'submit', className: 'hd-btn hd-btn-primary' }, '添加'),
                  ),
                  mediaSources.length > 0 && h(
                    'div',
                    { className: 'hd-row-bar' },
                    mediaSources.map((s) => h(
                      'span',
                      { key: s.id, className: 'hd-card-row', style: { padding: '4px 8px' } },
                      h('span', { style: { fontSize: 11.5 } }, `${s.name}`),
                      h('button', { className: 'hd-mini-btn hd-btn-danger', onClick: () => handleDeleteMediaSource(s.id) }, '删'),
                    )),
                  ),
                ),
                mediaLoading
                  ? h('div', { style: { fontSize: 12, opacity: 0.7 } }, '加载图片列表…')
                  : mediaItems.length === 0
                    ? h('div', { style: { fontSize: 12, opacity: 0.65 } }, '暂无图片，点击上方「+ 管理图源」添加本地目录或远端 Flask 地址。')
                    : h(
                        'div',
                        { className: 'hd-media-grid' },
                        mediaItems.map((item) => h(
                          'div',
                          {
                            key: item.url,
                            className: 'hd-media-card',
                            title: pickTarget ? `点击替换为 ${item.name}` : `点击复制路径：${item.url}`,
                            onClick: () => {
                              if (pickTarget) {
                                postToIframe('replace-image', { selector: pickTarget.selector, src: item.url, alt: item.label || item.name });
                                setPickTarget(null);
                                setDrawer(null);
                                notify(`已替换为 ${item.name}（记得保存）`);
                              } else {
                                navigator.clipboard?.writeText(item.url);
                                notify(`已复制图片路径：${item.url}`);
                              }
                            },
                          },
                          h('img', { src: item.url, alt: item.name, loading: 'lazy' }),
                          h('div', { className: 'hd-media-name' }, item.label || item.name),
                        )),
                      ),
              ),
            ),
          ),
        ),

        pendingSnippet && h(
          'div',
          {
            className: 'hd-modal-backdrop',
            onClick: () => setPendingSnippet(null),
            onKeyDown: (e) => { if (e.key === 'Escape') setPendingSnippet(null); },
          },
          h(
            'form',
            { className: 'hd-modal', onClick: (e) => e.stopPropagation(), onSubmit: handleSaveSnippet },
            h(
              'div',
              { className: 'hd-modal-head' },
              h('span', null, `⭐ 收藏为模板 (<${pendingSnippet.tagName}>)`),
              h('button', { type: 'button', className: 'hd-mini-btn', onClick: () => setPendingSnippet(null) }, '✕'),
            ),
            h(
              'div',
              { className: 'hd-modal-body' },
              h(
                'div',
                { className: 'hd-tpl-thumb', style: { height: 120, borderRadius: 8, border: '1px solid var(--dsw-alias-border-l1,rgba(148,163,184,.25))' } },
                h('iframe', { sandbox: '', tabIndex: -1, srcDoc: buildTemplatePreviewDoc(pendingSnippet), title: '模板预览' }),
              ),
              h(
                'div',
                { className: 'hd-field' },
                h('label', null, '模板名称'),
                h('input', {
                  className: 'hd-input',
                  autoFocus: true,
                  required: true,
                  placeholder: '例如：4图 Badcase 对比网格',
                  value: snippetName,
                  onChange: (e) => setSnippetName(e.target.value),
                }),
              ),
              h(
                'div',
                { className: 'hd-modal-actions' },
                h('button', { type: 'button', className: 'hd-btn', onClick: () => setPendingSnippet(null) }, '取消'),
                h('button', { type: 'submit', className: 'hd-btn hd-btn-primary' }, '保存模板'),
              ),
            ),
          ),
        ),

        conflictHtml && h(
          'div',
          { className: 'hd-modal-backdrop', onClick: () => setConflictHtml(null) },
          h(
            'div',
            { className: 'hd-modal', onClick: (e) => e.stopPropagation() },
            h(
              'div',
              { className: 'hd-modal-head' },
              h('span', null, '⚠️ 检测到文件版本冲突'),
              h('button', { type: 'button', className: 'hd-mini-btn', onClick: () => setConflictHtml(null) }, '✕'),
            ),
            h(
              'div',
              { className: 'hd-modal-body' },
              h('div', { style: { fontSize: 12.5, lineHeight: 1.6 } }, '在你编辑期间，磁盘上的 HTML 文件已被外部（例如左侧 AI Agent）更新。覆盖保存会自动把磁盘当前版本存一份历史备份，请选择：'),
              h(
                'div',
                { className: 'hd-modal-actions' },
                h('button', {
                  type: 'button',
                  className: 'hd-btn',
                  onClick: () => {
                    setConflictHtml(null);
                    setExternalChanged(false);
                    setDirty(false);
                    setReloadTick((t) => t + 1);
                    notify('已放弃本地草稿并加载磁盘最新版本');
                  },
                }, '放弃草稿并刷新'),
                h('button', {
                  type: 'button',
                  className: 'hd-btn hd-btn-primary',
                  onClick: () => saveHtmlString(conflictHtml, true),
                }, '备份旧版并覆盖保存'),
              ),
            ),
          ),
        ),

        backupsOpen && h(
          'div',
          { className: 'hd-modal-backdrop', onClick: () => setBackupsOpen(false) },
          h(
            'div',
            { className: 'hd-modal', onClick: (e) => e.stopPropagation() },
            h(
              'div',
              { className: 'hd-modal-head' },
              h('span', null, '🕒 最近保存前自动备份（最多 5 份）'),
              h('button', { type: 'button', className: 'hd-mini-btn', onClick: () => setBackupsOpen(false) }, '✕'),
            ),
            h(
              'div',
              { className: 'hd-modal-body' },
              backups.length === 0
                ? h('div', { style: { fontSize: 12.5, opacity: 0.7 } }, '暂无历史备份。每次保存覆盖已有内容前会自动保留上一版快照。')
                : backups.map((b) => h(
                    'div',
                    { key: b.id, className: 'hd-card-row' },
                    h(
                      'div',
                      { className: 'hd-card-row-meta' },
                      h('div', { className: 'hd-card-row-title' }, new Date(b.createdAt).toLocaleString()),
                      h('div', { className: 'hd-card-row-sub' }, `快照 #${b.id}`),
                    ),
                    h('button', { type: 'button', className: 'hd-btn', onClick: () => handleRestoreBackup(b.id) }, '恢复'),
                  )),
            ),
          ),
        ),

        toast && h('div', { className: 'hd-toast' }, toast),
      );
    }

    return {
      inject: ['slots', 'sidebarRight', 'sidebarRightTabs', 'locale'],
      apply(ctx) {
        if (window.parent !== window) return;
        ctx.effect(() => ctx.locale.register('htmlDeckGuide', {
          zh: {
            create: '上手指南 · 新建练习副本', creating: '正在创建练习副本…',
            hint: '打开一份可编辑的《海岸慢车》，不会覆盖以前的练习',
            saveFirst: '请先保存当前汇报或处理磁盘更新，再新建练习副本。',
            opened: '已打开练习副本。试试点封面标题改字。',
          },
          en: {
            create: 'Create a practice copy (Chinese guide)', creating: 'Creating practice copy…',
            hint: 'Open a new editable guide without replacing your earlier work',
            saveFirst: 'Save the current report or resolve its external changes first.',
            opened: 'Practice copy opened. Click the cover title to edit it.',
          },
        }), 'dsh-html-deck: guide labels');

        // 1. Register as a native right-sidebar split tab inside every DSH conversation
        ctx.effect(() => ctx.sidebarRightTabs.register({
          id: TAB_ID,
          kind: TAB_KIND,
          multiple: false,
          keepMounted: true,
          title: () => 'HTML 汇报',
          guide: [{
            id: 'open',
            order: 25,
            title: () => 'HTML 汇报',
            description: () => '在对话右侧可视化编辑长条 HTML 汇报，点击元素直接引用到左侧输入框',
            icon: DeckIcon,
          }],
        }), 'dsh-html-deck: right-sidebar tab type');

        ctx.slots.inject('sidebar.right.pane.tab', () =>
          ctx.slots.register(
            { name: 'sidebar.right.pane.tab', key: TAB_ID, locale: 'htmlDeckGuide', inject: (sessionId) => ({ sessionId }) },
            HtmlDeckTabBody,
          ));

        ctx.slots.inject('sidebar.right.pane.tab.title', () =>
          ctx.slots.register(
            { name: 'sidebar.right.pane.tab.title', key: TAB_ID },
            DeckTabTitle,
          ));

        // 2. Capture native composer inputActions.insertQuote per session
        ctx.slots.inject('conversation.composer.dock', () =>
          ctx.slots.register(
            { name: 'conversation.composer.dock', id: 'dsh-html-deck-composer-bridge', order: 999, inject: (sessionId) => ({ sessionId }) },
            ComposerInputBridge,
          ));

        // 3. Add direct "添加到 HTML Deck" button in DSH's native HTML document preview
        ctx.slots.inject('sidebar.right.tab.document.actions', () =>
          ctx.slots.register(
            {
              name: 'sidebar.right.tab.document.actions',
              id: 'dsh-html-deck-open-document',
              order: 20,
              inject: (sessionId) => ({ sessionId, sidebarRight: ctx.sidebarRight }),
            },
            OpenInHtmlDeckAction,
          ));
        ctx.slots.inject('sidebar.right.tab.document.unpreviewable', () =>
          ctx.slots.register(
            {
              name: 'sidebar.right.tab.document.unpreviewable',
              id: 'dsh-html-deck-open-document-fallback',
              order: 20,
              inject: (sessionId) => ({ sessionId, sidebarRight: ctx.sidebarRight }),
            },
            OpenInHtmlDeckAction,
          ));

        // 4. Auto-open the right-sidebar tab when an Agent registers a new HTML report
        ctx.slots.inject('shell.overlay', () =>
          ctx.slots.register(
            { name: 'shell.overlay', id: 'dsh-html-deck-auto-opener', order: 30, label: 'HTML Deck Auto Opener' },
            () => h(DeckAutoOpener, { sidebarRight: ctx.sidebarRight }),
          ));
      },
    };
  },
});
