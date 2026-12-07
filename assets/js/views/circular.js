/* Circular genome map: per-isolate contigs, GC, skew, rRNA, rpo/sigma, MLST/rMLST/HK, AMR & plasmid, VFDB tracks.
   Data (7 MB) is loaded on first visit. */
(function () {
  'use strict';
  const { esc, fmt, icon } = App;
  const SRC = 'assets/data/circular.js';
  const st = { sample: 'GU02KP', filter: 'ALL', q: '', labels: 'landmarks', zoom: 1, rot: 0, tx: 0, ty: 0, drag: null, feat: null, ctg: null, side: 'inspector',
    tracks: { contigs: true, gc: true, skew: true, rrna: true, rpo_sigma: true, mlst_hk: true, amr_plas: true, vfdb: false } };
  const TRACKS = [['contigs', 'Contigs', '#64748b'], ['gc', 'GC content', '#0d9488'], ['skew', 'GC skew', '#7c3aed'], ['rrna', 'rRNA', '#db2777'], ['rpo_sigma', 'rpo & sigma', '#059669'], ['mlst_hk', 'MLST · rMLST · HK', '#2563eb'], ['amr_plas', 'AMR & plasmids', '#dc2626'], ['vfdb', 'Virulence (VFDB)', '#ca8a04']];
  const FEAT = {
    0: { name: '16S rRNA', color: '#db2777', r1: 242, r2: 264, track: 'rrna', prio: 95 }, 1: { name: '23S/5S rRNA', color: '#0891b2', r1: 244, r2: 260, track: 'rrna', prio: 40 },
    2: { name: 'rpo gene', color: '#059669', r1: 214, r2: 235, track: 'rpo_sigma', prio: 75 }, 3: { name: 'Sigma factor', color: '#7c3aed', r1: 212, r2: 233, track: 'rpo_sigma', prio: 78 },
    4: { name: 'MLST locus', color: '#2563eb', r1: 194, r2: 207, track: 'mlst_hk', prio: 90 }, 5: { name: 'rMLST locus', color: '#0284c7', r1: 184, r2: 193, track: 'mlst_hk', prio: 55 },
    6: { name: 'Housekeeping', color: '#64748b', r1: 175, r2: 183, track: 'mlst_hk', prio: 50 }, 7: { name: 'AMR (NCBI)', color: '#dc2626', r1: 146, r2: 169, track: 'amr_plas', prio: 100 },
    8: { name: 'Plasmid replicon', color: '#4f46e5', r1: 146, r2: 169, track: 'amr_plas', prio: 88 }, 9: { name: 'Virulence (VFDB)', color: '#ca8a04', r1: 136, r2: 145, track: 'vfdb', prio: 30 },
  };
  const FILTERS = [['ALL', 'All valid'], ['PURE', 'Pure'], ['MIXED', 'Polymicrobial'], ['DIV', 'Label-divergent'], ['CARB', 'Carbapenemase+'], ['ESBL', 'ESBL+'], ['MEC', 'mecA+'], ['NEWLY_TYPED', 'Newly typed']];
  const DATA = () => window.CIRC_DATA;
  const pal = () => { const d = App.dark(); return { bg: d ? '#111827' : '#ffffff', ring: d ? '#1e293b' : '#f1f5f9', stroke: d ? '#334155' : '#cbd5e1', fg: d ? '#f1f5f9' : '#0f172a', muted: d ? '#94a3b8' : '#475569', ctgA: d ? '#475569' : '#94a3b8', ctgB: d ? '#334155' : '#cbd5e1', plas: '#4f46e5', gcP: '#0d9488', gcN: '#d97706', skP: '#10b981', skN: '#8b5cf6', acc: d ? '#60a5fa' : '#2563eb' }; };
  const polar = (r, t) => [r * Math.cos(t), r * Math.sin(t)];
  const arc = (r1, r2, a1, a2) => {
    if (a2 - a1 >= 2 * Math.PI - 1e-4) return `M ${r2} 0 A ${r2} ${r2} 0 1 1 ${-r2} 0 A ${r2} ${r2} 0 1 1 ${r2} 0 M ${r1} 0 A ${r1} ${r1} 0 1 0 ${-r1} 0 A ${r1} ${r1} 0 1 0 ${r1} 0 Z`;
    const L = a2 - a1 > Math.PI ? 1 : 0, [x1, y1] = polar(r2, a1), [x2, y2] = polar(r2, a2), [x3, y3] = polar(r1, a2), [x4, y4] = polar(r1, a1);
    return `M${x1.toFixed(2)} ${y1.toFixed(2)}A${r2} ${r2} 0 ${L} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}L${x3.toFixed(2)} ${y3.toFixed(2)}A${r1} ${r1} 0 ${L} 0 ${x4.toFixed(2)} ${y4.toFixed(2)}Z`;
  };
  const bpTxt = bp => bp >= 1e6 ? (bp / 1e6).toFixed(2) + ' Mb' : bp >= 1e3 ? (bp / 1e3).toFixed(1) + ' kb' : bp + ' bp';
  const list = () => {
    const q = st.q.trim().toLowerCase(), D = DATA();
    return D.order.filter(id => {
      const m = D.samples[id]; if (!m) return false;
      const f = st.filter;
      if (f === 'PURE' && m.pur !== 'PURE') return false; if (f === 'MIXED' && m.pur !== 'POLYMICROBIAL_MIXED') return false; if (f === 'DIV' && m.conc !== 'DIVERGENT') return false;
      if (f === 'CARB' && !(m.carb || []).length) return false; if (f === 'ESBL' && !(m.esbl || []).length) return false; if (f === 'MEC' && !(m.mec || []).length) return false; if (f === 'NEWLY_TYPED' && !m.newly_typed) return false;
      return !q || `${m.s} ${m.sp} ${m.mlst} ${m.rst} ${(m.carb || []).join(' ')} ${(m.plas || []).join(' ')}`.toLowerCase().includes(q);
    });
  };

  function draw() {
    const svg = App.$('cmSvg'); if (!svg || !DATA()) return;
    const m = DATA().samples[st.sample], c = pal();
    if (!m) { svg.innerHTML = `<text x="0" y="0" text-anchor="middle" fill="${c.muted}" font-size="16">No isolate selected</text>`; return; }
    const total = Math.max(m.bp, 1), base = -Math.PI / 2 + st.rot * Math.PI / 180, ang = bp => base + 2 * Math.PI * bp / total;
    const o = [`<rect x="-560" y="-560" width="1120" height="1120" fill="${c.bg}"/>`, `<g id="cmVp" transform="translate(${st.tx.toFixed(1)},${st.ty.toFixed(1)}) scale(${st.zoom.toFixed(3)})">`];
    const guides = { contigs: [362, 386], gc: [315, 353], skew: [270, 306], rrna: [242, 264], rpo_sigma: [212, 235], mlst_hk: [175, 207], amr_plas: [146, 169], vfdb: [136, 145] };
    Object.entries(guides).forEach(([k, [r1, r2]]) => { if (st.tracks[k]) o.push(`<circle r="${(r1 + r2) / 2}" fill="none" stroke="${c.ring}" stroke-width="${r2 - r1}"/>`); });
    const rS = 396; o.push(`<circle r="${rS}" fill="none" stroke="${c.stroke}"/>`);
    let step = 500000; if (total < 30000) step = 2000; else if (total < 150000) step = 10000; else if (total < 1e6) step = 100000; else if (total > 12e6) step = 2e6; else if (total > 7e6) step = 1e6;
    for (let p = 0; p < total; p += step) { const t = ang(p), [x1, y1] = polar(rS, t), [x2, y2] = polar(rS + 6, t), [xt, yt] = polar(rS + 15, t); o.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${c.muted}"/><text x="${xt.toFixed(1)}" y="${yt.toFixed(1)}" font-size="9" fill="${c.muted}" text-anchor="middle" dominant-baseline="middle" font-family="ui-monospace,monospace">${p === 0 ? '0' : step >= 1e6 ? (p / 1e6).toFixed(0) + 'M' : (p / 1e3).toFixed(0) + 'k'}</text>`); }
    if (st.tracks.contigs && m.ctgs) m.ctgs.forEach((ct, i) => { const [cid, len, off, gc, isP] = ct; const a1 = ang(off); let a2 = ang(off + len); if (a2 - a1 < 0.0025) a2 = a1 + 0.0025; o.push(`<path d="${arc(362, 386, a1, a2)}" fill="${isP ? c.plas : i % 2 ? c.ctgB : c.ctgA}" stroke="${st.ctg === cid ? '#f43f5e' : c.bg}" stroke-width="${st.ctg === cid ? 2 : 0.5}" style="cursor:pointer" data-act="cmCtg" data-i="${i}" data-tip="${esc(`<b>Contig ${esc(cid)}</b>${isP ? ' · plasmid replicon+' : ''}<br><span class='mono'>${fmt(len)} bp · GC ${(gc / 10).toFixed(1)}%</span>`)}"/>`); });
    const wig = (arr, rMid, minMax, h, pos, neg) => { if (!arr || !arr.length) return; const n = arr.length, mx = Math.max(minMax, ...arr.map(Math.abs)), da = 2 * Math.PI / n; for (let i = 0; i < n; i++) { const v = arr[i], mag = Math.abs(v) / mx * h; if (mag < 0.5) continue; const a1 = base + i * da; o.push(`<path d="${arc(v >= 0 ? rMid : rMid - mag, v >= 0 ? rMid + mag : rMid, a1, a1 + da * 0.95)}" fill="${v >= 0 ? pos : neg}" opacity=".88"/>`); } o.push(`<circle r="${rMid}" fill="none" stroke="${c.stroke}" stroke-width=".6"/>`); };
    if (st.tracks.gc) wig(m.gc_dev, 334, 100, 19, c.gcP, c.gcN);
    if (st.tracks.skew) wig(m.gc_skew, 288, 20, 18, c.skP, c.skN);
    const feats = m.feats || [], cands = [];
    feats.forEach((f, fi) => {
      const [tc, gene, gs, ge, cid, cs, ce, strand, note] = f, s = FEAT[tc]; if (!s || !st.tracks[s.track]) return;
      const mid = (gs + ge) / 2; let a1 = ang(gs), a2 = ang(ge); const minSpan = (tc === 0 || tc === 7 || tc === 4) ? 0.011 : 0.0065;
      if (a2 - a1 < minSpan) { const am = ang(mid); a1 = am - minSpan / 2; a2 = am + minSpan / 2; }
      const tip = `<b>${esc(gene)}</b> <span class='t-sub'>${esc(s.name)}</span><br><span class='mono'>contig ${esc(cid)}: ${fmt(cs)}–${fmt(ce)} (${esc(strand)})</span>${note ? '<br>' + esc(note) : ''}`;
      o.push(`<path d="${arc(s.r1, s.r2, a1, a2)}" fill="${s.color}" ${st.feat === fi ? `stroke="${c.fg}" stroke-width="1.6"` : ''} style="cursor:pointer" data-act="cmFeat" data-i="${fi}" data-tip="${esc(tip)}"/>`);
      const lm = st.labels;
      const want = lm === 'landmarks' ? (tc === 0 || tc === 4 || tc === 7 || tc === 8 || (tc === 2 && /^(rpoB|rpoC|rpoA)$/.test(gene)) || (tc === 3 && /^(rpoD|rpoS|rpoH|rpoE|rpoE\/algU|rpoN|fliA|sigA|sigB)$/.test(gene)) || (tc === 6 && /^(gyrA|gyrB|recA|groEL|dnaK|ftsZ|fusA)$/.test(gene)))
        : lm === 'rpo_sigma' ? (tc === 0 || tc === 2 || tc === 3) : lm === 'mlst_rmlst' ? (tc === 4 || tc === 5) : lm === 'amr_plasmid' ? (tc === 0 || tc === 7 || tc === 8) : false;
      if (want) cands.push({ a: ang(mid), gene, color: s.color, r: s.r2, prio: s.prio, fi, tip });
    });
    if (st.labels !== 'none' && cands.length) {
      cands.forEach(l => { let a = l.a % (2 * Math.PI); if (a < 0) a += 2 * Math.PI; l.n = a; });
      cands.sort((a, b) => b.prio - a.prio || a.n - b.n);
      const picked = [], seen = [], d = (x, y) => Math.min(Math.abs(x - y), 2 * Math.PI - Math.abs(x - y));
      for (const cd of cands) { if (picked.length >= 68) break; if (seen.some(x => x.g === cd.gene && d(x.a, cd.n) < 0.06)) continue; if (!picked.some(p => d(p.n, cd.n) < 0.088)) { picked.push(cd); seen.push({ g: cd.gene, a: cd.n }); } }
      picked.forEach((l, i) => { const t = l.n, [x1, y1] = polar(l.r, t), [x2, y2] = polar(412, t), rt = i % 2 ? 440 : 424, [xt, yt] = polar(rt, t), right = Math.cos(t) >= 0, deg = t * 180 / Math.PI;
        o.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${l.color}" stroke-width=".7" opacity=".6"/><text x="${xt.toFixed(1)}" y="${yt.toFixed(1)}" font-size="9.5" font-weight="600" fill="${c.fg}" text-anchor="${right ? 'start' : 'end'}" dominant-baseline="middle" transform="rotate(${(right ? deg : deg + 180).toFixed(1)} ${xt.toFixed(1)} ${yt.toFixed(1)})" font-family="ui-monospace,monospace" style="cursor:pointer" data-act="cmFeat" data-i="${l.fi}" data-tip="${esc(l.tip)}">${esc(l.gene)}</text>`); });
    }
    o.push(`<circle r="128" fill="${c.bg}" stroke="${c.stroke}" stroke-width="1.2"/>`);
    o.push(`<text y="-54" text-anchor="middle" font-size="17" font-weight="700" fill="${c.fg}" font-family="ui-monospace,monospace">${esc(m.s)}</text>`);
    const w = m.sp.split(' '), lines = m.sp.length > 26 ? [w.slice(0, 2).join(' '), w.slice(2).join(' ')] : [m.sp];
    o.push(`<text y="-32" text-anchor="middle" font-size="12.5" font-style="italic" font-weight="600" fill="${c.acc}" font-family="system-ui,sans-serif">${esc(lines[0])}</text>`);
    if (lines[1]) o.push(`<text y="-18" text-anchor="middle" font-size="10" font-style="italic" fill="${c.muted}" font-family="system-ui,sans-serif">${esc(lines[1])}</text>`);
    const y0 = lines[1] ? 2 : -8;
    o.push(`<text y="${y0}" text-anchor="middle" font-size="11" fill="${c.fg}" font-family="system-ui,sans-serif">${bpTxt(m.bp)} · ${m.ctg_n} contigs</text><text y="${y0 + 16}" text-anchor="middle" font-size="11" fill="${c.muted}" font-family="system-ui,sans-serif">GC ${m.gc}%</text>`);
    if (m.mlst && m.mlst !== '-') o.push(`<text y="${y0 + 34}" text-anchor="middle" font-size="10" font-weight="600" fill="${c.fg}" font-family="ui-monospace,monospace">${esc(m.mlst.length > 30 ? m.mlst.slice(0, 28) + '…' : m.mlst)}</text>`);
    if (m.rst && m.rst !== '-') o.push(`<text y="${y0 + 49}" text-anchor="middle" font-size="10" fill="${c.muted}" font-family="ui-monospace,monospace">rST ${esc(m.rst)}</text>`);
    o.push(`<text y="${y0 + 67}" text-anchor="middle" font-size="9.5" font-weight="700" fill="${c.muted}" font-family="system-ui,sans-serif">${esc((App.PURITY[m.pur] || {}).label || m.pur).toUpperCase()}</text></g>`);
    svg.innerHTML = o.join('');
  }

  function side() {
    const el = App.$('cmSide'); if (!el || !DATA()) return;
    const m = DATA().samples[st.sample]; if (!m) { el.innerHTML = ''; return; }
    const feats = m.feats || [];
    let body = '';
    if (st.side === 'inspector') {
      if (st.feat != null && feats[st.feat]) { const [tc, gene, , , cid, cs, ce, strand, note] = feats[st.feat], s = FEAT[tc]; body += `<div class="mini" style="display:grid;gap:4px"><div style="display:flex;gap:8px;align-items:center"><i style="width:10px;height:10px;border-radius:50%;background:${s.color}"></i><b class="mono" style="font-size:14px">${esc(gene)}</b><span class="muted">${esc(s.name)}</span></div><span class="mono">contig ${esc(cid)}: ${fmt(cs)}–${fmt(ce)} bp · ${fmt(ce - cs + 1)} bp · strand ${esc(strand)}</span>${note ? `<span style="color:var(--text)">${esc(note)}</span>` : ''}</div>`; }
      else body += `<p class="muted" style="font-size:12.5px;margin:0 0 10px">Select a gene arc, label or contig to inspect coordinates and its linear contig map. Drag to pan; scroll to zoom.</p>`;
      const target = st.ctg || (m.ctgs && m.ctgs[0] ? m.ctgs[0][0] : null);
      const meta = (m.ctgs || []).find(x => x[0] === target);
      const cf = feats.filter(f => f[4] === target).sort((a, b) => a[5] - b[5]);
      if (target) {
        const len = meta ? meta[1] : Math.max(1, ...cf.map(f => f[6]));
        body += `<h3 class="section-h" style="margin-top:14px">Contig ${esc(target)} ${meta ? `<span class="faint" style="text-transform:none;letter-spacing:0">· ${fmt(meta[1])} bp · GC ${(meta[3] / 10).toFixed(1)}%${meta[4] ? ' · replicon+' : ''}</span>` : ''}</h3>
          <div class="lin-map">${cf.map(f => `<i style="left:${(f[5] / len * 100).toFixed(2)}%;width:${Math.max(0.8, (f[6] - f[5]) / len * 100).toFixed(2)}%;background:${FEAT[f[0]].color}" data-tip="${esc(`<b>${esc(f[1])}</b><br>${fmt(f[5])}–${fmt(f[6])}`)}"></i>`).join('')}</div>
          <div class="table-wrap" style="max-height:300px;margin-top:10px"><table class="tbl compact"><thead><tr><th>Feature</th><th>Track</th><th class="r">Coordinates</th><th class="c">Str</th></tr></thead><tbody>${cf.slice(0, 80).map(f => `<tr><td class="mono nowrap" style="font-weight:600"><i style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${FEAT[f[0]].color};margin-right:6px"></i>${esc(f[1])}</td><td class="muted" style="font-size:12px">${esc(FEAT[f[0]].name)}</td><td class="r mono nowrap" style="font-size:11px">${fmt(f[5])}–${fmt(f[6])}</td><td class="c mono">${esc(f[7])}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">No mapped features on this contig.</td></tr>'}</tbody></table></div>`;
      }
    } else if (st.side === 'markers') {
      const counts = {}; feats.forEach(f => { const s = FEAT[f[0]]; if (s) counts[s.name] = (counts[s.name] || 0) + 1; });
      const byCode = code => [...new Set(feats.filter(f => f[0] === code).map(f => f[1]))].sort();
      body = `<div class="mini-stats">${Object.entries(counts).map(([k, v]) => `<div class="mini"><span>${esc(k)}</span><b>${v}</b></div>`).join('')}</div>
        <div style="display:grid;gap:10px;margin-top:14px"><div class="gene-group"><h5>16S rRNA top hit</h5><span style="font-size:13px"><i>${esc(m.s16 || '—')}</i></span></div>
        <div class="gene-group"><h5>rpo genes</h5>${App.geneTags(byCode(2), 'success')}</div><div class="gene-group"><h5>Sigma factors</h5>${App.geneTags(byCode(3), 'blue')}</div><div class="gene-group"><h5>MLST loci</h5>${App.geneTags(byCode(4), 'blue')}</div><div class="gene-group"><h5>Core housekeeping</h5>${App.geneTags(byCode(6))}</div></div>`;
    } else {
      const g = code => feats.filter(f => f[0] === code).map(f => `${f[1]} · ctg ${f[4]}`);
      body = `<div style="display:grid;gap:12px"><div class="gene-group"><h5>NCBI AMR genes <span>${g(7).length}</span></h5>${App.geneTags(g(7), 'danger')}</div><div class="gene-group"><h5>PlasmidFinder replicons <span>${g(8).length}</span></h5>${App.geneTags(g(8), 'blue')}</div><div class="gene-group"><h5>VFDB virulence loci <span>${g(9).length}</span></h5>${App.geneTags(g(9), 'warning', 40)}</div></div>`;
    }
    el.innerHTML = `${App.seg('cmSideTab', [['inspector', 'Contig'], ['markers', 'Markers'], ['amr', 'AMR & plasmids']], st.side, 'Inspector')}<div style="margin-top:14px">${body}</div>`;
  }

  function banner() {
    const m = DATA().samples[st.sample]; if (!m) return '';
    return `<div class="iso-banner"><span class="big">${esc(m.s)}</span>${App.sp(m.sp)}${App.purityBadge(m.pur)}<span class="pill mono">${bpTxt(m.bp)} · ${m.ctg_n} contigs · GC ${m.gc}%</span>${m.mlst && m.mlst !== '-' ? App.pill(m.mlst, 'primary mono') : ''}${m.rst && m.rst !== '-' ? App.pill('rST ' + m.rst, 'mono') : ''}<span style="flex:1"></span><button type="button" class="btn btn-sm" data-act="iso" data-id="${esc(m.s)}">${icon('explorer')}Isolate profile</button><button type="button" class="btn btn-sm" data-act="go" data-s="phylogeny" data-t="tree" data-p='${JSON.stringify({ s: m.s })}'>${icon('phylogeny')}Phylogeny</button></div>${(m.sec_sp || []).length ? `<div style="margin-top:8px">${App.note('<b>Co-detected taxa:</b> ' + esc(m.sec_sp.join(' · ')), 'warn')}</div>` : ''}`;
  }

  function view() {
    if (!DATA()) return `<div class="card loading"><div class="spinner"></div><div>Loading circular genome data (≈7 MB, first visit only)…</div></div>`;
    const ids = list(); if (ids.length && !ids.includes(st.sample)) st.sample = ids[0];
    const D = DATA();
    const opts = ids.map(id => { const m = D.samples[id]; const t = m.mlst && m.mlst !== '-' ? m.mlst : (m.rst && m.rst !== '-' ? 'rST' + m.rst : 'untyped'); return [id, `${id} — ${m.sp} · ${t} (${(m.bp / 1e6).toFixed(2)} Mb)`]; });
    return `<section class="card" style="padding:14px 16px">
        <div class="ctl-row">
          <div style="flex:1 1 200px">${App.search('cmQ', st.q, 'Search sample, species, ST, rST, gene…', null)}</div>
          <div style="flex:2 1 320px">${App.select('cmSample', opts.length ? opts : [['', 'No matching isolates']], st.sample, null)}</div>
          <button type="button" class="icon-btn" data-act="cmStep" data-d="-1" aria-label="Previous isolate">${icon('left')}</button>
          <button type="button" class="icon-btn" data-act="cmStep" data-d="1" aria-label="Next isolate">${icon('right')}</button>
          <span class="muted tnum" style="font-size:12.5px">${ids.length} / ${D.order.length} isolates</span>
        </div>
        <div class="ctl-row">${App.chips('cmFilter', FILTERS.map(([k, l]) => [k, esc(l)]), st.filter)}</div>
        <div class="ctl-row">${TRACKS.map(([k, l, col]) => `<label class="toggle-chip"><input type="checkbox" data-change="cmTrack" data-v="${k}" ${st.tracks[k] ? 'checked' : ''}><i style="background:${col}"></i>${esc(l)}</label>`).join('')}</div>
        <div class="ctl-row">
          <label class="inline">Labels ${App.select('cmLabels', [['landmarks', 'Landmarks + AMR'], ['rpo_sigma', 'rpo & sigma'], ['mlst_rmlst', 'MLST & rMLST loci'], ['amr_plasmid', 'AMR & plasmids'], ['none', 'None']], st.labels, null)}</label>
          <label class="inline">Zoom <input type="range" min="0.7" max="5" step="0.1" value="${st.zoom}" data-input="cmZoom" style="width:90px"></label>
          <label class="inline">Rotate <input type="range" min="0" max="360" step="5" value="${st.rot}" data-input="cmRot" style="width:90px"></label>
          <button type="button" class="btn btn-sm" data-act="cmReset">${icon('reset')}Reset view</button>
          <span style="flex:1"></span>
          <button type="button" class="btn btn-sm" data-act="cmExport" data-v="svg">${icon('downloads')}SVG</button>
          <button type="button" class="btn btn-sm" data-act="cmExport" data-v="png">${icon('downloads')}PNG</button>
        </div>
      </section>
      <section class="card" style="padding:12px 16px" id="cmBanner">${banner()}</section>
      <div class="viewer">
        <div class="card viewer-stage" id="cmStage"><svg id="cmSvg" viewBox="-560 -560 1120 1120" role="img" aria-label="Circular genome map" style="cursor:grab"></svg></div>
        <aside class="card viewer-side" id="cmSide"></aside>
      </div>`;
  }

  const redrawAll = () => { draw(); side(); const b = App.$('cmBanner'); if (b) b.innerHTML = banner(); };
  App.view('circular', {
    title: 'Circular genome map', icon: 'circular',
    desc: 'Per-isolate circular map of contigs, GC content and skew, rRNA, rpo/sigma factors, MLST/rMLST/housekeeping loci, AMR genes, plasmid replicons and virulence factors.',
    tabs: { map: 'Genome map' },
    meta: () => App.pill(`${App.data.W.metadata.valid_assemblies} assemblies`, 'blue'),
    onRoute: (tab, p) => { if (p.get('s')) { st.sample = p.get('s'); st.filter = 'ALL'; st.q = ''; st.feat = null; st.ctg = null; } },
    render: () => view(),
    after: () => {
      if (!DATA()) { App.load(SRC).then(() => { if (App.route.section === 'circular') App.renderContent(); }).catch(e => { App.$('content').innerHTML = App.note(esc(e.message) + '. Keep the assets folder next to index.html.', 'warn'); }); return; }
      redrawAll();
      const svg = App.$('cmSvg');
      svg.addEventListener('wheel', e => { e.preventDefault(); st.zoom = Math.max(0.7, Math.min(5, st.zoom * (e.deltaY < 0 ? 1.12 : 0.89))); const z = App.$('content').querySelector('[data-input="cmZoom"]'); if (z) z.value = st.zoom; draw(); }, { passive: false });
      svg.addEventListener('mousedown', e => { st.drag = { x: e.clientX, y: e.clientY, moved: false }; svg.style.cursor = 'grabbing'; });
    },
  });
  window.addEventListener('mousemove', e => {
    if (!st.drag) return; const dx = e.clientX - st.drag.x, dy = e.clientY - st.drag.y; if (Math.abs(dx) + Math.abs(dy) > 2) st.drag.moved = true;
    st.tx += dx * 1.4; st.ty += dy * 1.4; st.drag.x = e.clientX; st.drag.y = e.clientY;
    const vp = App.$('cmVp'); if (vp) vp.setAttribute('transform', `translate(${st.tx.toFixed(1)},${st.ty.toFixed(1)}) scale(${st.zoom.toFixed(3)})`);
  });
  window.addEventListener('mouseup', () => { if (st.drag) { const svg = App.$('cmSvg'); if (svg) svg.style.cursor = 'grab'; setTimeout(() => { st.drag = null; }, 0); } });
  App.hooks.theme.push(() => { if (App.route.section === 'circular') draw(); });

  const pick = id => { st.sample = id; st.feat = null; st.ctg = null; };
  Object.assign(App.actions, {
    cmSample: el => { if (el.value) { pick(el.value); redrawAll(); } },
    cmStep: el => { const ids = list(), i = ids.indexOf(st.sample) + Number(el.dataset.d); if (ids[i]) { pick(ids[i]); App.refresh(); } },
    cmFilter: el => { st.filter = el.dataset.v; App.refresh(); },
    cmTrack: el => { st.tracks[el.dataset.v] = el.checked; draw(); },
    cmLabels: el => { st.labels = el.value; draw(); },
    cmReset: () => { Object.assign(st, { zoom: 1, rot: 0, tx: 0, ty: 0 }); App.refresh(); },
    cmFeat: (el) => { if (st.drag && st.drag.moved) return; const i = Number(el.dataset.i); st.feat = i; st.ctg = DATA().samples[st.sample].feats[i][4]; st.side = 'inspector'; draw(); side(); },
    cmCtg: (el) => { if (st.drag && st.drag.moved) return; const c = DATA().samples[st.sample].ctgs[Number(el.dataset.i)]; st.ctg = c ? c[0] : null; st.feat = null; st.side = 'inspector'; draw(); side(); },
    cmSideTab: el => { st.side = el.dataset.v; side(); },
    cmExport: el => {
      const svg = App.$('cmSvg'); const xml = new XMLSerializer().serializeToString(svg).replace(/ data-(act|i|tip)="[^"]*"/g, '');
      if (el.dataset.v === 'svg') return App.blob(`${st.sample}_circular_genome_map.svg`, '<?xml version="1.0" encoding="UTF-8"?>\n' + xml, 'image/svg+xml');
      const img = new Image(), url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }));
      img.onload = () => { const cv = document.createElement('canvas'); cv.width = cv.height = 2240; cv.getContext('2d').drawImage(img, 0, 0, 2240, 2240); URL.revokeObjectURL(url); cv.toBlob(b => App.blob(`${st.sample}_circular_genome_map.png`, b)); };
      img.src = url;
    },
  });
  App.inputs.cmQ = App.debounce(el => { st.q = el.value; App.refresh(); }, 150);
  App.inputs.cmZoom = el => { st.zoom = Number(el.value); draw(); };
  App.inputs.cmRot = el => { st.rot = Number(el.value); draw(); };
})();
