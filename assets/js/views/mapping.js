/* Isolate mapping: register, agreement matrix, WHONET linkage audit */
(function () {
  'use strict';
  const { esc, fmt, icon } = App;
  const D = App.data, M = D.M;
  const f = { q: '', status: '', method: '', lab: '', wgs: '', group: '' };
  const mx = { scope: 'pure', rank: 'genus' };
  const au = { q: '', source: '', status: '' };
  const pureCodes = ['agree', 'compatible', 'discordant'];

  /* ---------- register ---------- */
  const matrixEligible = (r, scope) => r.link === 'exact' && r.lab && r.wgs && (scope === 'all' || pureCodes.includes(r.status));
  const matrixPair = (r, rank) => {
    if (rank === 'call') return [r.lab, r.wgs];
    const lab = r.labCode === 'scn' ? 'Staphylococcus' : r.lab.split(' ')[0];
    const genome = r.wgs.includes(',') ? 'Multiple taxa' : r.wgs.startsWith('Unclassified') ? 'Unclassified' : r.genus || 'Unresolved';
    return [lab, genome];
  };
  const matrixMatches = (r, key) => { const [scope, rank, l, w] = JSON.parse(key); if (!matrixEligible(r, scope)) return false; const [a, b] = matrixPair(r, rank); return a === l && b === w; };
  const rows = () => {
    const q = f.q.trim().toLowerCase();
    return M.records.filter(r => (!q || [r.sample, r.key, r.wgs, r.lab, r.labCode].some(v => String(v || '').toLowerCase().includes(q)))
      && (!f.status || r.status === f.status) && (!f.method || r.method === f.method) && (!f.lab || r.lab === f.lab) && (!f.wgs || r.wgs === f.wgs)
      && (!f.group || (f.group === 'exact' && r.link === 'exact') || (f.group.startsWith('purity:') && r.purity === f.group.slice(7)) || (f.group.startsWith('matrix:') && matrixMatches(r, f.group.slice(7)))));
  };
  const drillLabel = () => {
    if (f.group.startsWith('matrix:')) { const [scope, rank, l, w] = JSON.parse(f.group.slice(7)); return `${scope === 'pure' ? 'Comparable pure' : 'All paired'} · ${rank === 'genus' ? 'genus' : 'as reported'} · ${l} → ${w}`; }
    return [f.lab && 'WHONET · ' + f.lab, f.wgs && 'WGS · ' + f.wgs, f.group === 'exact' ? 'Exact identifier links' : f.group.startsWith('purity:') ? (App.PURITY[f.group.slice(7)] || {}).label : ''].filter(Boolean).join(' / ');
  };
  function register() {
    const drill = f.group || f.lab || f.wgs;
    const tbl = App.table({
      id: 'mapTbl', pageSize: 15, noun: 'genome records', rows,
      rowAct: r => `class="clickable" data-act="iso" data-id="${esc(r.sample)}"`,
      columns: [
        { k: 'sample', label: 'Isolate ID', render: r => `<span class="mono" style="font-weight:650;color:var(--link)">${esc(r.sample)}</span>` },
        { k: 'method', label: 'Lab source', render: r => esc(r.method || '—') },
        { k: 'lab', label: 'WHONET call', render: r => r.lab ? `<i>${esc(r.lab)}</i>` : '<span class="faint">—</span>' },
        { k: 'wgs', label: 'Genome consensus', render: r => r.wgs ? `<i>${esc(r.wgs.replaceAll(',', ', '))}</i>` : '<span class="faint">No call</span>' },
        { k: 'status', label: 'Comparison', sort: r => Object.keys(App.STATUS).indexOf(r.status), render: r => App.statusBadge(r.status) },
        { k: 'purity', label: 'Assembly purity', render: r => App.purityBadge(r.purity) },
      ],
    });
    return App.card('Laboratory and genome calls', 'One row per genome record. Select a row to open the full isolate profile (linkage, AST, resistome, typing).',
      `<div class="toolbar">
        ${App.search('mapQ', f.q, 'Isolate ID, GU key or organism', 'Search records')}
        ${App.select('mapStatus', [['', 'All outcomes'], ...Object.entries(App.STATUS).map(([k, s]) => [k, s.label])], f.status, 'Comparison')}
        ${App.select('mapMethod', [['', 'Both sources'], ['VITEK', 'VITEK MIC'], ['Disk', 'Disk diffusion']], f.method, 'Laboratory source')}
        <button type="button" class="btn" data-act="mapReset">${icon('reset')}Reset</button>
      </div>
      ${drill ? `<div class="chips" style="margin-bottom:12px"><span class="filter-chip">${esc(drillLabel())}<button type="button" data-act="mapClear" aria-label="Clear drill-down">×</button></span></div>` : ''}
      ${tbl}`,
      `<button type="button" class="btn btn-sm" data-act="mapCsv">${icon('csv')}Filtered CSV</button>`);
  }

  /* ---------- matrix ---------- */
  function matrix() {
    const rs = M.records.filter(r => matrixEligible(r, mx.scope)), cells = new Map(), lc = new Map(), wc = new Map();
    for (const r of rs) { const [l, w] = matrixPair(r, mx.rank), k = JSON.stringify([l, w]); cells.set(k, (cells.get(k) || 0) + 1); lc.set(l, (lc.get(l) || 0) + 1); wc.set(w, (wc.get(w) || 0) + 1); }
    const freq = m => [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(x => x[0]);
    const labs = freq(lc), wgs = freq(wc), max = Math.max(1, ...cells.values());
    let diag = 0; for (const [k, n] of cells) { const [l, w] = JSON.parse(k); if (l === w) diag += n; }
    const head = `<tr><th scope="col" style="min-width:150px">WHONET ↓ · WGS →</th>${wgs.map(w => `<th scope="col" class="c" style="font-style:${mx.rank === 'call' ? 'italic' : 'normal'}">${esc(w)}</th>`).join('')}<th class="c">Total</th></tr>`;
    const body = labs.map(l => `<tr><th scope="row" style="position:sticky;left:0;background:var(--surface-2);font-weight:600;color:var(--text)">${esc(l)}</th>${wgs.map(w => {
      const n = cells.get(JSON.stringify([l, w])) || 0;
      if (!n) return '<td class="c faint">·</td>';
      const on = l === w;
      return `<td class="c" style="padding:4px"><button type="button" class="heat-cell-btn" style="background:${App.chart.heat(n, max, on ? 'var(--s2)' : 'var(--s5)')};color:${App.chart.heatInk(n, max)}" data-act="mxCell" data-v="${esc(JSON.stringify([mx.scope, mx.rank, l, w]))}" data-tip="${esc(`<b>${esc(l)} → ${esc(w)}</b><br>${n} record${n > 1 ? 's' : ''}`)}">${n}</button></td>`;
    }).join('')}<td class="c"><b>${lc.get(l)}</b></td></tr>`).join('') + `<tr><th scope="row" style="background:var(--surface-2)">Total</th>${wgs.map(w => `<td class="c"><b>${wc.get(w)}</b></td>`).join('')}<td class="c"><b>${rs.length}</b></td></tr>`;
    return `<div class="kpis" style="grid-template-columns:repeat(3,minmax(0,1fr))">
        ${App.kpi({ label: 'Paired records', value: fmt(rs.length), sub: mx.scope === 'pure' ? 'Exact links · QC OK · pure assembly' : 'All exact links with both calls', icon: 'link' })}
        ${App.kpi({ label: mx.rank === 'genus' ? 'Same genus (diagonal)' : 'Identical call (diagonal)', value: `${diag} <small>${App.pct(diag, rs.length)}</small>`, sub: 'Teal cells on the diagonal', icon: 'concordance' })}
        ${App.kpi({ label: 'Off-diagonal', value: `${rs.length - diag} <small>${App.pct(rs.length - diag, rs.length)}</small>`, sub: 'Magenta cells — calls differ at this resolution', icon: 'compare' })}
      </div>` + App.card('WHONET × genome identification', 'Rows are laboratory calls, columns genome calls. Teal = same taxon, magenta = different; shade = number of records. Select a count to list its isolates.',
      `<div class="toolbar">${App.select('mxScope', [['pure', 'Comparable pure assemblies'], ['all', 'All linked records with both calls']], mx.scope, 'Comparison set')}${App.select('mxRank', [['genus', 'Genus'], ['call', 'As reported']], mx.rank, 'Taxonomic resolution')}</div>
       <div class="table-wrap" style="max-height:640px"><table class="tbl compact heat">${head}${body}</table></div>
       <p class="card-foot">${mx.scope === 'pure' ? 'Exact identifier links with interpretable calls and an assembly marked QC OK and PURE.' : 'Includes qualified calls from mixed and fragmentary assemblies — nominal differences there need review.'} A genus-level match can still hide a species-level difference.</p>`);
  }

  /* ---------- audit ---------- */
  const auRows = () => {
    const term = au.q.trim().toUpperCase().replace(/[\s-]/g, ''), byRow = /^\d+$/.test(term);
    return D.AUDIT.filter(r => {
      if (au.source && r.source !== au.source) return false;
      if (au.status && r.status !== au.status) return false;
      if (!term) return true;
      if (byRow) return r.row === Number(term);
      const k = term.replace(/^GU0+(?=\d)/, 'GU');
      return r.key.includes(k) || [r.sample, ...r.candidates].some(s => s.replace(/^GU0+(?=\d)/, 'GU').includes(k)) || (r.organism || '').toUpperCase().includes(term);
    });
  };
  function audit() {
    const sources = App.uniq(D.AUDIT.map(r => r.source)).sort(), statuses = App.uniq(D.AUDIT.map(r => r.status)).sort();
    const counts = App.count(D.AUDIT, 'status');
    const tbl = App.table({
      id: 'audTbl', pageSize: 20, noun: 'laboratory records', rows: auRows,
      columns: [
        { k: 'source', label: 'Source' },
        { k: 'row', label: 'Row', num: true, render: r => r.row },
        { k: 'key', label: 'GU key', render: r => `<span class="mono" style="font-weight:600">${esc(r.key || '—')}</span>` },
        { k: 'organism', label: 'Laboratory organism', render: r => `<i>${esc(r.organism || 'Unresolved')}</i> <span class="faint mono">${esc(r.code)}</span>` },
        { k: 'status', label: 'Linkage status', render: r => App.pill(r.status, r.status === 'Exact identifier' ? 'success' : r.status === 'Candidate only' ? 'warning' : r.status === 'No usable GU key' ? 'danger' : '') },
        { k: 'sample', label: 'Genome record', render: r => r.sample ? App.idBtn(r.sample) : (r.candidates.length ? r.candidates.map(s => `${App.idBtn(s)} <span class="faint">(candidate)</span>`).join(' ') : '<span class="faint">—</span>') },
      ],
    });
    return `<div class="mini-stats">${[...counts].sort((a, b) => b[1] - a[1]).map(([k, n]) => `<button type="button" class="mini" data-act="auStatus" data-v="${esc(k)}" aria-pressed="${au.status === k}"><span>${esc(k)}</span><b>${fmt(n)}</b><small>${App.pct(n, D.AUDIT.length)} of lab records</small></button>`).join('')}</div>`
      + App.card('WHONET record audit', `Trace any of the ${fmt(D.AUDIT.length)} laboratory records to its genome linkage outcome.`,
        App.note('The crosswalk matches the full GU project key from WHONET to the genome sample name, normalising case, spacing, hyphens and leading zeros, then requires the number and suffix to be unique together. Candidate rows share a GU number with a genome and need manual review.')
        + `<div class="toolbar" style="margin-top:14px">${App.search('auQ', au.q, 'e.g. GU447EC, 312 or organism', 'GU key, source row or organism')}${App.select('auSource', [['', 'All sources'], ...sources.map(s => [s, s])], au.source, 'WHONET source')}${App.select('auStatusSel', [['', 'All statuses'], ...statuses.map(s => [s, s])], au.status, 'Linkage status')}<button type="button" class="btn" data-act="auReset">${icon('reset')}Reset</button></div>${tbl}`,
        `<a class="btn btn-sm" href="assets/downloads/mapping/whonet_linkage_audit.csv" download>${icon('csv')}Audit CSV</a>`);
  }

  App.view('mapping', {
    title: 'Isolate mapping', icon: 'mapping',
    desc: 'Trace each WHONET laboratory identification to its whole-genome consensus call — linkage, agreement and audit.',
    tabs: { register: 'Isolate register', matrix: 'Agreement matrix', audit: 'Linkage audit' },
    meta: () => `${App.pill(`${M.totals.links.exact} exact links`, 'success')}${App.pill(`${M.totals.statuses.discordant} different IDs`, 'warning')}`,
    onRoute: (tab, p) => {
      if (tab === 'register' && [...p.keys()].length) { Object.assign(f, { q: '', status: '', method: '', lab: '', wgs: '', group: '' }); ['q', 'status', 'method', 'lab', 'wgs', 'group'].forEach(k => { if (p.get(k)) f[k] = p.get(k); }); App.resetPage('mapTbl'); }
    },
    render: tab => tab === 'matrix' ? matrix() : tab === 'audit' ? audit() : register(),
  });

  const refreshMap = () => { App.resetPage('mapTbl'); App.refresh(); };
  Object.assign(App.actions, {
    mapStatus: el => { f.status = el.value; refreshMap(); },
    mapMethod: el => { f.method = el.value; refreshMap(); },
    mapReset: () => { Object.assign(f, { q: '', status: '', method: '', lab: '', wgs: '', group: '' }); if (location.hash.includes('?')) App.go('mapping', 'register'); else refreshMap(); },
    mapClear: () => { Object.assign(f, { lab: '', wgs: '', group: '' }); if (location.hash.includes('?')) { history.replaceState(null, '', '#mapping/register'); } refreshMap(); },
    mapCsv: () => {
      const cols = ['sample', 'key', 'link', 'method', 'sourceRow', 'labCode', 'lab', 'wgs', 'qc', 'purity', 'status', 'comparison', 'reason'];
      App.csv('filtered_isolate_mapping.csv', cols, rows().map(r => cols.map(k => r[k])));
    },
    mxScope: el => { mx.scope = el.value; App.refresh(); },
    mxRank: el => { mx.rank = el.value; App.refresh(); },
    mxCell: el => App.go('mapping', 'register', { group: 'matrix:' + el.dataset.v }),
    auSource: el => { au.source = el.value; App.resetPage('audTbl'); App.refresh(); },
    auStatusSel: el => { au.status = el.value; App.resetPage('audTbl'); App.refresh(); },
    auStatus: el => { au.status = au.status === el.dataset.v ? '' : el.dataset.v; App.resetPage('audTbl'); App.refresh(); },
    auReset: () => { Object.assign(au, { q: '', source: '', status: '' }); App.resetPage('audTbl'); App.refresh(); },
  });
  App.inputs.mapQ = App.debounce(el => { f.q = el.value; refreshMap(); }, 90);
  App.inputs.auQ = App.debounce(el => { au.q = el.value; App.resetPage('audTbl'); App.refresh(); }, 90);
})();
