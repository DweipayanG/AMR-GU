/* Project & team */
(function () {
  'use strict';
  const { esc, icon } = App;
  const FUNDING = 'This work was funded by the Gujarat State Biotechnology Mission (GSBTM) under the Network Program on Antimicrobial Resistance, Superbugs, and One Health: Human Health Care Node (Gujarat University) [GSBTM/JD(R&D)/616/21-22/1236].';
  const INST = [
    ['University node', 'Gujarat University', 'Department of Microbiology and Biotechnology', 'gujarat-university.png', true],
    ['Sequencing node', 'Gujarat Biotechnology Research Centre', 'GBRC', 'gbrc.png', false],
    ['Funding agency', 'Gujarat State Biotechnology Mission', 'GSBTM · Grant GSBTM/JD(R&D)/616/21-22/1236', 'gsbtm.png', false],
  ];
  const initials = n => n.replace(/^(Dr\.|Prof\.)\s*/, '').split(/\s+/).map(w => w[0]).slice(0, 2).join('');
  const person = (n, role) => `<div class="person"><span class="avatar">${esc(initials(n))}</span><div><strong>${esc(n)}</strong><div class="muted" style="font-size:12.5px">${esc(role)}</div></div></div>`;

  function team() {
    return `<section class="card"><div class="kicker">Human Health Care Node · Phase 1</div><h2 style="margin:6px 0 2px;font-size:22px;letter-spacing:-.02em">Project team</h2><p class="muted" style="margin:0 0 14px">Department of Microbiology and Biotechnology, Gujarat University</p>
        <div class="people"><div><h4 class="section-h">Principal investigators</h4>${person('Dr. Dweipayan Goswami', 'Principal investigator')}${person('Prof. Rakesh M Rawal', 'Principal investigator')}</div>
        <div><h4 class="section-h">Project staff</h4>${person('Milan Dabhi', 'Project staff')}${person('Rohit Patel', 'Project staff')}</div></div></section>
      <div class="grid g3">${INST.map(([role, name, detail, file, dark]) => `<article class="card inst"><div class="inst-img ${dark ? 'dark' : ''}"><img src="assets/img/${file}" alt="${esc(name)} logo"></div><div class="inst-body"><div class="kicker">${esc(role)}</div><h3 style="margin:4px 0 0;font-size:15px">${esc(name)}</h3><p>${esc(detail)}</p></div></article>`).join('')}</div>`;
  }
  function funding() {
    return `<section class="card"><div class="kicker">Research funding</div><h2 style="margin:6px 0 14px;font-size:22px;letter-spacing:-.02em">Funding acknowledgement</h2><blockquote class="ack" id="ackText">${esc(FUNDING)}</blockquote><div class="drawer-actions"><button type="button" class="btn btn-primary" data-act="copyAck">${icon('copy')}Copy acknowledgement</button></div></section>
      ${App.card('Institutional logo credits', '', `<ul class="prose" style="margin:0;padding-left:18px"><li><b>Gujarat University</b> · supplied by the project team.</li><li><b>GBRC</b> · <a href="https://gbrc.org.in/" target="_blank" rel="noopener">GBRC Shared Lab Facility ↗</a></li><li><b>GSBTM</b> · <a href="https://dstpolicy.gujarat.gov.in/public/assets/btpolicy/document/BT_POLICY_Implementation_Guidelines_Colored_V1_2022-27.pdf#page=1" target="_blank" rel="noopener">Government of Gujarat biotechnology policy guidelines, cover ↗</a></li></ul>`)}`;
  }
  App.view('project', {
    title: 'Project & team', icon: 'project',
    desc: 'AMR Phase 1 · Network Program on Antimicrobial Resistance, Superbugs and One Health — Human Health Care Node, Gujarat University.',
    tabs: { team: 'Team & institutions', funding: 'Funding & credits' },
    render: tab => tab === 'funding' ? funding() : team(),
  });
  App.actions.copyAck = async () => {
    try { await navigator.clipboard.writeText(FUNDING); App.toast('Acknowledgement copied'); }
    catch (e) { const r = document.createRange(); r.selectNodeContents(App.$('ackText')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); App.toast(document.execCommand('copy') ? 'Acknowledgement copied' : 'Text selected — press Ctrl/⌘+C'); }
  };
})();
