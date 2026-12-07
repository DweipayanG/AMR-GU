/* Resistome & mobilome: ABRicate 12-database screen, top genes, carbapenemases & classes, plasmid co-carriage */
(function () {
  'use strict';
  const { esc, fmt, pct, icon } = App;
  const D = App.data, W = D.W, meta = W.metadata, A = W.amr_summary;
  const st = { db: 'ncbi', cls: 'ncbi' };
  const CAT_TONE = { AMR: 'danger', Plasmid: 'blue', Virulence: 'warning', Serotype: '', 'Biocide/Metal': 'success' };

  function databases() {
    const rows = W.databases.map(db => `<tr><td class="mono" style="font-weight:650">${esc(db.id)}</td><td>${App.pill(db.category, CAT_TONE[db.category] || '')}</td><td class="muted" style="font-size:12.5px">${esc(db.desc)}</td><td class="mono faint">${esc(db.dbtype)}</td><td class="r">${fmt(db.seqs)}</td><td class="r"><b>${fmt(db.total_hits)}</b></td><td class="r">${db.isolates_with_hits} <span class="faint">/ ${meta.valid_assemblies}</span></td><td class="r">${fmt(db.unique_genes)}</td><td class="r"><button type="button" class="link-btn" data-act="rsDb" data-v="${esc(db.id)}">Top genes ${icon('right')}</button></td></tr>`).join('');
    const cov = W.databases.map(db => ({ label: db.id, value: db.isolates_with_hits, key: db.id, color: { AMR: 'var(--s5)', Plasmid: 'var(--s1)', Virulence: 'var(--s3)', Serotype: 'var(--s-other)', 'Biocide/Metal': 'var(--s2)' }[db.category] }));
    const cats = [['AMR', 'var(--s5)'], ['Plasmid', 'var(--s1)'], ['Virulence', 'var(--s3)'], ['Serotype', 'var(--s-other)'], ['Biocide/Metal', 'var(--s2)']];
    return `<div class="kpis">
        ${App.kpi({ label: 'ABRicate hits', value: fmt(meta.total_abricate_hits), sub: `ABRicate v${esc(meta.abricate_version)} · 12 databases`, icon: 'layers' })}
        ${App.kpi({ label: 'Plasmid replicon+', value: `${meta.plasmid_positive_isolates} <small>${pct(meta.plasmid_positive_isolates, meta.valid_assemblies)}</small>`, sub: 'PlasmidFinder', icon: 'plasmid', href: App.href('explorer', 'all', { f: 'PLAS' }) })}
        ${App.kpi({ label: 'Any NCBI carbapenem gene', value: `${meta.all_carbapenem_ncbi_isolates}`, sub: `${meta.acq_carbapenemase_isolates} with an acquired carbapenemase`, icon: 'shield', href: '#resistome/carbapenemases' })}
        ${App.kpi({ label: 'Serotyped (EcoH)', value: W.databases.find(d => d.id === 'ecoh').isolates_with_hits, sub: 'E. coli O/H antigen hits', icon: 'bug' })}
      </div>
      ${App.card('ABRicate 12-database screening summary', 'Thresholds: ≥80% coverage and ≥80% DNA identity (blastn); BacMet2 uses protein blastx (≥80% coverage, E ≤ 1e-20).',
        `<div class="table-wrap"><table class="tbl"><thead><tr><th>Database</th><th>Category</th><th>Description</th><th>Type</th><th class="r">Ref seqs</th><th class="r">Total hits</th><th class="r">Isolates (+)</th><th class="r">Unique genes</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`,
        `<a class="btn btn-sm" href="assets/downloads/genomics/abricate_per_sample_counts.tsv" download>${icon('file')}Per-sample counts</a>`)}
      ${App.card('Isolates with at least one hit, by database', `Of ${meta.valid_assemblies} valid assemblies; colour = database category.`,
        `${App.chart.hbars(cov, { mono: true, labelWidth: 130, max: meta.valid_assemblies, valueFmt: d => `<b>${d.value}</b> <span class="faint">${pct(d.value, meta.valid_assemblies, 0)}</span>`, attr: d => `data-act="rsDb" data-v="${esc(d.key)}"` })}<div class="legend">${cats.map(([l, c]) => `<span><i style="background:${c}"></i>${esc(l)}</span>`).join('')}</div>`)}`;
  }

  function genes() {
    const db = W.databases.find(x => x.id === st.db);
    const items = (W.top_genes[st.db] || []).map(g => ({ label: g.gene, value: g.isolates, hits: g.hits, key: g.gene }));
    const note = st.db === 'bacmet2' ? `${esc(db.desc)} — genes with ≥80% amino-acid identity.` : `${esc(db.desc)} — ${fmt(db.total_hits)} hits across ${db.isolates_with_hits} isolates (${fmt(db.unique_genes)} unique genes).`;
    return App.card('Most prevalent genes by database', note,
      `<div class="toolbar">${App.chips('rsDbChip', W.databases.map(d => [d.id, `<span class="mono">${esc(d.id)}</span>`, d.unique_genes]), st.db)}</div>
       ${App.chart.hbars(items, { mono: true, labelWidth: 250, color: 'var(--s2)', sub: d => `${fmt(d.hits)} hits`, valueFmt: d => `<b>${fmt(d.value)}</b> <span class="faint">${pct(d.value, meta.valid_assemblies, 0)}</span>`, attr: d => ['ncbi', 'resfinder', 'plasmidfinder'].includes(st.db) ? `data-act="rsGene" data-v="${esc(d.key)}"` : '' })}
       <p class="card-foot">Bar = isolates carrying the gene (of ${meta.valid_assemblies}); hover for total hits.${['ncbi', 'resfinder', 'plasmidfinder'].includes(st.db) ? ' Select a gene to list its isolates in the explorer.' : ' Per-isolate gene lists for this database are in the downloadable matrix.'}</p>`,
      `<a class="btn btn-sm" href="assets/downloads/genomics/abricate/${esc(st.db)}_summary_cov.tsv" download>${icon('file')}${esc(st.db)} matrix</a>`);
  }

  function carbapenemases() {
    const carb = A.acq_carbapenemase_genes.map(g => ({ label: g.gene, value: g.isolates, key: g.gene }));
    const fam = new Map();
    A.acq_carbapenemase_genes.forEach(g => { const f = g.gene.replace(/^bla/, '').replace(/-\d+$/, ''); const k = /^OXA/.test(f) ? (/OXA-(23|235)$/.test(g.gene.replace(/^bla/, '')) ? 'OXA-23 / OXA-235 (Acinetobacter)' : 'OXA-48-like') : f; fam.set(k, (fam.get(k) || 0) + g.isolates); });
    let famSorted = App.sortedCounts(fam);
    if (famSorted.length > 4) { const tail = famSorted.slice(3); famSorted = [...famSorted.slice(0, 3), [`Other (${tail.map(t => t[0]).join(', ')})`, tail.reduce((s, t) => s + t[1], 0)]]; }
    const famParts = famSorted.map(([k, v], i) => ({ key: k, label: k, value: v, color: ['var(--s5)', 'var(--s3)', 'var(--s1)', 'var(--s-other)'][i] || 'var(--s-other)', ink: i === 1 || i === 3 ? '#111827' : '#fff' }));
    const classes = (st.cls === 'ncbi' ? A.ncbi_classes : A.card_classes).map(c => ({ label: App.title(c.name), value: c.isolates }));
    const crit = [['CARB', 'Acquired carbapenemase', meta.acq_carbapenemase_isolates], ['ESBL', 'ESBL', meta.esbl_positive_isolates], ['RMT', '16S rMTase', meta.rmtase_positive_isolates], ['MEC', 'mecA', meta.mrsa_mec_positive_isolates], ['VAN', 'van', meta.van_positive_isolates]];
    return `<div class="kpis">${crit.slice(0, 4).map(([k, l, v]) => App.kpi({ label: l + '+', value: `${v} <small>${pct(v, meta.valid_assemblies)}</small>`, sub: 'of valid assemblies', icon: 'shield', href: App.href('explorer', 'all', { f: k }) })).join('')}</div>
      <div class="grid g2">
        ${App.card('Acquired carbapenemase variants', 'Isolates carrying each variant (NCBI AMRFinderPlus). Select a variant to list its isolates.', App.chart.hbars(carb, { mono: true, labelWidth: 120, color: 'var(--s5)', attr: d => `data-act="rsGene" data-v="${esc(d.key)}"` }))}
        <div class="grid" style="align-content:start">
          ${App.card('Carbapenemase families', 'Gene-carriage events grouped by enzyme family (an isolate can carry several).', App.chart.segbar(famParts, { legend: 'list', unit: 'carriage events' }))}
          ${(() => {
            const v = W.samples.filter(s => s.qc !== 'EMPTY');
            const ndm = v.filter(s => s.carb.some(g => /NDM/.test(g)));
            const both = ndm.filter(s => s.carb.some(g => /OXA-(48|162|181|204|232|244|484|245)\b/.test(g)));
            const multi = v.filter(s => s.carb.length > 1);
            return App.note(`${ndm.length} isolates carry an NDM variant; <b>${both.length}</b> of them also carry an OXA-48-like gene. ${multi.length} isolates carry two or more acquired carbapenemase genes. <a href="${App.href('explorer', 'all', { f: 'CARB' })}">List carbapenemase-positive isolates</a>.`);
          })()}
        </div>
      </div>
      ${App.card('Antimicrobial class prevalence', 'Isolates with ≥1 gene predicted to affect each class.', `<div class="toolbar">${App.seg('rsCls', [['ncbi', 'NCBI AMRFinderPlus'], ['card', 'CARD']], st.cls, 'Class source')}</div>${App.chart.hbars(classes, { labelWidth: 220, color: 'var(--s4)', max: meta.valid_assemblies, valueFmt: d => `<b>${d.value}</b> <span class="faint">${pct(d.value, meta.valid_assemblies, 0)}</span>` })}`)}`;
  }

  function plasmids() {
    const rows = A.plasmid_carb_cooccurrence;
    const cols = [['ndm', 'NDM'], ['oxa_carb', 'OXA carbapenemase'], ['ctxm', 'CTX-M'], ['rmt', '16S rMTase']];
    const body = rows.map(r => `<tr class="clickable" data-act="rsGene" data-v="${esc(r.replicon)}"><td class="mono" style="font-weight:600">${esc(r.replicon)}</td><td class="r"><b>${r.total}</b></td>${cols.map(([k]) => r[k] ? `<td class="h" style="background:${App.chart.heat(r[k], r.total, 'var(--s5)')};color:${App.chart.heatInk(r[k], r.total)}" data-tip="${esc(`${r[k]} of ${r.total} carriers (${Math.round(100 * r[k] / r.total)}%)`)}">${r[k]}</td>` : '<td class="h zero">0</td>').join('')}</tr>`).join('');
    const top = (W.top_genes.plasmidfinder || []).map(g => ({ label: g.gene, value: g.isolates, key: g.gene }));
    return `<div class="grid g-8-4">
      ${App.card('Plasmid replicons × resistance co-carriage', 'Isolates carrying each replicon, and how many of those also carry the determinant (same genome, not necessarily the same plasmid). Select a row to list the isolates.', `<div class="table-wrap"><table class="tbl heat"><thead><tr><th>Replicon</th><th class="r">Isolates</th>${cols.map(([, l]) => `<th class="c">${l}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>`)}
      ${App.card('Most frequent replicons', `PlasmidFinder hits in ${meta.plasmid_positive_isolates} plasmid-positive isolates.`, App.chart.hbars(top, { mono: true, labelWidth: 190, limit: 20, attr: d => `data-act="rsGene" data-v="${esc(d.key)}"` }))}
      </div>${App.note('Co-carriage is computed per genome from short-read assemblies; replicon–gene linkage on the same plasmid needs long-read or contig-level confirmation (see the circular genome map, which marks replicon-bearing contigs).')}`;
  }

  App.view('resistome', {
    title: 'Resistome & mobilome', icon: 'resistome',
    desc: 'Antimicrobial resistance genes, plasmid replicons, virulence factors and biocide/metal resistance from the ABRicate 12-database screen.',
    tabs: { databases: 'Database screen', genes: 'Top genes', carbapenemases: 'Carbapenemases & classes', plasmids: 'Plasmid co-carriage' },
    meta: () => `${App.pill(`ABRicate v${meta.abricate_version}`, 'blue')}${App.pill(`${fmt(meta.total_abricate_hits)} hits`)}`,
    onRoute: (tab, p) => { if (p.get('db')) st.db = p.get('db'); },
    render: tab => ({ genes, carbapenemases, plasmids }[tab] || databases)(),
  });
  Object.assign(App.actions, {
    rsDb: el => App.go('resistome', 'genes', { db: el.dataset.v }),
    rsDbChip: el => { st.db = el.dataset.v; if (location.hash.includes('?')) history.replaceState(null, '', '#resistome/genes'); App.refresh(); },
    rsGene: el => App.go('explorer', 'all', { gene: el.dataset.v }),
    rsCls: el => { st.cls = el.dataset.v; App.refresh(); },
  });
})();
