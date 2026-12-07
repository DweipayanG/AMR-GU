/* AMR Genomics Atlas · charts: horizontal bars, segmented bar, histogram columns, scatter, heat helpers.
   Mark specs: bars <=14px with 4px rounded data-end, square at baseline; 2px surface gaps; hairline grids;
   text in text tokens; every mark has a hover/focus tooltip; values also live in tables. */
(function () {
  'use strict';
  const { esc, fmt } = App;
  const C = (App.chart = {});

  /* Horizontal bar list. items: [{label, value, tip?, color?, key?}] opts: {act, attr(item), max, labelWidth, mono, italic, unit, valueFmt, limit, sub(item)} */
  C.hbars = (items, opts = {}) => {
    const list = items.slice(0, opts.limit || items.length);
    if (!list.length) return '<p class="empty">No records to chart.</p>';
    const max = opts.max || Math.max(...list.map(d => d.value), 1);
    const lw = opts.labelWidth || 180;
    return `<div class="hbars" style="--lw:${lw}px" role="list">${list.map(d => {
      const w = Math.max(0.6, 100 * d.value / max);
      const label = opts.italic ? `<i>${esc(d.label)}</i>` : esc(d.label);
      const val = opts.valueFmt ? opts.valueFmt(d) : `<b>${fmt(d.value)}</b>${opts.unit ? ' ' + esc(opts.unit) : ''}`;
      const tipHtml = d.tip || `<b>${esc(d.label)}</b><br>${fmt(d.value)}${opts.unit ? ' ' + esc(opts.unit) : ''}${opts.sub ? `<div class="t-sub">${opts.sub(d)}</div>` : ''}`;
      const attrs = opts.attr ? opts.attr(d) : '';
      const tag = attrs ? 'button' : 'div';
      return `<${tag} ${tag === 'button' ? 'type="button"' : ''} class="hb-row" role="listitem" ${attrs} data-tip="${esc(tipHtml)}"><span class="hb-label ${opts.mono ? 'mono' : ''}" >${label}</span><span class="hb-track"><i style="width:${w.toFixed(2)}%;background:${d.color || opts.color || 'var(--s1)'}"></i></span><span class="hb-val">${val}</span></${tag}>`;
    }).join('')}</div>`;
  };

  /* Tall segmented bar (one whole split into parts) + legend.
     parts: [{key,label,value,color,ink}] opts: {act, total, legend: 'inline'|'list', unit} */
  C.segbar = (parts, opts = {}) => {
    const total = opts.total || parts.reduce((s, p) => s + p.value, 0) || 1;
    const live = parts.filter(p => p.value > 0);
    const bar = live.map(p => {
      const share = 100 * p.value / total;
      const tipHtml = `<b>${esc(p.label)}</b><br>${fmt(p.value)} ${esc(opts.unit || '')} · ${share.toFixed(1)}%`;
      const label = !opts.thin && share >= 7 ? `<span>${share >= 12 ? Math.round(share) + '%' : fmt(p.value)}</span>` : '';
      const attrs = opts.act ? `data-act="${esc(opts.act)}" data-v="${esc(p.key)}" aria-label="${esc(p.label)}: ${p.value}"` : '';
      const tag = opts.act ? 'button' : 'div';
      return `<${tag} ${tag === 'button' ? 'type="button"' : ''} ${attrs} style="flex:${p.value} 1 0;background:${p.color};color:${p.ink || '#fff'}" data-tip="${esc(tipHtml)}">${label}</${tag}>`;
    }).join('');
    const legendCls = opts.legend === 'list' ? 'legend list' : 'legend';
    const legend = parts.map(p => {
      const tag = opts.act ? 'button' : 'span';
      const attrs = opts.act ? `type="button" data-act="${esc(opts.act)}" data-v="${esc(p.key)}"` : '';
      return `<${tag} ${attrs}><i style="background:${p.color}"></i>${esc(p.label)}<b>${fmt(p.value)}</b></${tag}>`;
    }).join('');
    return `<div class="segbar ${opts.thin ? 'thin' : ''}" role="img" aria-label="${esc(opts.aria || 'Composition')}">${bar}</div>${opts.noLegend ? '' : `<div class="${legendCls}">${legend}</div>`}`;
  };

  /* Column histogram. bins: [{label, value, tip, key}] opts: {act, selected, unit, axis:[left, mid, right]} */
  C.columns = (bins, opts = {}) => {
    const max = Math.max(...bins.map(b => b.value), 1);
    const sel = opts.selected;
    const cols = bins.map((b, i) => {
      const h = b.value ? Math.max(2, 100 * b.value / max) : 0;
      const pressed = sel == null || sel < 0 ? '' : `aria-pressed="${sel === i}"`;
      const dim = sel != null && sel >= 0 && sel !== i ? 'dim' : '';
      return `<button type="button" class="col-btn ${dim}" ${opts.act ? `data-act="${esc(opts.act)}" data-v="${i}"` : ''} ${pressed} data-tip="${esc(b.tip || `<b>${esc(b.label)}</b><br>${fmt(b.value)}`)}" aria-label="${esc(b.label)}: ${b.value}"><span>${b.value || ''}</span><i style="height:${h}%"></i></button>`;
    }).join('');
    const axis = opts.axis ? `<div class="axis-row">${opts.axis.map(a => `<span>${a}</span>`).join('')}</div>` : '';
    return `<div class="cols" role="group" aria-label="${esc(opts.aria || 'Distribution')}">${cols}</div>${axis}`;
  };

  /* Scatter (SVG). points: [{x,y,color,key,tip,dim}] opts: {w,h,xLabel,yLabel,xFmt,yFmt,act,xLog,yLog,legend:[[label,color]]} */
  const niceTicks = (min, max, n = 5) => {
    if (min === max) { min -= 1; max += 1; }
    const span = max - min, step0 = span / n, mag = Math.pow(10, Math.floor(Math.log10(step0)));
    const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => span / s <= n) || 10 * mag;
    const start = Math.floor(min / step) * step, out = [];
    for (let v = start; v <= max + step * 0.001; v += step) out.push(+v.toFixed(10));
    if (out[out.length - 1] < max) out.push(out[out.length - 1] + step);
    return out;
  };
  C.scatter = (points, opts = {}) => {
    const W = opts.w || 640, H = opts.h || 340, m = { l: 56, r: 16, t: 14, b: 44 };
    const xs = points.map(p => p.x), ys = points.map(p => p.y);
    const tx = (v) => opts.xLog ? Math.log10(Math.max(v, 1)) : v;
    const ty = (v) => opts.yLog ? Math.log10(Math.max(v, 1)) : v;
    const xT = opts.xLog ? niceTicks(Math.floor(Math.min(...xs.map(tx))), Math.ceil(Math.max(...xs.map(tx))), 4) : niceTicks(Math.min(...xs, opts.xMin ?? Infinity), Math.max(...xs), 6);
    const yT = opts.yLog ? niceTicks(Math.floor(Math.min(...ys.map(ty))), Math.ceil(Math.max(...ys.map(ty))), 4) : niceTicks(Math.min(...ys, opts.yMin ?? Infinity), Math.max(...ys), 5);
    const x0 = xT[0], x1 = xT[xT.length - 1], y0 = yT[0], y1 = yT[yT.length - 1];
    const sx = v => m.l + (tx(v) - x0) / (x1 - x0 || 1) * (W - m.l - m.r);
    const sy = v => H - m.b - (ty(v) - y0) / (y1 - y0 || 1) * (H - m.t - m.b);
    const lab = (v, log, f) => log ? (f ? f(Math.pow(10, v)) : fmt(Math.pow(10, v))) : (f ? f(v) : fmt(v, 2));
    const grid = yT.map(v => { const y = H - m.b - (v - y0) / (y1 - y0 || 1) * (H - m.t - m.b); return `<line class="grid-line" x1="${m.l}" x2="${W - m.r}" y1="${y}" y2="${y}"/><text x="${m.l - 8}" y="${y + 4}" text-anchor="end">${esc(lab(v, opts.yLog, opts.yFmt))}</text>`; }).join('')
      + xT.map(v => { const x = m.l + (v - x0) / (x1 - x0 || 1) * (W - m.l - m.r); return `<text x="${x}" y="${H - m.b + 16}" text-anchor="middle">${esc(lab(v, opts.xLog, opts.xFmt))}</text>`; }).join('');
    const sorted = points.slice().sort((a, b) => (a.dim ? 0 : 1) - (b.dim ? 0 : 1));
    const dots = sorted.map(p => `<circle class="pt ${p.dim ? 'dim' : ''}" cx="${sx(p.x).toFixed(1)}" cy="${sy(p.y).toFixed(1)}" r="${opts.r || 4.5}" style="fill:${p.color || 'var(--s1)'}" data-tip="${esc(p.tip || '')}" ${opts.act && p.key ? `data-act="${esc(opts.act)}" data-id="${esc(p.key)}" tabindex="0" role="button"` : ''}/>`).join('');
    const axes = `<line class="axis-line" x1="${m.l}" x2="${W - m.r}" y1="${H - m.b}" y2="${H - m.b}"/><text x="${(m.l + W - m.r) / 2}" y="${H - 6}" text-anchor="middle" style="font-weight:600">${esc(opts.xLabel || '')}</text><text transform="translate(14 ${(m.t + H - m.b) / 2}) rotate(-90)" text-anchor="middle" style="font-weight:600">${esc(opts.yLabel || '')}</text>`;
    const legend = opts.legend ? `<div class="legend">${opts.legend.map(([l, c, n]) => `<span><i style="background:${c};border-radius:50%"></i>${esc(l)}${n != null ? `<b>${fmt(n)}</b>` : ''}</span>`).join('')}</div>` : '';
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.aria || 'Scatter plot')}">${grid}${axes}${dots}</svg>${legend}`;
  };

  /* Sankey (SVG). records: array; stages: [{label, get: r => node, order?: [], color?: node => css}]
     opts: {id, w, h, act, linkColor:'source'|'target', unit}. Link record lists are kept in App.chart.sankeys[id]. */
  C.sankeys = {};
  C.sankey = (records, stages, opts = {}) => {
    const W = opts.w || 960, H = opts.h || 420, nodeW = 14, labelW = opts.labelW || 210, padN = 10, top = 26;
    const S = stages.length, colGap = (W - labelW - nodeW) / Math.max(1, S - 1);
    const nodes = stages.map(() => new Map()), links = new Map();
    records.forEach(r => {
      const path = stages.map(s => s.get(r));
      if (path.some(p => p == null)) return;
      path.forEach((p, i) => { const m = nodes[i]; if (!m.has(p)) m.set(p, { name: p, stage: i, value: 0, ids: [] }); const n = m.get(p); n.value++; n.ids.push(r); });
      for (let i = 0; i < S - 1; i++) { const k = i + '\u0000' + path[i] + '\u0000' + path[i + 1]; if (!links.has(k)) links.set(k, { s: i, a: path[i], b: path[i + 1], value: 0, recs: [] }); const l = links.get(k); l.value++; l.recs.push(r); }
    });
    const total = records.filter(r => stages.every(s => s.get(r) != null)).length;
    if (!total) return '<p class="empty">No records for this selection.</p>';
    const ordered = nodes.map((m, i) => {
      const arr = [...m.values()]; const ord = stages[i].order;
      arr.sort((p, q) => { const ip = ord ? ord.indexOf(p.name) : -1, iq = ord ? ord.indexOf(q.name) : -1; if (ip >= 0 || iq >= 0) return (ip < 0 ? 999 : ip) - (iq < 0 ? 999 : iq); const lp = /^(Other|None|Untyped)/.test(p.name), lq = /^(Other|None|Untyped)/.test(q.name); if (lp !== lq) return lp ? 1 : -1; return q.value - p.value; });
      return arr;
    });
    const k = Math.min(...ordered.map(arr => (H - top - 8 - padN * (arr.length - 1)) / total));
    ordered.forEach((arr, i) => {
      const used = total * k + padN * (arr.length - 1); let y = top + (H - top - 8 - used) / 2;
      arr.forEach(n => { n.x = i * colGap; n.y = y; n.h = Math.max(1, n.value * k); n.out = 0; n.inn = 0; y += n.h + padN; });
    });
    const find = (i, name) => nodes[i].get(name);
    const L = [...links.values()];
    L.sort((p, q) => find(p.s, p.a).y - find(q.s, q.a).y || find(p.s + 1, p.b).y - find(q.s + 1, q.b).y);
    L.forEach(l => { const a = find(l.s, l.a); l.sy = a.y + a.out; a.out += l.value * k; });
    L.slice().sort((p, q) => find(p.s + 1, p.b).y - find(q.s + 1, q.b).y || find(p.s, p.a).y - find(q.s, q.a).y).forEach(l => { const b = find(l.s + 1, l.b); l.ty = b.y + b.inn; b.inn += l.value * k; });
    const colorOf = (i, name) => (stages[i].color && stages[i].color(name)) || 'var(--s-other)';
    const id = opts.id || 'sk';
    C.sankeys[id] = L;
    const paths = L.map((l, idx) => {
      const x0 = l.s * colGap + nodeW, x1 = (l.s + 1) * colGap, h = l.value * k, xm = (x0 + x1) / 2;
      const col = opts.linkColor === 'target' ? colorOf(l.s + 1, l.b) : colorOf(l.s, l.a);
      const tip = `<b>${esc(l.a)}</b> → <b>${esc(l.b)}</b><br>${fmt(l.value)} ${esc(opts.unit || 'isolates')} · ${(100 * l.value / find(l.s, l.a).value).toFixed(0)}% of ${esc(l.a)}`;
      return `<path class="sk-link" d="M${x0},${l.sy}C${xm},${l.sy} ${xm},${l.ty} ${x1},${l.ty}L${x1},${l.ty + h}C${xm},${l.ty + h} ${xm},${l.sy + h} ${x0},${l.sy + h}Z" style="fill:${col}" data-tip="${esc(tip)}" ${opts.act ? `data-act="${esc(opts.act)}" data-sk="${esc(id)}" data-v="${idx}"` : ''}/>`;
    }).join('');
    const rects = ordered.flat().map(n => {
      const tip = `<b>${esc(n.name)}</b><br>${fmt(n.value)} ${esc(opts.unit || 'isolates')} · ${(100 * n.value / total).toFixed(0)}%`;
      const lx = n.x + nodeW + 6, ly = n.y + n.h / 2;
      return `<rect x="${n.x}" y="${n.y}" width="${nodeW}" height="${n.h}" rx="2" style="fill:${colorOf(n.stage, n.name)}" data-tip="${esc(tip)}"/>${n.h + padN >= 10 ? `<text class="sk-label" x="${lx}" y="${ly}" dominant-baseline="middle" ${n.h < 8 ? 'style="font-size:10.5px"' : ''}>${esc(n.name.length > 34 ? n.name.slice(0, 33) + '…' : n.name)} <tspan class="sk-n">${fmt(n.value)}</tspan></text>` : ''}`;
    }).join('');
    const heads = stages.map((s, i) => `<text class="sk-head" x="${i * colGap}" y="12">${esc(s.label)}</text>`).join('');
    return `<svg class="chart sankey" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.aria || 'Flow diagram')}">${heads}${paths}${rects}</svg>`;
  };

  /* sequential single-hue heat fill (blue), alpha 0..1 */
  C.heat = (v, max, hue = 'var(--s1)') => {
    if (!v) return 'transparent';
    const a = Math.round(10 + 62 * Math.min(1, v / (max || 1)));
    return `color-mix(in srgb, ${hue} ${a}%, var(--surface))`;
  };
  C.heatInk = (v, max) => (v / (max || 1)) > 0.62 ? '#fff' : 'var(--text)';

  /* small donut ring used beside a single headline stat */
  C.ring = (value, total, color = 'var(--s1)') => {
    const r = 26, c = 2 * Math.PI * r, f = total ? value / total : 0;
    return `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="${r}" fill="none" stroke="var(--surface-2)" stroke-width="8"/><circle cx="32" cy="32" r="${r}" fill="none" stroke="${color}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${(c * f).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 32 32)"/></svg>`;
  };
})();
