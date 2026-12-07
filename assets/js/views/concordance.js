/* Genotype ↔ phenotype concordance for exact-linked isolates */
(function () {
  'use strict';
  const { esc, fmt, pct, icon } = App;
  const D = App.data;
  const st = { scope: 'strict', grp: '', q: '', only: '', pair: '', kind: '', cell: '' };
  const SCOPES = {
    strict: ['ID-concordant pure assemblies', 'Exact link · QC OK · PURE · laboratory and genome agree at the shared rank (species agreement or compatible)'],
    pure: ['All pure assemblies', 'Exact link · QC OK · PURE, including different identifications'],
    all: ['All exact links', 'Every exact-linked record with a genome call, including mixed and fragmentary assemblies'],
  };
  const CAT_ORDER = ['Carbapenems', 'Extended-spectrum cephalosporins', 'Antipseudomonal penicillins with beta-lactamase inhibitors', 'Monobactams', 'Aminoglycosides', 'Fluoroquinolones', 'Tetracyclines', 'Methicillin surrogate', 'Macrolides', 'Lincosamides', 'Ansamycins', 'Oxazolidinones', 'Penicillins', 'Glycopeptides'];
  const SHORT = { 'Carbapenems': 'Carbapenem', 'Extended-spectrum cephalosporins': 'ESC', 'Antipseudomonal penicillins with beta-lactamase inhibitors': 'BL/BLI', 'Monobactams': 'Monobactam', 'Aminoglycosides': 'Aminoglycoside', 'Fluoroquinolones': 'Fluoroquinolone', 'Tetracyclines': 'Tetracycline', 'Methicillin surrogate': 'Methicillin', 'Macrolides': 'Macrolide', 'Lincosamides': 'Lincosamide', 'Ansamycins': 'Rifamycin', 'Oxazolidinones': 'Oxazolidinone', 'Penicillins': 'Penicillin', 'Glycopeptides': 'Glycopeptide' };

  const inScope = (scope) => D.PG.records.filter(r => {
    const m = D.map.get(r.s), w = D.wgs.get(r.s);
    if (!m || !w || w.qc === 'EMPTY') return false;
    if (scope === 'strict') return m.status === 'agree' || m.status === 'compatible';
    if (scope === 'pure') return m.qc === 'OK' && m.purity === 'PURE';
    return true;
  });

  App.pgConcordance = (scope = st.scope) => {
    const recs = inScope(scope);
    return App.PAIRS.map(pair => {
      const c = { GR: [], GN: [], GI: [], NR: [], NN: [], NI: [] };
      for (const r of recs) {
        const ph = r.cats[pair.cat]; if (!ph) continue;
        const g = pair.genes(D.wgs.get(r.s)).length > 0;
        c[(g ? 'G' : 'N') + ph].push(r.s);
      }
      const n = k => c[k].length;
      const det = n('GR') + n('GN') + n('NR') + n('NN');
      const ratio = (a, b) => b ? a / b : null;
      const agree = ratio(n('GR') + n('NN'), det);
      return {
        pair, c, det, total: det + n('GI') + n('NI'),
        sens: ratio(n('GR'), n('GR') + n('NR')), spec: ratio(n('NN'), n('NN') + n('GN')),
        ppv: ratio(n('GR'), n('GR') + n('GN')), npv: ratio(n('NN'), n('NN') + n('NR')),
        agree, agreeTxt: agree == null ? '—' : (100 * agree).toFixed(0) + '%',
      };
    });
  };
  const p = v => v == null ? '—' : (100 * v).toFixed(0) + '%';

  const scopeBar = () => `<div class="toolbar" style="justify-content:space-between;align-items:center">${App.seg('pgScope', Object.entries(SCOPES).map(([k, v]) => [k, v[0]]), st.scope, 'Comparison set')}<span class="muted" style="font-size:12.5px">${esc(SCOPES[st.scope][1])}</span></div>`;

  function markers() {
    const res = App.pgConcordance();
    const n = inScope(st.scope).length;
    const cards = res.map(r => {
      const cell = (k, cls, sub) => `<button type="button" class="cm-cell ${cls}" data-act="pgCell" data-v="${r.pair.key}|${k}" data-tip="${esc(`<b>${r.pair.label}</b><br>${k[0] === 'G' ? 'Marker present' : 'Marker absent'} · ${{ R: 'resistant', N: 'below R cutoff', I: 'indeterminate' }[k[1]]}<br>${r.c[k].length} isolates — select to review`)}">${r.c[k].length}<small>${sub}</small></button>`;
      return `<section class="card"><div class="card-head"><div><h2>${esc(r.pair.label)}</h2><p>Marker: ${esc(r.pair.marker)} · n = ${r.total} with a screened result</p></div><div class="ring-stat" style="gap:10px">${App.chart.ring(r.agree || 0, 1, 'var(--s2)')}<div><b>${r.agreeTxt}</b><span>agreement</span></div></div></div>
        <div class="cm">
          <div></div><div class="h">Resistant</div><div class="h">Below R cutoff</div><div class="h">Indeterminate</div>
          <div class="rh">Marker present</div>${cell('GR', 'agree', 'concordant')}${cell('GN', 'disagree', 'marker only')}${cell('GI', 'neutral', 'excluded')}
          <div class="rh">Marker absent</div>${cell('NR', 'disagree', 'phenotype only')}${cell('NN', 'agree', 'concordant')}${cell('NI', 'neutral', 'excluded')}
        </div>
        <div class="metric-row">
          <div data-tip="Resistant isolates that carry the marker"><span>Sensitivity</span><b>${p(r.sens)}</b><small>${r.c.GR.length}/${r.c.GR.length + r.c.NR.length}</small></div>
          <div data-tip="Non-resistant isolates without the marker"><span>Specificity</span><b>${p(r.spec)}</b><small>${r.c.NN.length}/${r.c.NN.length + r.c.GN.length}</small></div>
          <div data-tip="Marker carriers that test resistant"><span>PPV</span><b>${p(r.ppv)}</b><small>${r.c.GR.length}/${r.c.GR.length + r.c.GN.length}</small></div>
          <div data-tip="Marker-negative isolates that test below the R cutoff"><span>NPV</span><b>${p(r.npv)}</b><small>${r.c.NN.length}/${r.c.NN.length + r.c.NR.length}</small></div>
        </div></section>`;
    }).join('');
    return `${scopeBar()}
      <div class="kpis" style="grid-template-columns:repeat(4,minmax(0,1fr))">
        ${App.kpi({ label: 'Isolates in comparison', value: fmt(n), sub: `of ${D.PG.records.length} exact-linked lab records`, icon: 'link' })}
        ${res.slice(0, 3).map(r => App.kpi({ label: `${r.pair.short} ↔ ${SHORT[r.pair.cat] || r.pair.cat}`, value: r.agreeTxt, sub: `sens ${p(r.sens)} · spec ${p(r.spec)} · n=${r.det}`, icon: 'concordance' })).join('')}
      </div>
      <div class="grid g2">${cards}</div>
      ${App.note(`<p><b>How to read this.</b> Each isolate’s laboratory result for a drug class (retrospective CLSI M100-Ed36 resistant-only screen, applied with the <i>laboratory</i> organism group) is compared with presence of a genomic marker from ABRicate. Teal cells agree, amber cells disagree; indeterminate bounds are excluded from the metrics.</p>
        <p>This is an exploratory, gene-presence comparison. ABRicate does not detect chromosomal mutations, porin loss, efflux up-regulation or expression changes, so “phenotype only” resistance is expected (for example intrinsic or AmpC-mediated cephalosporin resistance, or aminoglycoside-modifying enzymes). The aminoglycoside marker is restricted to 16S rRNA methyltransferases. Results are not laboratory-certified.</p>`, 'warn')}`;
  }

  /* ---------- isolate matrix ---------- */
  const GENO = [
    ['carb', 'Carbapenemase', w => w.carb],
    ['esbl', 'ESBL', w => w.esbl],
    ['rmt', '16S rMTase', w => w.rmt],
    ['mec', 'mecA', w => w.mec],
    ['plas', 'Plasmid replicons', w => w.plas],
  ];
  const discordantRow = r => { const w = D.wgs.get(r.s); return App.PAIRS.some(pr => { const ph = r.cats[pr.cat]; if (!ph || ph === 'I') return false; const g = pr.genes(w).length > 0; return (g && ph === 'N') || (!g && ph === 'R'); }); };
  const matrixRows = () => {
    const q = st.q.trim().toLowerCase();
    return inScope(st.scope).filter(r => (!st.grp || r.grp === st.grp) && (!q || [r.s, (D.map.get(r.s) || {}).lab, App.species(r.s)].join(' ').toLowerCase().includes(q))
      && (!st.only || (st.only === 'mdr' ? App.mdr(r) === 'mdr' : discordantRow(r))));
  };
  function matrix() {
    const all = inScope(st.scope);
    const cats = CAT_ORDER.filter(c => all.some(r => r.cats[c]));
    const groups = App.sortedCounts(App.count(all, 'grp'));
    const cols = [
      { k: 's', label: 'Isolate', render: r => `<span class="mono" style="font-weight:650;color:var(--link)">${esc(r.s)}</span>` },
      { k: 'lab', label: 'Lab organism', sort: r => (D.map.get(r.s) || {}).lab, render: r => `<i style="font-size:12.5px">${esc((D.map.get(r.s) || {}).lab || r.org)}</i>` },
      { k: 'mdr', label: 'MDR screen', sort: r => App.mdr(r), render: r => { const k = App.mdr(r); return k ? App.pill(App.MDR[k][0].replace(' (lower bound)', ''), App.MDR[k][1]) : ''; } },
      ...cats.map((c, i) => ({ k: 'c:' + c, label: esc(SHORT[c] || c), thCls: 'v' + (i === 0 ? ' sep' : ''), cls: 'c' + (i === 0 ? ' sep' : ''), sort: r => ({ R: 0, I: 1, N: 2 }[r.cats[c]] ?? 3), render: r => App.astCell(r.cats[c]) })),
      ...GENO.map(([k, l, fn], i) => ({ k: 'g:' + k, label: esc(l), thCls: 'v' + (i === 0 ? ' sep' : ''), cls: 'c' + (i === 0 ? ' sep' : ''), num: false, sort: r => -(fn(D.wgs.get(r.s)) || []).length, render: r => { const g = fn(D.wgs.get(r.s)) || []; return `<span class="gdot ${g.length ? '' : 'off'}" data-tip="${esc(g.length ? `<b>${l}</b><br>${g.join(', ')}` : `No ${l}`)}"><i style="${g.length ? `background:${k === 'plas' ? 'var(--s6)' : 'var(--danger)'}` : ''}"></i></span>`; } })),
    ];
    const tbl = App.table({ id: 'pgTbl', columns: cols, rows: matrixRows, pageSize: 40, noun: 'linked isolates', tableCls: 'pg-table', compact: true, rowAct: r => `class="clickable" data-act="iso" data-id="${esc(r.s)}" data-tab="lab"` });
    return `${scopeBar()}
      ${App.card('Isolate × drug-class matrix', 'Laboratory category results (left) beside genomic determinants (right) for every linked isolate. R = resistant, S/I = below the resistant cutoff, ? = indeterminate, · = not screened. Select a row for the full AST record.',
        `<div class="toolbar">${App.search('pgQ', st.q, 'Isolate, lab organism or species', 'Search')}
          ${App.select('pgGrp', [['', 'All organism groups'], ...groups.map(([g, n]) => [g, `${D.PG.groups[g] || g} (${n})`])], st.grp, 'Lab organism group')}
          ${App.select('pgOnly', [['', 'All isolates'], ['disc', 'Has a geno–pheno disagreement'], ['mdr', 'MDR lower bound only']], st.only, 'Show')}</div>
         <div class="legend" style="margin:0 0 12px">${['R', 'N', 'I'].map(k => `<span>${App.astCell(k)} ${esc(App.INTERP[k])}</span>`).join('')}<span><span class="gdot"><i style="background:var(--danger)"></i></span>Resistance marker present</span><span><span class="gdot"><i style="background:var(--s6)"></i></span>Plasmid replicon present</span></div>
         ${tbl}`,
        `<button type="button" class="btn btn-sm" data-act="pgCsv">${icon('csv')}Matrix CSV</button><a class="btn btn-sm" href="assets/downloads/genotype_phenotype_linked_isolates.csv" download>${icon('csv')}All AST values</a>`)}`;
  }

  /* ---------- review list ---------- */
  const reviewRows = () => {
    const out = [];
    for (const r of inScope(st.scope)) {
      const w = D.wgs.get(r.s), m = D.map.get(r.s) || {};
      for (const pr of App.PAIRS) {
        const ph = r.cats[pr.cat]; if (!ph) continue;
        const genes = pr.genes(w); const g = genes.length > 0;
        const kind = g && ph === 'N' ? 'marker' : !g && ph === 'R' ? 'pheno' : g && ph === 'R' ? 'agreeR' : !g && ph === 'N' ? 'agreeS' : 'ind';
        if (st.cell) { const [pk, ck] = st.cell.split('|'); if (pk !== pr.key || ck !== (g ? 'G' : 'N') + ph) continue; }
        else { if (!(kind === 'marker' || kind === 'pheno')) continue; if (st.kind && st.kind !== kind) continue; }
        if (st.pair && st.pair !== pr.key) continue;
        const drugs = r.ast.filter(a => a[3] === pr.cat).map(a => `${D.drug[a[0]] || a[0]} ${a[1]}${a[2] ? ' (' + a[2].replace('N', 'S/I') + ')' : ''}`).join('; ');
        out.push({ s: r.s, lab: m.lab || r.org, sp: App.species(r.s), pair: pr, ph, genes, kind, drugs, src: r.src });
      }
    }
    return out;
  };
  const KIND = { marker: ['Marker without resistance', 'warning'], pheno: ['Resistance without marker', 'danger'], agreeR: ['Concordant (R)', 'success'], agreeS: ['Concordant (not R)', 'success'], ind: ['Indeterminate', ''] };
  function review() {
    const tbl = App.table({
      id: 'pgRev', pageSize: 20, noun: 'isolate × drug-class pairs', rows: reviewRows,
      rowAct: r => `class="clickable" data-act="iso" data-id="${esc(r.s)}" data-tab="lab"`,
      columns: [
        { k: 's', label: 'Isolate', render: r => `<span class="mono" style="font-weight:650;color:var(--link)">${esc(r.s)}</span>` },
        { k: 'lab', label: 'Lab organism', render: r => `<i>${esc(r.lab)}</i>` },
        { k: 'sp', label: 'Genome consensus', render: r => App.sp(r.sp) },
        { k: 'pair', label: 'Drug class', sort: r => r.pair.label, render: r => esc(r.pair.label) },
        { k: 'ph', label: 'Lab', center: true, render: r => App.astCell(r.ph) },
        { k: 'drugs', label: 'Contributing results', cls: 'wrap', render: r => `<span style="font-size:12px">${esc(r.drugs || '—')}</span>` },
        { k: 'genes', label: 'Genomic marker', sort: r => r.genes.length, render: r => r.genes.length ? App.geneTags(r.genes, 'danger', 3) : '<span class="faint">None</span>' },
        { k: 'kind', label: 'Finding', render: r => App.pill(KIND[r.kind][0], KIND[r.kind][1]) },
      ],
    });
    const cellLabel = st.cell ? (() => { const [pk, ck] = st.cell.split('|'); const pr = App.PAIRS.find(x => x.key === pk); return `${pr.label} · ${ck[0] === 'G' ? 'marker present' : 'marker absent'} · ${{ R: 'resistant', N: 'below R cutoff', I: 'indeterminate' }[ck[1]]}`; })() : '';
    return `${scopeBar()}${App.card('Disagreements to review', 'Isolate × drug-class pairs where genotype and phenotype disagree. Each may reflect a mechanism outside the marker set, an ID or sample mix-up, a mixed culture, or a testing artefact.',
      `<div class="toolbar">${App.select('pgPair', [['', 'All drug classes'], ...App.PAIRS.map(pr => [pr.key, pr.label])], st.pair, 'Drug class')}
        ${st.cell ? '' : App.select('pgKind', [['', 'Both directions'], ['marker', 'Marker without resistance'], ['pheno', 'Resistance without marker']], st.kind, 'Finding')}</div>
       ${st.cell ? `<div class="chips" style="margin-bottom:12px"><span class="filter-chip">${esc(cellLabel)}<button type="button" data-act="pgClearCell" aria-label="Clear cell filter">×</button></span></div>` : ''}${tbl}`,
      `<button type="button" class="btn btn-sm" data-act="pgRevCsv">${icon('csv')}CSV</button>`)}`;
  }

  /* ================= phenotype → mechanism views ================= */
  st.mech = st.mech || 'esc'; st.flowSel = null; st.mechGrp = ''; st.micField = '';
  const MECHDEF = () => App.MECH.find(m => m.key === st.mech);
  const PHENO_LABEL = { R: 'Resistant', N: 'Below R cutoff', I: 'Indeterminate' };
  const PHENO_COLOR = { Resistant: 'var(--danger)', 'Below R cutoff': 'var(--success)', Indeterminate: 'var(--s-other)' };
  /* colour follows the mechanism (fixed per class order), never its rank in the current filter */
  const mechColors = (names) => { const def = MECHDEF(); return new Map(names.map(n => [n, App.mechColor(def.key, n)])); };
  const mechRecords = () => {
    const def = MECHDEF();
    return inScope(st.scope).filter(r => r.cats[def.cat] && (!st.mechGrp || r.grp === st.mechGrp)).map(r => {
      const mc = App.mechOf(def.key, r.s);
      return { r, s: r.s, grp: r.grp, ph: r.cats[def.cat], mech: mc.primary, mc, lab: (D.map.get(r.s) || {}).lab || r.org };
    });
  };
  const mechOrder = recs => { const def = MECHDEF(); if (def.order) return def.order.filter(o => recs.some(x => x.mech === o)); const c = App.sortedCounts(App.count(recs, 'mech')).map(x => x[0]).filter(x => x !== 'None detected'); return [...c, ...(recs.some(x => x.mech === 'None detected') ? ['None detected'] : [])]; };
  const mechBar = () => `<div class="toolbar" style="justify-content:space-between;align-items:end">
      ${App.seg('mechKey', App.MECH.map(m => [m.key, m.label.replace(' (S. aureus)', '')]), st.mech, 'Drug class')}
      <div style="display:flex;gap:10px;align-items:end">${App.select('mechGrp', [['', 'All organism groups'], ...Object.entries(D.PG.groups).filter(([k]) => k !== 'other').map(([k, v]) => [k, v])], st.mechGrp, 'Lab organism group')}${App.select('pgScopeSel', Object.entries(SCOPES).map(([k, v]) => [k, v[0]]), st.scope, 'Comparison set')}</div></div>`;
  const explained = recs => {
    const R = recs.filter(x => x.ph === 'R'), N = recs.filter(x => x.ph === 'N');
    const counts = x => !['None detected', 'Chromosomal class C'].includes(x.mech);
    const rm = R.filter(counts).length, nm = N.filter(counts).length;
    return { R, N, rm, nm };
  };

  function flows() {
    const def = MECHDEF(), recs = mechRecords();
    const order = mechOrder(recs), colors = mechColors(order);
    const ex = explained(recs);
    // fold rare mechanism combos into "Other combination" (keep ≤ 6 categories)
    const keep = new Set(order.slice(0, 6)); const fold = n => keep.has(n) || n === 'None detected' ? n : 'Other combination';
    const sk = App.chart.sankey(recs, [
      { label: 'Lab organism group', get: x => D.PG.groups[x.grp] || x.grp, color: () => '#64748b' },
      { label: `Lab phenotype · ${def.label}`, get: x => PHENO_LABEL[x.ph], order: ['Resistant', 'Indeterminate', 'Below R cutoff'], color: n => PHENO_COLOR[n] },
      { label: 'Genomic mechanism (primary)', get: x => fold(x.mech), order: [...order.filter(o => keep.has(o) && o !== 'None detected'), 'Other combination', 'None detected'], color: n => colors.get(n) || 'var(--s-other)' },
    ], { id: 'mechFlow', act: 'mechLink', linkColor: 'target', h: Math.max(380, 26 * Math.max(6, order.length + 4)), aria: 'Phenotype to mechanism flows' });
    const sel = st.flowSel; const list = sel ? sel.recs : recs;
    const tbl = App.table({ id: 'flowTbl', pageSize: 12, noun: 'isolates', rows: () => list, rowAct: x => `class="clickable" data-act="iso" data-id="${esc(x.s)}" data-tab="lab"`,
      columns: [{ k: 's', label: 'Isolate', render: x => `<span class="mono" style="font-weight:650;color:var(--link)">${esc(x.s)}</span>` }, { k: 'lab', label: 'Lab organism', render: x => `<i>${esc(x.lab)}</i>` }, { k: 'ph', label: 'Lab', center: true, render: x => App.astCell(x.ph) },
        { k: 'drugs', label: 'Results', sortable: false, cls: 'wrap', render: x => `<span style="font-size:12px">${esc(x.r.ast.filter(a => a[3] === def.cat).map(a => `${D.drug[a[0]] || a[0]} ${a[1]}`).join('; '))}</span>` },
        { k: 'mech', label: 'Mechanism', render: x => `<span class="status"><i style="background:${colors.get(x.mech) || 'var(--s-other)'}"></i>${esc(x.mech)}</span>` }, { k: 'genes', label: 'Genes', sortable: false, render: x => x.mc.genes.length ? App.geneTags(x.mc.genes, 'danger', 5) : '<span class="faint">—</span>' }] });
    return `${mechBar()}
      <div class="kpis">
        ${App.kpi({ label: 'Isolates with a result', value: recs.length, sub: `${esc(SCOPES[st.scope][0])}`, icon: 'link' })}
        ${App.kpi({ label: 'Resistant · mechanism found', value: `${ex.rm} <small>/ ${ex.R.length}</small>`, sub: `${pct(ex.rm, ex.R.length, 0)} explained by an acquired gene`, icon: 'target' })}
        ${App.kpi({ label: 'Resistant · no gene found', value: `${ex.R.length - ex.rm}`, sub: 'No acquired gene — chromosomal or other mechanism?', icon: 'warn' })}
        ${App.kpi({ label: 'Not resistant · gene present', value: `${ex.nm} <small>/ ${ex.N.length}</small>`, sub: 'Genotype predicts R but lab says otherwise', icon: 'compare' })}
      </div>
      ${App.card(`Phenotype → mechanism flow · ${esc(def.label)}`, `${esc(def.note)} Ribbon width = isolates. Select a ribbon to list its isolates below.`, sk)}
      ${App.card(sel ? `${esc(sel.a)} → ${esc(sel.b)}` : 'All isolates in this flow', sel ? `${sel.recs.length} isolates on the selected ribbon.` : 'Select a ribbon above to narrow this list.', `${sel ? `<div class="chips" style="margin-bottom:12px"><span class="filter-chip">${esc(sel.a)} → ${esc(sel.b)}<button type="button" data-act="flowClear" aria-label="Clear">×</button></span></div>` : ''}${tbl}`)}`;
  }

  /* family of a single gene within a mechanism class (for column colouring) */
  const geneFamily = (key, gene) => {
    const w = { ncbi: [gene], carb: carbSet.has(gene) ? [gene] : [], esbl: [], rmt: rmtSet.has(gene) ? [gene] : [], mec: mecSet.has(gene) ? [gene] : [] };
    const f = App.MECH.find(m => m.key === key).classify(w); return f.families[0] || 'Other';
  };
  const carbSet = new Set(D.W.samples.flatMap(s => s.carb)), rmtSet = new Set(D.W.samples.flatMap(s => s.rmt)), mecSet = new Set(D.W.samples.flatMap(s => s.mec));
  function mechanisms() {
    const def = MECHDEF(), recs = mechRecords();
    const order = mechOrder(recs), colors = mechColors(order);
    const ex = explained(recs);
    const rank = { R: 0, I: 1, N: 2 };
    recs.sort((a, b) => rank[a.ph] - rank[b.ph] || order.indexOf(a.mech) - order.indexOf(b.mech) || a.s.localeCompare(b.s, undefined, { numeric: true }));
    const drugs = App.uniq(recs.flatMap(x => x.r.ast.filter(a => a[3] === def.cat).map(a => a[0].slice(0, 3)))).sort();
    const geneCount = new Map();
    recs.forEach(x => { const w = D.wgs.get(x.s); const gs = new Set([...(w.ncbi || []).filter(g => App.mechGenes(def.key, g)), ...(def.key === 'carb' ? w.carb : []), ...(def.key === 'ag' ? w.rmt : []), ...(def.key === 'mec' ? w.mec : [])]); gs.forEach(g => geneCount.set(g, (geneCount.get(g) || 0) + 1)); });
    const famOf = new Map([...geneCount.keys()].map(g => [g, geneFamily(def.key, g)]));
    const famOrder = [...(def.order || order), 'Other'];
    const genes = [...geneCount.keys()].sort((a, b) => famOrder.indexOf(famOf.get(a)) - famOrder.indexOf(famOf.get(b)) || geneCount.get(b) - geneCount.get(a)).slice(0, 40);
    const famColor = f => colors.get(f) || (App.dark() ? '#94a3b8' : '#64748b');
    const head = `<tr><th>Isolate</th><th>Lab organism</th>${drugs.map((d, i) => `<th class="v ${i === 0 ? 'sep' : ''}">${esc(D.drug[d + '_NM'] || (D.LAB.methods.flatMap(m => m.fields).find(f => f.id.startsWith(d)) || {}).name || d)}</th>`).join('')}<th class="v sep">${esc(SHORT[def.cat] || def.label)} (class)</th><th class="sep">Primary mechanism</th>${genes.map((g, i) => `<th class="v ${i === 0 ? 'sep' : ''}" data-tip="${esc(`<b class='mono'>${esc(g)}</b><br>${esc(famOf.get(g))}<br>${esc(((App.ncbiMeta.get(g) || {}).product || '').slice(0, 120))}<br>${geneCount.get(g)} isolates`)}"><span class="mono">${esc(g)}</span></th>`).join('')}</tr>`;
    const body = recs.map(x => {
      const w = D.wgs.get(x.s); const have = new Set([...(w.ncbi || []), ...w.carb, ...w.rmt, ...w.mec]);
      const cell = d => { const a = x.r.ast.find(z => z[0].startsWith(d) && z[3] === def.cat); return a ? `<span class="ast ${a[2] || 'X'}" data-tip="${esc(`${D.drug[a[0]] || a[0]}: <b>${esc(a[1])}</b>${x.r.m === 'disk' ? ' mm' : ' µg/mL'} · ${App.INTERP[a[2]] || 'not screened'}`)}">${a[2] === 'N' ? 'S/I' : a[2] === 'I' ? '?' : a[2] || '·'}</span>` : '<span class="ast X">·</span>'; };
      return `<tr class="clickable" data-act="iso" data-id="${esc(x.s)}" data-tab="lab"><td class="mono" style="font-weight:650;color:var(--link)">${esc(x.s)}</td><td class="nowrap"><i style="font-size:12px">${esc(x.lab)}</i></td>${drugs.map((d, i) => `<td class="c ${i === 0 ? 'sep' : ''}">${cell(d)}</td>`).join('')}<td class="c sep">${App.astCell(x.ph)}</td><td class="sep nowrap" style="font-size:12px"><span class="status"><i style="background:${colors.get(x.mech) || 'var(--s-other)'}"></i>${esc(x.mech)}</span></td>${genes.map((g, i) => `<td class="c ${i === 0 ? 'sep' : ''}">${have.has(g) ? `<span class="mech-sq" style="background:${famColor(famOf.get(g))}" data-tip="${esc(`<b class='mono'>${esc(g)}</b> · ${esc(famOf.get(g))}`)}"></span>` : ''}</td>`).join('')}</tr>`;
    }).join('');
    const segR = App.chart.segbar(order.map(o => ({ key: o, label: o, value: ex.R.filter(x => x.mech === o).length, color: colors.get(o), ink: '#fff' })), { legend: 'inline', unit: 'resistant isolates', aria: 'Mechanisms among resistant isolates' });
    const segN = App.chart.segbar(order.map(o => ({ key: o, label: o, value: ex.N.filter(x => x.mech === o).length, color: colors.get(o), ink: '#fff' })), { legend: 'inline', unit: 'non-resistant isolates', aria: 'Mechanisms among non-resistant isolates' });
    return `${mechBar()}
      <div class="grid g2">
        ${App.card(`Resistant to ${esc(def.label.toLowerCase())} (n = ${ex.R.length})`, `${pct(ex.rm, ex.R.length, 0)} carry an acquired gene that explains the phenotype (chromosomal class C enzymes are shown but not counted).`, ex.R.length ? segR : '<p class="empty">No resistant isolates.</p>')}
        ${App.card(`Below the resistant cutoff (n = ${ex.N.length})`, `${pct(ex.nm, ex.N.length, 0)} nevertheless carry an acquired mechanism gene.`, ex.N.length ? segN : '<p class="empty">No non-resistant isolates.</p>')}
      </div>
      ${App.card(`Mechanism heatmap · ${esc(def.label)}`, `Rows are linked isolates sorted by phenotype then mechanism. Left: each antimicrobial’s screen result. Right: every ${esc(def.label.toLowerCase())}-associated gene (NCBI class), coloured by mechanism family. ${esc(def.note)}`,
        `<div class="table-wrap" style="max-height:720px"><table class="tbl compact pg-table">${head}${body || `<tr><td colspan="${4 + drugs.length + genes.length}" class="empty">No linked isolates with this category.</td></tr>`}</table></div>
         <div class="legend" style="margin-top:12px">${['R', 'N', 'I'].map(k => `<span>${App.astCell(k)} ${esc(App.INTERP[k])}</span>`).join('')}${order.filter(o => o !== 'None detected').map(o => `<span><i style="background:${colors.get(o)}"></i>${esc(o)}</span>`).join('')}</div>`,
        `<button type="button" class="btn btn-sm" data-act="mechCsv">${icon('csv')}CSV</button>`)}`;
  }

  /* MIC / zone distribution by genotype */
  function micPlot() {
    const def = MECHDEF(), recs = mechRecords();
    const fields = App.sortedCounts(App.count(recs.flatMap(x => x.r.ast.filter(a => a[3] === def.cat)), a => a[0]));
    if (!fields.length) return `${mechBar()}${App.note('No screened results for this class in the selection.')}`;
    if (!fields.some(f => f[0] === st.micField)) st.micField = fields[0][0];
    const fld = st.micField, disk = !/_NM$/.test(fld);
    const pts = recs.map(x => { const a = x.r.ast.find(z => z[0] === fld); if (!a) return null; const v = App.parseAst(a[1]); return v ? { x, a, v } : null; }).filter(Boolean);
    const order = mechOrder(recs).filter(o => pts.some(p => p.x.mech === o)), colors = mechColors(mechOrder(recs));
    const W = 900, rowH = 58, m = { l: 210, r: 90, t: 44, b: 44 }, H = m.t + m.b + rowH * order.length;
    const xs = pts.map(p => p.v.x);
    let sx, ticks;
    if (disk) { const lo = 6, hi = Math.max(30, Math.ceil(Math.max(...xs) / 5) * 5); sx = v => m.l + (v - lo) / (hi - lo) * (W - m.l - m.r); ticks = []; for (let t = lo; t <= hi; t += (hi - lo > 30 ? 5 : 2)) ticks.push(t); }
    else { const lo = Math.floor(Math.log2(Math.min(...xs))) - 0.5, hi = Math.ceil(Math.log2(Math.max(...xs))) + 0.5; sx = v => m.l + (Math.log2(v) - lo) / (hi - lo) * (W - m.l - m.r); ticks = []; for (let k = Math.ceil(lo); k <= Math.floor(hi); k++) ticks.push(Math.pow(2, k)); }
    const tl = v => v >= 1 || disk ? String(v) : String(+v.toFixed(3));
    const hash = s => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return (h % 1000) / 1000; };
    const fill = { R: 'var(--danger)', N: 'var(--success)', I: 'var(--s-other)' };
    let svg = ticks.map(t => `<line class="grid-line" x1="${sx(t)}" x2="${sx(t)}" y1="${m.t}" y2="${H - m.b}"/><text x="${sx(t)}" y="${H - m.b + 16}" text-anchor="middle">${tl(t)}</text>`).join('');
    order.forEach((o, i) => {
      const y = m.t + i * rowH, grp = pts.filter(p => p.x.mech === o), nR = grp.filter(p => p.a[2] === 'R').length;
      svg += `<rect class="row-band" x="${m.l}" y="${y + 4}" width="${W - m.l - m.r}" height="${rowH - 8}" rx="6" opacity="${i % 2 ? 0.55 : 0.25}"/>`;
      svg += `<circle cx="${m.l - 196}" cy="${y + rowH / 2}" r="5" style="fill:${colors.get(o)}"/><text x="${m.l - 186}" y="${y + rowH / 2 - 3}" style="font-size:12px;fill:var(--text);font-weight:600">${esc(o.length > 26 ? o.slice(0, 25) + '…' : o)}</text><text x="${m.l - 186}" y="${y + rowH / 2 + 12}">n = ${grp.length}</text>`;
      svg += `<text x="${W - m.r + 10}" y="${y + rowH / 2 + 4}" style="font-weight:650;fill:var(--text)">${grp.length ? Math.round(100 * nR / grp.length) : 0}% R</text>`;
      grp.forEach(p => {
        const cx = sx(p.v.x) + (hash(p.x.s + 'x') - 0.5) * 6, cy = y + rowH / 2 + (hash(p.x.s) - 0.5) * (rowH - 20);
        const tip = `<b class="mono">${esc(p.x.s)}</b> · <i>${esc(p.x.lab)}</i><br>${esc(D.drug[fld] || fld)}: <b>${esc(p.a[1])}</b> ${disk ? 'mm' : 'µg/mL'} · ${esc(App.INTERP[p.a[2]] || '')}<br>${p.x.mc.genes.length ? esc(p.x.mc.genes.join(', ')) : 'No mechanism gene'}`;
        const attrs = `class="pt" style="fill:${fill[p.a[2]] || 'var(--s-other)'}" data-tip="${esc(tip)}" data-act="iso" data-id="${esc(p.x.s)}" data-tab="lab"`;
        const lt = p.v.sign.startsWith('<'), gt = p.v.sign.startsWith('>');
        svg += lt ? `<path d="M${cx - 6},${cy} L${cx + 4},${cy - 5.5} L${cx + 4},${cy + 5.5} Z" ${attrs}/>` : gt ? `<path d="M${cx + 6},${cy} L${cx - 4},${cy - 5.5} L${cx - 4},${cy + 5.5} Z" ${attrs}/>` : `<circle cx="${cx}" cy="${cy}" r="4.5" ${attrs}/>`;
      });
    });
    const cutMap = new Map(); pts.forEach(p => { if (p.a[4] == null) return; const k = Number(p.a[4]); if (!cutMap.has(k)) cutMap.set(k, new Set()); cutMap.get(k).add(D.PG.groups[p.x.grp] || p.x.grp); });
    [...cutMap.entries()].sort((a, b) => a[0] - b[0]).forEach(([v, gs], i) => { const X = sx(v), right = X > m.l + (W - m.l - m.r) * 0.55; svg += `<line class="bp-line" x1="${X}" x2="${X}" y1="${m.t - 4}" y2="${H - m.b}" stroke-dasharray="5 3"/><text x="${right ? X - 5 : X + 5}" y="${m.t - 8 - (i % 2) * 13}" text-anchor="${right ? 'end' : 'start'}" style="font-size:10.5px;fill:var(--text)">R ${disk ? '≤' : '≥'} ${v}${disk ? ' mm' : ''} · ${esc([...gs].join(', '))}</text>`; });
    svg += `<line class="axis-line" x1="${m.l}" x2="${W - m.r}" y1="${H - m.b}" y2="${H - m.b}"/><text x="${(m.l + W - m.r) / 2}" y="${H - 8}" text-anchor="middle" style="font-weight:600">${esc(D.drug[fld] || fld)} ${disk ? 'zone diameter (mm)' : 'MIC (µg/mL, log2 scale)'}</text>`;
    return `${mechBar()}${App.card(`${disk ? 'Zone diameter' : 'MIC'} by genomic mechanism · ${esc(D.drug[fld] || fld)}`, `Each mark is one linked isolate. Colour = screen result (red resistant, green below the R cutoff, grey indeterminate); ◀ / ▶ mark censored values (≤ / >). Dashed lines show the resistant breakpoint used for each organism group.`,
      `<div class="toolbar">${App.select('micField', fields.map(([f, n]) => [f, `${D.drug[f] || f} · ${f} (${n})`]), fld, 'Antimicrobial field', 'grow')}</div>
       <svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Results by mechanism">${svg}</svg>
       <div class="legend"><span><i style="background:var(--danger);border-radius:50%"></i>Resistant</span><span><i style="background:var(--success);border-radius:50%"></i>Below R cutoff</span><span><i style="background:var(--s-other);border-radius:50%"></i>Indeterminate</span><span>◀ ≤ value · ▶ > value</span></div>`)}`;
  }

  App.view('concordance', {
    title: 'Genotype ↔ phenotype', icon: 'concordance', heading: 'Genotype ↔ phenotype concordance',
    desc: 'Do the resistance genes found by whole-genome screening explain the laboratory susceptibility results? Exact-linked isolates only.',
    tabs: { markers: 'Marker concordance', flows: 'Mechanism flows', mechanisms: 'Mechanism heatmap', mic: 'MIC / zone by genotype', matrix: 'Isolate matrix', review: 'Review list' },
    meta: () => `${App.pill(`${D.PG.records.length} linked AST records`, 'blue')}${App.pill('Exploratory', 'warning')}`,
    onRoute: (tab, prm) => { if (prm.get('mech') && App.MECH.some(m => m.key === prm.get('mech'))) { st.mech = prm.get('mech'); st.flowSel = null; } if (prm.get('q')) { st.q = prm.get('q'); st.grp = ''; st.only = ''; st.scope = 'all'; App.resetPage('pgTbl'); } if (prm.get('cell')) { st.cell = prm.get('cell'); App.resetPage('pgRev'); } },
    render: tab => ({ matrix, review, flows, mechanisms, mic: micPlot }[tab] || markers)(),
  });

  Object.assign(App.actions, {
    mechKey: el => { st.mech = el.dataset.v; st.flowSel = null; st.micField = ''; App.resetPage('flowTbl'); App.refresh(); },
    mechGrp: el => { st.mechGrp = el.value; st.flowSel = null; App.resetPage('flowTbl'); App.refresh(); },
    pgScopeSel: el => { st.scope = el.value; st.flowSel = null; App.resetPage('flowTbl'); App.resetPage('pgTbl'); App.refresh(); },
    mechLink: el => { const L = App.chart.sankeys[el.dataset.sk] || []; const l = L[Number(el.dataset.v)]; if (!l) return; st.flowSel = { a: l.a, b: l.b, recs: l.recs }; App.resetPage('flowTbl'); App.refresh(); setTimeout(() => App.$('flowTbl')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30); },
    flowClear: () => { st.flowSel = null; App.refresh(); },
    micField: el => { st.micField = el.value; App.refresh(); },
    mechCsv: () => { const def = MECHDEF(); App.csv(`mechanisms_${def.key}.csv`, ['sample', 'lab_organism', 'screen_group', 'category_result', 'primary_mechanism', 'mechanism_genes', 'results'], mechRecords().map(x => [x.s, x.lab, x.grp, App.INTERP[x.ph], x.mech, x.mc.genes.join(';'), x.r.ast.filter(a => a[3] === def.cat).map(a => `${a[0]}=${a[1]}`).join(';')])); },
    pgScope: el => { st.scope = el.dataset.v; App.resetPage('pgTbl'); App.resetPage('pgRev'); App.refresh(); },
    pgGrp: el => { st.grp = el.value; App.resetPage('pgTbl'); App.refresh(); },
    pgOnly: el => { st.only = el.value; App.resetPage('pgTbl'); App.refresh(); },
    pgPair: el => { st.pair = el.value; App.resetPage('pgRev'); App.refresh(); },
    pgKind: el => { st.kind = el.value; App.resetPage('pgRev'); App.refresh(); },
    pgCell: el => { st.cell = el.dataset.v; st.pair = ''; App.resetPage('pgRev'); App.go('concordance', 'review'); },
    pgClearCell: () => { st.cell = ''; if (location.hash.includes('?')) history.replaceState(null, '', '#concordance/review'); App.refresh(); },
    pgCsv: () => {
      const cats = CAT_ORDER;
      App.csv('genotype_phenotype_matrix.csv', ['sample', 'whonet_source', 'lab_organism', 'genome_consensus', 'screen_group', 'mdr_screen', ...cats.map(c => 'pheno_' + c), ...GENO.map(g => 'geno_' + g[0])],
        matrixRows().map(r => { const w = D.wgs.get(r.s); return [r.s, r.src, (D.map.get(r.s) || {}).lab, App.species(r.s), r.grp, App.mdr(r), ...cats.map(c => ({ R: 'R', N: 'below_R', I: 'indeterminate' }[r.cats[c]] || '')), ...GENO.map(g => (g[2](w) || []).join(';'))]; }));
    },
    pgRevCsv: () => App.csv('genotype_phenotype_review.csv', ['sample', 'lab_organism', 'genome_consensus', 'drug_class', 'lab_result', 'contributing_results', 'genomic_marker', 'finding'],
      reviewRows().map(r => [r.s, r.lab, r.sp, r.pair.label, App.INTERP[r.ph], r.drugs, r.genes.join(';'), KIND[r.kind][0]])),
  });
  App.inputs.pgQ = App.debounce(el => { st.q = el.value; App.resetPage('pgTbl'); App.refresh(); }, 90);
})();
