// Graphiques SVG minimalistes. Les noms de séries passent toujours par textContent.
const NS = 'http://www.w3.org/2000/svg';
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') el.style.cssText = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.filter((k) => k !== null && k !== undefined && k !== false));
  return el;
}
const s = (tag, attrs, text) => { const el = document.createElementNS(NS, tag); for (const k in attrs) el.setAttribute(k, attrs[k]); if (text !== undefined) el.textContent = text; return el; };

const tip = () => document.getElementById('tip');
function showTip(e, title, rows) {
  const t = tip();
  t.replaceChildren(h('div', {}, title), ...rows.map((r) => h('div', { style: `--c:${r.color}` }, h('i'), h('b', {}, r.value), r.name)));
  t.style.opacity = 1;
  const w = t.offsetWidth, x = e.clientX + 14 + w > innerWidth ? e.clientX - w - 14 : e.clientX + 14;
  t.style.left = Math.max(4, x) + 'px'; t.style.top = Math.min(e.clientY + 12, innerHeight - t.offsetHeight - 6) + 'px';
}
const hideTip = () => { tip().style.opacity = 0; };

const niceStep = (span, n) => { const r = span / n, p = 10 ** Math.floor(Math.log10(r)), m = r / p; return (m > 5 ? 10 : m > 2 ? 5 : m > 1 ? 2 : 1) * p; };

// series: [{name,color,pts:[[x,y]...]}] ; refs: [{x|y,label}]
export function lineChart({ series, xLabel, xFmt = (v) => v, yFmt = (v) => v, yMax, refY, refX, label }) {
  const W = 378, H = 190, L = 34, R = 10, TT = 12, B = 32;
  const xs = series.flatMap((q) => q.pts.map((p) => p[0])), ys = series.flatMap((q) => q.pts.map((p) => p[1]));
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y1 = yMax || Math.max(...ys, refY ? refY.v : 0) * 1.05;
  const X = (v) => L + (v - x0) / (x1 - x0) * (W - L - R), Y = (v) => H - B - Math.min(v, y1 * 1.02) / y1 * (H - B - TT);
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': label });
  const sy = niceStep(y1, 4), sx = niceStep(x1 - x0, 6);
  for (let v = 0; v <= y1; v += sy) { svg.append(s('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), stroke: 'var(--grid)' }), s('text', { x: L - 6, y: Y(v) + 4, 'text-anchor': 'end' }, String(+v.toFixed(2)).replace('.', ','))); }
  for (let v = Math.ceil(x0 / sx) * sx; v <= x1; v += sx) svg.append(s('text', { x: X(v), y: H - B + 15, 'text-anchor': 'middle' }, String(+v.toFixed(2)).replace('.', ',')));
  svg.append(s('text', { x: W - R, y: H - 2, 'text-anchor': 'end' }, xLabel));
  if (refY && refY.v <= y1) svg.append(s('line', { x1: L, x2: W - R, y1: Y(refY.v), y2: Y(refY.v), stroke: 'var(--ink2)', 'stroke-width': 1.5, 'stroke-dasharray': '6 4' }), s('text', { x: L + 4, y: Y(refY.v) - 5 }, refY.label));
  if (refX !== undefined && refX >= x0 && refX <= x1) svg.append(s('line', { x1: X(refX), x2: X(refX), y1: TT, y2: H - B, stroke: 'var(--ink2)' }));
  for (const q of series) {
    const pts = q.pts.filter((p) => p[1] <= y1 * 1.02);
    svg.append(s('path', { d: pts.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join(''), fill: 'none', stroke: q.color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
  }
  const cross = s('line', { y1: TT, y2: H - B, stroke: 'var(--ink)', opacity: 0 }); svg.append(cross);
  const hit = s('rect', { x: L, y: 0, width: W - L - R, height: H - B, fill: 'transparent' }); svg.append(hit);
  hit.addEventListener('pointermove', (e) => {
    const b = svg.getBoundingClientRect(), v = x0 + ((e.clientX - b.left) / b.width * W - L) / (W - L - R) * (x1 - x0);
    cross.setAttribute('x1', X(v)); cross.setAttribute('x2', X(v)); cross.setAttribute('opacity', 0.6);
    showTip(e, xFmt(v), series.map((q) => {
      const inside = v >= q.pts[0][0] - 0.05 && v <= q.pts[q.pts.length - 1][0] + 0.3;
      const p = q.pts.reduce((a, c) => (Math.abs(c[0] - v) < Math.abs(a[0] - v) ? c : a));
      return { color: q.color, name: q.name, value: inside ? yFmt(p[1]) : 'sous le vol' };
    }));
  });
  hit.addEventListener('pointerleave', () => { hideTip(); cross.setAttribute('opacity', 0); });
  return h('figure', {}, svg);
}

// rows: [{label, title, items:[{name,color,frac,text}]}]
export function bars(rows) {
  const el = h('div', { class: 'bars' });
  for (const r of rows) {
    el.append(h('div', { title: r.title }, r.label), h('div', {}, ...r.items.map((it) => h('div', {
      class: 'b', style: `--c:${it.color}`,
      onpointermove: (e) => showTip(e, r.label, [{ color: it.color, name: it.name, value: it.text }]), onpointerleave: hideTip,
    }, h('i', { style: `width:calc((100% - 58px) * ${Math.max(0, Math.min(1, it.frac)).toFixed(3)})` }), h('span', {}, it.text)))));
  }
  return el;
}
