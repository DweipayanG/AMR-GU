/* AMR Genomics Atlas · canvas heatmap renderer with dendrograms, row annotations, group gaps and hover */
(function () {
  'use strict';
  const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const MONO = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
  const SANS = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';

  /* colour ramps (sequential, single hue, light → dark; reversed brightness in dark mode) */
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mix = (a, b, t) => { const A = hex(a), B = hex(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`; };
  App.ramp = (name = 'blue') => {
    const dark = App.dark();
    const R = { blue: dark ? ['#1e3a5f', '#93c5fd'] : ['#bfdbfe', '#1e3a8a'], red: dark ? ['#4c1d1d', '#fca5a5'] : ['#fee2e2', '#991b1b'], teal: dark ? ['#134e4a', '#5eead4'] : ['#ccfbf1', '#115e59'] }[name] || ['#e2e8f0', '#0f172a'];
    return t => mix(R[0], R[1], Math.max(0, Math.min(1, t)));
  };
  App.rampCss = (name, steps = 6) => { const f = App.ramp(name); return `linear-gradient(90deg, ${Array.from({ length: steps }, (_, i) => f(i / (steps - 1))).join(',')})`; };

  App.heatmap = (host, spec) => {
    const nr = spec.rows.length, nc = spec.cols.length;
    host.innerHTML = '';
    if (!nr || !nc) { host.innerHTML = '<p class="empty">Nothing to draw for this selection.</p>'; return { png() {}, destroy() {} }; }
    const C = { bg: css('--surface'), empty: App.dark() ? '#1b2537' : '#f1f5f9', text: css('--text'), text2: css('--text-2'), text3: css('--text-3'), line: css('--border-strong'), primary: css('--primary') };
    const avail = Math.max(320, host.clientWidth || 900);
    const pad = 8;
    const rowDW = spec.rowDendro ? 64 : 0, colDH = spec.colDendro ? 46 : 0;
    const groups = spec.groupGap !== false && spec.cols.some(c => c.group);
    const gap = groups ? 4 : 0;
    // row label metrics
    let cellH = spec.cellH || (nr > 150 ? 9 : nr > 90 ? 10 : nr > 50 ? 12 : nr > 25 ? 14 : 16);
    const fsR = Math.max(8, Math.min(11, cellH - 1));
    const meas = document.createElement('canvas').getContext('2d');
    meas.font = `${fsR}px ${MONO}`;
    const rowLW = Math.min(220, Math.ceil(Math.max(...spec.rows.map(r => meas.measureText(r.label).width))) + 10);
    const ann = spec.rowAnn || [], annW = ann.length ? ann.length * 11 + 6 : 0;
    const nGroupBreaks = groups ? spec.cols.reduce((n, c, i) => n + (i && c.group !== spec.cols[i - 1].group ? 1 : 0), 0) : 0;
    const left = pad + rowDW + rowLW + annW;
    let cellW = spec.cellW || Math.max(3, Math.min(18, Math.floor((avail - left - pad - nGroupBreaks * gap) / nc)));
    if (spec.square) cellH = cellW;
    const fsC = Math.max(8, Math.min(11, cellW - 1));
    meas.font = `${fsC}px ${spec.colMono === false ? SANS : MONO}`;
    const showColLabels = cellW >= 7;
    const colLH = showColLabels ? Math.min(150, Math.ceil(Math.max(...spec.cols.map(c => meas.measureText(c.label).width))) + 8) : 6;
    const groupH = groups ? 18 : 0;
    const annLH = ann.length ? Math.min(90, Math.ceil(Math.max(...ann.map(a => { meas.font = `10px ${SANS}`; return meas.measureText(a.label).width; }))) + 8) : 0;
    const top = pad + colDH + groupH + Math.max(colLH, annLH) + 4;
    // column x positions
    const colX = new Float64Array(nc); let x = left;
    for (let c = 0; c < nc; c++) { if (groups && c && spec.cols[c].group !== spec.cols[c - 1].group) x += gap; colX[c] = x; x += cellW; }
    const W = Math.ceil(x + pad), H = Math.ceil(top + nr * cellH + pad);
    let dpr = Math.min(2, window.devicePixelRatio || 1); if (W * H * dpr * dpr > 32e6) dpr = 1;

    const wrap = document.createElement('div'); wrap.className = 'hm-wrap';
    const stage = document.createElement('div'); stage.style.cssText = `position:relative;width:${W}px;height:${H}px`;
    const cv = document.createElement('canvas'), ov = document.createElement('canvas');
    [cv, ov].forEach(c => { c.width = W * dpr; c.height = H * dpr; c.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:${H}px`; });
    ov.style.cursor = 'crosshair';
    stage.append(cv, ov); wrap.append(stage); host.append(wrap);
    const g = cv.getContext('2d'); g.scale(dpr, dpr);
    g.fillStyle = C.bg; g.fillRect(0, 0, W, H);

    // cells
    const inset = cellW >= 6 && cellH >= 6 ? 1 : 0;
    for (let r = 0; r < nr; r++) {
      const y = top + r * cellH;
      for (let c = 0; c < nc; c++) {
        const v = spec.M[r * nc + c];
        g.fillStyle = Number.isNaN(v) ? C.empty : spec.color(v, r, c);
        g.fillRect(colX[c], y, cellW - inset, cellH - inset);
      }
    }
    // row labels
    g.textBaseline = 'middle'; g.textAlign = 'right'; g.font = `${fsR}px ${MONO}`;
    spec.rows.forEach((row, r) => { g.fillStyle = row.color || C.text; g.fillText(row.label, pad + rowDW + rowLW - 6, top + r * cellH + cellH / 2 + 0.5); });
    // annotations
    ann.forEach((a, k) => {
      const ax = pad + rowDW + rowLW + 2 + k * 11;
      a.colors.forEach((col, r) => { g.fillStyle = col || C.empty; g.fillRect(ax, top + r * cellH, 9, cellH - inset); });
      g.save(); g.translate(ax + 5, top - 6); g.rotate(-Math.PI / 2); g.textAlign = 'left'; g.font = `10px ${SANS}`; g.fillStyle = C.text2; g.fillText(a.label, 0, 0); g.restore();
    });
    // column labels
    if (showColLabels) {
      g.font = `${fsC}px ${spec.colMono === false ? SANS : MONO}`; g.textAlign = 'left';
      spec.cols.forEach((col, c) => { g.save(); g.translate(colX[c] + cellW / 2 + 0.5, top - 5); g.rotate(-Math.PI / 2); g.fillStyle = col.color || C.text; g.fillText(col.label.length > 34 ? col.label.slice(0, 33) + '…' : col.label, 0, 0); g.restore(); });
    }
    // group labels + brackets
    if (groups) {
      g.font = `600 10px ${SANS}`; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      let start = 0;
      for (let c = 1; c <= nc; c++) {
        if (c === nc || spec.cols[c].group !== spec.cols[c - 1].group) {
          const x0 = colX[start], x1 = colX[c - 1] + cellW, gy = pad + colDH + groupH - 4;
          g.strokeStyle = C.line; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, gy + 2); g.lineTo(x1 - 1, gy + 2); g.stroke();
          const label = spec.cols[start].group || '';
          if (x1 - x0 > 26) { g.fillStyle = C.text2; let t = label; while (t.length > 3 && g.measureText(t).width > x1 - x0 - 2) t = t.slice(0, -2); if (t !== label) t = t.slice(0, -1) + '…'; g.fillText(t, x0, gy - 2); }
          start = c;
        }
      }
    }
    // dendrograms
    const drawDendro = (dd, horizontal) => {
      if (!dd || !dd.nodes.length) return;
      const n = dd.n, byId = new Map(dd.nodes.map(v => [v.id, v]));
      const maxH = Math.max(...dd.nodes.map(v => v.height), 1e-9);
      const pos = new Map(); for (let i = 0; i < n; i++) pos.set(i, i);
      const ht = new Map(); for (let i = 0; i < n; i++) ht.set(i, 0);
      const coord = id => { if (pos.has(id)) return pos.get(id); const v = byId.get(id); const p = (coord(v.left) + coord(v.right)) / 2; pos.set(id, p); ht.set(id, v.height); return p; };
      g.strokeStyle = C.text3; g.lineWidth = 1; g.beginPath();
      dd.nodes.forEach(v => {
        const pa = coord(v.left), pb = coord(v.right), h = v.height / maxH;
        const ha = ht.get(v.left) / maxH, hb = ht.get(v.right) / maxH;
        if (horizontal) { // row dendrogram on the left: leaves at right edge
          const X = h2 => pad + rowDW - 2 - h2 * (rowDW - 6), Y = p => top + p * cellH + cellH / 2;
          g.moveTo(X(ha), Y(pa)); g.lineTo(X(h), Y(pa)); g.lineTo(X(h), Y(pb)); g.lineTo(X(hb), Y(pb));
        } else { // column dendrogram on top: leaves at bottom edge
          const Xc = p => colX[Math.round(p)] !== undefined && Number.isInteger(p) ? colX[p] + cellW / 2 : (colX[Math.floor(p)] + colX[Math.ceil(p)]) / 2 + cellW / 2;
          const Y = h2 => pad + colDH - 2 - h2 * (colDH - 6);
          g.moveTo(Xc(pa), Y(ha)); g.lineTo(Xc(pa), Y(h)); g.lineTo(Xc(pb), Y(h)); g.lineTo(Xc(pb), Y(hb));
        }
      });
      g.stroke();
    };
    drawDendro(spec.rowDendro, true); drawDendro(spec.colDendro, false);

    // hover
    const o = ov.getContext('2d'); o.scale(dpr, dpr);
    const hit = (mx, my) => {
      let c = -1, r = -1;
      if (mx >= left && mx < x) { let lo = 0, hi = nc - 1; while (lo <= hi) { const mid = (lo + hi) >> 1; if (colX[mid] <= mx) { c = mid; lo = mid + 1; } else hi = mid - 1; } if (c >= 0 && mx > colX[c] + cellW) c = -1; }
      if (my >= top && my < top + nr * cellH) r = Math.floor((my - top) / cellH);
      return { r, c };
    };
    let last = '';
    ov.addEventListener('mousemove', e => {
      const b = ov.getBoundingClientRect(), mx = e.clientX - b.left, my = e.clientY - b.top;
      const { r, c } = hit(mx, my); const key = r + ':' + c;
      if (key !== last) {
        last = key; o.clearRect(0, 0, W, H);
        o.strokeStyle = C.primary; o.lineWidth = 1.5;
        if (r >= 0) o.strokeRect(left - 1, top + r * cellH - 0.5, x - left + 1, cellH);
        if (c >= 0) o.strokeRect(colX[c] - 0.5, top - 1, cellW, nr * cellH + 1);
        if (r >= 0 && c >= 0) { o.lineWidth = 2; o.strokeRect(colX[c] - 1, top + r * cellH - 1, cellW + 1, cellH + 1); }
      }
      let html = null;
      if (r >= 0 && c >= 0) html = spec.tip(r, c);
      else if (r >= 0 && mx < left) html = spec.rowTip ? spec.rowTip(r) : null;
      else if (c >= 0 && my < top) html = spec.colTip ? spec.colTip(c) : null;
      if (html) App.showTip(html, e.clientX, e.clientY); else App.hideTip();
    });
    ov.addEventListener('mouseleave', () => { o.clearRect(0, 0, W, H); last = ''; App.hideTip(); });
    ov.addEventListener('click', e => {
      const b = ov.getBoundingClientRect(), { r, c } = hit(e.clientX - b.left, e.clientY - b.top);
      if (r >= 0 && c >= 0 && spec.onCell) spec.onCell(r, c);
      else if (r >= 0 && spec.onRow && e.clientX - b.left < left) spec.onRow(r);
      else if (c >= 0 && spec.onCol && e.clientY - b.top < top) spec.onCol(c);
    });
    return {
      png(filename) { cv.toBlob(b => App.blob(filename, b)); },
      size: { W, H, cellW, cellH },
    };
  };
})();
