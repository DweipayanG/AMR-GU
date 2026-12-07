/* Gene heatmaps: isolate × gene, gene co-occurrence, organism × gene prevalence, AMR gene × replicon contig co-location */
(function () {
  'use strict';
  const { esc, fmt, pct, icon } = App;
  const D = App.data, W = D.W;
  const valid = W.samples.filter(s => s.qc !== 'EMPTY');
  const st = { org: 'sp:Escherichia coli', db: 'ncbi', value: 'presence', topN: 60, minPrev: 0, gq: '', grp: '', rowOrder: 'tree', colOrder: 'group', bacMin: 80,
    ann: { purity: true, carb: true, esbl: true, mdr: true, species: true }, coN: 40, coMetric: 'jaccard', prevN: 40, prevMin: 3, colocQ: '', colocCell: '' };
  const DBL = Object.fromEntries(W.databases.map(d => [d.id, d]));
  const EXPLORER_DBS = ['ncbi', 'resfinder', 'plasmidfinder'];

  /* ---------- selection ---------- */
  const spCounts = App.sortedCounts(App.count(valid, 'sp'));
  const genCounts = App.sortedCounts(App.count(valid, 'gen')).filter(([g, n]) => g && n >= 2 && spCounts.filter(([s]) => s.startsWith(g + ' ')).length > 1);
  const ORGS = [['all', `All valid isolates (${valid.length})`], ...genCounts.map(([g, n]) => ['gen:' + g, `Genus · ${g} — all species (${n})`]), ...spCounts.map(([s, n]) => ['sp:' + s, `${s.replaceAll(',', ', ')} (${n})`])];
  const orgLabel = k => k === 'all' ? 'All valid isolates' : k.startsWith('gen:') ? `${k.slice(4)} (genus)` : k.slice(3);
  const pick = (k = st.org) => valid.filter(s => k === 'all' || (k.startsWith('gen:') ? s.gen === k.slice(4) : s.sp === k.slice(3)));
  App.heatmapGo = (org, db, tab = 'matrix') => { if (org) st.org = org.startsWith('sp:') || org.startsWith('gen:') || org === 'all' ? org : 'sp:' + org; if (db) st.db = db; App.go('heatmaps', tab); };

  const hexVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const SPHEX = () => App.dark() ? ['#2563eb', '#d97706', '#db2777', '#0891b2', '#16a34a'] : ['#2563eb', '#d97706', '#db2777', '#0891b2', '#15803d'];
  const topSp = spCounts.slice(0, 5).map(x => x[0]);

  /* ---------- gene statistics for a selection ---------- */
  function geneStats(rows, db) {
    const G = window.AMR_GENES[db]; const n = G.genes.length;
    const cnt = new Int32Array(n), idSum = new Float64Array(n), multi = new Int32Array(n);
    rows.forEach(s => { App.geneRow(db, s.s).forEach((h, gi) => { if (db === 'bacmet2' && h.id < st.bacMin) return; cnt[gi]++; idSum[gi] += h.id; if (h.n > 1) multi[gi]++; }); });
    return G.genes.map((g, gi) => ({ gi, name: g[0], group: g[1], product: g[2], res: g[3], n: cnt[gi], id: cnt[gi] ? idSum[gi] / cnt[gi] : 0, multi: multi[gi] })).filter(g => g.n > 0);
  }
  function selectGenes(rows, db, topN) {
    const q = st.gq.trim().toLowerCase();
    let genes = geneStats(rows, db).filter(g => (!st.grp || g.group === st.grp) && 100 * g.n / Math.max(1, rows.length) >= st.minPrev && (!q || (g.name + ' ' + g.product + ' ' + g.group).toLowerCase().includes(q)));
    genes.sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
    return topN ? genes.slice(0, topN) : genes;
  }
  const has = (db, s, gi) => { const h = App.geneRow(db, s).get(gi); return !!h && !(db === 'bacmet2' && h.id < st.bacMin); };

  /* ---------- shared controls ---------- */
  function controls(tab) {
    const G = window.AMR_GENES[st.db];
    const groups = G ? App.sortedCounts(App.count(G.genes, g => g[1])).map(([g, n]) => [g, `${g} (${n})`]) : [];
    const orgSel = App.select('hmOrg', ORGS, st.org, 'Organism (genome consensus)', 'wide');
    const dbSel = tab === 'coloc' ? '' : App.select('hmDb', W.databases.map(d => [d.id, `${d.id} — ${d.category}`]), st.db, 'Database');
    const grpSel = tab === 'coloc' ? '' : App.select('hmGrp', [['', 'All gene groups'], ...groups], st.grp, 'Gene group / class');
    const geneQ = tab === 'coloc' ? App.search('colocQ', st.colocQ, 'Gene or replicon', 'Search') : App.search('hmGq', st.gq, 'Gene, product or class', 'Gene filter', '');
    let extra = '';
    if (tab === 'matrix') extra = `
      ${App.select('hmValue', [['presence', 'Presence / absence'], ['identity', '% identity'], ['coverage', '% coverage'], ['copies', 'Copies (hits per gene)']], st.value, 'Cell value')}
      ${App.select('hmTop', [[30, 'Top 30 genes'], [60, 'Top 60 genes'], [120, 'Top 120 genes'], [250, 'Top 250 genes'], [0, 'All genes']], st.topN, 'Columns')}
      ${App.select('hmMin', [[0, 'Any prevalence'], [5, '≥ 5% of isolates'], [10, '≥ 10%'], [25, '≥ 25%'], [50, '≥ 50%']], st.minPrev, 'Minimum prevalence')}
      ${App.select('hmRow', [['tree', 'Phylogeny'], ['cluster', 'Clustered (Jaccard)'], ['st', 'Sequence type'], ['id', 'Isolate ID']], st.rowOrder, 'Row order')}
      ${App.select('hmCol', [['group', 'By gene group'], ['cluster', 'Clustered (Jaccard)'], ['prev', 'By prevalence']], st.colOrder, 'Column order')}
      ${st.db === 'bacmet2' ? App.select('hmBac', [[20, '≥ 20% aa identity (all hits)'], [50, '≥ 50% aa identity'], [80, '≥ 80% aa identity']], st.bacMin, 'BacMet2 threshold') : ''}`;
    if (tab === 'cooccur') extra = `${App.select('coN', [[20, 'Top 20 genes'], [40, 'Top 40 genes'], [70, 'Top 70 genes'], [120, 'Top 120 genes']], st.coN, 'Genes')}${App.select('coMetric', [['jaccard', 'Jaccard similarity'], ['count', 'Co-occurrence count'], ['cond', 'P(column | row)']], st.coMetric, 'Metric')}`;
    if (tab === 'organisms') extra = `${App.select('prevN', [[25, 'Top 25 genes'], [40, 'Top 40 genes'], [70, 'Top 70 genes']], st.prevN, 'Genes')}${App.select('prevMin', [[2, '≥ 2 isolates'], [3, '≥ 3 isolates'], [5, '≥ 5 isolates'], [10, '≥ 10 isolates']], st.prevMin, 'Organisms with')}`;
    const ann = tab === 'matrix' ? `<div class="ctl-row" style="margin-top:12px">${[['purity', 'Purity'], ['carb', 'Carbapenemase'], ['esbl', 'ESBL'], ['mdr', 'Lab MDR'], ['species', 'Species']].map(([k, l]) => `<label class="toggle-chip"><input type="checkbox" data-change="hmAnn" data-v="${k}" ${st.ann[k] ? 'checked' : ''}>${l}</label>`).join('')}<span style="flex:1"></span>
      <button type="button" class="btn btn-sm" data-act="hmPng">${icon('downloads')}PNG</button><button type="button" class="btn btn-sm" data-act="hmCsv">${icon('csv')}Matrix CSV</button></div>` : '';
    return `<section class="card" style="padding:14px 16px"><div class="ctl-grid">${tab === 'organisms' ? '' : orgSel}${dbSel}${grpSel}${extra}${geneQ ? `<div class="wide">${geneQ}</div>` : ''}</div>${ann}</section>`;
  }
  const loading = () => `<div class="card loading"><div class="spinner"></div><div>Loading the ${esc(st.db)} gene matrix…</div></div>`;

  /* ---------- isolate × gene ---------- */
  let hmCtl = null, lastMatrix = null;
  function matrixView() {
    if (!App.genesReady(st.db)) return controls('matrix') + loading();
    const rows = pick(), genes = selectGenes(rows, st.db, Number(st.topN));
    const db = DBL[st.db];
    const summary = App.table({
      id: 'hmGenes', pageSize: 12, noun: 'genes', rows: () => genes,
      rowAct: g => EXPLORER_DBS.includes(st.db) ? `class="clickable" data-act="hmGene" data-v="${esc(g.name)}"` : '',
      columns: [
        { k: 'name', label: 'Gene', render: g => `<span class="mono" style="font-weight:600">${esc(g.name)}</span>` },
        { k: 'group', label: 'Group / class' },
        { k: 'product', label: 'Product / annotation', cls: 'wrap', render: g => `<span style="font-size:12px">${esc(g.product || g.res || '—')}</span>` },
        { k: 'n', label: 'Carriers', num: true, render: g => `<b>${g.n}</b> <span class="faint">${pct(g.n, rows.length, 0)}</span>` },
        { k: 'id', label: 'Mean % id', num: true, render: g => fmt(g.id, 1) },
        { k: 'multi', label: 'Multi-copy', num: true },
      ],
    });
    return `${controls('matrix')}
      <section class="card">
        <div class="card-head"><div><h2>${esc(orgLabel(st.org))} × ${esc(st.db)} genes</h2><p>${esc(db.desc)}. Rows are isolates, columns genes; hover any cell for identity, coverage and copy number, click a cell or row label for the isolate profile.</p></div></div>
        <div class="stat-line" id="hmStats"><span><b>${rows.length}</b> isolates</span><span><b>${genes.length}</b> genes shown</span></div>
        <div id="hmHost"></div>
        <div class="hm-legend" id="hmLegend"></div>
      </section>
      ${App.card('Genes in this heatmap', `Prevalence within the ${rows.length} selected isolates.${EXPLORER_DBS.includes(st.db) ? ' Select a gene to list its carriers in the isolate explorer.' : ''}`, summary, `<a class="btn btn-sm" href="assets/downloads/genomics/abricate/${esc(st.db)}_summary_cov.tsv" download>${icon('file')}Full ${esc(st.db)} matrix</a>`)}`;
  }
  function drawMatrix() {
    const host = App.$('hmHost'); if (!host || !App.genesReady(st.db)) return;
    let rows = pick(); const genes0 = selectGenes(rows, st.db, Number(st.topN));
    let genes = genes0.slice();
    const db = st.db;
    // column order
    let colDendro = null;
    if (st.colOrder === 'cluster' && genes.length > 2 && genes.length <= 400) {
      const vec = genes.map(g => rows.map(s => has(db, s.s, g.gi) ? 1 : 0));
      const hc = App.hclust(genes.length, (i, j) => App.jaccard(vec[i], vec[j]));
      genes = hc.order.map(i => genes0[i]); colDendro = remap(hc);
    } else if (st.colOrder === 'group') {
      const gTot = new Map(); genes.forEach(g => gTot.set(g.group, (gTot.get(g.group) || 0) + g.n));
      genes.sort((a, b) => (gTot.get(b.group) - gTot.get(a.group)) || a.group.localeCompare(b.group) || b.n - a.n);
    }
    // row order
    let rowDendro = null, note = '';
    if (st.rowOrder === 'tree') {
      const sps = App.uniq(rows.map(s => s.sp));
      let key = sps.length === 1 && App.SPECIES_TREE[sps[0]] ? App.SPECIES_TREE[sps[0]] : 'core24_ml';
      if (st.org.startsWith('gen:Klebsiella')) key = 'sp_klebsiella';
      let dd = App.newick.dendro(App.treeRoot(key), rows.map(s => s.s));
      if ((!dd || dd.n < rows.length * 0.6) && key !== 'core24_ml') { key = 'core24_ml'; dd = App.newick.dendro(App.treeRoot(key), rows.map(s => s.s)); }
      if (dd) {
        const inTree = new Set(dd.order); const byId = new Map(rows.map(s => [s.s, s]));
        rows = [...dd.order.map(id => byId.get(id)), ...rows.filter(s => !inTree.has(s.s))];
        rowDendro = dd; const t = D.PH.trees.find(x => x.key === key);
        note = `Rows follow the ${t ? t.label : key}${rows.length > dd.n ? ` (${rows.length - dd.n} isolates not in that tree are listed last)` : ''}.`;
      }
    } else if (st.rowOrder === 'cluster' && rows.length > 2 && genes.length) {
      const vec = rows.map(s => genes.map(g => has(db, s.s, g.gi) ? 1 : 0));
      const hc = App.hclust(rows.length, (i, j) => App.jaccard(vec[i], vec[j]));
      const r0 = rows; rows = hc.order.map(i => r0[i]); rowDendro = remap(hc); note = 'Rows clustered by gene presence (Jaccard distance, average linkage).';
    } else if (st.rowOrder === 'st') {
      rows = rows.slice().sort((a, b) => String(a.psch || a.sch).localeCompare(String(b.psch || b.sch)) || (Number(a.pst || a.st) || 1e9) - (Number(b.pst || b.st) || 1e9) || a.s.localeCompare(b.s, undefined, { numeric: true }));
    } else rows = rows.slice().sort((a, b) => a.s.localeCompare(b.s, undefined, { numeric: true }));
    const nr = rows.length, nc = genes.length, M = new Float32Array(nr * nc).fill(NaN);
    const lo = db === 'bacmet2' ? st.bacMin : 80;
    rows.forEach((s, r) => { const row = App.geneRow(db, s.s); genes.forEach((g, c) => { const h = row.get(g.gi); if (!h || (db === 'bacmet2' && h.id < st.bacMin)) return; M[r * nc + c] = st.value === 'presence' ? 1 : st.value === 'identity' ? (h.id - lo) / (100 - lo) : st.value === 'coverage' ? (h.cov - 80) / 20 : Math.min(h.n, 4) / 4; }); });
    const ramp = App.ramp('blue'), solid = hexVar('--primary');
    const PH = App.PURITY, pur = k => (PH[k] ? PH[k].hex[App.dark() ? 1 : 0] : null);
    const ann = [];
    if (st.ann.purity) ann.push({ label: 'Purity', colors: rows.map(s => pur(s.pur)) });
    if (st.ann.carb) ann.push({ label: 'Carbapenemase', colors: rows.map(s => s.carb.length ? (App.dark() ? '#f87171' : '#b91c1c') : null) });
    if (st.ann.esbl) ann.push({ label: 'ESBL', colors: rows.map(s => s.esbl.length ? '#d97706' : null) });
    if (st.ann.mdr) ann.push({ label: 'Lab MDR', colors: rows.map(s => { const k = App.mdr(D.pg.get(s.s)); return k === 'mdr' ? '#db2777' : k === 'unresolved' ? (App.dark() ? '#64748b' : '#94a3b8') : null; }) });
    const multiSp = App.uniq(rows.map(s => s.sp)).length > 1;
    if (st.ann.species && multiSp) { const H = SPHEX(); ann.push({ label: 'Species', colors: rows.map(s => { const i = topSp.indexOf(s.sp); return i >= 0 ? H[i] : (App.dark() ? '#475569' : '#cbd5e1'); }) }); }
    const stOf = s => { const sc = s.psch && s.psch !== '-' ? s.psch : s.sch; const t = s.pst && s.pst !== '-' ? s.pst : s.st; return t && t !== '-' ? `ST${t}` : ''; };
    const rowTip = r => { const s = rows[r]; const m = D.map.get(s.s) || {}; return `<b class="mono">${esc(s.s)}</b> · <i>${esc(s.sp)}</i><br>${esc((s.psch && s.psch !== '-' ? s.psch : s.sch) || '')} ${esc(stOf(s))} · ${esc((App.PURITY[s.pur] || {}).label || s.pur)}${m.lab ? `<br>Lab: <i>${esc(m.lab)}</i>` : ''}<br>${s.carb.length ? 'Carbapenemase: ' + esc(s.carb.join(', ')) : 'No acquired carbapenemase'}`; };
    lastMatrix = { rows, genes, M };
    hmCtl = App.heatmap(host, {
      rows: rows.map(s => ({ key: s.s, label: st.rowOrder === 'st' ? `${s.s} ${stOf(s)}` : s.s })), cols: genes.map(g => ({ key: g.name, label: g.name, group: st.colOrder === 'group' ? g.group : '' })),
      M, color: v => st.value === 'presence' ? solid : ramp(0.15 + 0.85 * v), rowAnn: ann, rowDendro, colDendro, groupGap: st.colOrder === 'group',
      tip: (r, c) => { const s = rows[r], g = genes[c], h = App.geneRow(db, s.s).get(g.gi); return `<b class="mono">${esc(g.name)}</b> <span class="t-sub">${esc(g.group)}</span><br><b class="mono">${esc(s.s)}</b> · <i>${esc(s.sp)}</i> ${esc(stOf(s))}<br>${h && !(db === 'bacmet2' && h.id < st.bacMin) ? `Present · ${fmt(h.id, 2)}% identity · ${fmt(h.cov, 2)}% coverage${h.n > 1 ? ` · ${h.n} copies` : ''}` : 'Not detected'}${g.product ? `<div class="t-sub">${esc(g.product.slice(0, 140))}</div>` : ''}`; },
      rowTip, colTip: c => { const g = genes[c]; return `<b class="mono">${esc(g.name)}</b><br>${esc(g.group)}<br>${g.n} of ${nr} isolates (${pct(g.n, nr, 0)})${g.product ? `<div class="t-sub">${esc(g.product.slice(0, 160))}</div>` : ''}`; },
      onCell: r => App.profile.open(rows[r].s, 'resistome'), onRow: r => App.profile.open(rows[r].s),
    });
    App.patch('hmStats', `<span><b>${nr}</b> isolates</span><span><b>${nc}</b> of ${geneStats(pick(), db).length} detected genes shown</span><span>${esc(note)}</span>`);
    const leg = st.value === 'presence' ? `<span><i style="background:${solid}"></i>Detected</span>` : `<span>${st.value === 'copies' ? '1 copy' : st.value === 'coverage' ? '80%' : lo + '%'} <span class="ramp" style="background:${App.rampCss('blue')}"></span> ${st.value === 'copies' ? '4+ copies' : '100%'}</span>`;
    const annLeg = [st.ann.purity && `<span>Purity: ${['PURE', 'TRACE_MIXED', 'POLYMICROBIAL_MIXED'].map(k => `<i style="background:${pur(k)}"></i>${esc(App.PURITY[k].label)}`).join(' ')}</span>`, st.ann.carb && `<span><i style="background:${App.dark() ? '#f87171' : '#b91c1c'}"></i>Carbapenemase</span>`, st.ann.esbl && '<span><i style="background:#d97706"></i>ESBL</span>', st.ann.mdr && `<span><i style="background:#db2777"></i>Lab MDR · <i style="background:${App.dark() ? '#64748b' : '#94a3b8'}"></i>unresolved</span>`, st.ann.species && multiSp && `<span>Species: ${topSp.map((s, i) => `<i style="background:${SPHEX()[i]}"></i><em>${esc(s)}</em>`).join(' ')} <i style="background:${App.dark() ? '#475569' : '#cbd5e1'}"></i>other</span>`].filter(Boolean).join('');
    App.patch('hmLegend', `${leg}<span><i style="background:${App.dark() ? '#1b2537' : '#f1f5f9'};box-shadow:inset 0 0 0 1px var(--border-strong)"></i>Not detected</span>${annLeg}`);
  }
  /* hclust over a list → dendrogram whose leaf ids are positions in hc.order */
  function remap(hc) {
    const pos = new Map(hc.order.map((leaf, i) => [leaf, i]));
    const m = id => id < hc.n ? pos.get(id) : id;
    return { n: hc.n, order: hc.order, nodes: hc.nodes.map(v => ({ id: v.id, left: m(v.left), right: m(v.right), height: v.height })), root: hc.root };
  }

  /* ---------- gene co-occurrence ---------- */
  let coCtl = null, coData = null;
  function cooccurView() {
    if (!App.genesReady(st.db)) return controls('cooccur') + loading();
    return `${controls('cooccur')}
      <section class="card"><div class="card-head"><div><h2>Gene co-occurrence · ${esc(orgLabel(st.org))} · ${esc(st.db)}</h2><p>Which genes travel together? Genes are clustered by how often they are carried by the same isolates — tight blocks usually indicate a shared plasmid, integron or chromosomal island.</p></div><div class="actions"><button type="button" class="btn btn-sm" data-act="coPng">${icon('downloads')}PNG</button></div></div>
        <div class="stat-line" id="coStats"></div><div id="coHost"></div><div class="hm-legend"><span>0 <span class="ramp" style="background:${App.rampCss('teal')}"></span> ${st.coMetric === 'count' ? 'max count' : '1'}</span><span>Diagonal = the gene itself</span></div></section>
      <section class="card"><div class="card-head"><div><h2>Strongest gene pairs</h2><p>Pairs carried together by at least three isolates, ranked by Jaccard similarity.</p></div></div><div id="coPairs"></div></section>`;
  }
  function drawCooccur() {
    const host = App.$('coHost'); if (!host || !App.genesReady(st.db)) return;
    const rows = pick(), db = st.db; let genes = selectGenes(rows, db, Number(st.coN));
    const vec = genes.map(g => rows.map(s => has(db, s.s, g.gi) ? 1 : 0));
    const n = genes.length; const inter = (a, b) => { let k = 0; for (let i = 0; i < a.length; i++) if (a[i] && b[i]) k++; return k; };
    let dd = null, order = genes.map((_, i) => i);
    if (n > 2) { const hc = App.hclust(n, (i, j) => App.jaccard(vec[i], vec[j])); order = hc.order; dd = remap(hc); }
    const G = order.map(i => genes[i]), V = order.map(i => vec[i]);
    const nn = V.map(v => v.reduce((a, b) => a + b, 0));
    const K = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => i === j ? nn[i] : inter(V[i], V[j])));
    const maxK = Math.max(1, ...K.flatMap((r, i) => r.filter((_, j) => j !== i)));
    const M = new Float32Array(n * n);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const k = K[i][j], u = nn[i] + nn[j] - k;
      const v = st.coMetric === 'count' ? (i === j ? 1 : k / maxK) : st.coMetric === 'cond' ? (nn[i] ? k / nn[i] : 0) : (u ? k / u : 0);
      M[i * n + j] = v > 0 ? v : NaN;
    }
    const ramp = App.ramp('teal');
    coCtl = App.heatmap(host, {
      rows: G.map(g => ({ key: g.name, label: g.name })), cols: G.map(g => ({ key: g.name, label: g.name })), M, square: true, groupGap: false,
      color: v => ramp(0.12 + 0.88 * v), rowDendro: dd, colDendro: dd,
      tip: (i, j) => { const k = K[i][j], u = nn[i] + nn[j] - k; return i === j ? `<b class="mono">${esc(G[i].name)}</b><br>${nn[i]} isolates · ${esc(G[i].group)}` : `<b class="mono">${esc(G[i].name)}</b> + <b class="mono">${esc(G[j].name)}</b><br>Together in <b>${k}</b> isolates<br>${esc(G[i].name)}: ${nn[i]} · ${esc(G[j].name)}: ${nn[j]}<br>Jaccard ${u ? (k / u).toFixed(2) : '0'} · P(${esc(G[j].name)} | ${esc(G[i].name)}) ${nn[i] ? (k / nn[i]).toFixed(2) : '0'}`; },
    });
    App.patch('coStats', `<span><b>${rows.length}</b> isolates</span><span><b>${n}</b> most prevalent genes</span>`);
    const pairs = []; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const k = K[i][j]; if (k >= 3) pairs.push({ a: G[i].name, b: G[j].name, k, na: nn[i], nb: nn[j], jac: k / (nn[i] + nn[j] - k) }); }
    pairs.sort((x, y) => y.jac - x.jac || y.k - x.k);
    coData = pairs;
    App.patch('coPairs', App.table({ id: 'coTbl', pageSize: 10, noun: 'gene pairs', rows: () => coData, initial: { sort: 'jac', dir: -1 },
      columns: [{ k: 'a', label: 'Gene A', render: p => `<span class="mono">${esc(p.a)}</span>` }, { k: 'b', label: 'Gene B', render: p => `<span class="mono">${esc(p.b)}</span>` }, { k: 'k', label: 'Together', num: true }, { k: 'na', label: 'A total', num: true }, { k: 'nb', label: 'B total', num: true }, { k: 'jac', label: 'Jaccard', num: true, render: p => p.jac.toFixed(2) }] }));
  }

  /* ---------- organism × gene prevalence ---------- */
  function organismsView() {
    if (!App.genesReady(st.db)) return controls('organisms') + loading();
    const sps = spCounts.filter(([, n]) => n >= Number(st.prevMin)).map(([s]) => s);
    const rowsBySp = sps.map(sp => ({ sp, rows: valid.filter(s => s.sp === sp) }));
    const all = rowsBySp.flatMap(x => x.rows);
    const genes = selectGenes(all, st.db, Number(st.prevN));
    const P = rowsBySp.map(x => genes.map(g => x.rows.filter(s => has(st.db, s.s, g.gi)).length));
    const ramp = App.ramp('blue');
    const head = `<tr><th style="min-width:200px">Organism (n)</th>${genes.map(g => `<th class="v" data-tip="${esc(`<b class='mono'>${esc(g.name)}</b><br>${esc(g.group)}<br>${esc((g.product || '').slice(0, 140))}`)}"><span class="mono">${esc(g.name.length > 26 ? g.name.slice(0, 25) + '…' : g.name)}</span></th>`).join('')}</tr>`;
    const body = rowsBySp.map((x, i) => `<tr><th scope="row" style="background:var(--surface-2);position:sticky;left:0;z-index:1"><i>${esc(x.sp)}</i> <span class="faint">(${x.rows.length})</span></th>${genes.map((g, j) => { const k = P[i][j], f = k / x.rows.length; return k ? `<td class="h" style="background:${ramp(0.1 + 0.9 * f)};color:${f > 0.55 ? '#fff' : 'var(--text)'};cursor:pointer" data-act="prevCell" data-v="${esc(x.sp)}" data-tip="${esc(`<i>${esc(x.sp)}</i> · <b class='mono'>${esc(g.name)}</b><br>${k} of ${x.rows.length} isolates (${Math.round(100 * f)}%)`)}">${Math.round(100 * f)}</td>` : '<td class="h zero">·</td>'; }).join('')}</tr>`).join('');
    return `${controls('organisms')}${App.card(`Gene prevalence by organism · ${esc(st.db)}`, `Percent of each organism’s isolates carrying the gene (organisms with ≥ ${st.prevMin} isolates; ${genes.length} most frequent genes). Select a row cell to open that organism’s isolate heatmap.`,
      `<div class="table-wrap" style="max-height:640px"><table class="tbl compact heat pg-table">${head}${body}</table></div><div class="hm-legend"><span>0% <span class="ramp" style="background:${App.rampCss('blue')}"></span> 100%</span></div>`)}`;
  }

  /* ---------- replicon co-location ---------- */
  function colocView() {
    const C = window.AMR_COLOC || { pairs: [], events: [] };
    const sel = new Set(pick().map(s => s.s));
    const q = st.colocQ.trim().toLowerCase();
    const pairs = C.pairs.map(([g, r, ss]) => [g, r, ss.filter(s => sel.has(s))]).filter(p => p[2].length && (!q || (p[0] + ' ' + p[1]).toLowerCase().includes(q)));
    const gTot = new Map(), rTot = new Map();
    pairs.forEach(([g, r, ss]) => { gTot.set(g, new Set([...(gTot.get(g) || []), ...ss])); rTot.set(r, new Set([...(rTot.get(r) || []), ...ss])); });
    const priority = g => { const w = (App.ncbiMeta.get(g) || {}).product || ''; return /carbapenem-hydrolyzing|metallo/i.test(w) ? 0 : /extended-spectrum class A/i.test(w) ? 1 : /^(rmt|arm)/.test(g) ? 2 : 3; };
    const genes = [...gTot.entries()].sort((a, b) => priority(a[0]) - priority(b[0]) || b[1].size - a[1].size).slice(0, 35).map(x => x[0]);
    const reps = [...rTot.entries()].sort((a, b) => b[1].size - a[1].size).slice(0, 18).map(x => x[0]);
    const cell = new Map(pairs.map(([g, r, ss]) => [g + '|' + r, ss]));
    const max = Math.max(1, ...pairs.map(p => p[2].length)), ramp = App.ramp('red');
    const head = `<tr><th>AMR gene ↓ · replicon →</th>${reps.map(r => `<th class="v"><span class="mono">${esc(r.length > 28 ? r.slice(0, 27) + '…' : r)}</span></th>`).join('')}</tr>`;
    const body = genes.map(g => `<tr><th scope="row" class="mono" style="background:var(--surface-2);position:sticky;left:0;z-index:1;font-weight:600">${esc(g)}</th>${reps.map(r => { const ss = cell.get(g + '|' + r) || []; const k = ss.length; return k ? `<td class="h" style="background:${ramp(0.15 + 0.85 * k / max)};color:${k / max > 0.55 ? '#fff' : 'var(--text)'};cursor:pointer" data-act="colocCell" data-v="${esc(g + '|' + r)}" data-tip="${esc(`<b class='mono'>${esc(g)}</b> on the same contig as <b class='mono'>${esc(r)}</b><br>${k} isolates: ${esc(ss.slice(0, 12).join(', '))}${k > 12 ? '…' : ''}`)}">${k}</td>` : '<td class="h zero">·</td>'; }).join('')}</tr>`).join('');
    const ev = C.events.filter(e => sel.has(e[0]) && (!st.colocCell || (e[2].includes(st.colocCell.split('|')[0]) && e[3].includes(st.colocCell.split('|')[1]))) && (!q || (e[2].join(' ') + ' ' + e[3].join(' ')).toLowerCase().includes(q)));
    const tbl = App.table({ id: 'colocTbl', pageSize: 12, noun: 'contigs', rows: () => ev, rowAct: e => `class="clickable" data-act="iso" data-id="${esc(e[0])}"`,
      columns: [{ k: 's', label: 'Isolate', sort: e => e[0], render: e => `<span class="mono" style="font-weight:650;color:var(--link)">${esc(e[0])}</span>` }, { k: 'sp', label: 'Species', sort: e => App.species(e[0]), render: e => App.sp(App.species(e[0])) }, { k: 'ctg', label: 'Contig', sort: e => Number(e[1]), render: e => `<span class="mono">${esc(e[1])}</span>` }, { k: 'amr', label: 'AMR genes on contig', sortable: false, render: e => App.geneTags(e[2], 'danger', 8) }, { k: 'rep', label: 'Replicons on contig', sortable: false, render: e => App.geneTags(e[3], 'blue') }] });
    return `${controls('coloc')}${App.card('AMR gene × plasmid replicon on the same contig', `For ${esc(orgLabel(st.org))}: number of isolates in which the AMR gene and the replicon were assembled on one contig — direct evidence that the gene is plasmid-borne. Carbapenemase, ESBL and 16S rMTase genes are listed first.`,
      pairs.length ? `<div class="table-wrap" style="max-height:620px"><table class="tbl compact heat pg-table">${head}${body}</table></div>` : '<p class="empty">No AMR gene shares a contig with a replicon in this selection.</p>')}
      ${App.card(st.colocCell ? `Contigs carrying ${esc(st.colocCell.replace('|', ' + '))}` : 'Co-location events', 'Each row is one contig that carries both an NCBI AMR gene and a PlasmidFinder replicon.', `${st.colocCell ? `<div class="chips" style="margin-bottom:12px"><span class="filter-chip">${esc(st.colocCell.replace('|', ' + '))}<button type="button" data-act="colocClear" aria-label="Clear">×</button></span></div>` : ''}${tbl}`)}
      ${App.note('Short-read assemblies often break plasmids into several contigs, so absence of co-location does not mean the gene is chromosomal. Co-location on one contig is strong positive evidence; confirm plasmid structure with long reads where it matters.')}`;
  }

  App.view('heatmaps', {
    title: 'Gene heatmaps', icon: 'heatmap', heading: 'Gene heatmaps',
    desc: 'Pick an organism and any of the 12 ABRicate databases to see every isolate’s gene content as a clustered or phylogeny-ordered heatmap, explore gene co-occurrence, compare organisms and trace plasmid-borne genes.',
    tabs: { matrix: 'Isolate × gene', cooccur: 'Gene co-occurrence', organisms: 'Organism × gene', coloc: 'Replicon co-location' },
    meta: () => `${App.pill('12 databases', 'blue')}${App.pill(`${fmt(W.metadata.total_abricate_hits)} hits`)}`,
    onRoute: (tab, p) => { if (p.get('org')) st.org = p.get('org'); if (p.get('db')) st.db = p.get('db'); },
    render: tab => tab === 'cooccur' ? cooccurView() : tab === 'organisms' ? organismsView() : tab === 'coloc' ? colocView() : matrixView(),
    after: tab => {
      if (tab !== 'coloc' && !App.genesReady(st.db)) { App.loadGenes(st.db).then(() => { if (App.route.section === 'heatmaps') App.renderContent(); }).catch(e => App.toast(e.message)); return; }
      if (tab === 'matrix') drawMatrix(); else if (tab === 'cooccur') drawCooccur();
    },
  });
  App.hooks.theme.push(() => { if (App.route.section === 'heatmaps') App.renderContent(); });
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (App.route.section === 'heatmaps' && ['matrix', 'cooccur'].includes(App.route.tab)) App.route.tab === 'matrix' ? drawMatrix() : drawCooccur(); }, 250); });

  const upd = () => { App.resetPage('hmGenes'); App.resetPage('coTbl'); App.refresh(); };
  Object.assign(App.actions, {
    hmOrg: el => { st.org = el.value; st.colocCell = ''; upd(); },
    hmDb: el => { st.db = el.value; st.grp = ''; upd(); },
    hmGrp: el => { st.grp = el.value; upd(); },
    hmValue: el => { st.value = el.value; upd(); },
    hmTop: el => { st.topN = Number(el.value); upd(); },
    hmMin: el => { st.minPrev = Number(el.value); upd(); },
    hmRow: el => { st.rowOrder = el.value; upd(); },
    hmCol: el => { st.colOrder = el.value; upd(); },
    hmBac: el => { st.bacMin = Number(el.value); upd(); },
    hmAnn: el => { st.ann[el.dataset.v] = el.checked; drawMatrix(); },
    hmPng: () => hmCtl && hmCtl.png(`heatmap_${orgLabel(st.org).replace(/[^A-Za-z0-9]+/g, '_')}_${st.db}.png`),
    coPng: () => coCtl && coCtl.png(`cooccurrence_${orgLabel(st.org).replace(/[^A-Za-z0-9]+/g, '_')}_${st.db}.png`),
    hmCsv: () => { if (!lastMatrix) return; const { rows, genes } = lastMatrix; App.csv(`heatmap_${orgLabel(st.org).replace(/[^A-Za-z0-9]+/g, '_')}_${st.db}.csv`, ['sample', 'species', 'st', ...genes.map(g => g.name)], rows.map(s => { const row = App.geneRow(st.db, s.s); return [s.s, s.sp, s.pst || s.st, ...genes.map(g => { const h = row.get(g.gi); return h && !(st.db === 'bacmet2' && h.id < st.bacMin) ? (st.value === 'coverage' ? h.cov : st.value === 'copies' ? h.n : h.id) : ''; })]; })); },
    hmGene: el => App.go('explorer', 'all', { gene: el.dataset.v }),
    coN: el => { st.coN = Number(el.value); upd(); }, coMetric: el => { st.coMetric = el.value; upd(); },
    prevN: el => { st.prevN = Number(el.value); upd(); }, prevMin: el => { st.prevMin = Number(el.value); upd(); },
    prevCell: el => { st.org = 'sp:' + el.dataset.v; App.go('heatmaps', 'matrix'); },
    colocCell: el => { st.colocCell = el.dataset.v; App.resetPage('colocTbl'); App.refresh(); },
    colocClear: () => { st.colocCell = ''; App.refresh(); },
  });
  App.inputs.hmGq = App.debounce(el => { st.gq = el.value; upd(); }, 250);
  App.inputs.colocQ = App.debounce(el => { st.colocQ = el.value; App.resetPage('colocTbl'); App.refresh(); }, 200);
})();
