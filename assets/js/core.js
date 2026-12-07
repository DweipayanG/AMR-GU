/* AMR Genomics Atlas · core: utilities, data index, router, actions, tooltip, tables, modal */
(function () {
  'use strict';
  const App = (window.App = {
    views: {}, actions: {}, inputs: {}, changes: {}, tables: {}, hooks: { theme: [] },
    route: { section: '', tab: '', params: new URLSearchParams() },
  });

  /* ------------------------------------------------------------ utils */
  const esc = (App.esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  App.fmt = (v, d = 0) => (v == null || v === '' || Number.isNaN(Number(v))) ? '—' : Number(v).toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: 0 });
  App.pct = (n, d, digits = 1) => d ? (100 * n / d).toFixed(digits) + '%' : '—';
  App.count = (rows, fn) => { const m = new Map(); for (const r of rows) { const k = typeof fn === 'function' ? fn(r) : r[fn]; m.set(k, (m.get(k) || 0) + 1); } return m; };
  App.sortedCounts = (map) => [...map.entries()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])));
  App.uniq = arr => [...new Set(arr.filter(v => v != null && v !== ''))];
  App.mb = bp => bp ? (bp / 1e6).toFixed(2) : '0.00';
  App.title = s => s ? String(s).replace(/_/g, ' ').toLowerCase().replace(/^./, c => c.toUpperCase()) : '—';
  App.debounce = (fn, ms = 120) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  App.$ = id => document.getElementById(id);
  App.attr = obj => Object.entries(obj).filter(([, v]) => v != null && v !== false).map(([k, v]) => v === true ? k : `${k}="${esc(v)}"`).join(' ');

  /* ------------------------------------------------------------ icons */
  const ICONS = {
    overview: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/>',
    mapping: '<rect x="2.5" y="9" width="6" height="6" rx="1.5"/><rect x="15.5" y="3" width="6" height="6" rx="1.5"/><rect x="15.5" y="15" width="6" height="6" rx="1.5"/><path d="M8.5 12h3.5V6h3.5M12 12v6h3.5"/>',
    lab: '<path d="M9 3h6M10 3v6.2L4.4 18.4A1.7 1.7 0 0 0 5.9 21h12.2a1.7 1.7 0 0 0 1.5-2.6L14 9.2V3M7.4 15h9.2"/>',
    concordance: '<circle cx="9" cy="12" r="5.5"/><circle cx="15" cy="12" r="5.5"/>',
    assembly: '<path d="M4 7h10M4 12h16M4 17h7"/><circle cx="17" cy="7" r="2"/><circle cx="14" cy="17" r="2"/>',
    taxonomy: '<path d="M12 3v5M12 8l-6 5M12 8l6 5M6 13v4M18 13v4M3.5 21h5M15.5 21h5"/><circle cx="12" cy="3.5" r="1"/>',
    typing: '<path d="M4 5h3v14H4zM9.5 5h1.5v14H9.5zM13.5 5h3v14h-3zM19 5h1v14h-1z"/>',
    resistome: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6z"/><path d="m9 12 2 2 4-4"/>',
    phylogeny: '<path d="M3 12h5M8 6v12M8 6h5M8 18h5M13 3.5v5M13 3.5h7M13 8.5h7M13 15.5v5M13 15.5h7M13 20.5h7"/>',
    circular: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><path d="M12 3.5V7.5M20.5 12h-4"/>',
    explorer: '<rect x="3.5" y="4" width="17" height="16" rx="2"/><path d="M3.5 9h17M3.5 14h17M9 9v11"/>',
    downloads: '<path d="M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 19h14"/>',
    project: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20v-1.5A5.5 5.5 0 0 1 8.5 13h1A5.5 5.5 0 0 1 15 18.5V20M16 4.5a3.2 3.2 0 0 1 0 6.3M18 13.4A5.5 5.5 0 0 1 21 18.5V20"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    right: '<path d="m9 6 6 6-6 6"/>', left: '<path d="m15 6-6 6 6 6"/>', arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.6v.1"/>',
    warn: '<path d="M12 3.5 2.8 19.5h18.4z"/><path d="M12 10v4.5M12 17.2v.1"/>',
    file: '<path d="M6 3h8l5 5v13H6zM14 3v5h5M9 13h7M9 17h5"/>', csv: '<path d="M6 3h8l5 5v13H6zM14 3v5h5"/><path d="M9 12h7M9 15.5h7M9 19h4"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
    ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5H5V6h5"/>', target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
    filter: '<path d="M4 5h16l-6.2 7.5V19l-3.6-1.8v-4.7z"/>', reset: '<path d="M4 4v6h6"/><path d="M20 12a8 8 0 0 0-14.2-5L4 10M4 12a8 8 0 0 0 14.2 5"/>',
    dna: '<path d="M7 3c0 6 10 6 10 12M17 3c0 3-1.5 4.5-3.6 5.7M7 21c0-3 1.5-4.5 3.6-5.7M17 21c0-6-10-6-10-12M8.5 6.5h7M8.5 17.5h7"/>',
    link: '<path d="m10 14 4-4M8 11.5l-2 2a3.5 3.5 0 0 0 5 5l2-2M16 12.5l2-2a3.5 3.5 0 0 0-5-5l-2 2"/>',
    compare: '<path d="M4 8h13m-4-4 4 4-4 4M20 16H7m4-4-4 4 4 4"/>', pill: '<rect x="3" y="8.5" width="18" height="7" rx="3.5" transform="rotate(-35 12 12)"/><path d="m9.5 8.5 5 7"/>',
    shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6z"/>', layers: '<path d="m3 8 9-4.5L21 8l-9 4.5z"/><path d="m3 12.5 9 4.5 9-4.5M3 17l9 4.5 9-4.5"/>',
    heatmap: '<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M3.5 9.2h17M3.5 14.8h17M9.2 3.5v17M14.8 3.5v17"/><rect x="9.2" y="9.2" width="5.6" height="5.6" fill="currentColor" stroke="none" opacity=".35"/>',
    organisms: '<circle cx="12" cy="12" r="3"/><circle cx="5.5" cy="6.5" r="2"/><circle cx="18.5" cy="6.5" r="2"/><circle cx="5.5" cy="17.5" r="2"/><circle cx="18.5" cy="17.5" r="2"/><path d="m7.2 7.7 2.6 2.4M16.8 7.7l-2.6 2.4M7.2 16.3l2.6-2.4M16.8 16.3l-2.6-2.4"/>',
    flow: '<path d="M3 6h4c5 0 5 12 10 12h4M3 18h4c5 0 5-12 10-12h4"/>',
    plasmid: '<circle cx="12" cy="12" r="7.5"/><path d="M12 4.5a7.5 7.5 0 0 1 7.5 7.5"/><circle cx="12" cy="12" r="2"/>', bug: '<rect x="7" y="6" width="10" height="13" rx="5"/><path d="M12 6v13M4 10h3M17 10h3M4 15h3M17 15h3M9 3.5l1.5 2.5M15 3.5l-1.5 2.5"/>',
  };
  App.icon = (name, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg>`;

  /* ------------------------------------------------------------ data index */
  const W = window.AMR_WGS, M = window.AMR_MAPPING, G = window.AMR_GENOME, PG = window.AMR_PG, PH = window.PHYLO_DATA;
  const D = (App.data = { W, M, G, PG, PH, LAB: window.AMR_LAB, AUDIT: window.AMR_AUDIT, FILES: window.AMR_FILES || [] });
  D.wgs = new Map(W.samples.map(s => [s.s, s]));
  D.map = new Map(M.records.map(r => [r.s ?? r.sample, r]));
  D.gen = new Map(G.rows.map(r => [r.id, r]));
  D.pg = new Map((PG && PG.records || []).map(r => [r.s, r]));
  D.phy = PH ? PH.samples : {};
  D.ids = [...new Set([...D.wgs.keys(), ...D.map.keys()])].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  D.drug = (PG && PG.drugNames) || {};

  App.iso = id => ({ id, w: D.wgs.get(id), m: D.map.get(id), g: D.gen.get(id), pg: D.pg.get(id), ph: D.phy[id] });
  App.species = id => { const w = D.wgs.get(id); return (w && w.sp) || (D.gen.get(id) || {}).taxon || (D.map.get(id) || {}).wgs || ''; };

  /* shared vocabularies */
  App.STATUS = {
    agree: { label: 'Species agreement', color: 'var(--s2)', ink: '#fff' },
    compatible: { label: 'Compatible at shared resolution', color: 'var(--s1)', ink: '#fff' },
    qualified: { label: 'Qualified comparison (mixed/fragment)', color: 'var(--s3)', ink: '#111827' },
    discordant: { label: 'Different identification', color: 'var(--s5)', ink: '#fff' },
    unavailable: { label: 'No genome call', color: 'var(--s-other)', ink: '#111827' },
    unlinked: { label: 'No confirmed link', color: '#64748b', ink: '#fff' },
  };
  App.PURITY = {
    PURE: { label: 'Pure', color: 'var(--s1)', hex: ['#2563eb', '#3b82f6'] },
    TRACE_MIXED: { label: 'Trace mixed', color: 'var(--s3)', hex: ['#d97706', '#d97706'] },
    POLYMICROBIAL_MIXED: { label: 'Polymicrobial mixed', color: 'var(--s5)', hex: ['#db2777', '#db2777'] },
    LOW_LENGTH_FRAGMENT: { label: 'Low-length fragment', color: 'var(--s-other)', hex: ['#94a3b8', '#64748b'] },
    EMPTY: { label: 'Empty assembly', color: '#64748b', hex: ['#64748b', '#475569'] },
  };
  App.QC = { OK: 'Passed', LOW_LENGTH_WARNING: 'Low-length warning', EMPTY: 'Empty file' };
  App.ANI = { 'CONFIRMED_ANI_>=95': 'Same species at ≥95% ANI', 'ANI_DIVERGENT_OR_MIXED': 'Divergent or mixed ANI evidence', 'SINGLETON_NO_PURE_REF_>=95': 'No pure cohort reference ≥95%' };
  App.dark = () => document.documentElement.getAttribute('data-theme') === 'dark';

  /* ------------------------------------------------------------ small renderers */
  App.pill = (text, tone = '', extra = '') => `<span class="pill ${tone} ${extra}">${esc(text)}</span>`;
  App.statusBadge = (key, boxed = true) => { const s = App.STATUS[key]; if (!s) return esc(key); return `<span class="status ${boxed ? 'boxed' : ''}"><i style="background:${s.color}"></i>${esc(s.label)}</span>`; };
  App.purityBadge = key => { const p = App.PURITY[key]; if (!p) return key ? App.pill(key) : '—'; return `<span class="status"><i style="background:${p.color}"></i>${esc(p.label)}</span>`; };
  App.qcPill = qc => App.pill(qc === 'LOW_LENGTH_WARNING' ? 'Low length' : qc === 'OK' ? 'QC OK' : (qc || '—'), qc === 'OK' ? 'success' : qc === 'EMPTY' ? 'danger' : 'warning');
  App.idBtn = id => `<button type="button" class="id-btn" data-act="iso" data-id="${esc(id)}">${esc(id)}</button>`;
  App.sp = s => s ? `<i>${esc(String(s).replaceAll(',', ', '))}</i>` : '<span class="faint">—</span>';
  App.note = (html, kind = '') => `<div class="note ${kind}">${App.icon(kind === 'warn' ? 'warn' : 'info')}<div>${html}</div></div>`;
  App.card = (title, sub, body, actions = '', cls = '') => `<section class="card ${cls}"><div class="card-head"><div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div>${actions ? `<div class="actions">${actions}</div>` : ''}</div>${body}</section>`;
  App.kpi = ({ label, value, sub, color, href, act, icon, tip }) => {
    const top = `<div class="kpi-top"><span class="kpi-label">${esc(label)}</span>${icon ? `<span class="kpi-icon">${App.icon(icon)}</span>` : color ? `<span class="kpi-dot" style="background:${color}"></span>` : ''}</div>`;
    const inner = `${top}<div class="kpi-value">${value}</div>${sub ? `<div class="kpi-sub" title="${esc(sub.replace(/<[^>]+>/g, ''))}">${sub}</div>` : ''}`;
    if (href) return `<a class="kpi" href="${esc(href)}" ${tip ? `data-tip="${esc(tip)}"` : ''}>${inner}</a>`;
    if (act) return `<button type="button" class="kpi" ${act}>${inner}</button>`;
    return `<div class="kpi">${inner}</div>`;
  };
  App.select = (bind, options, value, label, cls = '') => {
    const opts = options.map(o => Array.isArray(o) ? o : [o, o]).map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(value) ? 'selected' : ''}>${esc(l)}</option>`).join('');
    const sel = `<select class="select" data-change="${esc(bind)}">${opts}</select>`;
    return label ? `<label class="field ${cls}"><span>${esc(label)}</span>${sel}</label>` : sel;
  };
  App.search = (bind, value, placeholder, label, cls = 'grow') => {
    const inp = `<input class="input search-input" type="search" data-input="${esc(bind)}" value="${esc(value || '')}" placeholder="${esc(placeholder)}" autocomplete="off">`;
    return label ? `<label class="field ${cls}"><span>${esc(label)}</span>${inp}</label>` : inp;
  };
  App.seg = (act, options, value, aria = '') => `<div class="seg" role="group" aria-label="${esc(aria)}">${options.map(([v, l]) => `<button type="button" data-act="${esc(act)}" data-v="${esc(v)}" aria-pressed="${String(v) === String(value)}">${esc(l)}</button>`).join('')}</div>`;
  App.chips = (act, options, value) => `<div class="chips">${options.map(([v, l, n]) => `<button type="button" class="chip-btn" data-act="${esc(act)}" data-v="${esc(v)}" aria-pressed="${String(v) === String(value)}">${l}${n != null ? ` <small>${esc(n)}</small>` : ''}</button>`).join('')}</div>`;
  App.geneTags = (arr, tone = '', max = 999) => {
    if (!arr || !arr.length) return '<span class="faint">None detected</span>';
    const shown = arr.slice(0, max).map(g => `<span class="pill mono ${tone}">${esc(g)}</span>`).join('');
    return `<div class="tags">${shown}${arr.length > max ? `<span class="pill ghost">+${arr.length - max}</span>` : ''}</div>`;
  };

  /* ------------------------------------------------------------ CSV + downloads */
  App.csv = (filename, header, rows) => {
    const cell = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const text = '﻿' + [header, ...rows].map(r => r.map(cell).join(',')).join('\r\n') + '\r\n';
    App.blob(filename, text, 'text/csv;charset=utf-8');
  };
  App.blob = (filename, content, type) => {
    const url = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type }));
    const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };
  App.toast = msg => {
    let t = document.getElementById('toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'tip'; t.style.cssText = 'left:50%;bottom:24px;top:auto;transform:translateX(-50%)'; document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 1800);
  };

  /* ------------------------------------------------------------ script loader */
  const loaded = {};
  App.load = src => loaded[src] || (loaded[src] = new Promise((resolve, reject) => {
    const s = document.createElement('script'); s.src = src; s.onload = resolve; s.onerror = () => { delete loaded[src]; reject(new Error('Could not load ' + src)); };
    document.head.appendChild(s);
  }));

  /* ------------------------------------------------------------ views & router */
  App.view = (id, def) => { App.views[id] = Object.assign({ id, tabs: {}, state: {} }, def); };
  App.href = (section, tab, params) => {
    const q = params ? new URLSearchParams(Object.entries(params).filter(([, v]) => v != null && v !== '')).toString() : '';
    return `#${section}${tab ? '/' + tab : ''}${q ? '?' + q : ''}`;
  };
  App.go = (section, tab, params) => {
    const h = App.href(section, tab, params);
    if (location.hash === h) App.render(); else location.hash = h;
  };
  App.parse = () => {
    const raw = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
    const [path, query] = raw.split('?');
    const [s, t] = (path || '').split('/');
    const section = App.views[s] ? s : 'overview';
    const v = App.views[section];
    const tabs = Object.keys(v.tabs);
    const tab = tabs.includes(t) ? t : tabs[0] || '';
    return { section, tab, params: new URLSearchParams(query || '') };
  };
  App.renderNav = () => {
    const r = App.route;
    App.$('nav').innerHTML = App.NAV.map(([group, ids]) => `<div class="nav-group"><div class="nav-label">${esc(group)}</div>${ids.map(id => {
      const v = App.views[id]; if (!v) return '';
      const on = id === r.section;
      const badge = typeof v.badge === 'function' ? v.badge() : v.badge;
      return `<a class="nav-item ${on ? 'active' : ''}" href="${App.href(id, Object.keys(v.tabs)[0])}" ${on ? 'aria-current="page"' : ''} title="${esc(v.title)}">${App.icon(v.icon || id)}<span class="nav-text">${esc(v.title)}</span>${badge != null ? `<span class="nav-count">${esc(badge)}</span>` : ''}</a>`;
    }).join('')}</div>`).join('');
  };
  App.render = (opts = {}) => {
    const prev = App.route;
    const r = (App.route = App.parse());
    const v = App.views[r.section];
    const changedPage = prev.section !== r.section || prev.tab !== r.tab;
    if (typeof v.onRoute === 'function') v.onRoute(r.tab, r.params);
    App.renderNav();
    const group = (App.NAV.find(([, ids]) => ids.includes(r.section)) || [''])[0];
    App.$('crumbs').innerHTML = `<span class="g">${esc(group)}</span><span class="sep g">/</span><b>${esc(v.title)}</b>${r.tab && Object.keys(v.tabs).length > 1 ? `<span class="sep">/</span><span>${esc(v.tabs[r.tab])}</span>` : ''}`;
    const meta = typeof v.meta === 'function' ? v.meta(r.tab) : (v.meta || '');
    App.$('pageHead').innerHTML = `<div><h1>${esc(v.heading || v.title)}</h1><p>${v.desc || ''}</p></div>${meta ? `<div class="page-meta">${meta}</div>` : ''}`;
    const tabs = Object.entries(v.tabs);
    const st = App.$('subtabs');
    st.className = 'subtabs' + (tabs.length > 1 ? '' : ' no-tabs');
    st.innerHTML = tabs.length > 1 ? tabs.map(([id, label]) => `<a class="subtab ${id === r.tab ? 'active' : ''}" href="${App.href(r.section, id)}" ${id === r.tab ? 'aria-current="page"' : ''}>${esc(label)}</a>`).join('') : '';
    document.title = `${v.tabs[r.tab] && tabs.length > 1 ? v.tabs[r.tab] + ' · ' : ''}${v.title} · AMR Genomics Atlas`;
    App.renderContent();
    if (changedPage && !opts.keepScroll) window.scrollTo(0, 0);
    document.body.classList.remove('nav-open');
    App.hideTip();
  };
  App.renderContent = () => {
    const r = App.route, v = App.views[r.section], el = App.$('content');
    try {
      el.innerHTML = v.render(r.tab, r.params) || '';
      if (typeof v.after === 'function') v.after(r.tab, el, r.params);
    } catch (err) {
      console.error(err);
      el.innerHTML = App.note(`This view could not be drawn: <code>${esc(err.message)}</code>`, 'warn');
    }
  };
  /* re-render current content and restore focus/caret to the control that triggered it */
  App.refresh = () => {
    const a = document.activeElement;
    const key = a && a.dataset ? (a.dataset.input || a.dataset.change || a.dataset.act) : null;
    const v = a && a.dataset ? a.dataset.v : null;
    const pos = a && typeof a.selectionStart === 'number' ? a.selectionStart : null;
    App.renderContent();
    if (!key) return;
    const sel = `[data-input="${key}"],[data-change="${key}"]` + (v != null ? `,[data-act="${key}"][data-v="${CSS.escape(v)}"]` : '');
    const n = App.$('content').querySelector(sel);
    if (n) { n.focus({ preventScroll: true }); if (pos != null && n.setSelectionRange) { try { n.setSelectionRange(pos, pos); } catch (e) { /* not a text input */ } } }
  };
  /* re-render only a region (keeps focus in inputs elsewhere) */
  App.patch = (id, html) => { const el = App.$(id); if (el) el.innerHTML = html; };

  /* ------------------------------------------------------------ event delegation */
  document.addEventListener('click', e => {
    if (document.body.classList.contains('nav-open') && !e.target.closest('#sidebar') && !e.target.closest('[data-act="menu"]')) { document.body.classList.remove('nav-open'); return; }
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    const fn = App.actions[el.dataset.act];
    if (fn) { if (el.tagName === 'A' && !el.getAttribute('href')?.startsWith('#')) return; fn(el, e); }
  });
  document.addEventListener('input', e => { const el = e.target.closest('[data-input]'); if (el && App.inputs[el.dataset.input]) App.inputs[el.dataset.input](el, e); });
  document.addEventListener('change', e => { const el = e.target.closest('[data-change]'); if (el && App.actions[el.dataset.change]) App.actions[el.dataset.change](el, e); });
  document.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); App.actions.search(); }
    if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement.tagName)) { e.preventDefault(); App.actions.search(); }
    if (e.key === 'Escape') { if (App.modalOpen) App.closeModal(); else if (App.drawerOpen) App.profile.close(); else document.body.classList.remove('nav-open'); }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-act][role="button"]')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
  });

  /* ------------------------------------------------------------ tooltip */
  const tip = () => App.$('tip');
  let tipEl = null;
  const placeTip = (x, y) => {
    const t = tip(); const w = t.offsetWidth, h = t.offsetHeight;
    let left = x + 14, top = y + 14;
    if (left + w > innerWidth - 8) left = x - w - 14;
    if (top + h > innerHeight - 8) top = y - h - 14;
    t.style.left = Math.max(8, left) + 'px'; t.style.top = Math.max(8, top) + 'px';
  };
  App.showTip = (html, x, y) => { const t = tip(); t.innerHTML = html; t.classList.add('show'); placeTip(x, y); };
  App.hideTip = () => { tip().classList.remove('show'); tipEl = null; };
  document.addEventListener('mouseover', e => {
    const el = e.target.closest('[data-tip]');
    if (el === tipEl) return;
    tipEl = el;
    if (!el) { tip().classList.remove('show'); return; }
    App.showTip(el.getAttribute('data-tip'), e.clientX, e.clientY);
  });
  document.addEventListener('mousemove', e => { if (tipEl) placeTip(e.clientX, e.clientY); });
  document.addEventListener('focusin', e => {
    const el = e.target.closest('[data-tip]');
    if (!el) return;
    const b = el.getBoundingClientRect(); tipEl = el;
    App.showTip(el.getAttribute('data-tip'), b.left + b.width / 2, b.bottom);
  });
  document.addEventListener('focusout', () => App.hideTip());
  window.addEventListener('scroll', () => { if (tipEl) App.hideTip(); }, { passive: true });

  /* ------------------------------------------------------------ tables (stateful, sortable, paged) */
  /* cfg: {id, columns:[{k,label,sort?:fn|key,num,render,cls,th}], rows: fn -> array, pageSize, rowAct?:fn(row)->attrs, empty, compact, wrap} */
  App.table = cfg => {
    const prev = App.tables[cfg.id];
    cfg.state = (prev && prev.state) || Object.assign({ sort: null, dir: 1, page: 1 }, cfg.initial || {});
    App.tables[cfg.id] = cfg;
    return `<div id="${esc(cfg.id)}">${App.tableBody(cfg)}</div>`;
  };
  App.tableBody = cfg => {
    const st = cfg.state;
    let rows = cfg.rows().slice();
    const col = cfg.columns.find(c => c.k === st.sort);
    if (col) {
      const getter = typeof col.sort === 'function' ? col.sort : (r => r[col.sort || col.k]);
      rows.sort((a, b) => {
        const va = getter(a), vb = getter(b);
        if (va == null || va === '') return 1; if (vb == null || vb === '') return -1;
        if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * st.dir;
        return String(va).localeCompare(String(vb), undefined, { numeric: true }) * st.dir;
      });
    }
    const size = cfg.pageSize || 0;
    const pages = size ? Math.max(1, Math.ceil(rows.length / size)) : 1;
    st.page = Math.min(Math.max(1, st.page), pages);
    const start = size ? (st.page - 1) * size : 0;
    const vis = size ? rows.slice(start, start + size) : rows;
    const th = cfg.columns.map(c => {
      const cls = [c.num ? 'r' : '', c.center ? 'c' : '', c.thCls || ''].join(' ');
      if (c.sortable === false || (!c.sort && c.sortable !== true && !c.k)) return `<th class="${cls}" scope="col">${c.label}</th>`;
      const active = st.sort === c.k;
      return `<th class="${cls}" scope="col"><button type="button" class="sort" data-act="tsort" data-t="${esc(cfg.id)}" data-k="${esc(c.k)}" ${active ? `aria-sort="${st.dir > 0 ? 'ascending' : 'descending'}"` : ''}>${c.label}<i>${active ? (st.dir > 0 ? '▲' : '▼') : '↕'}</i></button></th>`;
    }).join('');
    const body = vis.length ? vis.map(r => {
      const attrs = cfg.rowAct ? cfg.rowAct(r) : '';
      return `<tr ${attrs}>${cfg.columns.map(c => `<td class="${[c.num ? 'r' : '', c.center ? 'c' : '', c.cls || ''].join(' ')}">${c.render ? c.render(r) : esc(r[c.k] ?? '—')}</td>`).join('')}</tr>`;
    }).join('') : `<tr><td colspan="${cfg.columns.length}" class="empty">${cfg.empty || 'No records match these filters.'}</td></tr>`;
    const pager = size && rows.length > size ? `<div class="pager"><span>${App.fmt(start + 1)}–${App.fmt(Math.min(start + size, rows.length))} of ${App.fmt(rows.length)} ${esc(cfg.noun || 'records')}</span><div class="row"><button type="button" class="icon-btn sm" data-act="tpage" data-t="${esc(cfg.id)}" data-d="-1" aria-label="Previous page" ${st.page <= 1 ? 'disabled' : ''}>${App.icon('left')}</button><span>Page ${st.page} of ${pages}</span><button type="button" class="icon-btn sm" data-act="tpage" data-t="${esc(cfg.id)}" data-d="1" aria-label="Next page" ${st.page >= pages ? 'disabled' : ''}>${App.icon('right')}</button></div></div>`
      : (cfg.showCount !== false ? `<div class="pager"><span>${App.fmt(rows.length)} ${esc(cfg.noun || 'records')}</span></div>` : '');
    return `<div class="table-wrap ${cfg.wrapCls || ''}"><table class="tbl ${cfg.compact ? 'compact' : ''} ${cfg.tableCls || ''}">${cfg.caption ? `<caption class="sr-only">${esc(cfg.caption)}</caption>` : ''}<thead><tr>${th}</tr></thead><tbody>${body}</tbody></table></div>${pager}`;
  };
  App.refreshTable = id => { const cfg = App.tables[id]; const el = App.$(id); if (cfg && el) el.innerHTML = App.tableBody(cfg); };
  App.resetPage = id => { const cfg = App.tables[id]; if (cfg) cfg.state.page = 1; };
  App.actions.tsort = el => {
    const cfg = App.tables[el.dataset.t]; if (!cfg) return;
    const k = el.dataset.k, st = cfg.state;
    if (st.sort === k) st.dir *= -1; else { st.sort = k; const c = cfg.columns.find(x => x.k === k); st.dir = c && c.num ? -1 : 1; }
    st.page = 1; App.refreshTable(cfg.id);
  };
  App.actions.tpage = el => {
    const cfg = App.tables[el.dataset.t]; if (!cfg) return;
    cfg.state.page += Number(el.dataset.d); App.refreshTable(cfg.id);
    const wrap = App.$(cfg.id); if (wrap && wrap.getBoundingClientRect().top < 70) wrap.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };

  /* ------------------------------------------------------------ modal */
  App.openModal = (html, onOpen) => {
    const m = App.$('modal'); m.innerHTML = html; m.classList.add('open'); m.setAttribute('aria-hidden', 'false');
    App.$('scrim').classList.add('open'); App.modalOpen = true; App._modalFocus = document.activeElement;
    if (onOpen) onOpen(m);
  };
  App.closeModal = () => {
    const m = App.$('modal'); m.classList.remove('open'); m.setAttribute('aria-hidden', 'true'); App.modalOpen = false;
    if (!App.drawerOpen) App.$('scrim').classList.remove('open');
    if (App._modalFocus && App._modalFocus.focus) App._modalFocus.focus({ preventScroll: true });
  };
  App.actions.closeModal = () => App.closeModal();

  /* ------------------------------------------------------------ theme & layout actions */
  App.setTheme = (t, persist = true) => {
    document.documentElement.setAttribute('data-theme', t);
    if (persist) { try { localStorage.setItem('gu-amr-theme', t); } catch (e) { /* storage unavailable */ } }
    App.$('themeBtn').innerHTML = App.icon(t === 'dark' ? 'sun' : 'moon');
    App.$('themeBtn').setAttribute('aria-label', t === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
    App.hooks.theme.forEach(fn => { try { fn(t); } catch (e) { console.error(e); } });
  };
  App.actions.theme = () => App.setTheme(App.dark() ? 'light' : 'dark');
  App.actions.menu = () => document.body.classList.toggle('nav-open');
  App.actions.rail = () => {
    const on = document.body.classList.toggle('rail');
    try { localStorage.setItem('gu-amr-rail', on ? '1' : '0'); } catch (e) { /* ignore */ }
  };
  App.actions.go = el => App.go(el.dataset.s, el.dataset.t, el.dataset.p ? JSON.parse(el.dataset.p) : null);
})();
