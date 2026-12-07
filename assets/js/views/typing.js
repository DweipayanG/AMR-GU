/* Molecular typing: MLST schemes & STs, high-risk clones, rMLST, dual schemes & artifacts, label alignment */
(function () {
  'use strict';
  const { esc, fmt, pct, icon } = App;
  const D = App.data, W = D.W, MS = W.mlst_summary, TS = W.taxonomy_summary, meta = W.metadata;
  const st = { stScheme: 'ALL', rQ: '' };
  const valid = W.samples.filter(s => s.qc !== 'EMPTY');

  function mlst() {
    const schemes = MS.schemes.filter(x => x.scheme !== 'NOT_RUN_EMPTY').map(x => ({ label: x.scheme === '-' ? 'No scheme (untyped)' : x.scheme, value: x.count, key: x.scheme }));
    let sts;
    if (st.stScheme === 'ALL') sts = MS.top_sts.map(s => ({ label: `${s.scheme} ST${s.st}`, value: s.count, key: `${s.scheme}|${s.st}` }));
    else sts = App.sortedCounts(App.count(valid.filter(s => s.sch === st.stScheme && s.st && s.st !== '-'), 'st')).map(([k, n]) => ({ label: `ST${k}`, value: n, key: `${st.stScheme}|${k}` }));
    const status = MS.statuses.filter(x => x.status !== 'EMPTY');
    const parts = status.map((x, i) => ({ key: x.status, label: App.title(x.status), value: x.count, color: ['var(--s1)', 'var(--s2)', 'var(--s-other)', 'var(--s4)', 'var(--s3)', 'var(--s5)'][i] || 'var(--s-other)', ink: x.status === 'MISSING' || x.status === 'NONE' ? '#111827' : '#fff' }));
    const nSchemes = MS.schemes.filter(x => x.scheme !== '-' && x.scheme !== 'NOT_RUN_EMPTY').length;
    const perfect = (MS.statuses.find(x => x.status === 'PERFECT') || {}).count || 0;
    return `<div class="kpis">
        ${App.kpi({ label: 'MLST schemes used', value: nSchemes, sub: `mlst v${esc(meta.mlst_version)} (PubMLST)`, icon: 'typing' })}
        ${App.kpi({ label: 'Perfect allele calls', value: `${perfect} <small>${pct(perfect, meta.valid_assemblies)}</small>`, sub: 'All loci exact matches', icon: 'target' })}
        ${App.kpi({ label: 'Novel profiles', value: meta.novel_mlst_isolates, sub: 'New allele combinations', icon: 'dna', href: App.href('explorer', 'all', { f: 'NOVEL' }) })}
        ${App.kpi({ label: 'Mixed MLST', value: meta.mixed_mlst_isolates, sub: 'Multiple complete allele sets', icon: 'warn', href: App.href('explorer', 'all', { f: 'MIXED' }) })}
      </div>
      ${App.card('MLST call status', `${meta.valid_assemblies} valid assemblies.`, App.chart.segbar(parts, { legend: 'inline', unit: 'assemblies' }))}
      <div class="grid g2">
        ${App.card('MLST scheme distribution', 'Raw mlst scheme assignment. Select a bar to list its isolates.', App.chart.hbars(schemes, { mono: true, labelWidth: 170, attr: d => `data-act="tySch" data-v="${esc(d.key)}"` }))}
        ${App.card('Top sequence types', 'Most frequent STs; choose a scheme to see all its STs.', `<div class="toolbar">${App.select('tyStScheme', [['ALL', 'All schemes (top 30)'], ...MS.schemes.filter(s => s.scheme !== '-' && s.scheme !== 'NOT_RUN_EMPTY').map(s => [s.scheme, `${s.scheme} (${s.count})`])], st.stScheme, 'Scheme', 'grow')}</div>${App.chart.hbars(sts, { mono: true, labelWidth: 200, color: 'var(--s2)', limit: 30, attr: d => `data-act="tyST" data-v="${esc(d.key)}"` })}`)}
      </div>`;
  }

  function clones() {
    const rows = MS.clone_matrix;
    const cols = [['ndm', 'NDM'], ['oxa48_like', 'OXA-48-like'], ['oxa23', 'OXA-23'], ['kpc', 'KPC'], ['esbl', 'ESBL'], ['rmt', '16S rMTase'], ['mec', 'mecA']];
    const cell = (v, t) => { if (!v) return '<td class="h zero">0</td>'; const f = v / t; return `<td class="h" style="background:${App.chart.heat(v, t, 'var(--s5)')};color:${App.chart.heatInk(v, t)}" data-tip="${esc(`${v} of ${t} isolates (${Math.round(100 * f)}%)`)}">${v}</td>`; };
    const body = rows.map(r => `<tr class="clickable" data-act="tyST" data-v="${esc(r.scheme)}|${esc(r.st)}"><td class="mono" style="font-weight:650">${esc(r.label)}</td><td class="r"><b>${r.total}</b></td>${cols.map(([k]) => cell(r[k], r.total)).join('')}<td class="r">${r.plasmid_mean}</td><td class="r">${r.ncbi_mean}</td></tr>`).join('');
    return App.card('High-risk clones × critical AMR determinants', 'Top 12 sequence types. Cells count isolates carrying each determinant; shade = share of the clone. Select a row to list the isolates.',
      `<div class="table-wrap"><table class="tbl heat"><thead><tr><th>Clone (scheme · ST)</th><th class="r">Isolates</th>${cols.map(([, l]) => `<th class="c">${l}</th>`).join('')}<th class="r">Mean replicons</th><th class="r">Mean NCBI genes</th></tr></thead><tbody>${body}</tbody></table></div>`)
      + App.note('Classic international high-risk lineages are prominent: <i>E. coli</i> ST131 and ST410, <i>K. pneumoniae</i> ST147 and ST231, and <i>A. baumannii</i> ST2 (IC2). Shading is relative to each clone’s own size.');
  }

  function rmlst() {
    const items = TS.top_rsts.map(r => ({ label: r.rst, value: r.count, key: r.raw }));
    const q = st.rQ.trim().toLowerCase();
    const tbl = App.table({
      id: 'rmTbl', pageSize: 15, noun: 'assemblies',
      rows: () => D.G.rows.filter(r => r.bp > 0 && (!q || [r.id, r.rTax, r.rst, r.taxon].join(' ').toLowerCase().includes(q))),
      rowAct: r => `class="clickable" data-act="iso" data-id="${esc(r.id)}" data-tab="typing"`,
      columns: [
        { k: 'id', label: 'Genome ID', render: r => `<span class="mono" style="font-weight:650;color:var(--link)">${esc(r.id)}</span>` },
        { k: 'taxon', label: 'Consensus', render: r => App.sp(r.taxon) },
        { k: 'rTax', label: 'rMLST organism', render: r => App.sp(r.rTax) },
        { k: 'rst', label: 'rST', render: r => r.rst ? `<span class="mono nowrap">rST ${esc(r.rst)}</span>` : '<span class="faint">—</span>' },
        { k: 'rLoci', label: 'Loci matched', num: true, render: r => `${r.rLoci ?? '—'}/53` },
        { k: 'rSupport', label: 'Support %', num: true, render: r => fmt(r.rSupport) },
      ],
    });
    return `<div class="kpis">
        ${App.kpi({ label: 'rMLST typed', value: `${meta.rmlst_typed_isolates} <small>/ ${meta.valid_assemblies}</small>`, sub: 'PubMLST ribosomal MLST (53 loci)', icon: 'typing' })}
        ${App.kpi({ label: 'Exact rST assigned', value: meta.rmlst_rst_assigned, sub: `${pct(meta.rmlst_rst_assigned, meta.rmlst_typed_isolates)} of typed`, icon: 'target' })}
        ${App.kpi({ label: 'Newly resolved', value: meta.newly_resolved_untyped, sub: 'Previously MLST-untyped isolates', icon: 'dna' })}
        ${App.kpi({ label: 'Most frequent rST', value: esc(TS.top_rsts[0] ? TS.top_rsts[0].rst : '—'), sub: TS.top_rsts[0] ? `${TS.top_rsts[0].count} isolates` : '', icon: 'layers' })}
      </div>
      <div class="grid g-5-7">
        ${App.card('Top ribosomal sequence types', 'Select a bar to find its isolates.', App.chart.hbars(items, { mono: true, labelWidth: 110, color: 'var(--s4)', attr: d => `data-act="tyRst" data-v="${esc(d.key)}"` }))}
        ${App.card('rMLST assignments', 'Ribosomal typing per assembly.', `<div class="toolbar">${App.search('rQ', st.rQ, 'Genome, organism or rST', null)}</div>${tbl}`, `<a class="btn btn-sm" href="assets/downloads/genomics/rmlst_profiles.csv" download>${icon('csv')}rMLST profiles</a>`)}
      </div>`;
  }

  function schemes() {
    const mk = (id, rows, cols) => App.table({ id, rows: () => rows, noun: 'isolates', wrapCls: 'mid', compact: true, columns: cols, rowAct: r => `class="clickable" data-act="iso" data-id="${esc(r.s)}" data-tab="typing"` });
    const sCol = { k: 's', label: 'Sample', render: r => `<span class="mono" style="font-weight:650;color:var(--link)">${esc(r.s)}</span>` };
    const ec = mk('ecTbl', TS.ecoli_dual, [sCol, { k: 'pur', label: 'Purity', render: r => App.purityBadge(r.pur) }, { k: 'acht', label: 'Achtman ST', render: r => `<span class="mono" style="font-weight:600">ST${esc(r.acht)}</span>` }, { k: 'past', label: 'Pasteur ST', render: r => `<span class="mono">ST${esc(r.past)}</span>` }]);
    const ab = mk('abTbl', TS.aba_dual, [sCol, { k: 'pur', label: 'Purity', render: r => App.purityBadge(r.pur) }, { k: 'past', label: 'Pasteur ST', render: r => `<span class="mono" style="font-weight:600">ST${esc(r.past)}</span>` }, { k: 'oxf', label: 'Oxford ST', render: r => r.oxf !== '-' ? `<span class="mono">ST${esc(r.oxf)}</span>` : '<span class="faint">Novel / paralog</span>' }]);
    const art = mk('artTbl', TS.mlst_artifacts, [sCol, { k: 'sp', label: 'True taxon', render: r => App.sp(r.sp) }, { k: 'valid', label: 'Validated MLST', render: r => `<span class="mono">${esc(r.valid)}</span>` }, { k: 'artifact', label: 'Filtered artifact', render: r => `<span class="mono" style="color:var(--danger)">${esc(r.artifact)}</span>` }]);
    return `<div class="grid g2">
        ${App.card('<i>E. coli</i> dual-scheme typing', 'Achtman (7-locus) vs Pasteur scheme STs.', ec)}
        ${App.card('<i>A. baumannii</i> dual-scheme typing', 'Pasteur vs Oxford scheme STs (Oxford gdhB paralogs can prevent a call).', ab)}
      </div>
      ${App.card('Cross-genus MLST artifact audit', 'Database-level cross-matches (e.g. <i>E. coli</i> alleles matching the <i>salmonella</i> scheme) removed using the taxonomic consensus.', art, `<a class="btn btn-sm" href="assets/downloads/genomics/organism_specific_mlst.csv" download>${icon('csv')}Organism-specific MLST</a>`)}`;
  }

  function alignment() {
    const conc = MS.concordance;
    const lab = { ALIGNED: 'Matches suffix', DIVERGENT: 'Differs from suffix', UNTYPED: 'No MLST scheme', UNMAPPED: 'Other code', EMPTY: '0 bp input' };
    const rows = valid.filter(s => s.suf);
    const sufs = App.sortedCounts(App.count(rows, 'suf')).map(x => x[0]).slice(0, 18);
    const schs = App.sortedCounts(App.count(rows, s => s.psch && s.psch !== '-' ? s.psch : 'untyped')).map(x => x[0]).slice(0, 12);
    const cell = new Map(); rows.forEach(s => { const k = s.suf + '|' + (s.psch && s.psch !== '-' ? s.psch : 'untyped'); cell.set(k, (cell.get(k) || 0) + 1); });
    const max = Math.max(1, ...cell.values());
    const tb = `<div class="table-wrap" style="max-height:560px"><table class="tbl compact heat"><thead><tr><th>Suffix ↓ · scheme →</th>${schs.map(s => `<th class="c mono" style="font-size:10.5px">${esc(s)}</th>`).join('')}</tr></thead><tbody>${sufs.map(sf => `<tr><th class="mono" style="background:var(--surface-2);position:sticky;left:0">${esc(sf)}</th>${schs.map(sc => { const n = cell.get(sf + '|' + sc) || 0; return n ? `<td class="h" style="background:${App.chart.heat(n, max)};color:${App.chart.heatInk(n, max)}" data-tip="${esc(`Suffix <b>${sf}</b> → ${sc}<br>${n} isolates`)}">${n}</td>` : '<td class="h zero">·</td>'; }).join('')}</tr>`).join('')}</tbody></table></div>`;
    return `${App.card('Sample suffix code vs MLST scheme', 'The organism code in each sample name (EC, KP, PA…) compared with the scheme the genome was typed in.', `<div class="mini-stats">${conc.map(c => `<button type="button" class="mini" data-act="tyConc" data-v="${esc(c.status)}"><span>${esc(App.title(c.status))}</span><b>${c.count}</b><small>${esc(lab[c.status] || '')}</small></button>`).join('')}</div>`)}
      ${App.card('Suffix × validated scheme', 'Rows: sample-name suffix. Columns: validated MLST scheme. Shade = isolates.', tb)}`;
  }


  const fst = { third: 'carb', sel: null };
  const abbr = sp => { const w = String(sp || '').split(' '); return w.length > 1 ? `${w[0][0]}. ${w.slice(1).join(' ')}` : sp; };
  function flowsView() {
    const recs = valid.map(s => ({ s, sp: s.sp }));
    const top = App.sortedCounts(App.count(valid, 'sp')).slice(0, 5).map(x => x[0]);
    const spN = s => top.includes(s.sp) ? s.sp : 'Other species';
    const stOf = s => { const t = s.pst && s.pst !== '-' ? s.pst : (s.st && s.st !== '-' ? s.st : ''); return t; };
    const stTop = new Map(); top.forEach(sp => { stTop.set(sp, App.sortedCounts(App.count(valid.filter(s => s.sp === sp && stOf(s)), stOf)).filter(x => x[1] >= 2).slice(0, 5).map(x => x[0])); });
    const stN = s => { if (!top.includes(s.sp)) return 'Other species'; const t = stOf(s); if (!t) return `${abbr(s.sp)} untyped`; return stTop.get(s.sp).includes(t) ? `${abbr(s.sp)} ST${t}` : `${abbr(s.sp)} other STs`; };
    const def = App.MECH.find(m => m.key === fst.third);
    const mechAll = recs.map(r => App.mechOf(def.key, r.s.s).primary);
    const topM = App.sortedCounts(App.count(mechAll, x => x)).map(x => x[0]).filter(x => x !== 'None detected').slice(0, 5);
    const mN = s => { const p = App.mechOf(def.key, s.s).primary; return p === 'None detected' || topM.includes(p) ? p : 'Other combination'; };
    const stOrder = top.flatMap(sp => [...stTop.get(sp).map(t => `${abbr(sp)} ST${t}`), `${abbr(sp)} other STs`, `${abbr(sp)} untyped`]);
    const sk = App.chart.sankey(recs.map(r => r.s), [
      { label: 'Species', get: spN, order: [...top, 'Other species'], color: () => '#64748b' },
      { label: 'Sequence type', get: stN, order: [...stOrder, 'Other species'], color: () => '#94a3b8' },
      { label: def.label === 'Extended-spectrum cephalosporins' ? 'ESC mechanism' : def.label + ' mechanism', get: mN, order: [...topM, 'Other combination', 'None detected'], color: n => App.mechColor(def.key, n) },
    ], { id: 'cloneFlow', act: 'cfLink', linkColor: 'target', h: 620, labelW: 230, aria: 'Species to ST to mechanism' });
    const list = fst.sel ? fst.sel.recs : valid;
    const tbl = App.table({ id: 'cfTbl', pageSize: 12, noun: 'isolates', rows: () => list, rowAct: s => `class="clickable" data-act="iso" data-id="${esc(s.s)}"`,
      columns: [{ k: 's', label: 'Isolate', render: s => `<span class="mono" style="font-weight:650;color:var(--link)">${esc(s.s)}</span>` }, { k: 'sp', label: 'Species', render: s => App.sp(s.sp) }, { k: 'pst', label: 'MLST', render: s => `<span class="mono">${esc(s.psch && s.psch !== '-' ? s.psch : s.sch)} ${esc(stOf(s) ? 'ST' + stOf(s) : '')}</span>` }, { k: 'm', label: 'Mechanism', sort: s => App.mechOf(def.key, s.s).primary, render: s => esc(App.mechOf(def.key, s.s).primary) }, { k: 'g', label: 'Genes', sortable: false, render: s => App.geneTags(App.mechOf(def.key, s.s).genes, 'danger', 5) }] });
    return `<div class="toolbar">${App.seg('cfThird', [['carb', 'Carbapenemase'], ['esc', 'ESC (ESBL / AmpC)'], ['ag', 'Aminoglycoside'], ['fq', 'Quinolone (PMQR)']], fst.third, 'Mechanism')}</div>
      ${App.card('Species → sequence type → resistance mechanism', `How resistance mechanisms are distributed across clones in all ${valid.length} valid assemblies. Each species shows its five most common STs (≥2 isolates). Select a ribbon to list its isolates.`, sk)}
      ${App.card(fst.sel ? `${esc(fst.sel.a)} → ${esc(fst.sel.b)}` : 'Isolates', fst.sel ? `${fst.sel.recs.length} isolates on the selected ribbon.` : 'All valid assemblies; select a ribbon to narrow.', `${fst.sel ? `<div class="chips" style="margin-bottom:12px"><span class="filter-chip">${esc(fst.sel.a)} → ${esc(fst.sel.b)}<button type="button" data-act="cfClear" aria-label="Clear">×</button></span></div>` : ''}${tbl}`)}`;
  }

  App.view('typing', {
    title: 'Molecular typing', icon: 'typing',
    desc: 'MLST sequence types, high-risk clones, ribosomal MLST, multi-scheme typing and artifact filtering.',
    tabs: { mlst: 'MLST & STs', clones: 'High-risk clones', flows: 'Clone → mechanism flows', rmlst: 'rMLST', schemes: 'Dual schemes & artifacts', alignment: 'Label alignment' },
    meta: () => `${App.pill(`mlst v${meta.mlst_version}`, 'blue')}${App.pill(`${meta.rmlst_typed_isolates} rMLST typed`)}`,
    render: tab => ({ clones, rmlst, schemes, alignment, flows: flowsView }[tab] || mlst)(),
  });
  Object.assign(App.actions, {
    cfThird: el => { fst.third = el.dataset.v; fst.sel = null; App.resetPage('cfTbl'); App.refresh(); },
    cfLink: el => { const l = (App.chart.sankeys[el.dataset.sk] || [])[Number(el.dataset.v)]; if (!l) return; fst.sel = { a: l.a, b: l.b, recs: l.recs }; App.resetPage('cfTbl'); App.refresh(); },
    cfClear: () => { fst.sel = null; App.refresh(); },
    tySch: el => App.go('explorer', 'all', { sch: el.dataset.v }),
    tyST: el => { const [sch, stv] = el.dataset.v.split('|'); App.go('explorer', 'all', { sch, st: stv }); },
    tyStScheme: el => { st.stScheme = el.value; App.refresh(); },
    tyRst: el => App.go('explorer', 'all', { q: 'rST' + el.dataset.v }),
    tyConc: el => App.go('explorer', 'all', { mconc: el.dataset.v }),
  });
  App.inputs.rQ = App.debounce(el => { st.rQ = el.value; App.resetPage('rmTbl'); App.refresh(); }, 90);
})();
