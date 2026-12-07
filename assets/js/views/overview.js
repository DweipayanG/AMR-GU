/* Overview: cohort summary, organisms, watchlist */
(function () {
  'use strict';
  const { esc, fmt, pct, icon } = App;
  const D = App.data, W = D.W, MT = D.M.totals, meta = W.metadata;
  const st = { orgQ: '', orgPur: '', orgSide: 'wgs' };

  function orbit() {
    const order = ['PURE', 'TRACE_MIXED', 'POLYMICROBIAL_MIXED', 'LOW_LENGTH_FRAGMENT', 'EMPTY'];
    const rows = D.M.records.slice().sort((a, b) => order.indexOf(a.purity) - order.indexOf(b.purity) || a.sample.localeCompare(b.sample, undefined, { numeric: true }));
    const n = rows.length, radii = [70, 84, 98, 112, 126];
    const caps = radii.map(r => Math.floor(2 * Math.PI * r / 8.6));
    let i = 0, dots = '';
    radii.forEach((r, ring) => {
      const take = Math.min(caps[ring], n - i);
      for (let j = 0; j < take; j++, i++) {
        const a = (j / take) * Math.PI * 2 - Math.PI / 2, rec = rows[i];
        const p = App.PURITY[rec.purity] || App.PURITY.EMPTY;
        const x = 180 + Math.cos(a) * r, y = 150 + Math.sin(a) * r;
        dots += `<circle class="odot" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.1" fill="${p.hex[1]}" data-act="iso" data-id="${esc(rec.sample)}" data-tip="<b class='mono'>${esc(rec.sample)}</b><br>${esc(p.label)} · ${esc(rec.wgs || 'no genome call')}"/>`;
      }
    });
    const counts = App.count(D.M.records, 'purity');
    const legend = order.filter(k => counts.get(k)).map(k => `<span><i style="background:${App.PURITY[k].hex[1]}"></i>${esc(App.PURITY[k].label)} ${counts.get(k)}</span>`).join('');
    return `<svg class="orbit" viewBox="0 0 360 300" role="img" aria-label="Each dot is one genome record, coloured by assembly purity">
      <circle cx="180" cy="150" r="140" fill="none" stroke="rgba(148,163,184,.25)"/><circle cx="180" cy="150" r="56" fill="rgba(15,23,42,.55)" stroke="rgba(148,163,184,.3)"/>
      ${dots}
      <text x="180" y="152" text-anchor="middle" style="font:700 34px var(--sans);fill:#fff;letter-spacing:-.03em">${n}</text>
      <text x="180" y="172" text-anchor="middle" style="font:650 9.5px var(--sans);fill:#93c5fd;letter-spacing:.18em">GENOMES</text>
    </svg><div class="orbit-legend">${legend}</div>`;
  }

  const valid = W.samples.filter(s => s.qc !== 'EMPTY');
  const flag = k => valid.filter(s => (s[k] || []).length).length;

  function summary() {
    const mdrAll = D.LAB.methods.reduce((t, m) => t + m.classification.reduce((s, g) => s + g.mdr, 0), 0);
    const kpis = [
      { label: 'Genome assemblies', value: `${meta.valid_assemblies} <small>/ ${meta.total_files}</small>`, sub: `${meta.ok_assemblies} QC OK · ${meta.low_len_assemblies} low-length · ${meta.empty_files} empty`, icon: 'dna', href: '#assembly/metrics' },
      { label: 'Laboratory records', value: fmt(MT.labRows), sub: `VITEK MIC ${fmt(MT.labByMethod.VITEK)} · Disk ${fmt(MT.labByMethod.Disk)}`, icon: 'lab', href: '#lab/coverage' },
      { label: 'Exact ID links', value: fmt(MT.links.exact), sub: `${pct(MT.links.exact, MT.genomes)} of genome records`, icon: 'link', href: App.href('mapping', 'register', { group: 'exact' }) },
      { label: 'Different identifications', value: `${MT.statuses.discordant} <small>/ ${MT.pureComparable}</small>`, sub: `${pct(MT.statuses.discordant, MT.pureComparable)} of comparable pure assemblies`, icon: 'compare', href: App.href('mapping', 'register', { status: 'discordant' }) },
      { label: 'Acquired carbapenemase+', value: `${meta.acq_carbapenemase_isolates} <small>${pct(meta.acq_carbapenemase_isolates, meta.valid_assemblies)}</small>`, sub: `blaNDM, blaOXA-48-like, blaOXA-23, blaKPC…`, icon: 'shield', href: App.href('explorer', 'all', { f: 'CARB' }) },
      { label: 'ESBL+ · 16S rMTase+', value: `${meta.esbl_positive_isolates} <small>· ${meta.rmtase_positive_isolates}</small>`, sub: `${meta.mrsa_mec_positive_isolates} mecA+ · ${meta.van_positive_isolates} van+ · ${meta.colistin_mcr_positive_isolates} mcr`, icon: 'pill', href: App.href('explorer', 'all', { f: 'ESBL' }) },
      { label: 'MDR lower bound (lab)', value: `${fmt(mdrAll)} <small>${pct(mdrAll, MT.labRows)}</small>`, sub: 'Retrospective CLSI M100-Ed36 screen', icon: 'warn', href: '#lab/classification' },
      { label: 'Species identified', value: `${meta.unique_species_count}`, sub: `${meta.pure_assemblies} pure · ${meta.mixed_polymicrobial_assemblies + meta.low_level_mixed_assemblies} mixed assemblies`, icon: 'taxonomy', href: '#taxonomy/species' },
    ].map(App.kpi).join('');

    const parts = Object.entries(App.STATUS).map(([k, s]) => ({ key: k, label: s.label, value: MT.statuses[k] || 0, color: s.color, ink: s.ink }));
    const species = App.sortedCounts(App.count(valid, 'sp')).slice(0, 8).map(([sp, n]) => ({ label: sp, value: n, key: sp }));
    const det = [
      ['CARB', 'Acquired carbapenemase', meta.acq_carbapenemase_isolates],
      ['ESBL', 'ESBL gene', meta.esbl_positive_isolates],
      ['RMT', '16S rRNA methyltransferase', meta.rmtase_positive_isolates],
      ['MEC', 'mecA (MRSA / MR-CoNS)', meta.mrsa_mec_positive_isolates],
      ['VAN', 'van operon', meta.van_positive_isolates],
      ['MCR', 'mcr (colistin)', meta.colistin_mcr_positive_isolates],
    ].map(([k, l, v]) => ({ key: k, label: l, value: v }));
    const conc = App.pgConcordance ? App.pgConcordance('strict') : [];
    const pp = v => v == null ? '—' : Math.round(100 * v) + '%';
    const pgRows = conc.length ? `<div class="pg-tiles">${conc.map(c => `<a class="pg-tile" href="#concordance/markers" data-tip="${esc(`<b>${c.pair.label}</b> ↔ ${c.pair.marker}<br>Agreement ${c.agreeTxt} of ${c.det} determinate results<br>Sensitivity ${pp(c.sens)} · specificity ${pp(c.spec)}`)}">${App.chart.ring(c.agree || 0, 1, 'var(--s2)')}<div><b>${c.agreeTxt}</b><strong>${esc(c.pair.label)}</strong><small>↔ ${esc(c.pair.short)} · n=${c.det}</small><small>sens ${pp(c.sens)} · spec ${pp(c.spec)}</small></div></a>`).join('')}</div>` : '';

    const topST = W.mlst_summary.top_sts.slice(0, 8).map(s => ({ label: `${s.scheme} ST${s.st}`, value: s.count, key: s.scheme + '|' + s.st }));
    const carbGenes = W.amr_summary.acq_carbapenemase_genes.slice(0, 8).map(g => ({ label: g.gene, value: g.isolates, key: g.gene }));

    return `
      <section class="hero">
        <div>
          <div class="eyebrow">AMR Phase 1 · Human Health Care Node</div>
          <h2>Phenotype–genotype atlas of ${D.ids.length} clinical isolates</h2>
          <p>Whole-genome typing, resistome and phylogeny for the Gujarat University cohort, linked to WHONET laboratory identifications and antimicrobial susceptibility records.</p>
          <div class="hero-actions">
            <a class="btn btn-primary" href="#mapping/register">${icon('mapping')}Explore isolate mapping</a>
            <a class="btn" href="#concordance/flows">${icon('flow')}Phenotype → mechanism</a>
            <a class="btn" href="#heatmaps/matrix">${icon('heatmap')}Gene heatmaps</a>
            <a class="btn" href="#organisms/profile">${icon('organisms')}Organism profiles</a>
          </div>
          <div class="hero-stats">
            <div><b>${fmt(MT.labRows)}</b>lab records</div>
            <div><b>${fmt(meta.total_abricate_hits)}</b>ABRicate hits · 12 DBs</div>
            <div><b>${W.mlst_summary.schemes.filter(x => x.scheme !== '-' && x.scheme !== 'NOT_RUN_EMPTY').length}</b>MLST schemes</div>
            <div><b>${D.PH.trees.length}</b>phylogenies</div>
          </div>
        </div>
        <div class="orbit-wrap">${orbit()}</div>
      </section>
      <div class="kpis">${kpis}</div>
      <div class="grid g2">
        ${App.card('Identification agreement', `WHONET laboratory call vs genome consensus across all ${MT.genomes} genome records. Select a segment to open those records.`,
          App.chart.segbar(parts, { act: 'ovStatus', legend: 'list', unit: 'records', aria: 'Identification agreement' }),
          `<a class="btn btn-sm" href="#mapping/matrix">Agreement matrix ${icon('right')}</a>`)}
        ${App.card('Genome composition', `Most frequent consensus species among ${valid.length} non-empty assemblies.`,
          App.chart.hbars(species, { italic: true, labelWidth: 190, attr: d => `data-act="ovSpecies" data-v="${esc(d.key)}"` }),
          `<a class="btn btn-sm" href="#overview/organisms">All organisms ${icon('right')}</a>`)}
      </div>
      <div class="grid g2">
        ${App.card('Critical resistance determinants', `Isolates carrying each determinant class (of ${meta.valid_assemblies} valid assemblies). Select a bar to list the isolates.`,
          App.chart.hbars(det, { labelWidth: 200, max: meta.valid_assemblies, valueFmt: d => `<b>${fmt(d.value)}</b> <span class="faint">${pct(d.value, meta.valid_assemblies, 0)}</span>`, attr: d => d.value ? `data-act="ovFeat" data-v="${d.key}"` : '' }))}
        ${App.card('Genotype ↔ phenotype agreement', 'Exact-linked, identification-concordant pure assemblies. Agreement = genomic marker presence matches laboratory resistance.',
          pgRows || '<p class="empty">No linked phenotype data.</p>',
          `<a class="btn btn-sm" href="#concordance/markers">Details ${icon('right')}</a>`)}
      </div>
      <div class="grid g2">
        ${App.card('Leading sequence types', 'Most frequent MLST sequence types (scheme · ST).', App.chart.hbars(topST, { mono: true, labelWidth: 200, color: 'var(--s2)', attr: d => `data-act="ovST" data-v="${esc(d.key)}"` }), `<a class="btn btn-sm" href="#typing/clones">High-risk clones ${icon('right')}</a>`)}
        ${App.card('Acquired carbapenemase variants', 'Isolates carrying each variant (NCBI AMRFinderPlus via ABRicate).', App.chart.hbars(carbGenes, { mono: true, labelWidth: 160, color: 'var(--s5)', attr: d => `data-act="ovGene" data-v="${esc(d.key)}"` }), `<a class="btn btn-sm" href="#resistome/carbapenemases">Resistome ${icon('right')}</a>`)}
      </div>
      ${App.note('<b>Sequencing selection.</b> GBRC sequenced isolates selected for resistance to multiple antibiotics, so frequencies in the sequenced subset describe that selected cohort rather than the full laboratory population. Laboratory counts (1,076 records) cover all WHONET entries.')}`;
  }

  function organisms() {
    const side = st.orgSide;
    let rows, key, note;
    if (side === 'wgs') {
      rows = D.M.records.filter(r => r.wgs && (!st.orgPur || r.purity === st.orgPur)); key = 'wgs';
      note = 'One reported call per non-empty assembly, including mixed and fragment calls.';
    } else {
      rows = D.M.records.filter(r => r.lab && (!st.orgPur || r.purity === st.orgPur)); key = 'lab';
      note = 'WHONET organism recorded for each exact-linked genome record.';
    }
    const values = App.sortedCounts(App.count(rows, key)).filter(([n]) => n.toLowerCase().includes(st.orgQ.toLowerCase()));
    const max = values[0] ? values[0][1] : 1;
    const cards = values.map(([sp, n]) => `<button type="button" class="taxon" data-act="ovOrg" data-v="${esc(sp)}"><span class="row"><i>${esc(sp.replaceAll(',', ', '))}</i><b class="tnum">${n}</b></span><span class="bar"><i style="width:${100 * n / max}%"></i></span><small>${pct(n, rows.length)} of selected records</small></button>`).join('');
    return App.card('Organism calls', note,
      `<div class="toolbar">${App.seg('ovSide', [['wgs', 'Genome consensus'], ['lab', 'WHONET laboratory']], side, 'Call source')}
        <div style="flex:1 1 260px">${App.search('ovOrgQ', st.orgQ, 'Search organism calls', null)}</div>
        <div style="flex:0 0 220px">${App.select('ovOrgPur', [['', 'All assemblies'], ...Object.entries(App.PURITY).filter(([k]) => k !== 'EMPTY').map(([k, p]) => [k, p.label])], st.orgPur)}</div></div>
       <p class="muted" style="font-size:12.5px;margin:0 0 12px">${values.length} call labels · ${rows.length} records</p>
       <div class="taxa" id="ovTaxa">${cards || '<p class="empty">No matching organism calls.</p>'}</div>`);
  }

  function watchlist() {
    const S = W.samples;
    const groups = [
      ['Empty FASTA files', 'Skipped by ABRicate and MLST; re-sequencing or re-upload needed.', S.filter(s => s.qc === 'EMPTY'), 'danger', s => s.s],
      ['Low-length assemblies (<100 kb)', 'Fragmentary output; interpret calls with care.', S.filter(s => s.qc === 'LOW_LENGTH_WARNING'), 'warning', s => `${s.s} · ${fmt(s.bp)} bp`],
      ['Mixed / multi-strain MLST', 'Multiple complete allele sets (10.3–24.6 Mb assemblies).', S.filter(s => s.mst === 'MIXED'), 'warning', s => s.s],
      ['Novel MLST allele profiles', 'Candidate new STs to submit to PubMLST.', S.filter(s => s.mst === 'NOVEL'), 'blue', s => s.s],
      ['Different identification (pure assemblies)', 'Laboratory and genome calls disagree on a QC-OK, pure assembly.', D.M.records.filter(r => r.status === 'discordant').map(r => D.wgs.get(r.sample) || { s: r.sample }), 'danger', s => s.s],
      ['Suffix conflicts & unmatched keys', 'GU number found with a different suffix, or no WHONET counterpart.', D.M.records.filter(r => r.link !== 'exact').map(r => D.wgs.get(r.sample) || { s: r.sample }), 'warning', s => s.s],
      ['Carbapenemase + 16S rMTase co-carriage', 'Pan-aminoglycoside and carbapenem resistance determinants together.', S.filter(s => s.carb.length && s.rmt.length), 'danger', s => s.s],
      ['Polymicrobial assemblies', 'Co-assembled genomes resolved by 16S, rMLST and rpoB copy number.', S.filter(s => s.pur === 'POLYMICROBIAL_MIXED'), '', s => s.s],
    ];
    return `<div class="grid g2">${groups.map(([t, p, arr, tone, lab]) => `<section class="card"><div class="watch-group"><h4>${esc(t)} <span class="pill ${tone || ''}">${arr.length}</span></h4><p>${esc(p)}</p><div class="chips">${arr.map(s => `<button type="button" class="id-chip ${tone}" data-act="iso" data-id="${esc(s.s)}">${esc(lab(s))}</button>`).join('') || '<span class="faint">None</span>'}</div></div></section>`).join('')}</div>`;
  }

  App.view('overview', {
    title: 'Cohort overview', icon: 'overview', heading: 'Cohort overview',
    desc: 'Antimicrobial resistance surveillance at Gujarat University — laboratory phenotypes and whole-genome evidence in one place.',
    tabs: { summary: 'Summary', organisms: 'Organisms', watchlist: 'Watchlist' },
    meta: () => `${App.pill(`${D.ids.length} genomes`, 'blue')}${App.pill(`${fmt(MT.labRows)} lab records`)}${App.pill('Phase 1', 'success')}`,
    render: tab => tab === 'organisms' ? organisms() : tab === 'watchlist' ? watchlist() : summary(),
  });

  Object.assign(App.actions, {
    ovStatus: el => App.go('mapping', 'register', { status: el.dataset.v }),
    ovSpecies: el => App.go('explorer', 'all', { sp: el.dataset.v }),
    ovFeat: el => App.go('explorer', 'all', { f: el.dataset.v }),
    ovST: el => { const [sch, stv] = el.dataset.v.split('|'); App.go('explorer', 'all', { sch, st: stv }); },
    ovGene: el => App.go('explorer', 'all', { gene: el.dataset.v }),
    ovOrg: el => App.go('mapping', 'register', st.orgSide === 'wgs' ? { wgs: el.dataset.v, group: st.orgPur ? 'purity:' + st.orgPur : '' } : { lab: el.dataset.v }),
    ovSide: el => { st.orgSide = el.dataset.v; App.refresh(); },
    ovOrgPur: el => { st.orgPur = el.value; App.refresh(); },
  });
  App.inputs.ovOrgQ = el => { st.orgQ = el.value; App.refresh(); };
})();
