/* Taxonomy & purity: species, mixed-assembly deconvolution, marker genes, ANI validation */
(function () {
  'use strict';
  const { esc, fmt, pct, icon } = App;
  const D = App.data, W = D.W, TS = W.taxonomy_summary, meta = W.metadata;
  const st = { marker: 'rpo', ani: '', aniTax: '', mixQ: '' };

  function species() {
    const sp = TS.species_counts.map(s => ({ label: s.species, value: s.count, key: s.species }));
    const genus = App.sortedCounts(App.count(W.samples.filter(s => s.qc !== 'EMPTY' && s.gen), 'gen')).map(([g, n]) => ({ label: g, value: n, key: g }));
    const conc = TS.concordance_counts;
    const labels = { ALIGNED: ['Aligned', 'Consensus species matches the sample label suffix', 'success'], DIVERGENT: ['Divergent', 'Consensus differs from the label suffix', 'warning'], UNMAPPED: ['Unmapped', 'Suffix code not in the dictionary', ''], EMPTY: ['Empty', 'No assembly to classify', ''], UNTYPED: ['Untyped', 'No consensus call', ''] };
    return `<div class="kpis">
        ${App.kpi({ label: 'Species identified', value: meta.unique_species_count, sub: 'rMLST + 16S consensus', icon: 'taxonomy' })}
        ${App.kpi({ label: 'Genera', value: genus.length, sub: `Top: ${genus.slice(0, 3).map(g => g.label).join(', ')}`, icon: 'layers' })}
        ${App.kpi({ label: 'rMLST typed', value: `${meta.rmlst_typed_isolates} <small>/ ${meta.valid_assemblies}</small>`, sub: `${meta.rmlst_rst_assigned} exact rST assigned`, icon: 'typing', href: '#typing/rmlst' })}
        ${App.kpi({ label: 'Newly resolved', value: meta.newly_resolved_untyped, sub: 'Previously untyped by MLST, now identified', icon: 'target', href: App.href('explorer', 'all', { f: 'NEWLY_TYPED' }) })}
      </div>
      <div class="grid g-7-5">
        ${App.card('Consensus species distribution', `${meta.valid_assemblies} valid assemblies. Select a bar to list its isolates in the explorer.`, App.chart.hbars(sp, { italic: true, labelWidth: 230, attr: d => `data-act="txSp" data-v="${esc(d.key)}"` }))}
        <div class="grid" style="align-content:start">
          ${App.card('Label suffix concordance', 'Does the genome consensus agree with the organism code in the sample name (e.g. …EC, …KP)?', `<div class="mini-stats">${conc.map(c => `<button type="button" class="mini" data-act="txConc" data-v="${esc(c.status)}"><span>${esc((labels[c.status] || [c.status])[0])}</span><b>${c.count}</b><small>${esc((labels[c.status] || ['', ''])[1])}</small></button>`).join('')}</div>`)}
          ${App.card('Genus composition', 'Number of assemblies per genus.', App.chart.hbars(genus.slice(0, 12), { italic: true, labelWidth: 150, color: 'var(--s2)' }))}
        </div>
      </div>`;
  }

  function purity() {
    const parts = TS.purity_counts.map(p => ({ key: p.purity, label: (App.PURITY[p.purity] || {}).label || p.purity, value: p.count, color: (App.PURITY[p.purity] || {}).color || 'var(--s-other)', ink: p.purity === 'TRACE_MIXED' ? '#111827' : '#fff' }));
    const q = st.mixQ.trim().toLowerCase();
    const tbl = App.table({
      id: 'mixTbl', pageSize: 15, noun: 'mixed assemblies',
      rows: () => TS.mixed_deconvolution.filter(r => !q || [r.s, r.sp, r.taxa, r.mlsts].join(' ').toLowerCase().includes(q)),
      rowAct: r => `class="clickable" data-act="iso" data-id="${esc(r.s)}" data-tab="typing"`,
      columns: [
        { k: 's', label: 'Sample', render: r => `<span class="mono" style="font-weight:650;color:var(--link)">${esc(r.s)}</span>` },
        { k: 'pur', label: 'Purity', render: r => App.purityBadge(r.pur) },
        { k: 'mb', label: 'Mb', num: true },
        { k: 'gc', label: 'GC %', num: true },
        { k: 'sp', label: 'Primary species', render: r => App.sp(r.sp) },
        { k: 'rpob', label: 'rpoB copies', num: true },
        { k: 'rm_multi', label: 'rMLST multi-allelic', num: true },
        { k: 'taxa', label: 'Co-detected taxa', cls: 'wrap', render: r => `<span style="font-size:12.5px">${esc(r.taxa || '—')}</span>` },
        { k: 'mlsts', label: 'Resolved MLST STs', cls: 'wrap', render: r => `<span class="mono" style="font-size:11px;line-height:1.6">${(r.mlsts || '—').split(' | ').map(esc).join('<br>')}</span>` },
      ],
    });
    return `${App.card('Assembly purity', 'Evaluated from rMLST multi-allelic loci, 16S rRNA diversity and rpoB copy number. Select a segment to list those isolates.', App.chart.segbar(parts, { act: 'asPur', legend: 'list', unit: 'assemblies' }))}
      ${App.card('Polymicrobial / mixed assembly deconvolution', 'Co-assembled genomes resolved using 16S rRNA, PubMLST rMLST allele–species links, rpoB copy number and multi-scheme MLST.', `<div class="toolbar">${App.search('mixQ', st.mixQ, 'Sample, species, taxon or ST', 'Search')}</div>${tbl}`)}`;
  }

  function markers() {
    const cats = [['rRNA', '16S / 23S / 5S rRNA'], ['rpo', 'RNA polymerase (rpo*)'], ['sigma', 'Sigma factors'], ['housekeeping', 'Core housekeeping']];
    const items = (TS.marker_prevalence[st.marker] || []).map(x => ({ label: x.gene, value: x.isolates }));
    return `<div class="kpis">
        ${App.kpi({ label: '16S rRNA recovered', value: `${meta.marker_16s_isolates} <small>/ ${meta.valid_assemblies}</small>`, sub: 'Barrnap + 16S BLASTN', icon: 'dna' })}
        ${App.kpi({ label: 'rpo genes', value: `${meta.marker_rpo_isolates} <small>/ ${meta.valid_assemblies}</small>`, sub: 'rpoA/B/C/D… extracted', icon: 'dna' })}
        ${App.kpi({ label: 'Sigma factors', value: `${meta.marker_sigma_isolates} <small>/ ${meta.valid_assemblies}</small>`, sub: 'rpoD/S/H/E/N, fliA…', icon: 'dna' })}
        ${App.kpi({ label: 'Housekeeping panel', value: '29 genes', sub: 'gyrA/B, recA, groEL, dnaK, ftsZ…', icon: 'layers' })}
      </div>
      ${App.card('Curated marker gene panel prevalence', 'Isolates in which each marker gene was recovered. Multi-copy markers (e.g. 16S, rpoB) also flag mixed assemblies.', `<div class="toolbar">${App.chips('txMarker', cats.map(([k, l]) => [k, esc(l)]), st.marker)}</div>${App.chart.hbars(items, { mono: true, labelWidth: 150, color: 'var(--s2)', limit: 30 })}`, `<a class="btn btn-sm" href="assets/downloads/genomics/marker_genes_matrix.csv" download>${icon('csv')}Marker matrix</a>`)}`;
  }

  function ani() {
    const rows = D.G.rows.filter(r => r.bp > 0 && (!st.aniTax || r.taxon === st.aniTax));
    const counts = App.count(rows, r => r.aniState || 'Unreported');
    const tbl = App.table({
      id: 'aniTbl', pageSize: 15, noun: 'assemblies',
      rows: () => rows.filter(r => !st.ani || (r.aniState || 'Unreported') === st.ani),
      rowAct: r => `class="clickable" data-act="iso" data-id="${esc(r.id)}" data-tab="typing"`,
      columns: [
        { k: 'id', label: 'Genome ID', render: r => `<span class="mono" style="font-weight:650;color:var(--link)">${esc(r.id)}</span>` },
        { k: 'taxon', label: 'WGS organism', render: r => App.sp(r.taxon) },
        { k: 'ref', label: 'Best pure reference', sort: r => (D.phy[r.id] || {}).ani_ref, render: r => `<span class="mono">${esc((D.phy[r.id] || {}).ani_ref || '—')}</span>` },
        { k: 'ani', label: 'ANI %', num: true, render: r => fmt(r.ani, 2) },
        { k: 'aniState', label: 'Within-cohort check', render: r => App.pill(App.ANI[r.aniState] || r.aniState || '—', r.aniState === 'CONFIRMED_ANI_>=95' ? 'success' : r.aniState === 'ANI_DIVERGENT_OR_MIXED' ? 'warning' : '') },
        { k: 'purity', label: 'Purity', render: r => App.purityBadge(r.purity) },
      ],
    });
    return `<div class="toolbar">${App.select('aniTax', [['', 'All WGS calls'], ...App.uniq(D.G.rows.filter(r => r.bp > 0).map(r => r.taxon)).sort().map(t => [t, t.replaceAll(',', ', ')])], st.aniTax, 'WGS organism', 'grow')}</div>
      ${App.card('Within-cohort ANI species validation', 'skani ANI against the nearest other assembly labelled pure in this cohort (95% species threshold). Select a group to filter the table.', `<div class="mini-stats">${App.sortedCounts(counts).map(([k, n]) => `<button type="button" class="mini" data-act="aniState" data-v="${esc(k)}" aria-pressed="${st.ani === k}"><span>${esc(App.ANI[k] || k)}</span><b>${n}</b><small>${pct(n, rows.length)} of assemblies</small></button>`).join('')}</div><div style="margin-top:16px">${tbl}</div>`,
        `<a class="btn btn-sm" href="assets/downloads/itol/comparisons/ani_species_validation.tsv" download>${icon('file')}ANI table</a>`)}`;
  }

  App.view('taxonomy', {
    title: 'Taxonomy & purity', icon: 'taxonomy',
    desc: 'Consensus species from rMLST and 16S rRNA, assembly purity and mixed-culture deconvolution, marker genes and ANI validation.',
    tabs: { species: 'Species', purity: 'Purity & mixtures', markers: 'Marker genes', ani: 'ANI validation' },
    meta: () => `${App.pill(`${meta.unique_species_count} species`, 'blue')}${App.pill(`${meta.pure_assemblies} pure`, 'success')}`,
    render: tab => tab === 'purity' ? purity() : tab === 'markers' ? markers() : tab === 'ani' ? ani() : species(),
  });
  Object.assign(App.actions, {
    txSp: el => App.go('explorer', 'all', { sp: el.dataset.v }),
    txConc: el => App.go('explorer', 'all', { conc: el.dataset.v }),
    txMarker: el => { st.marker = el.dataset.v; App.refresh(); },
    aniTax: el => { st.aniTax = el.value; App.resetPage('aniTbl'); App.refresh(); },
    aniState: el => { st.ani = st.ani === el.dataset.v ? '' : el.dataset.v; App.resetPage('aniTbl'); App.refresh(); },
  });
  App.inputs.mixQ = App.debounce(el => { st.mixQ = el.value; App.resetPage('mixTbl'); App.refresh(); }, 90);
})();
