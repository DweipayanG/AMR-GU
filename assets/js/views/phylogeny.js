/* Phylogeny: interactive iTOL-style tree viewer (circular / rectangular) with annotation rings */
(function () {
  'use strict';
  const { esc, fmt, icon } = App;
  const D = App.data, DATA = D.PH;
  if (!DATA) return;

  const st = { tree: DATA.trees[0].key, layout: 'circular', scale: 'phylogram', boot: true, labels: true, q: '', zoom: 1, rot: 0, sel: null, side: 'tip',
    rings: { species: true, purity: true, concordance: true, mlst: true, amr: true, size: true } };
  const RINGS = [['species', 'Species'], ['purity', 'Purity'], ['concordance', 'Label divergence'], ['mlst', 'MLST scheme'], ['amr', 'AMR priority'], ['size', 'Genome size']];

  /* palettes (validated all-pairs, light/dark) */
  const SP_HEX = { light: ['#2563eb', '#d97706', '#db2777', '#0891b2', '#15803d'], dark: ['#2563eb', '#d97706', '#db2777', '#0891b2', '#16a34a'] };
  const pal = () => {
    const d = App.dark();
    return { bg: d ? '#111827' : '#ffffff', fg: d ? '#f1f5f9' : '#0f172a', muted: d ? '#94a3b8' : '#475569', edge: d ? '#475569' : '#94a3b8', hi: '#f59e0b', other: d ? '#475569' : '#cbd5e1', none: d ? '#1e293b' : '#eef2f7',
      sp: SP_HEX[d ? 'dark' : 'light'], amr: d ? ['#fca5a5', '#ef4444', '#7f1d1d'] : ['#991b1b', '#ef4444', '#fca5a5'], size: d ? '#3b82f6' : '#2563eb', big: '#db2777',
      pur: { PURE: d ? '#3b82f6' : '#2563eb', TRACE_MIXED: '#d97706', POLYMICROBIAL_MIXED: '#db2777', LOW_LENGTH_FRAGMENT: d ? '#64748b' : '#94a3b8' }, div: '#db2777', aligned: d ? '#334155' : '#cbd5e1', boot95: d ? '#4ade80' : '#15803d', boot70: d ? '#38bdf8' : '#0284c7' };
  };
  const spCounts = {}; Object.values(DATA.samples).forEach(s => { spCounts[s.sp] = (spCounts[s.sp] || 0) + 1; });
  const topSp = Object.keys(spCounts).sort((a, b) => spCounts[b] - spCounts[a]).slice(0, 5);
  const SCH2SP = { ecoli_achtman_4: 'Escherichia coli', klebsiella: 'Klebsiella pneumoniae', paeruginosa: 'Pseudomonas aeruginosa', abaumannii_2: 'Acinetobacter baumannii', saureus: 'Staphylococcus aureus' };
  const spColor = (sp, c) => { const i = topSp.indexOf(sp); return i >= 0 ? c.sp[i] : c.other; };
  const amrLevel = s => (s.carb && s.carb.length) || (s.mec && s.mec.length) ? 0 : (s.esbl && s.esbl.length) || (s.rmt && s.rmt.length) ? 1 : (s.plas && s.plas.length) ? 2 : -1;

  /* Newick parsing (keeps branch lengths and IQ-TREE support) */
  const cache = {};
  function parseNewick(str) {
    let i = 0; const s = str.trim(); const STOP = new Set([',', ')', ':', ';']);
    const read = stop => { let out = ''; if (s[i] === "'" || s[i] === '"') { const q = s[i++]; while (i < s.length && s[i] !== q) out += s[i++]; i++; return out; } while (i < s.length && !stop.has(s[i])) out += s[i++]; return out.trim(); };
    function node(parent) {
      const n = { name: '', len: 0, boot: null, children: [], parent, leaf: true };
      if (s[i] === '(') { n.leaf = false; i++; for (;;) { n.children.push(node(n)); if (s[i] === ',') { i++; continue; } if (s[i] === ')') { i++; break; } break; }
        const lbl = read(STOP); if (lbl) { const parts = lbl.split('/'); const v = parseFloat(parts[parts.length - 1]); if (!Number.isNaN(v)) n.boot = v; } }
      else n.name = read(STOP);
      if (s[i] === ':') { i++; const v = parseFloat(read(new Set([',', ')', ';']))); n.len = Number.isNaN(v) ? 0 : Math.max(0, v); }
      return n;
    }
    const root = node(null);
    const size = n => { if (n.leaf) return (n.size = 1); n.size = n.children.reduce((t, c) => t + size(c), 0); n.children.sort((a, b) => a.size - b.size); return n.size; };
    size(root);
    return root;
  }
  const meta = () => DATA.trees.find(t => t.key === st.tree) || DATA.trees[0];
  const root = () => cache[st.tree] || (cache[st.tree] = parseNewick(meta().newick));
  function layout(r) {
    const leaves = [];
    const walk = (n, d) => { n.d = d; if (n.leaf) { n.y = leaves.length; leaves.push(n); return; } let sy = 0; n.children.forEach(c => { walk(c, d + c.len); sy += c.y; }); n.y = sy / n.children.length; };
    walk(r, 0);
    const h = n => { if (n.leaf) return (n.h = 0); n.h = Math.max(...n.children.map(c => h(c) + 1)); return n.h; };
    const maxH = h(r) || 1; const maxL = Math.max(...leaves.map(l => l.d), 1e-6);
    const norm = n => { n.x = st.scale === 'cladogram' ? 1 - n.h / maxH : n.d / maxL; n.children.forEach(norm); };
    norm(r);
    return leaves;
  }
  const hay = name => { const x = D.phy[name] || {}; return `${name} ${x.sp} ${x.pur} ${x.psch} ST${x.pst} rST${x.rst} ${x.cot || ''} ${(x.carb || []).join(' ')} ${(x.esbl || []).join(' ')} ${(x.mec || []).join(' ')} ${(x.plas || []).join(' ')}`.toLowerCase(); };
  const tipHtml = name => { const x = D.phy[name] || {}; return `<b class="mono">${esc(name)}</b><br><i>${esc(x.sp || '—')}</i><br>${esc((App.PURITY[x.pur] || {}).label || x.pur || '—')} · label ${esc(x.conc || '—')}<br>MLST ${esc(x.psch || '—')} ST${esc(x.pst || '—')} · rST ${esc(x.rst || '—')}<br>Carbapenemase: ${esc((x.carb || []).join(', ') || 'none')}`; };

  function draw() {
    const svg = App.$('phSvg'); if (!svg) return;
    const c = pal(), r = root(), leaves = layout(r), N = leaves.length;
    const q = st.q.trim().toLowerCase();
    const match = name => q && hay(name).includes(q);
    const path = new Set(); if (st.sel) { let cur = leaves.find(l => l.name === st.sel); while (cur) { path.add(cur); cur = cur.parent; } }
    const tm = meta();
    let edges = '', hi = '', boots = '', rings = '', labels = '';
    const ringColor = (key, info) => {
      if (key === 'species') return spColor(info.sp, c);
      if (key === 'purity') return c.pur[info.pur] || c.other;
      if (key === 'concordance') return info.conc === 'DIVERGENT' ? c.div : c.aligned;
      if (key === 'mlst') return SCH2SP[info.psch] ? spColor(SCH2SP[info.psch], c) : c.other;
      if (key === 'amr') { const lv = amrLevel(info); return lv < 0 ? c.none : c.amr[lv]; }
      return info.mb > 8 ? c.big : c.size;
    };
    const ringsOn = RINGS.filter(([k]) => st.rings[k]).map(([k]) => k);
    if (st.layout === 'circular') {
      svg.setAttribute('viewBox', '-620 -620 1240 1240'); svg.style.height = 'auto';
      const R = 320, gap = 10, span = (360 - gap) * Math.PI / 180, step = span / Math.max(N, 1), off = (st.rot - 90 + gap / 2) * Math.PI / 180;
      const ang = y => off + y * step, pt = (rad, a) => [rad * Math.cos(a), rad * Math.sin(a)];
      const walk = n => {
        const rn = n.x * R, an = ang(n.y);
        if (!n.leaf) {
          const a0 = ang(n.children[0].y), a1 = ang(n.children[n.children.length - 1].y);
          if (rn > 0.5 && a1 > a0) { const [x1, y1] = pt(rn, a0), [x2, y2] = pt(rn, a1); edges += `M${x1.toFixed(1)},${y1.toFixed(1)}A${rn.toFixed(1)},${rn.toFixed(1)} 0 ${a1 - a0 > Math.PI ? 1 : 0},1 ${x2.toFixed(1)},${y2.toFixed(1)}`; }
          n.children.forEach(ch => { const a = ang(ch.y), [x1, y1] = pt(rn, a), [x2, y2] = pt(ch.x * R, a); const seg = `M${x1.toFixed(1)},${y1.toFixed(1)}L${x2.toFixed(1)},${y2.toFixed(1)}`; if (path.has(ch) && path.has(n)) hi += seg; else edges += seg; walk(ch); });
          if (st.boot && n.boot != null && n.boot >= 70 && n.parent && rn > 24) { const [bx, by] = pt(rn, an); boots += `<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="${n.boot >= 95 ? 2.6 : 2}" fill="${n.boot >= 95 ? c.boot95 : c.boot70}" data-tip="Support ${n.boot}%"/>`; }
        }
      };
      walk(r);
      let rr = R + 8; const starts = {}; const widths = { species: 16, purity: 11, concordance: 9, mlst: 13, amr: 11, size: 28 };
      ringsOn.forEach(k => { starts[k] = rr; rr += widths[k] + 3; });
      leaves.forEach(lf => {
        const info = D.phy[lf.name] || {}, am = ang(lf.y), a1 = am - step * 0.47, a2 = am + step * 0.47;
        const isHi = st.sel === lf.name || match(lf.name), dim = q && !match(lf.name) && st.sel !== lf.name, op = dim ? 0.2 : 1;
        const rl = lf.x * R; if (R - rl > 3) { const [x1, y1] = pt(rl, am), [x2, y2] = pt(R + 4, am); edges += `M${x1.toFixed(1)},${y1.toFixed(1)}L${x2.toFixed(1)},${y2.toFixed(1)}`; }
        const arc = (r0, r1, fill) => { const [x1, y1] = pt(r0, a1), [x2, y2] = pt(r1, a1), [x3, y3] = pt(r1, a2), [x4, y4] = pt(r0, a2); return `<path d="M${x1.toFixed(1)},${y1.toFixed(1)}L${x2.toFixed(1)},${y2.toFixed(1)}A${r1},${r1} 0 0,1 ${x3.toFixed(1)},${y3.toFixed(1)}L${x4.toFixed(1)},${y4.toFixed(1)}A${r0},${r0} 0 0,0 ${x1.toFixed(1)},${y1.toFixed(1)}Z" fill="${fill}" opacity="${op}" data-act="phTip" data-s="${esc(lf.name)}" data-tip="${esc(tipHtml(lf.name))}"/>`; };
        ringsOn.forEach(k => { const w = k === 'size' ? Math.max(2, Math.min(26, (info.mb || 0) / 15 * 26)) : widths[k] - 1; rings += arc(starts[k], starts[k] + w, ringColor(k, info)); });
        if (st.labels) {
          const deg = am * 180 / Math.PI, nd = ((deg % 360) + 360) % 360, flip = nd > 90 && nd < 270, [tx, ty] = pt(rr + 5, am);
          const fs = N > 120 ? 5.6 : N > 45 ? 7.8 : 9.6;
          const txt = N <= 65 && info.pst && info.pst !== '-' ? `${lf.name} (ST${info.pst})` : lf.name;
          labels += `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" transform="rotate(${(flip ? deg + 180 : deg).toFixed(1)},${tx.toFixed(1)},${ty.toFixed(1)})" text-anchor="${flip ? 'end' : 'start'}" dominant-baseline="central" font-size="${fs}" font-family="ui-monospace,monospace" font-weight="${isHi ? 700 : 400}" fill="${isHi ? c.hi : c.fg}" opacity="${dim ? 0.25 : 1}" style="cursor:pointer" data-act="phTip" data-s="${esc(lf.name)}" data-tip="${esc(tipHtml(lf.name))}">${esc(txt)}</text>`;
        }
      });
      svg.innerHTML = `<rect x="-620" y="-620" width="1240" height="1240" fill="${c.bg}"/><g transform="scale(${st.zoom.toFixed(3)})"><path d="${edges}" fill="none" stroke="${c.edge}" stroke-width="${N > 100 ? 0.85 : 1.25}"/>${hi ? `<path d="${hi}" fill="none" stroke="${c.hi}" stroke-width="2.4"/>` : ''}${boots}${rings}${labels}</g>
        <text x="-598" y="-592" font-size="13" font-weight="700" fill="${c.fg}" font-family="system-ui,sans-serif">${esc(tm.label)} (${N} taxa)</text><text x="-598" y="-574" font-size="10.5" fill="${c.muted}" font-family="system-ui,sans-serif">${esc(tm.method)} · ${esc(tm.model)} · root: ${esc(tm.rooting)}</text>`;
    } else {
      const rowH = N > 120 ? 11 : N > 50 ? 15 : 20, padT = 64, W = 1180, H = Math.max(420, padT + N * rowH + 30), treeW = 600, x0 = 20;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.style.height = `${Math.max(420, Math.min(H, N * rowH * 1.0 + 100))}px`;
      const yOf = y => padT + y * rowH;
      const walk = n => {
        const xn = x0 + n.x * treeW, yn = yOf(n.y);
        if (!n.leaf) {
          edges += `M${xn.toFixed(1)},${yOf(n.children[0].y).toFixed(1)}L${xn.toFixed(1)},${yOf(n.children[n.children.length - 1].y).toFixed(1)}`;
          n.children.forEach(ch => { const seg = `M${xn.toFixed(1)},${yOf(ch.y).toFixed(1)}L${(x0 + ch.x * treeW).toFixed(1)},${yOf(ch.y).toFixed(1)}`; if (path.has(ch) && path.has(n)) hi += seg; else edges += seg; walk(ch); });
          if (st.boot && n.boot != null && n.boot >= 70 && n.parent && xn > x0 + 15) boots += `<circle cx="${xn.toFixed(1)}" cy="${yn.toFixed(1)}" r="2.4" fill="${n.boot >= 95 ? c.boot95 : c.boot70}" data-tip="Support ${n.boot}%"/>`;
        }
      };
      walk(r);
      let cx = x0 + treeW + 190; const cols = [];
      const cw = { species: 18, purity: 14, concordance: 14, mlst: 16, amr: 14, size: 48 };
      ringsOn.forEach(k => { cols.push({ k, x: cx, w: cw[k] }); cx += cw[k] + 6; });
      const hdr = cols.map(cl => { const hx = cl.x + cl.w / 2, hy = padT - 12; return `<text x="${hx}" y="${hy}" transform="rotate(-40,${hx},${hy})" font-size="9.5" font-weight="600" fill="${c.muted}" font-family="system-ui,sans-serif">${esc(RINGS.find(rg => rg[0] === cl.k)[1])}</text>`; }).join('');
      leaves.forEach(lf => {
        const info = D.phy[lf.name] || {}, ly = yOf(lf.y), lx = x0 + lf.x * treeW;
        const isHi = st.sel === lf.name || match(lf.name), dim = q && !match(lf.name) && st.sel !== lf.name, op = dim ? 0.25 : 1;
        edges += `M${lx.toFixed(1)},${ly.toFixed(1)}L${(x0 + treeW + 4).toFixed(1)},${ly.toFixed(1)}`;
        const stp = info.pst && info.pst !== '-' ? `ST${info.pst}` : '';
        if (st.labels) labels += `<text x="${x0 + treeW + 8}" y="${ly.toFixed(1)}" dominant-baseline="central" font-size="${N > 100 ? 9 : 10.5}" font-family="ui-monospace,monospace" font-weight="${isHi ? 700 : 400}" fill="${isHi ? c.hi : c.fg}" opacity="${op}" style="cursor:pointer" data-act="phTip" data-s="${esc(lf.name)}" data-tip="${esc(tipHtml(lf.name))}">${esc(lf.name)}${stp ? ' · ' + stp : ''}</text>`;
        cols.forEach(cl => { const bw = cl.k === 'size' ? Math.max(2, Math.min(cl.w, (info.mb || 0) / 14 * cl.w)) : cl.w; rings += `<rect x="${cl.x}" y="${(ly - rowH * 0.4).toFixed(1)}" width="${bw.toFixed(1)}" height="${(rowH * 0.8).toFixed(1)}" rx="1.5" fill="${ringColor(cl.k, info)}" opacity="${op}" data-act="phTip" data-s="${esc(lf.name)}" data-tip="${esc(tipHtml(lf.name))}"/>`; });
      });
      svg.innerHTML = `<rect x="0" y="0" width="${W}" height="${H}" fill="${c.bg}"/><text x="20" y="22" font-size="13" font-weight="700" fill="${c.fg}" font-family="system-ui,sans-serif">${esc(tm.label)} (${N} taxa · ${esc(tm.model)})</text>${hdr}<path d="${edges}" fill="none" stroke="${c.edge}" stroke-width="1"/>${hi ? `<path d="${hi}" fill="none" stroke="${c.hi}" stroke-width="2.2"/>` : ''}${boots}${labels}${rings}`;
    }
    const legend = App.$('phLegend'); if (legend) legend.innerHTML = legendHtml();
  }

  function legendHtml() {
    const c = pal(); const sw = (col, l, n) => `<span><i style="background:${col}"></i>${l}${n != null ? `<b>${n}</b>` : ''}</span>`;
    return `<div class="legend" style="margin-top:0">${topSp.map((s, i) => sw(c.sp[i], `<em>${esc(s)}</em>`, spCounts[s])).join('')}${sw(c.other, 'Other species')}</div>
      <div class="legend">${Object.entries(c.pur).map(([k, col]) => sw(col, esc(App.PURITY[k].label))).join('')}${sw(c.div, 'Label divergent')}</div>
      <div class="legend">${sw(c.amr[0], 'Carbapenemase or mecA')}${sw(c.amr[1], 'ESBL or 16S rMTase')}${sw(c.amr[2], 'Plasmid replicon only')}${sw(c.none, 'None')}${sw(c.big, 'Size >8 Mb (likely mixed)')}</div>`;
  }

  function side() {
    const body = App.$('phSide'); if (!body) return;
    const tabs = App.seg('phSideTab', [['tip', 'Isolate'], ['tree', 'Tree info'], ['legend', 'Legend']], st.side, 'Inspector');
    let html = '';
    const tm = meta();
    if (st.side === 'tip') {
      const x = st.sel && D.phy[st.sel];
      if (!x) html = `<p class="muted" style="font-size:13px">Select any tip or annotation block to inspect it. Use the search box to highlight isolates by species, ST, rST or gene.</p>${App.note(`The selected tree has <b>${tm.taxa}</b> tips. ${esc(tm.extra || '')}`)}`;
      else html = `<div class="iso-banner"><span class="big">${esc(st.sel)}</span>${App.sp(x.sp)}</div>
        <div class="drawer-tags" style="margin:8px 0 12px">${App.purityBadge(x.pur)} ${App.pill(x.conc || '—', x.conc === 'ALIGNED' ? 'success' : 'warning')}</div>
        <dl class="dl"><div><dt>MLST</dt><dd class="mono">${esc(x.psch)} ST${esc(x.pst)}</dd></div><div><dt>rMLST</dt><dd class="mono">rST ${esc(x.rst)}</dd></div><div><dt>Size · GC</dt><dd>${x.mb} Mb · ${x.gc}%</dd></div><div><dt>skani ANI</dt><dd>${esc(x.ani_pct)}% <span class="mono faint">${esc(x.ani_ref)}</span></dd></div><div><dt>16S top hit</dt><dd><i>${esc(x.s16 || '—')}</i></dd></div><div><dt>Markers</dt><dd>rpo ${x.rpo_cnt} · σ ${x.sig_cnt} · HK ${x.hk_pct}%</dd></div></dl>
        ${x.cot ? App.note(`<b>Co-occurring taxa:</b> ${esc(x.cot)}`, 'warn') : ''}
        <div style="display:grid;gap:8px;margin-top:12px"><div class="gene-group"><h5>Carbapenemases</h5>${App.geneTags(x.carb, 'danger')}</div><div class="gene-group"><h5>ESBL</h5>${App.geneTags(x.esbl, 'warning')}</div><div class="gene-group"><h5>Plasmid replicons</h5>${App.geneTags(x.plas, 'blue', 6)}</div></div>
        <div class="drawer-actions"><button type="button" class="btn btn-sm btn-primary" data-act="iso" data-id="${esc(st.sel)}">${icon('explorer')}Full profile</button><button type="button" class="btn btn-sm" data-act="go" data-s="circular" data-t="map" data-p='${JSON.stringify({ s: st.sel })}'>${icon('circular')}Circular map</button></div>`;
    } else if (st.side === 'tree') {
      html = `<dl class="dl" style="grid-template-columns:1fr"><div><dt>Tree</dt><dd>${esc(tm.label)}</dd></div><div><dt>Method</dt><dd>${esc(tm.method)}</dd></div><div><dt>Model · rooting</dt><dd class="mono">${esc(tm.model)} · ${esc(tm.rooting)}</dd></div><div><dt>Tips</dt><dd>${tm.taxa}</dd></div>${tm.extra ? `<div><dt>Notes</dt><dd>${esc(tm.extra)}</dd></div>` : ''}</dl>
        <div class="drawer-actions">${tm.nwk_href ? `<a class="btn btn-sm" href="${esc(tm.nwk_href)}" download>${icon('file')}Newick</a>` : `<button type="button" class="btn btn-sm" data-act="phNwk">${icon('file')}Newick</button>`}${tm.zip_href ? `<a class="btn btn-sm" href="${esc(tm.zip_href)}" download>${icon('downloads')}iTOL bundle</a>` : ''}</div>`;
    } else html = `<div style="display:grid;gap:10px;font-size:12.5px">${legendHtml()}<p class="muted" style="margin:0">Rings from inside out: species (top five + other), purity, label divergence, MLST scheme (coloured by its species), AMR priority and genome size. Branch dots: support ≥95% (green) and 70–95% (blue).</p></div>`;
    body.innerHTML = `${tabs}<div style="margin-top:14px">${html}</div>`;
  }

  function treeView() {
    const ringChips = RINGS.map(([k, l]) => `<label class="toggle-chip"><input type="checkbox" data-change="phRing" data-v="${k}" ${st.rings[k] ? 'checked' : ''}>${esc(l)}</label>`).join('');
    return `<section class="card" style="padding:14px 16px">
        <div class="ctl-row">
          ${App.select('phTree', DATA.trees.map(t => [t.key, `${t.label} (${t.taxa})`]), st.tree, null)}
          ${App.seg('phLayout', [['circular', 'Circular'], ['rectangular', 'Rectangular']], st.layout, 'Layout')}
          ${App.seg('phScale', [['phylogram', 'Phylogram'], ['cladogram', 'Cladogram']], st.scale, 'Branch scaling')}
          <div style="flex:1 1 220px">${App.search('phQ', st.q, 'Highlight sample, species, ST, gene…', null)}</div>
        </div>
        <div class="ctl-row">${ringChips}
          <span style="flex:1"></span>
          <label class="inline"><input type="checkbox" data-change="phBoot" ${st.boot ? 'checked' : ''}> Support ≥70%</label>
          <label class="inline"><input type="checkbox" data-change="phLabels" ${st.labels ? 'checked' : ''}> Labels</label>
          <label class="inline">Zoom <input type="range" min="0.7" max="3" step="0.1" value="${st.zoom}" data-input="phZoom" style="width:80px"></label>
          <label class="inline">Rotate <input type="range" min="0" max="360" step="10" value="${st.rot}" data-input="phRot" style="width:80px"></label>
          <button type="button" class="btn btn-sm" data-act="phSvg">${icon('downloads')}SVG</button>
        </div>
      </section>
      <div class="viewer">
        <div class="card viewer-stage ${st.layout === 'rectangular' ? 'scroll' : ''}" id="phStage"><svg id="phSvg" role="img" aria-label="Phylogenetic tree"></svg></div>
        <aside class="card viewer-side" id="phSide"></aside>
      </div>
      <section class="card" style="padding:14px 18px"><div id="phLegend"></div></section>`;
  }

  function concordanceView() {
    const conc = DATA.concordance || [], ani = DATA.ani_summary || [];
    const rows = conc.map(r => `<tr><td class="mono">${esc(r.tree_a)}</td><td class="mono">${esc(r.tree_b)}</td><td class="r">${r.shared_taxa}</td><td class="r">${r.shared_splits} / ${r.splits_a}</td><td class="r">${r.rf_distance}</td><td><div class="hb-row" style="grid-template-columns:minmax(0,1fr) 54px;margin:0;width:100%;padding:0"><span class="hb-track"><i style="width:${r.rf_similarity_pct}%;background:var(--s2)"></i></span><span class="hb-val"><b>${r.rf_similarity_pct}%</b></span></div></td><td class="r"><b>${r.patristic_pearson_r}</b></td></tr>`).join('');
    return `${App.card('Topology and patristic concordance across cohort trees', 'Robinson–Foulds (RF) similarity compares split sets; patristic Pearson r compares pairwise tip-to-tip distances. High r with low RF similarity means trees agree on overall structure but differ in fine branching.', `<div class="table-wrap"><table class="tbl"><thead><tr><th>Tree A</th><th>Tree B</th><th class="r">Shared taxa</th><th class="r">Shared splits</th><th class="r">RF distance</th><th style="width:26%">RF similarity</th><th class="r">Patristic r</th></tr></thead><tbody>${rows}</tbody></table></div>`, `<a class="btn btn-sm" href="assets/downloads/itol/comparisons/tree_concordance_metrics.tsv" download>${icon('file')}TSV</a>`)}
      ${App.card('Whole-genome skani ANI species-boundary validation', 'Status of each assembly against its best pure cohort reference.', `<div class="mini-stats">${ani.map(a => `<div class="mini"><span>${esc(App.ANI[a.status] || a.status)}</span><b>${a.count}</b></div>`).join('')}</div>`, `<a class="btn btn-sm" href="#taxonomy/ani">ANI table ${icon('right')}</a>`)}`;
  }

  function downloadsView() {
    const trees = DATA.trees.map(t => `<div class="file-row"><span class="file-ico">${icon('phylogeny')}</span><div><strong>${esc(t.label)}</strong><small>${t.taxa} taxa · ${esc(t.method)} · ${esc(t.model)}</small></div><div class="row" style="display:flex;gap:6px">${t.nwk_href ? `<a class="btn btn-sm" href="${esc(t.nwk_href)}" download>Newick</a>` : ''}${t.zip_href ? `<a class="btn btn-sm" href="${esc(t.zip_href)}" download>iTOL bundle</a>` : ''}<button type="button" class="btn btn-sm btn-ghost" data-act="phOpen" data-v="${esc(t.key)}">View</button></div></div>`).join('');
    const ann = D.FILES.filter(f => f.path.includes('/itol/annotations/'));
    return `${App.card('Trees and iTOL annotation bundles', 'Upload a Newick file to <a href="https://itol.embl.de/" target="_blank" rel="noopener">iTOL</a>, then drag the matching bundle’s dataset files onto the tree.', trees)}
      ${App.card('Cohort annotation datasets', `${ann.length} iTOL dataset files (labels, colour strips, binary markers, heatmaps, bars, popups).`, ann.map(f => `<div class="file-row"><span class="file-ico">${icon('file')}</span><div><strong class="mono" style="font-size:12.5px">${esc(f.path.split('/').pop())}</strong><small>${fmt(f.size / 1024, 1)} KB</small></div><a class="btn btn-sm" href="${esc(f.path)}" download>Download</a></div>`).join(''))}`;
  }

  App.view('phylogeny', {
    title: 'Phylogeny', icon: 'phylogeny',
    desc: 'Four cohort-wide and five species-level trees with iTOL-style annotation rings — species, purity, MLST, AMR priority and genome size.',
    tabs: { tree: 'Tree viewer', concordance: 'Tree concordance & ANI', downloads: 'Trees & iTOL files' },
    meta: () => `${App.pill(`${DATA.trees.length} trees`, 'blue')}`,
    onRoute: (tab, p) => {
      const s = p.get('s');
      if (s) { st.sel = s; st.side = 'tip'; if (!meta().newick.includes(s)) { const t = DATA.trees.find(tr => tr.newick.includes(s + ':') || tr.newick.includes(s + ',') || tr.newick.includes(s + ')')); if (t) st.tree = t.key; } }
      if (p.get('tree') && DATA.trees.some(t => t.key === p.get('tree'))) st.tree = p.get('tree');
    },
    render: tab => tab === 'concordance' ? concordanceView() : tab === 'downloads' ? downloadsView() : treeView(),
    after: tab => { if (tab === 'tree') { draw(); side(); if (st.sel) setTimeout(() => { const n = App.$('phSvg')?.querySelector(`text[data-s="${CSS.escape(st.sel)}"]`); if (n && st.layout === 'rectangular') n.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 60); } },
  });

  App.hooks.theme.push(() => { if (App.route.section === 'phylogeny' && App.route.tab === 'tree') { draw(); side(); } });
  Object.assign(App.actions, {
    phTree: el => { st.tree = el.value; st.sel = null; draw(); side(); },
    phLayout: el => { st.layout = el.dataset.v; App.refresh(); },
    phScale: el => { st.scale = el.dataset.v; App.refresh(); },
    phRing: el => { st.rings[el.dataset.v] = el.checked; draw(); },
    phBoot: el => { st.boot = el.checked; draw(); },
    phLabels: el => { st.labels = el.checked; draw(); },
    phTip: el => { st.sel = el.dataset.s; st.side = 'tip'; draw(); side(); },
    phSideTab: el => { st.side = el.dataset.v; side(); },
    phOpen: el => { st.tree = el.dataset.v; st.sel = null; App.go('phylogeny', 'tree'); },
    phSvg: () => { const svg = App.$('phSvg'); App.blob(`${st.tree}_${st.layout}.svg`, '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(svg).replace(/ data-(act|s|tip)="[^"]*"/g, ''), 'image/svg+xml'); },
    phNwk: () => App.blob(`${st.tree}.nwk`, meta().newick + '\n', 'text/plain'),
  });
  App.inputs.phQ = App.debounce(el => { st.q = el.value; draw(); }, 120);
  App.inputs.phZoom = el => { st.zoom = Number(el.value); draw(); };
  App.inputs.phRot = el => { st.rot = Number(el.value); draw(); };
})();
