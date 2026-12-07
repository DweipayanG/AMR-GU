/* Organism profiles: everything about one species on one page */
(function () {
  'use strict';
  const { esc, fmt, pct, icon, pill } = App;
  const D = App.data, W = D.W;
  const valid = W.samples.filter(s => s.qc !== 'EMPTY');
  const spCounts = App.sortedCounts(App.count(valid, 'sp'));
  const st = { sp: spCounts[0][0] };
  const stOf = s => { const t = s.pst && s.pst !== '-' ? s.pst : (s.st && s.st !== '-' ? s.st : ''); return t ? `${s.psch && s.psch !== '-' ? s.psch : s.sch} ST${t}` : 'Untyped'; };

  function view() {
    const rows = valid.filter(s => s.sp === st.sp), n = rows.length;
    const linked = rows.filter(s => D.pg.get(s.s));
    const k = f => rows.filter(f).length;
    const pure = k(s => s.pur === 'PURE'), carb = k(s => s.carb.length), esbl = k(s => s.esbl.length), rmt = k(s => s.rmt.length), mec = k(s => s.mec.length), plas = k(s => s.plas.length);
    const sts = App.sortedCounts(App.count(rows, stOf));
    const mdr = linked.filter(s => App.mdr(D.pg.get(s.s)) === 'mdr').length;
    const carbV = App.sortedCounts(App.count(rows.flatMap(s => s.carb), x => x));
    const cls = App.sortedCounts(App.count(rows.flatMap(s => s.ncls || []), x => x));
    const reps = App.sortedCounts(App.count(rows.flatMap(s => s.plas), x => x));
    const genes = App.sortedCounts(App.count(rows.flatMap(s => s.ncbi || []), x => x));
    const labOrgs = App.sortedCounts(App.count(rows.map(s => (D.map.get(s.s) || {}).lab).filter(Boolean), x => x));
    const tree = App.SPECIES_TREE[st.sp];
    // genotype vs phenotype by drug class
    const gp = App.MECH.map(m => {
      const g = rows.filter(s => { const pm = App.mechOf(m.key, s.s); return pm.families.some(f => f !== 'Chromosomal class C'); }).length;
      const ph = linked.map(s => D.pg.get(s.s).cats[m.cat]).filter(v => v === 'R' || v === 'N');
      return { m, g, R: ph.filter(v => v === 'R').length, det: ph.length };
    }).filter(x => x.g || x.det);
    const split = gp.length ? `<div class="split-bar"><span class="hd">Drug class</span><span class="hd">Genomic mechanism (% of ${n})</span><span class="hd">Lab resistant (% of tested)</span>
      ${gp.map(x => `<a href="${App.href('concordance', 'flows', { mech: x.m.key })}" style="color:var(--text)">${esc(x.m.label)}</a>
        <div class="bar has-label" data-tip="${esc(`${x.g} of ${n} isolates carry a ${x.m.label.toLowerCase()} mechanism gene`)}"><i style="width:${100 * x.g / n}%;background:var(--s1)"></i><span>${Math.round(100 * x.g / n)}%</span></div>
        <div class="bar has-label" data-tip="${esc(x.det ? `${x.R} of ${x.det} linked isolates resistant` : 'No linked laboratory results')}">${x.det ? `<i style="width:${100 * x.R / x.det}%;background:var(--s5)"></i><span>${Math.round(100 * x.R / x.det)}% <small class="faint">n=${x.det}</small></span>` : '<span class="faint" style="left:0;transform:translate(0,-50%)">no lab data</span>'}</div>`).join('')}</div>` : '<p class="empty">No mechanism data.</p>';
    const tbl = App.table({ id: 'orgTbl', pageSize: 12, noun: 'isolates', rows: () => rows, rowAct: s => `class="clickable" data-act="iso" data-id="${esc(s.s)}"`,
      columns: [
        { k: 's', label: 'Isolate', render: s => `<span class="mono" style="font-weight:650;color:var(--link)">${esc(s.s)}</span>` },
        { k: 'mlst', label: 'MLST', sort: stOf, render: s => `<span class="mono nowrap" style="font-size:12px">${esc(stOf(s))}</span>` },
        { k: 'pur', label: 'Purity', render: s => App.purityBadge(s.pur) },
        { k: 'lab', label: 'Lab ID', sort: s => (D.map.get(s.s) || {}).lab, render: s => { const m = D.map.get(s.s) || {}; const c = App.STATUS[m.status]; return `<span class="nowrap" style="font-size:12.5px">${c ? `<i style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${c.color};margin-right:6px"></i>` : ''}${m.lab ? `<i>${esc(m.lab)}</i>` : '<span class="faint">no link</span>'}</span>`; } },
        { k: 'mdr', label: 'Lab MDR', sort: s => App.mdr(D.pg.get(s.s)) || 'z', render: s => { const x = App.mdr(D.pg.get(s.s)); return x ? pill(App.MDR[x][0].replace(' (lower bound)', ''), App.MDR[x][1]) : '<span class="faint">—</span>'; } },
        { k: 'key', label: 'Key determinants', sortable: false, render: s => App.geneTags([...s.carb, ...s.mec, ...s.rmt, ...s.esbl], 'danger', 5) },
        { k: 'plas', label: 'Replicons', num: true, sort: s => s.plas.length, render: s => s.plas.length },
      ] });
    const opts = spCounts.map(([sp, c]) => [sp, `${sp.replaceAll(',', ', ')} (${c})`]);
    const DBBTN = [['ncbi', 'AMR genes (NCBI)'], ['card', 'CARD'], ['resfinder', 'ResFinder'], ['plasmidfinder', 'Plasmid replicons'], ['vfdb', 'Virulence (VFDB)'], ['bacmet2', 'Biocide & metal (BacMet2)']];
    return `<section class="card" style="padding:14px 16px"><div class="org-pick">${App.select('orgSp', opts, st.sp, 'Organism (genome consensus)')}
        <div class="chips">${spCounts.slice(0, 6).map(([sp, c]) => `<button type="button" class="chip-btn" data-act="orgChip" data-v="${esc(sp)}" aria-pressed="${sp === st.sp}"><i>${esc(sp)}</i> <small>${c}</small></button>`).join('')}</div></div></section>
      <div class="kpis">
        ${App.kpi({ label: 'Isolates', value: `${n}`, sub: `${pure} pure · ${n - pure} mixed / fragment`, icon: 'organisms' })}
        ${App.kpi({ label: 'Sequence types', value: `${sts.filter(x => x[0] !== 'Untyped').length}`, sub: sts[0] ? `Most common: ${sts[0][0]} (${sts[0][1]})` : '—', icon: 'typing' })}
        ${App.kpi({ label: 'Carbapenemase+', value: `${carb} <small>${pct(carb, n, 0)}</small>`, sub: carbV[0] ? `Top: ${carbV.slice(0, 2).map(x => x[0]).join(', ')}` : 'None detected', icon: 'shield' })}
        ${App.kpi({ label: 'ESBL+ · 16S rMTase+', value: `${esbl} <small>· ${rmt}</small>`, sub: `${mec ? mec + ' mecA+ · ' : ''}${plas} with plasmid replicons`, icon: 'pill' })}
      </div>
      <div class="grid g-7-5">
        ${App.card('Genotype vs phenotype by drug class', `Left: share of all ${n} isolates carrying an acquired mechanism gene (chromosomal class C enzymes excluded). Right: share of the ${linked.length} exact-linked isolates the laboratory found resistant (MDR lower bound: ${mdr}). Select a class for its mechanism flow.`, split)}
        ${App.card('Laboratory identification of these genomes', 'WHONET organism recorded for exact-linked isolates of this species.', labOrgs.length ? App.chart.hbars(labOrgs.map(([l, c]) => ({ label: l, value: c })), { italic: true, labelWidth: 190 }) : '<p class="empty">No exact WHONET links.</p>')}
      </div>
      <div class="grid g2">
        ${App.card('Sequence types', 'Validated MLST scheme and ST.', App.chart.hbars(sts.slice(0, 15).map(([l, c]) => ({ label: l, value: c })), { mono: true, labelWidth: 210, color: 'var(--s2)' }))}
        ${App.card('Acquired carbapenemase variants', `Carriage events in ${carb} carbapenemase-positive isolates.`, carbV.length ? App.chart.hbars(carbV.map(([g, c]) => ({ label: g, value: c, key: g })), { mono: true, labelWidth: 130, color: 'var(--s5)', attr: d => `data-act="orgGene" data-v="${esc(d.key)}"` }) : '<p class="empty">No acquired carbapenemase genes.</p>')}
      </div>
      <div class="grid g2">
        ${App.card('Predicted resistance classes (NCBI)', `Isolates with ≥1 gene for each class — a genotypic antibiogram.`, App.chart.hbars(cls.slice(0, 18).map(([c, v]) => ({ label: App.title(c), value: v })), { labelWidth: 170, color: 'var(--s4)', max: n, valueFmt: d => `<b>${d.value}</b> <span class="faint">${pct(d.value, n, 0)}</span>` }))}
        ${App.card('Most common AMR genes', 'NCBI AMRFinderPlus genes; select one to list carriers.', App.chart.hbars(genes.slice(0, 18).map(([g, c]) => ({ label: g, value: c, key: g })), { mono: true, labelWidth: 150, max: n, valueFmt: d => `<b>${d.value}</b> <span class="faint">${pct(d.value, n, 0)}</span>`, attr: d => `data-act="orgGene" data-v="${esc(d.key)}"` }))}
      </div>
      <div class="grid g2">
        ${App.card('Plasmid replicons', `${plas} of ${n} isolates carry at least one replicon.`, reps.length ? App.chart.hbars(reps.slice(0, 15).map(([g, c]) => ({ label: g, value: c, key: g })), { mono: true, labelWidth: 200, attr: d => `data-act="orgGene" data-v="${esc(d.key)}"` }) : '<p class="empty">No replicons detected.</p>')}
        ${App.card('Explore further', '', `<div style="display:grid;gap:10px">
          <div><h4>Gene heatmaps for <i>${esc(st.sp)}</i></h4><div class="chips">${DBBTN.map(([db, l]) => `<button type="button" class="chip-btn" data-act="orgHeat" data-v="${db}">${App.icon('heatmap')}${esc(l)}</button>`).join('')}</div></div>
          <div><h4>Related views</h4><div class="chips">
            ${tree ? `<button type="button" class="chip-btn" data-act="orgTree" data-v="${tree}">${App.icon('phylogeny')}Species core-SNP tree</button>` : ''}
            <button type="button" class="chip-btn" data-act="orgExplorer">${App.icon('explorer')}Isolate explorer</button>
            <button type="button" class="chip-btn" data-act="orgHeat" data-v="ncbi" data-tab="cooccur">${App.icon('heatmap')}AMR gene co-occurrence</button>
            <button type="button" class="chip-btn" data-act="orgHeat" data-v="ncbi" data-tab="coloc">${App.icon('plasmid')}Plasmid-borne genes</button>
          </div></div></div>`)}
      </div>
      ${App.card(`All <i>${esc(st.sp)}</i> isolates`, 'Select a row for the full profile.', tbl)}`;
  }

  App.view('organisms', {
    title: 'Organism profiles', icon: 'organisms',
    desc: 'Choose any organism found in the sequenced cohort to see its clones, resistance genes, plasmids, laboratory phenotypes and links into the heatmaps and trees.',
    tabs: { profile: 'Profile' },
    meta: () => App.pill(`${spCounts.length} organisms`, 'blue'),
    onRoute: (tab, p) => { if (p.get('sp') && spCounts.some(x => x[0] === p.get('sp'))) { st.sp = p.get('sp'); App.resetPage('orgTbl'); } },
    render: () => view(),
  });
  Object.assign(App.actions, {
    orgSp: el => { st.sp = el.value; App.resetPage('orgTbl'); App.refresh(); },
    orgChip: el => { st.sp = el.dataset.v; App.resetPage('orgTbl'); App.refresh(); },
    orgGene: el => App.go('explorer', 'all', { sp: st.sp, gene: el.dataset.v }),
    orgHeat: el => App.heatmapGo('sp:' + st.sp, el.dataset.v, el.dataset.tab || 'matrix'),
    orgTree: el => App.go('phylogeny', 'tree', { tree: el.dataset.v }),
    orgExplorer: () => App.go('explorer', 'all', { sp: st.sp }),
  });
})();
