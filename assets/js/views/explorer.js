/* Isolate explorer: one integrated, filterable table of every genome record */
(function () {
  'use strict';
  const { esc, fmt, icon, pill } = App;
  const D = App.data, W = D.W;
  const blank = { q: '', qc: '', sch: '', st: '', f: '', conc: '', mconc: '', cmp: '', sp: '', pur: '', mdr: '', gene: '' };
  const st = Object.assign({}, blank);
  const FEATURES = [['', 'All isolates'], ['CARB', 'Acquired carbapenemase+'], ['ESBL', 'ESBL+'], ['RMT', '16S rMTase+'], ['MEC', 'mecA+ (MRSA / MR-CoNS)'], ['VAN', 'van+'], ['MCR', 'mcr+'], ['PLAS', 'Plasmid replicon+'], ['NOVEL', 'Novel MLST profile'], ['MIXED', 'Mixed MLST assembly'], ['POLYMICROBIAL', 'Polymicrobial / trace mixed'], ['NEWLY_TYPED', 'Newly resolved (prior untyped)']];
  const schemes = (() => { const m = new Map(); W.samples.forEach(s => { const k = s.psch && s.psch !== '-' ? s.psch : s.sch; m.set(k, (m.get(k) || 0) + 1); }); return App.sortedCounts(m); })();

  const rows = () => {
    const q = st.q.trim().toLowerCase(), terms = q.split(/\s+/).filter(Boolean);
    return W.samples.filter(s => {
      const m = D.map.get(s.s) || {}, pg = D.pg.get(s.s);
      if (st.qc && s.qc !== st.qc) return false;
      if (st.sch && !(s.sch === st.sch || s.psch === st.sch || (s.sec_m || '').includes(st.sch))) return false;
      if (st.st && !((s.sch === st.sch && s.st === st.st) || (s.psch === st.sch && s.pst === st.st) || (!st.sch && (s.st === st.st || s.pst === st.st)))) return false;
      if (st.conc && (s.tconc || s.conc) !== st.conc) return false;
      if (st.mconc && s.conc !== st.mconc) return false;
      if (st.cmp && m.status !== st.cmp) return false;
      if (st.sp && s.sp !== st.sp) return false;
      if (st.pur && s.pur !== st.pur) return false;
      if (st.mdr && (st.mdr === 'none' ? pg : App.mdr(pg) !== st.mdr)) return false;
      if (st.gene && ![...s.carb, ...(s.carball || []), ...s.esbl, ...s.mec, ...s.rmt, ...s.van, ...s.mcr, ...s.plas, ...(s.ncbi || []), ...(s.resf || [])].includes(st.gene)) return false;
      const f = st.f;
      if (f === 'CARB' && !s.carb.length) return false; if (f === 'ESBL' && !s.esbl.length) return false; if (f === 'RMT' && !s.rmt.length) return false;
      if (f === 'MEC' && !s.mec.length) return false; if (f === 'VAN' && !s.van.length) return false; if (f === 'MCR' && !s.mcr.length) return false; if (f === 'PLAS' && !s.plas.length) return false;
      if (f === 'NOVEL' && s.mst !== 'NOVEL') return false; if (f === 'MIXED' && s.mst !== 'MIXED') return false;
      if (f === 'POLYMICROBIAL' && s.pur !== 'POLYMICROBIAL_MIXED' && s.pur !== 'TRACE_MIXED') return false; if (f === 'NEWLY_TYPED' && !s.new_t) return false;
      if (terms.length) {
        const hay = [s.s, s.sp, s.pur, s.s16, s.rst ? `rST${s.rst}` : '', s.sch, s.psch, s.st ? `ST${s.st}` : '', s.pst ? `ST${s.pst}` : '', s.mst, s.ecoh, s.sec_m, s.cot, m.lab, m.labCode,
          ...s.carb, ...s.esbl, ...s.mec, ...s.rmt, ...s.plas, ...(s.ncbi || []), ...(s.resf || []), ...(s.rpo || []), ...(s.sig || [])].join(' ').toLowerCase();
        if (!terms.every(t => hay.includes(t))) return false;
      }
      return true;
    });
  };

  function table() {
    const cfg = {
      id: 'exTbl', pageSize: 25, noun: 'isolates', rows,
      rowAct: r => `class="clickable" data-act="iso" data-id="${esc(r.s)}"`,
      columns: [
        { k: 's', label: 'Sample', render: r => `<span class="mono" style="font-weight:650;color:var(--link)">${esc(r.s)}</span>` },
        { k: 'sp', label: 'Consensus species · rMLST', render: r => `<div class="nowrap">${r.sp && r.sp !== 'EMPTY_ASSEMBLY' ? App.sp(r.sp) : '<span class="faint">Empty assembly</span>'}</div><div class="mono faint" style="font-size:11px">${r.rst && r.rst !== '-' ? 'rST' + esc(r.rst) : 'rMLST ' + (r.rm_loc ?? 0) + '/53'} ${r.pur === 'POLYMICROBIAL_MIXED' ? pill('mixed', 'warning') : r.pur === 'TRACE_MIXED' ? pill('trace mix') : ''} ${r.qc === 'LOW_LENGTH_WARNING' ? pill('low length', 'warning') : r.qc === 'EMPTY' ? pill('empty file', 'danger') : ''}</div>` },
        { k: 'psch', label: 'MLST', sort: r => `${r.psch || r.sch} ${String(r.pst || r.st).padStart(6, '0')}`, render: r => { const sc = r.psch && r.psch !== '-' ? r.psch : r.sch, stv = r.pst && r.pst !== '-' ? 'ST' + r.pst : (r.st && r.st !== '-' ? 'ST' + r.st : r.mst); return `<span class="mono nowrap" style="font-size:12px">${esc(sc)} <b>${esc(stv)}</b></span>`; } },
        { k: 'lab', label: 'Lab ID · comparison', sort: r => (D.map.get(r.s) || {}).status, render: r => { const m = D.map.get(r.s) || {}; const s = App.STATUS[m.status]; return `<div class="nowrap" style="font-size:12.5px">${s ? `<i style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${s.color};margin-right:6px" data-tip="${esc(s.label)}"></i>` : ''}${m.lab ? `<i>${esc(m.lab)}</i>` : '<span class="faint">no link</span>'}</div>`; } },
        { k: 'mdr', label: 'Lab MDR', sort: r => App.mdr(D.pg.get(r.s)) || 'z', render: r => { const k = App.mdr(D.pg.get(r.s)); return k ? pill(k === 'mdr' ? 'MDR' : k === 'outside' ? 'n/a' : 'unres.', App.MDR[k][1]) : '<span class="faint">—</span>'; } },
        { k: 'key', label: 'Key AMR · plasmids · serotype', sortable: false, render: r => { const all = [...r.carb.map(g => pill(g, 'danger mono')), ...r.mec.map(g => pill(g, 'danger mono')), ...r.rmt.map(g => pill(g, 'warning mono')), ...r.esbl.map(g => pill(g, 'warning mono')), ...r.plas.slice(0, 1).map(g => pill(g, 'mono')), r.ecoh ? pill(r.ecoh, 'blue mono') : ''].filter(Boolean); const b = all.slice(0, 4); return b.length ? `<div class="tags" style="min-width:200px">${b.join('')}${all.length > 4 ? `<span class="pill ghost">+${all.length - 4}</span>` : ''}</div>` : '<span class="faint">—</span>'; } },
        { k: 'ncbi', label: 'NCBI', num: true, sort: r => r.unq.ncbi, render: r => r.unq.ncbi },
        { k: 'plas', label: 'Replicons', num: true, sort: r => r.unq.plasmidfinder, render: r => r.unq.plasmidfinder },
      ],
    };
    return App.table(cfg);
  }

  function view() {
    const chips = [
      st.sp && ['sp', `Species · ${st.sp}`], st.gene && ['gene', `Gene · ${st.gene}`], st.pur && ['pur', `Purity · ${(App.PURITY[st.pur] || {}).label || st.pur}`], st.st && ['st', `ST${st.st}`], st.mconc && ['mconc', `MLST label · ${App.title(st.mconc)}`],
    ].filter(Boolean);
    const n = rows().length;
    return App.card(`Isolate explorer <span class="pill blue" style="margin-left:6px">${n} of ${W.samples.length}</span>`, 'Every genome record with its typing, laboratory link, MDR screen and key resistance determinants. Select a row for the full integrated profile.',
      `<div class="toolbar">
        ${App.search('exQ', st.q, 'Search isolate, species, ST, rST, gene (blaNDM-5, IncX3, O25), lab call…', 'Search', 'grow')}
        <button type="button" class="btn" data-act="exReset">${icon('reset')}Reset</button>
      </div>
      <div class="toolbar" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr))">
        ${App.select('exF', FEATURES, st.f, 'Resistance / typing feature')}
        ${App.select('exQc', [['', 'All statuses'], ['OK', 'QC OK'], ['LOW_LENGTH_WARNING', 'Low length'], ['EMPTY', 'Empty']], st.qc, 'Assembly QC')}
        ${App.select('exSch', [['', 'All schemes'], ...schemes.map(([k, c]) => [k, `${k === '-' ? 'untyped' : k} (${c})`])], st.sch, 'MLST scheme')}
        ${App.select('exCmp', [['', 'All outcomes'], ...Object.entries(App.STATUS).map(([k, s]) => [k, s.label])], st.cmp, 'Lab vs genome ID')}
        ${App.select('exMdr', [['', 'Any'], ['mdr', 'MDR lower bound'], ['unresolved', 'MDR unresolved'], ['outside', 'Outside screen'], ['none', 'No linked AST']], st.mdr, 'Lab MDR screen')}
        ${App.select('exConc', [['', 'All'], ['ALIGNED', 'Aligned'], ['DIVERGENT', 'Divergent'], ['UNTYPED', 'Untyped'], ['UNMAPPED', 'Unmapped'], ['EMPTY', 'Empty']], st.conc, 'Species vs label suffix')}
      </div>
      ${chips.length ? `<div class="chips" style="margin-bottom:12px">${chips.map(([k, l]) => `<span class="filter-chip">${esc(l)}<button type="button" data-act="exClear" data-v="${k}" aria-label="Remove filter">×</button></span>`).join('')}</div>` : ''}
      ${table()}`,
      `<button type="button" class="btn btn-sm btn-primary" data-act="exCsv">${icon('csv')}Export filtered CSV</button>`);
  }

  App.view('explorer', {
    title: 'Isolate explorer', icon: 'explorer',
    desc: 'Search and filter all genome records across QC, taxonomy, MLST, laboratory identification, MDR phenotype and resistome.',
    tabs: { all: 'All isolates' },
    badge: () => W.samples.length,
    meta: () => `${App.pill('Click any row for the full profile', 'blue')}`,
    onRoute: (tab, p) => { if ([...p.keys()].length) { Object.assign(st, blank); Object.keys(blank).forEach(k => { if (p.get(k)) st[k] = p.get(k); }); App.resetPage('exTbl'); } },
    render: () => view(),
  });

  const upd = () => { App.resetPage('exTbl'); App.refresh(); };
  Object.assign(App.actions, {
    exF: el => { st.f = el.value; upd(); }, exQc: el => { st.qc = el.value; upd(); }, exSch: el => { st.sch = el.value; st.st = ''; upd(); },
    exCmp: el => { st.cmp = el.value; upd(); }, exMdr: el => { st.mdr = el.value; upd(); }, exConc: el => { st.conc = el.value; upd(); },
    exClear: el => { st[el.dataset.v] = ''; if (location.hash.includes('?')) history.replaceState(null, '', '#explorer/all'); upd(); },
    exReset: () => { Object.assign(st, blank); if (location.hash.includes('?')) history.replaceState(null, '', '#explorer/all'); upd(); },
    exCsv: () => {
      const DB = W.databases.map(d => d.id);
      const hdr = ['sample', 'filename', 'qc_status', 'contigs', 'total_bp', 'n50', 'gc_pct', 'consensus_species', 'assembly_purity', 'co_occurring_taxa', 'top_16s_species', 'top_16s_pident', 'rmlst_rST', 'rmlst_loci', 'mlst_scheme', 'mlst_st', 'mlst_status', 'validated_scheme', 'validated_st', 'secondary_mlst', 'taxon_label_alignment',
        'whonet_link', 'whonet_source', 'whonet_row', 'whonet_organism', 'id_comparison', 'lab_mdr_screen', ...App.PAIRS.map(p => 'lab_' + p.key), ...DB.map(d => d + '_unique'), 'bacmet2_id80', 'carbapenemases', 'esbl', 'mec', '16s_rmtase', 'van', 'mcr', 'plasmid_replicons', 'ecoh_serotype', 'ncbi_genes'];
      App.csv('amr_atlas_isolates_filtered.csv', hdr, rows().map(s => {
        const m = D.map.get(s.s) || {}, pg = D.pg.get(s.s);
        return [s.s, s.fn, s.qc, s.ctg, s.bp, s.n50, s.gc, s.sp, s.pur, s.cot, s.s16, s.p16, s.rst, s.rm_loc, s.sch, s.st, s.mst, s.psch, s.pst, s.sec_m, s.tconc || s.conc,
          m.link, m.method, m.sourceRow, m.lab, m.status, App.mdr(pg) || '', ...App.PAIRS.map(p => pg && pg.cats[p.cat] ? App.INTERP[pg.cats[p.cat]] : ''), ...DB.map(d => s.unq[d]), s.b80,
          s.carb.join(';'), s.esbl.join(';'), s.mec.join(';'), s.rmt.join(';'), s.van.join(';'), s.mcr.join(';'), s.plas.join(';'), s.ecoh, (s.ncbi || []).join(';')];
      }));
    },
  });
  App.inputs.exQ = App.debounce(el => { st.q = el.value; upd(); }, 120);
})();
