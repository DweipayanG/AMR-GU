/* Assembly & QC: metric distributions, size vs contiguity, QC breakdown */
(function () {
  'use strict';
  const { esc, fmt, pct, icon } = App;
  const D = App.data, W = D.W, meta = W.metadata;
  const rowsAll = D.G.rows;
  const nonempty = rowsAll.filter(r => r.bp > 0);
  const st = { metric: 'n50', tax: '', qc: 'all', bin: -1, color: 'purity' };
  const METRICS = { n50: ['N50', 'kb', 1000], bp: ['Assembly length', 'Mb', 1e6], contigs: ['Contigs', '', 1], gc: ['GC content', '%', 1] };
  const taxa = [['', 'All WGS calls'], ...App.uniq(nonempty.map(r => r.taxon)).sort().map(t => [t, t.replaceAll(',', ', ')])];

  function metrics() {
    const rows = nonempty.filter(r => (!st.tax || r.taxon === st.tax) && (st.qc === 'all' || r.qc === st.qc));
    const [label, unit, scale] = METRICS[st.metric];
    const vals = rows.map(r => r[st.metric] / scale).sort((a, b) => a - b);
    const median = vals.length ? (vals[(vals.length - 1) >> 1] + vals[vals.length >> 1]) / 2 : null;
    const min = vals[0], max = vals[vals.length - 1], count = min === max ? 1 : 12;
    const logScale = min > 0 && max / min > 20;
    const T = v => logScale ? Math.log10(v) : v, IT = v => logScale ? Math.pow(10, v) : v;
    const step = (T(max) - T(min)) / count;
    const binOf = v => step ? Math.max(0, Math.min(count - 1, Math.floor((T(v) - T(min)) / step))) : 0;
    const bins = Array.from({ length: count }, (_, i) => ({ from: IT(T(min) + i * step), to: IT(T(min) + (i + 1) * step), value: 0 }));
    vals.forEach(v => bins[binOf(v)].value++);
    const rng = i => count === 1 ? fmt(min, 2) : `${fmt(bins[i].from, 2)} – ${fmt(bins[i].to, 2)}`;
    const chart = vals.length ? App.chart.columns(bins.map((b, i) => ({ label: rng(i), value: b.value, tip: `<b>${rng(i)} ${unit}</b><br>${b.value} assemblies` })), { act: 'asBin', selected: st.bin, axis: [`${fmt(min, 2)} ${unit}`, `${label}${unit ? ' (' + unit + ')' : ''}${logScale ? ' · log-spaced bins' : ''}`, `${fmt(max, 2)} ${unit}`], aria: `${label} distribution` }) : '<p class="empty">No assemblies match.</p>';
    if (st.bin >= count) st.bin = -1;
    const sel = rows.filter(r => st.bin < 0 || binOf(r[st.metric] / scale) === st.bin);
    const tbl = App.table({
      id: 'asTbl', pageSize: 15, noun: 'assemblies', rows: () => sel,
      rowAct: r => `class="clickable" data-act="iso" data-id="${esc(r.id)}" data-tab="assembly"`,
      columns: [
        { k: 'id', label: 'Genome ID', render: r => `<span class="mono" style="font-weight:650;color:var(--link)">${esc(r.id)}</span>` },
        { k: 'taxon', label: 'WGS organism', render: r => App.sp(r.taxon) },
        { k: 'bp', label: 'Size (Mb)', num: true, render: r => fmt(r.bp / 1e6, 3) },
        { k: 'n50', label: 'N50 (kb)', num: true, render: r => fmt(r.n50 / 1000, 1) },
        { k: 'contigs', label: 'Contigs', num: true, render: r => fmt(r.contigs) },
        { k: 'gc', label: 'GC %', num: true, render: r => fmt(r.gc, 2) },
        { k: 'purity', label: 'Purity', render: r => App.purityBadge(r.purity) },
        { k: 'qc', label: 'QC', render: r => App.qcPill(r.qc) },
      ],
    });
    const pts = nonempty.map(r => {
      const p = App.PURITY[r.purity] || App.PURITY.LOW_LENGTH_FRAGMENT;
      const dim = (st.tax && r.taxon !== st.tax) || (st.qc !== 'all' && r.qc !== st.qc);
      return { x: r.bp / 1e6, y: r.contigs, color: st.color === 'purity' ? p.color : 'var(--s1)', key: r.id, dim, tip: `<b class="mono">${esc(r.id)}</b><br><i>${esc(r.taxon)}</i><br>${fmt(r.bp / 1e6, 2)} Mb · ${fmt(r.contigs)} contigs · N50 ${fmt(r.n50 / 1000, 1)} kb<br>${esc(p.label)}` };
    });
    const pc = App.count(nonempty, 'purity');
    const legend = ['PURE', 'TRACE_MIXED', 'POLYMICROBIAL_MIXED', 'LOW_LENGTH_FRAGMENT'].filter(k => pc.get(k)).map(k => [App.PURITY[k].label, App.PURITY[k].color, pc.get(k)]);
    return `<div class="kpis">
        ${App.kpi({ label: 'Assembly files', value: fmt(rowsAll.length), sub: `${fmt(nonempty.length)} non-empty`, icon: 'file' })}
        ${App.kpi({ label: 'QC OK', value: `${meta.ok_assemblies} <small>${pct(meta.ok_assemblies, meta.total_files)}</small>`, sub: 'Full-length genome assemblies', icon: 'dna' })}
        ${App.kpi({ label: 'Median N50', value: `${fmt(median_(nonempty.map(r => r.n50)) / 1000, 1)} <small>kb</small>`, sub: `Median ${fmt(median_(nonempty.map(r => r.contigs)))} contigs`, icon: 'assembly' })}
        ${App.kpi({ label: 'Flagged', value: `${meta.low_len_assemblies + meta.empty_files}`, sub: `${meta.empty_files} empty · ${meta.low_len_assemblies} low-length (<100 kb)`, icon: 'warn', href: '#overview/watchlist' })}
      </div>
      <div class="toolbar">${App.select('asMetric', Object.entries(METRICS).map(([k, v]) => [k, v[0]]), st.metric, 'Measurement')}${App.select('asTax', taxa, st.tax, 'WGS organism', 'grow')}${App.select('asQc', [['all', 'All non-empty'], ['OK', 'QC OK'], ['LOW_LENGTH_WARNING', 'Low-length warning']], st.qc, 'Quality status')}</div>
      <div class="grid g2">
        ${App.card(`${label} distribution`, `${rows.length} assemblies · median ${fmt(median, 2)} ${unit}. Select a column to filter the table below; select it again to clear.`, chart)}
        ${App.card('Assembly size vs contig count', 'Each dot is one non-empty assembly, coloured by purity. Large, fragmented assemblies are typically mixed cultures. Filters above fade non-matching dots.', App.chart.scatter(pts, { xLabel: 'Assembly length (Mb)', yLabel: 'Contigs', yLog: true, act: 'iso', legend, aria: 'Assembly size versus contigs', xFmt: v => fmt(v, 0) }))}
      </div>
      ${App.card('Assembly measurements', st.bin < 0 ? 'All assemblies in the current filter.' : `Interval ${rng(st.bin)} ${unit}. <button type="button" class="link-btn" data-act="asBin" data-v="${st.bin}">Clear interval</button>`, tbl, `<a class="btn btn-sm" href="assets/downloads/genomics/assembly_qc.tsv" download>${icon('file')}assembly_qc.tsv</a>`)}`;
  }
  const median_ = a => { const v = a.slice().sort((x, y) => x - y); return v.length ? (v[(v.length - 1) >> 1] + v[v.length >> 1]) / 2 : 0; };

  function qc() {
    const items = [
      ['Assembly OK (full genome)', meta.ok_assemblies, meta.total_files, 'var(--s2)'],
      ['Low-length warning (<100 kb)', meta.low_len_assemblies, meta.total_files, 'var(--s3)'],
      ['Empty input file (0 bp)', meta.empty_files, meta.total_files, 'var(--s5)'],
    ];
    const mlst = W.mlst_summary.statuses.filter(x => x.status !== 'EMPTY');
    const pur = W.taxonomy_summary.purity_counts;
    const purParts = pur.map(p => ({ key: p.purity, label: (App.PURITY[p.purity] || {}).label || p.purity, value: p.count, color: (App.PURITY[p.purity] || {}).color || 'var(--s-other)', ink: p.purity === 'TRACE_MIXED' || p.purity === 'LOW_LENGTH_FRAGMENT' ? '#111827' : '#fff' }));
    return `<div class="grid g2">
      ${App.card('Assembly status', `All ${meta.total_files} submitted FASTA files.`, App.chart.hbars(items.map(([l, v, t, c]) => ({ label: l, value: v, color: c })), { labelWidth: 210, max: meta.total_files, valueFmt: d => `<b>${d.value}</b> <span class="faint">${pct(d.value, meta.total_files)}</span>` }))}
      ${App.card('MLST call status', `${meta.valid_assemblies} valid assemblies typed with mlst v${esc(meta.mlst_version)}.`, App.chart.hbars(mlst.map(x => ({ label: App.title(x.status), value: x.count, key: x.status })), { labelWidth: 120, max: meta.valid_assemblies, color: 'var(--s1)', valueFmt: d => `<b>${d.value}</b> <span class="faint">${pct(d.value, meta.valid_assemblies)}</span>`, attr: d => d.key === 'NOVEL' || d.key === 'MIXED' ? `data-act="go" data-s="explorer" data-t="all" data-p='${JSON.stringify({ f: d.key })}'` : '' }))}
      </div>
      ${App.card('Assembly purity', 'Multi-taxon contamination assessed from rMLST multi-allelic loci, 16S diversity and rpoB copy number. Select a segment to see those isolates.', App.chart.segbar(purParts, { act: 'asPur', unit: 'assemblies', legend: 'list', aria: 'Assembly purity' }))}
      ${App.note('Thresholds: assemblies below 100 kb are flagged low-length; empty files are excluded from ABRicate and MLST. Mixed or fragmentary assemblies are kept but their identifications are treated as provisional in the mapping and concordance views.')}`;
  }

  App.view('assembly', {
    title: 'Assembly & QC', icon: 'assembly',
    desc: 'Assembly length, contiguity, GC content and quality flags for every genome output.',
    tabs: { metrics: 'Assembly metrics', qc: 'QC breakdown' },
    meta: () => `${App.pill(`${meta.valid_assemblies} valid / ${meta.total_files}`, 'blue')}`,
    render: tab => tab === 'qc' ? qc() : metrics(),
  });
  Object.assign(App.actions, {
    asMetric: el => { st.metric = el.value; st.bin = -1; App.resetPage('asTbl'); App.refresh(); },
    asTax: el => { st.tax = el.value; st.bin = -1; App.resetPage('asTbl'); App.refresh(); },
    asQc: el => { st.qc = el.value; st.bin = -1; App.resetPage('asTbl'); App.refresh(); },
    asBin: el => { const v = Number(el.dataset.v); st.bin = st.bin === v ? -1 : v; App.resetPage('asTbl'); App.refresh(); },
    asPur: el => App.go('explorer', 'all', { pur: el.dataset.v }),
  });
})();
