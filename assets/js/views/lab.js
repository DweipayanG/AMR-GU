/* Laboratory AST (WHONET): MDR/XDR/PDR screen, test coverage, measurement distributions */
(function () {
  'use strict';
  const { esc, fmt, pct, icon } = App;
  const methods = App.data.LAB.methods;
  const st = { abgCohort: 'all', abgMin: 1, abgView: 'pct', method: 'mic', q: '', sort: 'count', expanded: null, field: null, order: 'value', cMethod: 'all', cohort: 'all' };
  const src = () => methods.find(m => m.id === st.method);
  const cohorts = { all: 'All lab records', exact: 'Exact WGS links', unlinked: 'No exact WGS link' };
  const groupFields = ['rows', 'mdr', 'unresolved', 'outside', 'limited', 'mrsa', 'noted', 'xdrThreshold'];
  const methodSeg = () => App.seg('labMethod', methods.map(m => [m.id, m.name]), st.method, 'Laboratory method');

  function classContext() {
    const selected = methods.filter(m => st.cMethod === 'all' || m.id === st.cMethod);
    const all = st.cohort === 'all';
    const grouped = new Map();
    for (const m of selected) {
      const srcRows = all ? m.classification : [{ ...m.classificationByLink[st.cohort], group: m.id, name: m.name }];
      for (const row of srcRows) { const r = grouped.get(row.group) || { group: row.group, name: row.name }; for (const k of groupFields) r[k] = (r[k] || 0) + (row[k] || 0); grouped.set(row.group, r); }
    }
    const rows = [...grouped.values()], sum = k => rows.reduce((n, r) => n + (r[k] || 0), 0);
    return { selected, all, rows, sum };
  }

  function classification() {
    const { selected, all, rows, sum } = classContext();
    const n = sum('rows'), pae = rows.find(g => g.group === 'pseudomonas');
    const segRows = rows.filter(g => g.group !== 'other');
    const bars = segRows.map(g => {
      const tot = g.rows || 1;
      return `<div class="hb-row" style="grid-template-columns:minmax(140px,240px) minmax(0,1fr) 150px" data-tip="${esc(`<b>${esc(g.name)}</b><br>MDR lower bound ${g.mdr} · unresolved ${g.unresolved} of ${g.rows}`)}"><span class="hb-label">${all ? `<i>${esc(g.name)}</i>` : esc(g.name)}</span>${App.chart.segbar([{ key: 'mdr', label: 'MDR', value: g.mdr, color: 'var(--s5)' }, { key: 'un', label: 'Unresolved', value: g.unresolved, color: 'var(--s-other)' }], { thin: true, noLegend: true, total: tot })}<span class="hb-val"><b>${pct(g.mdr, tot, 0)}</b> MDR · n=${g.rows}</span></div>`;
    }).join('');
    const xdr = all && pae ? `${pae.xdrThreshold} of ${pae.rows} <i>P. aeruginosa</i> records reach the six-of-eight-category numerical threshold and are already included in the MDR count. Broader confirmation is unavailable.` : 'Select “All lab records” to see the numerical XDR screen for <i>P. aeruginosa</i>.';
    const tbl = `<div class="table-wrap"><table class="tbl"><thead><tr><th>${all ? 'Lab organism group' : 'Testing method'}</th><th class="r">Source records</th><th class="r">MDR lower bound</th><th class="r">Unresolved</th><th class="r">Outside screen</th>${all ? '<th class="r">MRSA criterion</th>' : ''}</tr></thead><tbody>${rows.map(g => `<tr><td>${esc(g.name)}</td><td class="r">${fmt(g.rows)}</td><td class="r">${g.group === 'other' && all ? '—' : `<b>${fmt(g.mdr)}</b> <span class="faint">${pct(g.mdr, g.rows, 0)}</span>`}</td><td class="r">${g.group === 'other' && all ? '—' : fmt(g.unresolved)}</td><td class="r">${all && g.group !== 'other' ? '—' : fmt(g.outside)}</td>${all ? `<td class="r">${g.group === 'staph' ? fmt(g.mrsa) : '—'}</td>` : ''}</tr>`).join('')}</tbody></table></div>`;
    return `<div class="toolbar" style="justify-content:space-between">${App.seg('labCMethod', [['all', 'All methods'], ...methods.map(m => [m.id, m.name])], st.cMethod, 'Testing method')}${App.select('labCohort', Object.entries(cohorts), st.cohort, 'Linkage cohort', 'nowrap')}</div>
      <div class="kpis" style="grid-template-columns:repeat(3,minmax(0,1fr))">
        ${App.kpi({ label: 'MDR lower bound', value: `${fmt(sum('mdr'))} <small>${pct(sum('mdr'), n)}</small>`, sub: `of ${fmt(n)} source records`, color: 'var(--s5)' })}
        ${App.kpi({ label: 'MDR unresolved', value: fmt(sum('unresolved')), sub: 'Within the screened organism groups', color: 'var(--s-other)' })}
        ${App.kpi({ label: 'Outside screen', value: fmt(sum('outside')), sub: 'Lab organism outside the selected groups', color: '#64748b' })}
      </div>
      ${App.card('MDR share by group', 'Share of each screened group meeting the MDR lower bound (magenta) vs unresolved (grey).', `<div class="hbars">${bars || '<p class="empty">No screened groups.</p>'}</div>`)}
        ${App.card(all ? 'Resistance classification by lab organism' : 'Resistance classification by testing method', `${esc(cohorts[st.cohort])} · ${fmt(n)} laboratory records · retrospective CLSI M100-Ed36 screen (2026).`, tbl, `<button type="button" class="btn btn-sm" data-act="labCsv" data-v="classification">${icon('csv')}CSV</button>`)}
      <div class="grid g2">
        ${App.card('XDR threshold', '', `<p class="prose" style="margin:0">${xdr}</p>`)}
        ${App.card('PDR assessment', '', '<p class="prose" style="margin:0">Unassigned. Confirming PDR requires evidence across every applicable agent in every category; these panels provide partial coverage.</p>')}
      </div>
      <details class="method"><summary>How to interpret this screen</summary>
        <p>A record contributes to the MDR lower bound when a measured result establishes resistance in three or more eligible antimicrobial categories, or the <i>S. aureus</i> MRSA criterion is met${all ? ` (${sum('mrsa')} records, ${sum('noted')} with an explicit MRSA note)` : ''}. Multiple drugs in one category count once. The screen uses a conservative resistant-only subset of the 2012 Magiorakos non-susceptibility definition, so unresolved records can still be MDR${all ? `; ${sum('limited')} have fewer than three evaluable categories` : ''}. WHONET files hold no structured MDR/XDR/PDR certification or historical breakpoint version.</p>
        <p>Exact WGS links and records without an exact link are disjoint subsets of all lab records; sequencing selection can affect comparisons between them. See the <a href="assets/downloads/mapping/lab_methods.md" target="_blank">methods</a>, <a href="assets/downloads/mapping/lab_breakpoint_rules.csv" download>breakpoint rule table</a>, <a href="https://pubmed.ncbi.nlm.nih.gov/21793988/" target="_blank" rel="noopener">Magiorakos definitions</a> and the <a href="https://clsi.org/resources/breakpoint-implementation-toolkit/" target="_blank" rel="noopener">CLSI toolkit</a>.</p></details>
      <p class="card-foot">WHONET ${selected.length === 1 ? 'source' : 'sources'} ${selected.map(m => `<code>${esc(m.source)}</code>`).join(' · ')}. Each source row is one laboratory record.</p>`;
  }

  const covRows = () => {
    const q = st.q.trim().toLowerCase();
    const rows = src().fields.filter(x => (x.name + ' ' + x.id).toLowerCase().includes(q));
    return rows.sort((a, b) => st.sort === 'alpha' ? a.name.localeCompare(b.name) || a.id.localeCompare(b.id) : b.count - a.count || a.name.localeCompare(b.name));
  };
  const dist = (fld, order) => {
    const values = [...fld.values]; if (order === 'count') values.sort((a, b) => b[1] - a[1]);
    return App.chart.hbars(values.map(([v, n, kind]) => ({ label: v, value: n, color: kind === 'Exact' ? 'var(--s1)' : kind === 'Limit' ? 'var(--s6)' : 'var(--s-other)', tip: `<b class="mono">${esc(v)}</b> · ${esc(kind)}<br>${fmt(n)} records · ${pct(n, fld.count)}` })), { mono: true, labelWidth: 90, valueFmt: d => `<b>${fmt(d.value)}</b> <span class="faint">${pct(d.value, fld.count, 0)}</span>` });
  };
  function coverage() {
    const m = src(), rows = covRows();
    const body = rows.map(x => `<tr class="clickable" data-act="labExpand" data-v="${esc(x.id)}"><td><span class="faint">${st.expanded === x.id ? '▾' : '▸'}</span> ${esc(x.name)}</td><td class="mono" style="font-size:12px">${esc(x.id)}</td><td class="r">${fmt(x.count)} / ${fmt(m.rows)}</td><td style="width:38%"><div class="hb-row" style="grid-template-columns:minmax(0,1fr) 54px;margin:0;width:100%;padding:0"><span class="hb-track"><i style="width:${100 * x.count / m.rows}%"></i></span><span class="hb-val"><b>${pct(x.count, m.rows, 0)}</b></span></div></td></tr>${st.expanded === x.id ? `<tr><td colspan="4" style="background:var(--surface-2)"><h4 style="margin:6px 0 10px">Recorded results for ${esc(x.name)} <span class="mono faint">${esc(x.id)}</span></h4>${dist(x, 'value')}</td></tr>` : ''}`).join('');
    return `<div class="toolbar">${methodSeg()}</div>
      <div class="kpis" style="grid-template-columns:repeat(3,minmax(0,1fr))">
        ${App.kpi({ label: 'Laboratory records', value: fmt(m.rows), sub: 'Rows in this WHONET file', icon: 'lab' })}
        ${App.kpi({ label: 'Records with results', value: `${fmt(m.tested)} <small>${pct(m.tested, m.rows)}</small>`, sub: 'At least one antimicrobial result', icon: 'file' })}
        ${App.kpi({ label: 'Recorded results', value: fmt(m.total), sub: `${m.fields.length} populated antimicrobial fields`, icon: 'pill' })}
      </div>
      ${App.card('Antimicrobial test coverage', 'Share of records with a result for each WHONET field. Select a row to see its stored results.',
        `<div class="toolbar">${App.search('labQ', st.q, 'Drug name or WHONET field', 'Find an antimicrobial')}${App.select('labSort', [['count', 'Most records'], ['alpha', 'Antimicrobial A–Z']], st.sort, 'Sort')}</div>
         <div class="table-wrap tall"><table class="tbl"><thead><tr><th>Antimicrobial</th><th>WHONET field</th><th class="r">Records</th><th>Coverage</th></tr></thead><tbody>${body || '<tr><td colspan="4" class="empty">No fields match.</td></tr>'}</tbody></table></div>
         <p class="card-foot">WHONET source <code>${esc(m.source)}</code></p>`,
        `<button type="button" class="btn btn-sm" data-act="labCsv" data-v="coverage">${icon('csv')}CSV</button>`)}`;
  }

  function measurements() {
    const m = src(); const fld = m.fields.find(x => x.id === st.field) || m.fields[0];
    if (!fld) return App.note('No populated antimicrobial fields in this source.');
    st.field = fld.id;
    const kinds = {}; fld.values.forEach(([, n, k]) => { kinds[k] = (kinds[k] || 0) + n; });
    const unit = m.id === 'mic' ? 'MIC (µg/mL)' : 'Zone diameter (mm)';
    return `<div class="toolbar">${methodSeg()}</div>
      ${App.card('Measurement distribution', `${unit}. Each bar counts records with the same stored result; blue = exact value, sky = reporting limit (≤ / >), grey = category.`,
        `<div class="toolbar">${App.select('labField', [...m.fields].sort((a, b) => a.name.localeCompare(b.name)).map(x => [x.id, `${x.name} · ${x.id}`]), fld.id, 'Antimicrobial field', 'grow')}${App.select('labOrder', [['value', 'Measurement value'], ['count', 'Most frequent']], st.order, 'Order')}</div>
         <div class="mini-stats" style="margin-bottom:16px"><div class="mini"><span>Results</span><b>${fmt(fld.count)}</b><small>${pct(fld.count, m.rows)} of records</small></div><div class="mini"><span>Exact measurements</span><b>${fmt(kinds.Exact || 0)}</b><small>${unit}</small></div><div class="mini"><span>Bounded results</span><b>${fmt(kinds.Limit || 0)}</b><small>${fmt(kinds.Category || 0)} categorical</small></div></div>
         ${dist(fld, st.order)}
         <p class="card-foot">Percentages use the ${fmt(fld.count)} records with a result for <code>${esc(fld.id)}</code>. Inequality signs keep the instrument’s reporting limits.</p>`,
        `<button type="button" class="btn btn-sm" data-act="labCsv" data-v="measurements">${icon('csv')}CSV</button>`)}`;
  }


  function antibiogram() {
    const A = window.AMR_ABG; if (!A) return App.note('Antibiogram data not found. Re-run the build script.', 'warn');
    const c = st.abgCohort, cells = A.cells[c] || {};
    const orgs = A.orgs.filter(o => (c === 'all' ? o[3] : o[4]) >= Number(st.abgMin) && cells[o[0]]);
    const cats = [];
    A.drugs.forEach(([d, n, cat]) => { let g = cats.find(x => x.cat === cat); if (!g) cats.push(g = { cat, drugs: [] }); if (orgs.some(o => cells[o[0]] && cells[o[0]][d])) g.drugs.push([d, n]); });
    const groups = cats.filter(g => g.drugs.length);
    const short = { 'Antipseudomonal penicillins with beta-lactamase inhibitors': 'BL/BLI', 'Extended-spectrum cephalosporins': 'ESC', 'Methicillin surrogate': 'Methicillin' };
    const ramp = App.ramp('red');
    const head1 = `<tr><th rowspan="2" style="min-width:220px;vertical-align:bottom">Laboratory organism</th><th rowspan="2" class="r" style="vertical-align:bottom">Records</th>${groups.map(g => `<th class="grp" colspan="${g.drugs.length}">${esc(short[g.cat] || g.cat)}</th>`).join('')}</tr>`;
    const head2 = `<tr>${groups.map(g => g.drugs.map(([d, n], i) => `<th class="v ${i === 0 ? 'gs' : ''}">${esc(n)}</th>`).join('')).join('')}</tr>`;
    const body = orgs.map(o => `<tr><th scope="row" style="background:var(--surface-2);position:sticky;left:0;z-index:1"><i>${esc(o[1])}</i> <span class="mono faint">${esc(o[0])}</span></th><td class="r">${fmt(c === 'all' ? o[3] : o[4])}</td>${groups.map(g => g.drugs.map(([d, n], i) => {
      const v = (cells[o[0]] || {})[d]; const cls = i === 0 ? 'gs' : '';
      if (!v) return `<td class="h zero ${cls}">·</td>`;
      const [R, N, I] = v, det = R + N; if (!det) return `<td class="h zero ${cls}" data-tip="${esc(`${I} indeterminate results only`)}">?</td>`;
      const f = R / det, low = det < 30;
      const tip = `<i>${esc(o[1])}</i> · <b>${esc(n)}</b><br>${R} resistant / ${det} determinate (${Math.round(100 * f)}% R)${I ? `<br>${I} indeterminate excluded` : ''}${low ? '<br><b>n &lt; 30</b>: interpret with caution (CLSI M39)' : ''}`;
      return `<td class="h ${cls} ${low ? 'low' : ''}" style="background:${ramp(0.08 + 0.92 * f)};color:${f > 0.55 ? '#fff' : 'var(--text)'}" data-tip="${esc(tip)}">${st.abgView === 'pct' ? Math.round(100 * f) : `${R}/${det}`}${st.abgView === 'pct' ? `<small>n=${det}</small>` : ''}</td>`;
    }).join('')).join('')}</tr>`).join('');
    return `<div class="toolbar" style="justify-content:space-between;align-items:end">${App.seg('abgCohort', [['all', 'All lab records'], ['exact', 'Exact WGS links only']], c, 'Cohort')}
        <div style="display:flex;gap:10px;align-items:end">${App.select('abgMin', [[1, 'All organisms'], [10, '≥ 10 records'], [30, '≥ 30 records']], st.abgMin, 'Organisms with')}${App.seg('abgView', [['pct', '% resistant'], ['count', 'R / tested']], st.abgView, 'Cell value')}</div></div>
      ${App.card('Antibiogram (record level)', `Percent of determinate results that are resistant under the retrospective CLSI M100-Ed36 screen, by WHONET organism and antimicrobial (MIC and disk results combined). Italic cells have fewer than 30 results. Only antimicrobials with an organism-specific rule are shown.`,
        `<div class="table-wrap" style="max-height:700px"><table class="tbl compact heat abg pg-table">${head1}${head2}${body}</table></div>
         <div class="hm-legend"><span>0% R <span class="ramp" style="background:${App.rampCss('red')}"></span> 100% R</span><span>· not tested</span><span>? only indeterminate (censored) results</span></div>`)}
      ${App.note('Records are laboratory entries, not unique patients, and the sequenced subset was selected for multidrug resistance — compare the two cohorts with that in mind. Intrinsic resistances are excluded by the rule set (for example ampicillin in Enterobacterales).')}`;
  }

  App.view('lab', {
    title: 'Laboratory AST', icon: 'lab', heading: 'Laboratory susceptibility (WHONET)',
    desc: 'Phenotypic evidence across the WHONET VITEK MIC and disk-diffusion records: resistance classification, test coverage and raw measurements.',
    tabs: { classification: 'MDR / XDR / PDR', antibiogram: 'Antibiogram', coverage: 'Test coverage', measurements: 'Measurements' },
    meta: () => methods.map(m => App.pill(`${m.name} · ${fmt(m.rows)}`)).join(''),
    render: tab => tab === 'coverage' ? coverage() : tab === 'measurements' ? measurements() : tab === 'antibiogram' ? antibiogram() : classification(),
  });

  Object.assign(App.actions, {
    abgCohort: el => { st.abgCohort = el.dataset.v; App.refresh(); }, abgMin: el => { st.abgMin = Number(el.value); App.refresh(); }, abgView: el => { st.abgView = el.dataset.v; App.refresh(); },
    labMethod: el => { st.method = el.dataset.v; st.expanded = null; st.field = null; App.refresh(); },
    labCMethod: el => { st.cMethod = el.dataset.v; App.refresh(); },
    labCohort: el => { st.cohort = el.value; App.refresh(); },
    labSort: el => { st.sort = el.value; App.refresh(); },
    labField: el => { st.field = el.value; App.refresh(); },
    labOrder: el => { st.order = el.value; App.refresh(); },
    labExpand: el => { st.expanded = st.expanded === el.dataset.v ? null : el.dataset.v; App.refresh(); },
    labCsv: el => {
      const m = src(), type = el.dataset.v;
      if (type === 'coverage') App.csv(`WHONET-${m.id}-coverage.csv`, ['source', 'method', 'field', 'antimicrobial', 'records_with_result', 'source_records', 'coverage_percent'], covRows().map(x => [m.source, m.name, x.id, x.name, x.count, m.rows, pct(x.count, m.rows)]));
      else if (type === 'measurements') { const x = m.fields.find(z => z.id === st.field) || m.fields[0]; App.csv(`WHONET-${m.id}-${x.id}-measurements.csv`, ['source', 'method', 'field', 'antimicrobial', 'stored_result', 'kind', 'records', 'records_with_result'], x.values.map(([v, n, k]) => [m.source, m.name, x.id, x.name, v, k, n, x.count])); }
      else { const c = classContext(); App.csv(`WHONET-${st.cMethod}-${st.cohort}-classification.csv`, ['method', 'cohort', c.all ? 'lab_organism_group' : 'testing_method', 'source_records', 'mdr_lower_bound', 'mdr_unresolved', 'outside_screen', 'mrsa_criterion', 'pae_xdr_numeric_threshold'], c.rows.map(g => [c.selected.map(x => x.name).join(' + '), cohorts[st.cohort], g.name, g.rows, g.mdr, g.unresolved, g.outside, c.all ? g.mrsa : '', c.all && g.group === 'pseudomonas' ? g.xdrThreshold : ''])); }
    },
  });
  App.inputs.labQ = App.debounce(el => { st.q = el.value; st.expanded = null; App.refresh(); }, 90);
})();
