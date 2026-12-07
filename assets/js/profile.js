/* AMR Genomics Atlas · unified isolate profile drawer (lab call + AST + genome + typing + resistome) */
(function () {
  'use strict';
  const { esc, fmt, icon, pill } = App;
  const D = App.data;

  /* ---------- shared phenotype helpers ---------- */
  App.PAIRS = [
    { key: 'carb', cat: 'Carbapenems', label: 'Carbapenems', marker: 'Acquired carbapenemase gene', short: 'Carbapenemase', genes: w => w.carb || [] },
    { key: 'esc', cat: 'Extended-spectrum cephalosporins', label: 'Extended-spectrum cephalosporins', marker: 'ESBL or carbapenemase gene', short: 'ESBL / carbapenemase', genes: w => [...(w.esbl || []), ...(w.carb || [])] },
    { key: 'ag', cat: 'Aminoglycosides', label: 'Aminoglycosides', marker: '16S rRNA methyltransferase gene', short: '16S rMTase', genes: w => w.rmt || [] },
    { key: 'mec', cat: 'Methicillin surrogate', label: 'Methicillin (S. aureus)', marker: 'mecA / mecC gene', short: 'mec', genes: w => w.mec || [] },
  ];
  App.INTERP = { R: 'Resistant', N: 'Below resistant cutoff', I: 'Indeterminate' };
  App.mdr = pg => {
    if (!pg) return null;
    if (pg.grp === 'other') return 'outside';
    const r = Object.values(pg.cats).filter(v => v === 'R').length;
    return (r >= 3 || pg.cats['Methicillin surrogate'] === 'R') ? 'mdr' : 'unresolved';
  };
  App.MDR = { mdr: ['MDR (lower bound)', 'danger'], unresolved: ['MDR unresolved', ''], outside: ['Outside screen', 'ghost'] };
  App.astCell = v => v ? `<span class="ast ${v}" data-tip="${esc(App.INTERP[v])}">${v === 'N' ? 'S/I' : v === 'I' ? '?' : 'R'}</span>` : '<span class="ast X">·</span>';

  /* ---------- drawer ---------- */
  const P = (App.profile = { id: null, tab: 'summary' });
  const TABS = { summary: 'Summary', lab: 'Lab & AST', resistome: 'Resistome', typing: 'Typing & taxonomy', assembly: 'Assembly' };
  App.drawerOpen = false;

  P.open = (id, tab) => {
    if (!id) return;
    P.id = id; if (tab && TABS[tab]) P.tab = tab;
    P.draw();
    const d = App.$('drawer');
    d.classList.add('open'); d.setAttribute('aria-hidden', 'false');
    App.$('scrim').classList.add('open');
    if (!App.drawerOpen) P._focus = document.activeElement;
    App.drawerOpen = true;
    setTimeout(() => d.querySelector('[data-act="pclose"]')?.focus({ preventScroll: true }), 30);
  };
  P.close = () => {
    const d = App.$('drawer');
    d.classList.remove('open'); d.setAttribute('aria-hidden', 'true');
    if (!App.modalOpen) App.$('scrim').classList.remove('open');
    App.drawerOpen = false;
    if (P._focus && P._focus.focus) P._focus.focus({ preventScroll: true });
  };
  App.$('scrim') && App.$('scrim').addEventListener('click', () => { if (App.modalOpen) App.closeModal(); else P.close(); });

  P.draw = () => {
    const id = P.id, x = App.iso(id), w = x.w || {}, m = x.m || {}, g = x.g || {}, pg = x.pg;
    const sp = App.species(id);
    const mdr = App.mdr(pg);
    const idx = D.ids.indexOf(id);
    const tags = [
      w.qc ? App.qcPill(w.qc) : '',
      w.pur ? `<span class="pill">${App.purityBadge(w.pur).replace('class="status"', 'class="status" style="font-size:11.5px"')}</span>` : '',
      m.status ? `<span class="pill" style="gap:6px"><i style="width:8px;height:8px;border-radius:50%;background:${App.STATUS[m.status].color}"></i>${esc(App.STATUS[m.status].label)}</span>` : '',
      mdr ? pill(App.MDR[mdr][0], App.MDR[mdr][1]) : '',
      (w.carb || []).length ? pill('Carbapenemase+', 'danger') : '',
      (w.mec || []).length ? pill('mecA+', 'danger') : '',
    ].join('');
    const canMap = w.qc && w.qc !== 'EMPTY';
    const inTree = !!D.phy[id];
    App.$('drawer').innerHTML = `
      <div class="drawer-head">
        <div class="drawer-top">
          <div style="min-width:0"><div class="drawer-kicker">Isolate profile</div><h2 class="drawer-title">${esc(id)}</h2>
            <div class="drawer-sub">${App.sp(sp)}${m.lab ? ` <span class="faint">· lab:</span> <i>${esc(m.lab)}</i>` : ''}</div></div>
          <div class="drawer-nav">
            <button type="button" class="icon-btn sm" data-act="pstep" data-d="-1" aria-label="Previous isolate" ${idx <= 0 ? 'disabled' : ''}>${icon('left')}</button>
            <button type="button" class="icon-btn sm" data-act="pstep" data-d="1" aria-label="Next isolate" ${idx >= D.ids.length - 1 ? 'disabled' : ''}>${icon('right')}</button>
            <button type="button" class="icon-btn sm" data-act="pclose" aria-label="Close profile">${icon('close')}</button>
          </div>
        </div>
        <div class="drawer-tags">${tags}</div>
        <div class="drawer-actions">
          ${canMap ? `<button type="button" class="btn btn-sm btn-primary" data-act="pgo" data-s="circular" data-t="map">${icon('circular')}Circular genome map</button>` : ''}
          ${inTree ? `<button type="button" class="btn btn-sm" data-act="pgo" data-s="phylogeny" data-t="tree">${icon('phylogeny')}Locate in phylogeny</button>` : ''}
          ${m.sample ? `<button type="button" class="btn btn-sm" data-act="pgo" data-s="mapping" data-t="register">${icon('mapping')}Mapping register</button>` : ''}
          ${pg ? `<button type="button" class="btn btn-sm" data-act="pgo" data-s="concordance" data-t="matrix">${icon('concordance')}Geno–pheno matrix</button>` : ''}
        </div>
        <nav class="subtabs" aria-label="Profile sections">${Object.entries(TABS).map(([k, l]) => `<button type="button" class="subtab ${k === P.tab ? 'active' : ''}" data-act="ptab" data-v="${k}" ${k === P.tab ? 'aria-current="true"' : ''}>${esc(l)}</button>`).join('')}</nav>
      </div>
      <div class="drawer-body">${(VIEWS[P.tab] || VIEWS.summary)(x)}</div>`;
  };

  const dl = (pairs, cls = '') => `<dl class="dl ${cls}">${pairs.filter(Boolean).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v == null || v === '' ? '—' : v}</dd></div>`).join('')}</dl>`;
  const group = (title, arr, tone, note) => `<div class="gene-group"><h5>${esc(title)} <span>${(arr || []).length}</span></h5>${note ? `<div class="faint" style="font-size:12px">${note}</div>` : ''}${App.geneTags(arr, tone)}</div>`;

  const VIEWS = {
    summary(x) {
      const { id, w = {}, m = {}, pg } = x;
      const st = App.STATUS[m.status];
      const cand = (m.candidates || []).length ? App.note(`<b>Candidate for manual review.</b> ${m.candidates.map(c => `${esc(c.key)} · ${esc(c.method)} row ${c.sourceRow} · <i>${esc(c.lab)}</i>`).join('; ')}. The GU number matches and the suffix differs.`, 'warn') : '';
      const cmpLabel = (D.M.comparisonLabels || {})[m.comparison] || m.comparison;
      const pairs = pg ? App.PAIRS.filter(p => pg.cats[p.cat]).map(p => {
        const genes = p.genes(w); const ph = pg.cats[p.cat];
        return `<tr><td>${esc(p.label)}</td><td class="c">${App.astCell(ph)}</td><td>${genes.length ? App.geneTags(genes, 'danger', 4) : '<span class="faint">No marker</span>'}</td></tr>`;
      }).join('') : '';
      return `
        <div class="call-pair"><div class="call-box"><small>WHONET laboratory ID</small><b>${esc(m.lab || 'No confirmed link')}</b></div><div class="call-arrow">${icon('compare')}</div><div class="call-box"><small>Genome consensus</small><b>${esc((m.wgs || App.species(id) || 'No genome call').replaceAll(',', ', '))}</b></div></div>
        ${st ? `<div>${App.statusBadge(m.status)} <span class="muted" style="font-size:13px;margin-left:6px">${esc(m.reason || '')}</span></div>` : ''}
        ${cand}
        ${dl([
          ['Record linkage', esc((D.M.linkLabels || {})[m.link] || m.link || '—')],
          ['Laboratory source', m.method ? `${esc(m.method)} · row ${esc(m.sourceRow)}` : '—'],
          ['Normalized project key', `<span class="mono">${esc(m.key || '—')}</span>`],
          ['WHONET organism code', `<span class="mono">${esc(m.labCode || '—')}</span>`],
          ['Nominal comparison', esc(cmpLabel || '—')],
          ['Within-cohort ANI', esc(App.ANI[m.ani] || m.ani || '—')],
        ])}
        ${pg ? `<div><h3 class="section-h">Genotype ↔ phenotype snapshot</h3><div class="table-wrap"><table class="tbl compact"><thead><tr><th>Drug class</th><th class="c">Lab result</th><th>Genomic marker</th></tr></thead><tbody>${pairs || '<tr><td colspan="3" class="empty">No screened category for this laboratory organism group.</td></tr>'}</tbody></table></div>
          <p class="faint" style="font-size:12px;margin:8px 0 0">R = resistant by the retrospective CLSI M100-Ed36 screen; S/I = below the resistant cutoff; ? = indeterminate bound. <a href="#concordance/markers">How concordance is assessed</a>.</p></div>` : ''}
        <div><h3 class="section-h">Critical resistance determinants</h3><div style="display:grid;gap:12px">
          ${group('Acquired carbapenemases', w.carb, 'danger')}
          ${group('ESBL genes', w.esbl, 'warning')}
          ${group('16S rRNA methyltransferases', w.rmt, 'danger')}
          ${(w.mec || []).length || (w.van || []).length || (w.mcr || []).length ? group('mec / van / mcr', [...(w.mec || []), ...(w.van || []), ...(w.mcr || [])], 'danger') : ''}
          ${group('Plasmid replicons', w.plas, 'blue')}
        </div></div>`;
    },
    lab(x) {
      const { pg, m = {}, w = {} } = x;
      if (!pg) return App.note(m.link === 'exact' ? 'No laboratory AST record could be read for this link.' : 'This genome has no exact WHONET link, so no laboratory AST results are attached. Candidate links require a manual crosswalk.');
      const mdr = App.mdr(pg);
      const catRows = Object.entries(pg.cats).sort().map(([c, v]) => {
        const drugs = pg.ast.filter(a => a[3] === c).map(a => `${esc(D.drug[a[0]] || a[0])} <span class="mono faint">${esc(a[1])}</span>`).join(', ');
        return `<tr><td>${esc(c)}</td><td class="c">${App.astCell(v)}</td><td class="wrap" style="font-size:12px">${drugs || (c === 'Methicillin surrogate' && pg.mrsaNote ? 'Laboratory MRSA annotation' : '—')}</td></tr>`;
      }).join('');
      const astRows = pg.ast.map(a => `<tr><td>${esc(D.drug[a[0]] || a[0])}</td><td class="mono" style="font-size:11.5px">${esc(a[0])}</td><td class="mono r">${esc(a[1])}</td><td class="c">${a[2] ? App.astCell(a[2]) : '<span class="faint">—</span>'}</td><td class="r mono" style="font-size:11.5px">${a[4] != null ? (pg.m === 'disk' ? '≤' + a[4] + ' mm' : '≥' + a[4]) : ''}</td></tr>`).join('');
      return `
        ${dl([
          ['WHONET source', `${esc(pg.src === 'VITEK' ? 'VITEK MIC' : 'Disk diffusion')} · row ${pg.row}`],
          ['Laboratory organism', `<i>${esc(m.lab || pg.org)}</i> <span class="mono faint">(${esc(pg.org)})</span>`],
          ['Screen group', esc(D.PG.groups[pg.grp] || pg.grp)],
          ['MDR screen', mdr ? pill(App.MDR[mdr][0], App.MDR[mdr][1]) : '—'],
        ])}
        <div><h3 class="section-h">Resistance categories (retrospective screen)</h3>
          <div class="table-wrap"><table class="tbl compact"><thead><tr><th>Category</th><th class="c">Result</th><th>Contributing results</th></tr></thead><tbody>${catRows || '<tr><td colspan="3" class="empty">No category rules for this organism group.</td></tr>'}</tbody></table></div></div>
        <div><h3 class="section-h">All recorded AST results (${pg.ast.length})</h3>
          <div class="table-wrap mid"><table class="tbl compact"><thead><tr><th>Antimicrobial</th><th>Field</th><th class="r">Stored</th><th class="c">Screen</th><th class="r">R cutoff</th></tr></thead><tbody>${astRows}</tbody></table></div>
          <p class="faint" style="font-size:12px;margin:8px 0 0">${pg.m === 'disk' ? 'Zone diameters in mm.' : 'MIC values in µg/mL.'} Results outside the screen rule set are shown as stored and not interpreted. ${esc(D.PG.edition)}.</p></div>`;
    },
    resistome(x) {
      const w = x.w;
      if (!w || w.qc === 'EMPTY') return App.note('No assembly was available for ABRicate screening (empty input file).');
      const cards = D.W.databases.map(db => `<div class="mini"><span class="mono">${esc(db.id)}</span><b>${fmt(w.unq[db.id] || 0)}</b><small>${fmt(w.cnt[db.id] || 0)} hits</small></div>`).join('');
      return `
        <div><h3 class="section-h">ABRicate 12-database hit matrix <span class="faint" style="text-transform:none;letter-spacing:0;font-weight:500">· unique genes (hits)</span></h3><div class="mini-stats">${cards}</div></div>
        ${group('Acquired carbapenemases', w.carb, 'danger')}
        ${group('All NCBI carbapenem-associated genes', w.carball, 'danger', 'Includes intrinsic and chromosomal β-lactamases reported by AMRFinderPlus.')}
        ${group('ESBL genes', w.esbl, 'warning')}
        ${group('16S rRNA methyltransferases', w.rmt, 'danger')}
        ${group('mecA / van / mcr', [...w.mec, ...w.van, ...w.mcr], 'danger')}
        ${group('NCBI AMRFinderPlus genes', w.ncbi)}
        ${group('NCBI resistance classes', w.ncls, 'blue')}
        ${group('ResFinder genes', w.resf)}
        ${group('PlasmidFinder replicons', w.plas, 'blue')}
        ${w.ecoh ? `<div class="gene-group"><h5>EcoH serotype</h5><div>${pill(w.ecoh, 'blue mono')}</div></div>` : ''}
        ${group(`BacMet2 genes ≥80% aa identity (${w.b80} total, first 40)`, w.b80g, 'success')}`;
    },
    typing(x) {
      const { w = {}, g = {}, ph = {} } = x;
      if (!x.w) return App.note('No genome summary is available for this record.');
      return `
        <div><h3 class="section-h">Taxonomy</h3>${dl([
          ['Consensus species', App.sp(w.sp)],
          ['Genus', w.gen ? `<i>${esc(w.gen)}</i>` : '—'],
          ['rMLST species (support)', w.rm_sp ? `<i>${esc(w.rm_sp)}</i> (${w.rm_sup}%)` : '—'],
          ['16S rRNA top hit', w.s16 ? `<i>${esc(w.s16)}</i> · ${esc(w.p16)}% · ${w.c16} cop${w.c16 === 1 ? 'y' : 'ies'}` : '—'],
          ['Assembly purity', App.purityBadge(w.pur)],
          ['Label alignment', w.tconc || w.conc ? pill(w.tconc || w.conc, (w.tconc || w.conc) === 'ALIGNED' ? 'success' : 'warning') : '—'],
          ['ANI best pure reference', ph.ani_ref ? `<span class="mono">${esc(ph.ani_ref)}</span> · ${esc(ph.ani_pct)}%` : (g.ani ? fmt(g.ani, 2) + '%' : '—')],
          ['ANI validation', esc(App.ANI[g.aniState || ph.ani_st] || '—')],
        ])}${w.cot ? App.note(`<b>Co-occurring taxa:</b> ${esc(w.cot)}`, 'warn') : ''}</div>
        <div><h3 class="section-h">MLST</h3>${dl([
          ['Validated scheme · ST', w.psch && w.psch !== '-' ? `<span class="mono">${esc(w.psch)} · ST${esc(w.pst)}</span>` : '—'],
          ['Raw MLST call', `<span class="mono">${esc(w.sch)} · ${esc(w.st)}</span>`],
          ['MLST status · score', `${pill(w.mst || '—', w.mst === 'PERFECT' ? 'success' : w.mst === 'NOVEL' ? 'blue' : 'warning')} ${w.msc != null ? `<span class="muted">score ${w.msc}</span>` : ''}`],
          ['Secondary / dual MLST', w.sec_m ? `<span class="mono">${esc(w.sec_m)}</span>` : '—'],
          ['Filtered cross-genus artifact', w.art_m ? `<span class="mono" style="color:var(--danger)">${esc(w.art_m)}</span>` : '—'],
          ['Newly resolved (prior untyped)', w.new_t ? 'Yes' : 'No'],
        ])}${w.mal ? `<p class="mono faint" style="font-size:11.5px;margin:8px 0 0;overflow-wrap:anywhere">Alleles: ${esc(w.mal)}</p>` : ''}</div>
        <div><h3 class="section-h">rMLST &amp; marker genes</h3>${dl([
          ['rMLST rST', w.rst && w.rst !== '-' ? `<span class="mono">rST ${esc(w.rst)}</span>` : 'Not assigned'],
          ['rMLST loci (multi-allelic)', `${w.rm_loc ?? '—'}/53 (${w.rm_mul ?? 0})`],
          ['Housekeeping panel', `${w.hk_cnt ?? '—'} hits · ${w.hk_pct ?? '—'}%`],
          ['rpo / sigma genes', `${(w.rpo || []).length} / ${(w.sig || []).length}`],
        ])}
        <div style="display:grid;gap:10px;margin-top:12px">${group('rpo genes', w.rpo, 'success')}${group('Sigma factors', w.sig, 'blue')}</div></div>`;
    },
    assembly(x) {
      const { w = {}, m = {} } = x;
      const bp = w.bp ?? m.bp;
      return `${dl([
        ['File', `<span class="mono">${esc(w.fn || '—')}</span>`],
        ['QC status', w.qc ? App.qcPill(w.qc) : '—'],
        ['Assembly length', bp ? `${fmt(bp)} bp (${App.mb(bp)} Mb)` : 'Empty'],
        ['Contigs', fmt(w.ctg ?? m.contigs)],
        ['N50', bp ? `${fmt(w.n50 ?? m.n50)} bp` : '—'],
        ['GC content', bp ? `${w.gc ?? m.gc}%` : '—'],
        ['Assembly purity', App.purityBadge(w.pur || m.purity)],
        ['Sample label suffix', `<span class="mono">${esc(w.suf || '—')}</span>`],
      ])}${w.cot ? App.note(`<b>Co-detected taxa:</b> ${esc(w.cot)}. Nominal comparisons on mixed assemblies are provisional.`, 'warn') : ''}`;
    },
  };

  App.actions.iso = el => P.open(el.dataset.id, el.dataset.tab);
  App.actions.pclose = () => P.close();
  App.actions.ptab = el => { P.tab = el.dataset.v; P.draw(); App.$('drawer').querySelector('.drawer-body').scrollTop = 0; };
  App.actions.pstep = el => { const i = D.ids.indexOf(P.id) + Number(el.dataset.d); if (D.ids[i]) { P.id = D.ids[i]; P.draw(); } };
  App.actions.pgo = el => {
    const id = P.id; P.close();
    if (el.dataset.s === 'mapping') App.go('mapping', 'register', { q: id });
    else if (el.dataset.s === 'concordance') App.go('concordance', 'matrix', { q: id });
    else App.go(el.dataset.s, el.dataset.t, { s: id });
  };
})();
