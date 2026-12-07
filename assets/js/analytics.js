/* AMR Genomics Atlas · analytics: clustering, Newick utilities, gene matrices, resistance-mechanism classifiers */
(function () {
  'use strict';
  const D = App.data;

  /* ---------- UPGMA (average-linkage) hierarchical clustering ----------
     n items, dist(i, j) -> number. Returns {order, nodes:[{left,right,height,size}], root} where leaf ids are 0..n-1
     and internal node ids are n.. */
  App.hclust = (n, dist) => {
    if (n <= 1) return { order: n ? [0] : [], nodes: [], root: 0 };
    const Dm = new Float64Array(n * n);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const d = dist(i, j); Dm[i * n + j] = d; Dm[j * n + i] = d; }
    const id = Array.from({ length: n }, (_, i) => i), size = new Array(n).fill(1), alive = new Array(n).fill(true);
    const nodes = []; let next = n;
    for (let step = 0; step < n - 1; step++) {
      let best = Infinity, a = -1, b = -1;
      for (let i = 0; i < n; i++) { if (!alive[i]) continue; const row = i * n; for (let j = i + 1; j < n; j++) { if (alive[j] && Dm[row + j] < best) { best = Dm[row + j]; a = i; b = j; } } }
      const node = { id: next, left: id[a], right: id[b], height: best, size: size[a] + size[b] };
      nodes.push(node);
      for (let k = 0; k < n; k++) {
        if (!alive[k] || k === a || k === b) continue;
        const d = (Dm[a * n + k] * size[a] + Dm[b * n + k] * size[b]) / (size[a] + size[b]);
        Dm[a * n + k] = d; Dm[k * n + a] = d;
      }
      alive[b] = false; id[a] = next++; size[a] += size[b];
    }
    const byId = new Map(nodes.map(x => [x.id, x]));
    const order = [];
    const walk = v => { if (v < n) { order.push(v); return; } const x = byId.get(v); walk(x.left); walk(x.right); };
    const root = nodes[nodes.length - 1].id; walk(root);
    return { order, nodes, root, n };
  };
  App.jaccard = (a, b) => { let i = 0, u = 0; for (let k = 0; k < a.length; k++) { const x = a[k], y = b[k]; if (x || y) { u++; if (x && y) i++; } } return u ? 1 - i / u : 0; };

  /* ---------- Newick: parse (ladderized), prune to a set of tips, convert to dendrogram ---------- */
  App.newick = {
    parse(str) {
      let i = 0; const s = str.trim(); const STOP = new Set([',', ')', ':', ';']);
      const read = stop => { let out = ''; while (i < s.length && !stop.has(s[i])) out += s[i++]; return out.trim(); };
      const node = parent => {
        const n = { name: '', len: 0, children: [], parent };
        if (s[i] === '(') { i++; for (;;) { n.children.push(node(n)); if (s[i] === ',') { i++; continue; } if (s[i] === ')') { i++; break; } break; } read(STOP); }
        else n.name = read(STOP);
        if (s[i] === ':') { i++; const v = parseFloat(read(new Set([',', ')', ';']))); n.len = Number.isNaN(v) ? 0 : Math.max(0, v); }
        return n;
      };
      const root = node(null);
      const size = n => { if (!n.children.length) return (n.size = 1); n.size = n.children.reduce((t, c) => t + size(c), 0); n.children.sort((a, b) => a.size - b.size); return n.size; };
      size(root);
      return root;
    },
    /* returns {order:[tip names], nodes:[...], leafIndex} usable as a dendrogram over the given tips; null if <2 tips in tree */
    dendro(root, tips) {
      const want = new Set(tips);
      const prune = n => {
        if (!n.children.length) return want.has(n.name) ? { name: n.name, len: n.len, children: [] } : null;
        const kids = n.children.map(prune).filter(Boolean);
        if (!kids.length) return null;
        if (kids.length === 1) { kids[0].len += n.len; return kids[0]; }
        return { name: '', len: n.len, children: kids };
      };
      const r = prune(root); if (!r || !r.children.length) return null;
      const order = []; const depth = (n, d) => { n.d = d + n.len; if (!n.children.length) order.push(n.name); n.children.forEach(c => depth(c, n.d)); };
      r.len = 0; depth(r, 0);
      let mx = 0; const findMax = n => { mx = Math.max(mx, n.d); n.children.forEach(findMax); }; findMax(r);
      const leafIdx = new Map(order.map((t, k) => [t, k]));
      const nodes = []; let next = order.length;
      const build = n => { if (!n.children.length) return leafIdx.get(n.name); const ids = n.children.map(build); let cur = ids[0]; for (let k = 1; k < ids.length; k++) { const nd = { id: next++, left: cur, right: ids[k], height: mx - n.d }; nodes.push(nd); cur = nd.id; } return cur; };
      const root2 = build(r);
      return { order, nodes, root: root2, n: order.length, maxD: mx };
    },
  };
  App.SPECIES_TREE = { 'Escherichia coli': 'sp_ecoli', 'Klebsiella pneumoniae': 'sp_klebsiella', 'Klebsiella quasipneumoniae': 'sp_klebsiella', 'Pseudomonas aeruginosa': 'sp_paeruginosa', 'Acinetobacter baumannii': 'sp_abaumannii', 'Staphylococcus aureus': 'sp_saureus' };
  const treeCache = {};
  App.treeRoot = key => { if (!treeCache[key]) { const t = (D.PH.trees || []).find(x => x.key === key); treeCache[key] = t ? App.newick.parse(t.newick) : null; } return treeCache[key]; };

  /* ---------- gene matrices (lazy, one file per database) ---------- */
  App.DBS = (D.W.databases || []).map(d => d.id);
  App.genesReady = db => !!(window.AMR_GENES && window.AMR_GENES[db]);
  App.loadGenes = db => App.genesReady(db) ? Promise.resolve(window.AMR_GENES[db]) : App.load(`assets/data/genes/${db}.js`).then(() => window.AMR_GENES[db]);
  /* expand a sample's flat row into Map(geneIndex -> {id, cov, n}) (cached) */
  const rowCache = new Map();
  App.geneRow = (db, sample) => {
    const key = db + '|' + sample; if (rowCache.has(key)) return rowCache.get(key);
    const G = window.AMR_GENES && window.AMR_GENES[db]; const flat = G && G.rows[sample]; const m = new Map();
    if (flat) for (let k = 0; k < flat.length; k += 4) m.set(flat[k], { id: flat[k + 1] / 10, cov: flat[k + 2] / 10, n: flat[k + 3] });
    rowCache.set(key, m); return m;
  };

  /* ---------- NCBI gene metadata (eager) ---------- */
  const NCBI = window.AMR_GENES && window.AMR_GENES.ncbi;
  App.ncbiMeta = new Map(NCBI ? NCBI.genes.map(g => [g[0], { group: g[1], product: g[2], classes: g[3] }]) : []);
  const prod = g => (App.ncbiMeta.get(g) || {}).product || '';

  /* ---------- resistance mechanism classifiers (gene presence → mechanism family) ---------- */
  const carbFamily = g => { const m = prod(g).match(/(OXA-\d+) family/); if (m) return m[1] + '-like'; const n = g.replace(/^bla/, '').match(/^[A-Za-z]+/); return n ? n[0] : g; };
  App.MECH = [
    { key: 'carb', cat: 'Carbapenems', label: 'Carbapenems', note: 'Acquired carbapenemase genes. Porin loss and AmpC/ESBL plus impermeability are not screened.',
      classify: w => { const fam = [...new Set((w.carb || []).map(carbFamily))].sort(); return { primary: fam.length ? fam.join(' + ') : 'None detected', genes: w.carb || [], families: fam }; } },
    { key: 'esc', cat: 'Extended-spectrum cephalosporins', label: 'Extended-spectrum cephalosporins', note: 'Primary mechanism by priority: carbapenemase > CTX-M > other class A ESBL > acquired AmpC > chromosomal class C. A proxy for the ESBL / AmpC phenotype.',
      order: ['Carbapenemase', 'CTX-M ESBL', 'Other class A ESBL', 'Acquired AmpC', 'Chromosomal class C', 'None detected'],
      classify: w => {
        const g = w.ncbi || [], fam = new Set(), genes = [];
        if ((w.carb || []).length) { fam.add('Carbapenemase'); genes.push(...w.carb); }
        g.forEach(x => {
          if (!/^bla/.test(x)) return; const p = prod(x);
          if (/CTX-M/.test(x)) { fam.add('CTX-M ESBL'); genes.push(x); }
          else if (/extended-spectrum class A|extended spectrum class A/i.test(p)) { fam.add('Other class A ESBL'); genes.push(x); }
          else if (/class C/i.test(p) && /^bla(CMY|DHA|FOX|MOX|ACC|LAT|CMH)/.test(x)) { fam.add('Acquired AmpC'); genes.push(x); }
          else if (/class C/i.test(p)) { fam.add('Chromosomal class C'); genes.push(x); }
        });
        const order = this_order('esc');
        const primary = order.find(o => fam.has(o)) || 'None detected';
        return { primary, genes: [...new Set(genes)], families: order.filter(o => fam.has(o)) };
      } },
    { key: 'ag', cat: 'Aminoglycosides', label: 'Aminoglycosides', note: '16S rRNA methyltransferases confer pan-aminoglycoside resistance; modifying enzymes are drug-specific.',
      order: ['16S rMTase', "AAC(6')-I", "AAC(3) / ANT(2'')", 'Other modifying enzymes', 'None detected'],
      classify: w => {
        const fam = new Set(), genes = [];
        (w.rmt || []).forEach(x => { fam.add('16S rMTase'); genes.push(x); });
        (w.ncbi || []).forEach(x => {
          if (/^aac\(6'\)-I/.test(x)) { fam.add("AAC(6')-I"); genes.push(x); }
          else if (/^aac\(3\)|^ant\(2''\)/.test(x)) { fam.add("AAC(3) / ANT(2'')"); genes.push(x); }
          else if (/^(aph|ant|aad|str)/.test(x)) { fam.add('Other modifying enzymes'); genes.push(x); }
        });
        const order = this_order('ag'); return { primary: order.find(o => fam.has(o)) || 'None detected', genes: [...new Set(genes)], families: order.filter(o => fam.has(o)) };
      } },
    { key: 'fq', cat: 'Fluoroquinolones', label: 'Fluoroquinolones', note: 'Plasmid-mediated mechanisms only; gyrA/parC QRDR mutations are not screened by ABRicate, so “none detected” is expected for many resistant isolates.',
      order: ['qnr', "aac(6')-Ib-cr", 'Efflux (oqxAB / qepA)', 'None detected'],
      classify: w => {
        const fam = new Set(), genes = [];
        (w.ncbi || []).forEach(x => { if (/^qnr/.test(x)) { fam.add('qnr'); genes.push(x); } else if (/-cr\d*$/.test(x)) { fam.add("aac(6')-Ib-cr"); genes.push(x); } else if (/^(oqx|qep)/.test(x)) { fam.add('Efflux (oqxAB / qepA)'); genes.push(x); } });
        const order = this_order('fq'); return { primary: order.find(o => fam.has(o)) || 'None detected', genes: [...new Set(genes)], families: order.filter(o => fam.has(o)) };
      } },
    { key: 'tet', cat: 'Tetracyclines', label: 'Tetracyclines', note: 'Minocycline / tetracycline phenotypes vs acquired tet genes.',
      order: ['tet efflux', 'Ribosomal protection', 'tet(X) inactivation', 'None detected'],
      classify: w => {
        const fam = new Set(), genes = [];
        (w.ncbi || []).forEach(x => { if (/^tet\(X/.test(x)) { fam.add('tet(X) inactivation'); genes.push(x); } else if (/^tet\((M|O|Q|S|W|32|36|44)\)/.test(x)) { fam.add('Ribosomal protection'); genes.push(x); } else if (/^tet\(/.test(x)) { fam.add('tet efflux'); genes.push(x); } });
        const order = this_order('tet'); return { primary: order.find(o => fam.has(o)) || 'None detected', genes: [...new Set(genes)], families: order.filter(o => fam.has(o)) };
      } },
    { key: 'mec', cat: 'Methicillin surrogate', label: 'Methicillin (S. aureus)', note: 'Oxacillin MIC / cefoxitin disk vs mecA or mecC.',
      order: ['mecA / mecC', 'None detected'],
      classify: w => { const g = w.mec || []; return { primary: g.length ? 'mecA / mecC' : 'None detected', genes: g, families: g.length ? ['mecA / mecC'] : [] }; } },
  ];
  const CARB_FIX = { 'NDM': 'var(--s5)', 'OXA-48-like': 'var(--s3)', 'NDM + OXA-48-like': 'var(--s1)', 'OXA-23-like': 'var(--s2)', 'NDM + OXA-23-like': 'var(--s6)', 'KPC': 'var(--s4)' };
  App.mechColor = (key, name) => {
    if (name === 'None detected') return 'var(--s-other)';
    if (name === 'Chromosomal class C' || name === 'Other combination') return '#64748b';
    if (key === 'carb') return CARB_FIX[name] || '#64748b';
    const def = App.MECH.find(m => m.key === key); const order = (def.order || []).filter(o => o !== 'None detected' && o !== 'Chromosomal class C');
    return ['var(--s5)', 'var(--s1)', 'var(--s3)', 'var(--s2)', 'var(--s6)'][order.indexOf(name)] || '#64748b';
  };
  function this_order(key) { return App.MECH.find(m => m.key === key).order; }
  App.mechOf = (key, sample) => { const m = App.MECH.find(x => x.key === key); const w = D.wgs.get(sample); return m && w ? m.classify(w) : { primary: 'None detected', genes: [], families: [] }; };
  /* genes relevant to a mechanism class (for heatmap columns), from NCBI classes */
  const CLASS_RE = { carb: /CARBAPENEM/, esc: /CEPHALOSPORIN|CARBAPENEM/, ag: /AMIKACIN|GENTAMICIN|TOBRAMYCIN|KANAMYCIN|AMINOGLYCOSIDE|STREPTOMYCIN|SPECTINOMYCIN/, fq: /QUINOLONE/, tet: /TETRACYCLINE|TIGECYCLINE/, mec: /METHICILLIN/ };
  App.mechGenes = (key, gene) => CLASS_RE[key] ? CLASS_RE[key].test(((App.ncbiMeta.get(gene) || {}).classes || '').toUpperCase()) : false;

  /* ---------- AST value parsing (for MIC / zone plots) ---------- */
  App.parseAst = v => { const m = String(v || '').trim().match(/^([<>]=?|=)?\s*(\d*\.?\d+)$/); if (!m) return null; return { sign: m[1] || '=', x: parseFloat(m[2]) }; };
})();
