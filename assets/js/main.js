/* AMR Genomics Atlas · boot: navigation, global search, start-up */
(function () {
  'use strict';
  const { esc, icon } = App;
  const D = App.data;

  /* primary navigation (vertical) — groups → sections */
  App.NAV = [
    ['Overview', ['overview', 'organisms']],
    ['Phenotype ↔ genotype', ['mapping', 'lab', 'concordance']],
    ['Genomics', ['assembly', 'taxonomy', 'typing', 'resistome', 'heatmaps', 'phylogeny', 'circular']],
    ['Data', ['explorer', 'downloads']],
    ['Project', ['project']],
  ];

  /* ---------- global isolate search (⌘K) ---------- */
  const index = D.ids.map(id => {
    const x = App.iso(id), w = x.w || {}, m = x.m || {};
    const hay = [id, w.sp, m.lab, m.labCode, m.key, w.psch, w.pst && 'ST' + w.pst, w.st && 'ST' + w.st, w.rst && 'rST' + w.rst,
      ...(w.carb || []), ...(w.esbl || []), ...(w.rmt || []), ...(w.mec || []), ...(w.plas || []), ...(w.ncbi || []), w.ecoh].filter(Boolean).join(' ').toLowerCase();
    return { id, hay, x };
  });
  const navIndex = Object.values(App.views).flatMap(v => Object.entries(v.tabs).map(([t, l]) => ({ s: v.id, t, label: `${v.title} · ${l}`, hay: `${v.title} ${l}`.toLowerCase() })));
  let sel = 0, hits = [];
  const results = q => {
    q = q.trim().toLowerCase();
    const terms = q.split(/\s+/).filter(Boolean);
    hits = terms.length ? index.filter(r => terms.every(t => r.hay.includes(t))) : index.slice(0, 0);
    const navs = terms.length ? navIndex.filter(n => terms.every(t => n.hay.includes(t))).slice(0, 4) : [];
    sel = 0;
    const iso = hits.slice(0, 40).map((r, i) => {
      const w = r.x.w || {}, m = r.x.m || {};
      const tags = [w.pst && w.pst !== '-' ? App.pill('ST' + w.pst, 'mono') : '', (w.carb || [])[0] ? App.pill(w.carb[0], 'danger mono') : '', m.status === 'discordant' ? App.pill('ID differs', 'warning') : ''].join('');
      return `<button type="button" class="result ${i === 0 ? 'sel' : ''}" data-act="gsel" data-id="${esc(r.id)}"><span class="mono">${esc(r.id)}</span><span>${App.sp(App.species(r.id))}${m.lab ? ` <span class="faint">· lab ${esc(m.lab)}</span>` : ''}</span><span class="tags">${tags}</span></button>`;
    }).join('');
    const nav = navs.map(n => `<button type="button" class="result" data-act="gnav" data-s="${n.s}" data-t="${n.t}"><span>${icon(App.views[n.s].icon || n.s)}</span><span>${esc(n.label)}</span><span class="pill ghost">Go to</span></button>`).join('');
    if (!terms.length) return `<div class="empty" style="text-align:left;padding:14px 10px">Search ${D.ids.length} isolates by ID, species, lab call, ST/rST, gene (e.g. <span class="mono">blaNDM-5</span>), replicon or serotype. You can also jump to a view by name.</div>`;
    return `${nav}${hits.length ? `<div class="faint" style="font-size:11.5px;padding:6px 10px">${hits.length} isolate${hits.length === 1 ? '' : 's'}${hits.length > 40 ? ' · showing 40' : ''}</div>${iso}` : (nav ? '' : '<div class="empty">No matching isolates.</div>')}`;
  };
  App.actions.search = () => {
    App.openModal(`<div class="modal-head">${icon('search')}<input id="gq" type="search" placeholder="Isolate ID, species, ST, gene, replicon…" autocomplete="off" aria-label="Search isolates"><kbd>esc</kbd></div><div class="modal-body" id="gres">${results('')}</div><div class="modal-foot"><span><kbd>↑</kbd> <kbd>↓</kbd> to move</span><span><kbd>↵</kbd> to open profile</span></div>`, m => {
      const inp = m.querySelector('#gq'); inp.focus();
      inp.addEventListener('input', () => { App.$('gres').innerHTML = results(inp.value); });
      inp.addEventListener('keydown', e => {
        const btns = [...App.$('gres').querySelectorAll('.result')];
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault(); if (!btns.length) return;
          sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + btns.length) % btns.length;
          btns.forEach((b, i) => b.classList.toggle('sel', i === sel)); btns[sel].scrollIntoView({ block: 'nearest' });
        } else if (e.key === 'Enter') { e.preventDefault(); const b = btns.find(x => x.classList.contains('sel')) || btns[0]; if (b) b.click(); }
      });
    });
  };
  App.actions.gsel = el => { App.closeModal(); App.profile.open(el.dataset.id); };
  App.actions.gnav = el => { App.closeModal(); App.go(el.dataset.s, el.dataset.t); };

  /* ---------- boot ---------- */
  App.$('themeBtn').innerHTML = icon(App.dark() ? 'sun' : 'moon');
  if (document.documentElement.classList.contains('pre-rail')) document.body.classList.add('rail');
  if (window.matchMedia) {
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const sys = () => { let saved = null; try { saved = localStorage.getItem('gu-amr-theme'); } catch (e) { /* ignore */ } if (!saved) App.setTheme(mq.matches ? 'dark' : 'light', false); };
    mq.addEventListener ? mq.addEventListener('change', sys) : mq.addListener(sys);
  }
  window.addEventListener('hashchange', () => App.render());
  App.render();
})();
