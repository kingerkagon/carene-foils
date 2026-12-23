import { BRANDS, SHAPES, CUSTOM, partsFor, defaultParts, resolve } from './catalog.js';
import { analyze, operate, G, TUBERCLE_LIFT, FINISH, JOINTS } from './physics.js';
import { DENSITY, FoilScene } from './scene.js';
import { h, lineChart, bars } from './charts.js';

const $ = (id) => document.getElementById(id);
const COLORS = ['#338ced', '#e76624', '#00a888'];
const PRESETS = {
  wing: { label: 'Wingfoil', mass: 88, depth: 0.5, thrust: 130, V: 8.2 },
  surf: { label: 'Surf foil', mass: 82, depth: 0.45, thrust: 95, V: 7 },
  pump: { label: 'Pump', mass: 78, depth: 0.45, thrust: 60, V: 5 },
  dw: { label: 'Downwind', mass: 82, depth: 0.5, thrust: 80, V: 7.2 },
  kite: { label: 'Kitefoil', mass: 82, depth: 0.55, thrust: 200, V: 10 },
};
const nf = (v, d = 1) => v.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });

const AS_NEW = { finish: 'neuf', joints: 'ajuste' };
const pick = (brand, model, size) => {
  if (brand === CUSTOM) return { brand, custom: { area: 1000, span: 900, shape: 'allround' }, ...defaultParts(brand), ...AS_NEW, shim: 0 };
  const f = BRANDS[brand].fronts.find((x) => x.model === model) || BRANDS[brand].fronts[0];
  const z = f.sizes.find((x) => x.name === size) || f.sizes[Math.floor((f.sizes.length - 1) / 2)];
  return { brand, model: f.model, size: z.name, ...defaultParts(brand, z.area), ...AS_NEW, shim: 0 };
};

const state = {
  preset: 'wing', unit: 'nd', cond: { mass: 88, depth: 0.5, thrust: 130 }, V: 8.2, density: DENSITY.def,
  foils: [{ ...pick('Armstrong', 'MA', '1000'), slot: 0 }, { ...pick('F-One', 'Eagle X', '900'), slot: 1 }],
};

// ---------- lien partageable (hash). Tout est revalidé contre le catalogue. ----------
const clamp = (v, a, b, d) => (Number.isFinite(+v) ? Math.max(a, Math.min(b, +v)) : d);
function load() {
  try {
    const d = JSON.parse(decodeURIComponent(location.hash.slice(1))); if (!d.f || !d.f.length) return;
    state.foils = d.f.slice(0, 3).map((f, i) => {
      const known = f.brand === CUSTOM || Object.prototype.hasOwnProperty.call(BRANDS, f.brand);
      const s = pick(known ? f.brand : 'Armstrong', f.model, f.size), parts = partsFor(s.brand);
      if (s.custom && f.custom) s.custom = { area: clamp(f.custom.area, 300, 3000, 1000), span: clamp(f.custom.span, 400, 2000, 900), shape: Object.prototype.hasOwnProperty.call(SHAPES, f.custom.shape) ? f.custom.shape : 'allround' };
      for (const [k, l] of [['stab', parts.stabs], ['fuselage', parts.fuselages], ['mast', parts.masts]]) if (l.some((p) => p.name === f[k])) s[k] = f[k];
      for (const [k, l] of [['finish', FINISH], ['joints', JOINTS]]) if (Object.prototype.hasOwnProperty.call(l, f[k])) s[k] = f[k];
      return { ...s, shim: clamp(f.shim, -2, 2, 0), slot: i };
    });
    state.cond = { mass: clamp(d.m, 45, 130, 88), depth: clamp(d.d, 0.1, 0.9, 0.5), thrust: clamp(d.t, 40, 300, 130) }; state.V = clamp(d.v, 2, 15.5, 8.2); state.density = Math.round(clamp(d.e, DENSITY.min, DENSITY.max, DENSITY.def)); state.preset = null;
  } catch (e) { /* lien absent ou illisible : config par défaut */ }
}
const save = () => history.replaceState(null, '', '#' + encodeURIComponent(JSON.stringify({ f: state.foils.map(({ slot, ...f }) => f), m: state.cond.mass, d: state.cond.depth, t: state.cond.thrust, v: +state.V.toFixed(2), e: state.density })));

const speed = (v, d = 1) => `${nf(v * (state.unit === 'nd' ? 1.94384 : 3.6), d)}\u00a0${state.unit === 'nd' ? 'nd' : 'km/h'}`;
const sp = (v) => v * (state.unit === 'nd' ? 1.94384 : 3.6);
const uName = () => (state.unit === 'nd' ? 'nœuds' : 'km/h');

// ---------- contrôles ----------
function seg(id, items, current, on) {
  $(id).replaceChildren(...items.map(([k, label]) => h('button', { type: 'button', 'aria-pressed': String(typeof current === 'function' ? current(k) : k === current), onclick: () => on(k) }, label)));
}
function select(key, label, options, value, on) {
  const sel = h('select', { id: key, 'data-key': key, onchange: (e) => on(e.target.value) });
  const groups = new Map(); for (const o of options) { const g = o.group || ''; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(o); }
  for (const [g, list] of groups) { const opts = list.map((o) => h('option', { value: o.value, selected: o.value === value }, o.label)); if (g && groups.size > 1) sel.append(h('optgroup', { label: g }, ...opts)); else sel.append(...opts); }
  return h('div', { class: 'field' }, h('label', { for: key }, label), sel);
}
function number(key, label, value, min, max, step, on) {
  return h('div', { class: 'field' }, h('label', { for: key }, label), h('input', { type: 'number', id: key, 'data-key': key, value, min, max, step, onchange: (e) => { const v = clamp(e.target.value || NaN, min, max, value); e.target.value = v; on(v); } }));
}

function renderCards() {
  const focus = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.key : null;
  $('cards').replaceChildren(...state.foils.map((f, i) => {
    const k = (n) => `f${i}-${n}`, set = (patch) => { Object.assign(f, patch); rebuild(); }, r = resolve(f), parts = partsFor(f.brand);
    const opt = (list, fmt) => list.map((p) => ({ value: p.name, label: fmt(p), group: p.brand || f.brand }));
    const swap = (n) => { state.foils[i] = { ...n, finish: f.finish, joints: f.joints, slot: f.slot }; rebuild(); };
    const kids = [select(k('brand'), 'Marque', [...Object.keys(BRANDS).sort((x, y) => x.localeCompare(y, 'fr')), CUSTOM].map((b) => ({ value: b, label: b })), f.brand, (v) => swap(pick(v)))];
    if (f.custom) {
      const c = (patch) => set({ custom: { ...f.custom, ...patch } });
      kids.push(number(k('area'), 'Surface cm²', f.custom.area, 300, 3000, 10, (area) => c({ area })), number(k('span'), 'Enverg. mm', f.custom.span, 400, 2000, 5, (span) => c({ span })),
        select(k('shape'), 'Type', Object.entries(SHAPES).map(([value, s]) => ({ value, label: s.label })), f.custom.shape, (shape) => c({ shape })));
    } else {
      const fam = BRANDS[f.brand].fronts.find((x) => x.model === f.model);
      kids.push(select(k('model'), 'Modèle', BRANDS[f.brand].fronts.map((x) => ({ value: x.model, label: x.model })), f.model, (v) => { const n = pick(f.brand, v); set({ ...n, shim: f.shim, finish: f.finish, joints: f.joints }); }),
        select(k('size'), 'Taille', fam.sizes.map((s) => ({ value: s.name, label: s.name.includes(String(s.area)) ? `${s.name} · ${nf(s.span / 10, 1)} cm` : `${s.name} · ${s.area} cm²` })), f.size, (size) => set({ size })));
    }
    kids.push(select(k('stab'), 'Stab', opt(parts.stabs, (p) => `${p.name} · ${nf(p.span / 10, 1)} cm`), f.stab, (stab) => set({ stab })),
      select(k('fus'), 'Fuselage', opt(parts.fuselages, (p) => p.name), f.fuselage, (fuselage) => set({ fuselage })),
      select(k('mast'), 'Mât', opt(parts.masts, (p) => `${p.name} · ${nf(p.thick, 1)} mm`), f.mast, (mast) => set({ mast })),
      select(k('shim'), 'Cale stab', [-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2].map((v) => ({ value: String(v), label: v === 0 ? 'Aucune' : `${v > 0 ? '+' : '−'}${nf(Math.abs(v))}°` })), String(f.shim), (v) => set({ shim: +v })),
      ...[['finish', 'Surface', FINISH], ['joints', 'Jonctions', JOINTS]].map(([key, label, list]) => select(k(key), label, Object.entries(list).map(([value, x]) => ({ value, label: x.label })), f[key], (v) => set({ [key]: v }))));
    if (r.estimated.length) kids.push(h('p', { class: 'note' }, `Cotes estimées : ${r.estimated.join(', ')}.`));
    if (!r.custom) kids.push(h('p', { class: 'note' }, !r.outline ? 'Contour générique : aucune photo exploitable, la forme réelle peut différer.' : r.outline.view === 'biais' ? 'Contour redressé depuis une photo en biais : approximatif.' : 'Contour relevé sur une vue de dessus.'));
    if (r.thick) kids.push(h('p', { class: 'note' }, r.thick.near ? 'Épaisseur du profil : cotes publiées de la génération suivante.' : 'Épaisseur du profil : cotes publiées.'));
    return h('article', { class: 'card', style: `--c:${COLORS[f.slot]}` }, h('header', {}, h('span', { class: 'dot' }), h('h3', {}, r.title),
      state.foils.length > 1 && h('button', { type: 'button', 'aria-label': `Retirer ${r.title}`, onclick: () => { state.foils.splice(i, 1); rebuild(); } }, 'Retirer')), ...kids);
  }));
  $('add').hidden = state.foils.length >= 3;
  if (focus) { const el = document.querySelector(`[data-key="${focus}"]`); if (el) el.focus(); }
}

const CONDS = [
  ['mass', 'Poids rider + matériel', 45, 130, 1, (v) => `${v} kg`],
  ['depth', "Profondeur de l'aile", 0.1, 0.9, 0.05, (v) => `${Math.round(v * 100)} cm`],
  ['thrust', 'Force motrice disponible', 40, 300, 5, (v) => `${v} N`],
];
function renderConds() {
  $('conds').replaceChildren(...CONDS.map(([k, label, min, max, step, fmt]) => {
    const out = h('output', { for: 'c-' + k }, fmt(state.cond[k]));
    return h('div', { class: 'cond' }, h('div', {}, h('label', { for: 'c-' + k }, label), out), h('input', { type: 'range', id: 'c-' + k, min, max, step, value: state.cond[k], oninput: (e) => { state.cond[k] = +e.target.value; out.textContent = fmt(state.cond[k]); state.preset = null; renderTop(); later(); } }));
  }), h('p', { class: 'note' }, 'La force motrice (aile, vague ou jambes) fixe la vitesse de pointe.'));
}
function renderTop() {
  seg('presets', Object.entries(PRESETS).map(([k, p]) => [k, p.label]), state.preset, (k) => { const { label, V, ...c } = PRESETS[k]; state.preset = k; state.cond = c; state.V = V; $('speed').value = V; renderConds(); renderTop(); rebuild(false); });
  seg('units', [['nd', 'nœuds'], ['kmh', 'km/h']], state.unit, (u) => { state.unit = u; renderTop(); refresh(); });
}
const view = { cam: 'trois' };
function renderTools() {
  const o = scene.opts;
  seg('modes', [['cp', 'Pression'], ['stall', 'Décrochage'], ['mat', 'Carbone']], o.overlay ? null : o.mode, (mode) => { scene.set({ mode, overlay: false }); renderTools(); });
  seg('cams', [['trois', '3/4'], ['face', 'Face'], ['dessus', 'Dessus'], ['profil', 'Profil']], view.cam, (c) => { view.cam = c; scene.touched = false; scene.view(c); renderTools(); });
  seg('toggles', [['flow', 'Écoulement'], ['water', 'Surface'], ['overlay', 'Superposer'], ['play', 'Animation']], (k) => o[k], (k) => { scene.set({ [k]: !o[k] }); renderTools(); });
  $('flow').hidden = !o.flow;
  const sc = $('scale');
  if (o.overlay || o.mode === 'mat') sc.replaceChildren();
  else if (o.mode === 'cp') sc.replaceChildren('Pression locale (Cp)', h('i', { style: 'background:linear-gradient(90deg,#0b3f9e,#338ced 32%,#8d989d 55%,#dc3c3d)' }), h('div', { class: 'ends' }, h('span', {}, '−1,2 aspiration'), h('span', {}, '+1 surpression')), state.anyCav ? h('div', { style: 'margin-top:4px' }, 'Rose vif : risque de cavitation') : '');
  else sc.replaceChildren('Part de la portance maximale utilisée', h('i', { style: 'background:linear-gradient(90deg,#12303f,#cce3fd)' }), h('div', { class: 'ends' }, h('span', {}, '0 %'), h('span', {}, '100 % décroche')));
}

// ---------- résultats ----------
let A = [], ops = [];
const lg = (v, a, b) => Math.log(v / a) / Math.log(b / a);
const SCORES = [ // bornes calées sur l'étendue du catalogue pour 85 kg
  ['Départ tôt', 'Vitesse minimale de vol', (a) => (9.5 / 1.944 - a.vStall) / ((9.5 - 4.4) / 1.944)],
  ['Glisse', 'Finesse maximale (portance / traînée)', (a) => (a.best.ld - 12) / 18],
  ['Vitesse de pointe', 'Vitesse atteinte avec la force motrice choisie', (a) => ((a.vTop || 0) * 1.944 - 14) / 16],
  ['Pump', 'Puissance minimale pour rester en vol', (a) => 1 - lg(a.eco.power, 85, 320)],
  ['Maniabilité', "Vitesse de mise en virage pour un même appui", (a) => lg(a.roll, 8, 300)],
  ['Stabilité', 'Marge statique en tangage', (a) => lg(Math.max(a.margin, 0.1), 0.12, 1.5)],
];

function verdict() {
  const n = A.map((a) => a.title);
  if (A.length === 1) {
    const a = A[0];
    return [`Vole à partir de ${speed(a.vStall)} et glisse au mieux à ${speed(a.best.V)}, avec une finesse de ${nf(a.best.ld)}.`,
      a.vTop ? `Atteint ${speed(a.vTop)} avec ${state.cond.thrust} N de force motrice.` : `${state.cond.thrust} N ne suffisent pas pour tenir en vol.`];
  }
  const rank = (key, up) => A.map((a, i) => ({ i, v: key(a) })).filter((x) => x.v !== null).sort((x, y) => (up ? y.v - x.v : x.v - y.v));
  const out = [];
  const e = rank((a) => a.vStall, false); let d = e[1].v - e[0].v;
  out.push(d * 1.944 < 0.15 ? 'Les plus précoces au départ se valent.' : `${n[e[0].i]} vole le plus tôt, ${speed(d)} avant ${n[e[1].i]}.`);
  const g = rank((a) => a.best.ld, true), gp = (g[0].v / g[1].v - 1) * 100;
  out.push(gp < 1.5 ? 'Pas de vraie différence de glisse en tête.' : `${n[g[0].i]} glisse le mieux : finesse ${nf(g[0].v)}, soit ${nf(gp, 0)}\u00a0% de plus que ${n[g[1].i]}.`);
  const t = rank((a) => a.vTop, true);
  if (t.length > 1) { d = t[0].v - t[1].v; out.push(d * 1.944 < 0.3 ? 'En pointe, les plus rapides sont à égalité.' : `${n[t[0].i]} est le plus rapide, à ${speed(t[0].v)} en pointe.`); }
  const r = rank((a) => a.roll, true), rp = (r[0].v / r[1].v - 1) * 100;
  out.push(rp < 4 ? 'Même vivacité en virage pour les plus joueurs.' : `${n[r[0].i]} est le plus vif en virage (+${nf(rp, 0)}\u00a0% de vitesse de roulis sur ${n[r[1].i]}).`);
  return out;
}

function renderResults() {
  const flying = A.map((a) => state.V >= a.vStall - 1e-6);
  $('legend').replaceChildren(...A.map((a) => h('span', { style: `--c:${a.color}` }, h('span', { class: 'dot' }), a.title)));
  const ser = (fn) => A.map((a) => ({ name: a.title, color: a.color, pts: a.curve.filter((p) => p.V <= 15.6).map((p) => [sp(p.V), fn(p)]) })).filter((q) => q.pts.length > 1);
  const maxOf = (fn) => Math.max(...A.map(fn));

  const parts = [['Induite (portance)', 'induced'], ['Profil aile', 'wing'], ['Stab', 'stab'], ['Mât', 'mast'], ['Gerbe du mât', 'spray'], ['Fuselage et raccords', 'body']];
  const pm = Math.max(...ops.map((o) => Math.max(...parts.map((p) => o[p[1]]))));
  const row = (label, fn, best, title) => { // best : 1 = plus grand gagne, -1 = plus petit, 0 = neutre
    const v = A.map(fn), nums = v.map((x) => x[0]).filter((x) => x !== null), top = best && nums.length > 1 ? (best > 0 ? Math.max(...nums) : Math.min(...nums)) : null;
    const tie = nums.filter((x) => Math.abs(x - top) < Math.abs(top) * 0.005).length > 1;
    return h('tr', { title }, h('th', { scope: 'row' }, label), ...v.map(([x, t]) => h('td', { class: !tie && top !== null && x === top ? 'win' : null }, x === null ? '–' : t)));
  };
  const at = (fn) => (a, i) => (flying[i] ? fn(ops[i]) : [null]);
  const head = (t) => h('tr', { class: 'group' }, h('th', { scope: 'rowgroup', colspan: A.length + 1 }, t));

  const grounded = A.filter((a, i) => !flying[i]).map((a) => h('li', {}, `À ${speed(state.V)}, ${a.title} ne vole pas encore : il lui faut ${speed(a.vStall)}. La vue 3D le montre à cette vitesse.`));
  const bumps = A.filter((a) => a.s.cfg.front.outline && a.s.cfg.front.outline.tub).map((a) => h('li', {}, `${a.title} : les bosses du bord d’attaque avancent le vol d’environ ${speed(a.vStall * (Math.sqrt(TUBERCLE_LIFT) - 1))} dans ce calcul. Estimation, les essais publiés divergent.`));
  const wear = A.filter((a) => a.asNew).map((a) => {
    const n = a.asNew, g = (a.best.ld / n.best.ld - 1) * 100, dv = a.vTop && n.vTop ? a.vTop - n.vTop : 0, s = (v) => (v > 0 ? '+' : '−');
    return h('li', {}, `${a.title} : ${s(g)}${nf(Math.abs(g), 0)}\u00a0% de finesse${Math.abs(dv) * 1.944 < 0.15 ? ', vitesse de pointe inchangée,' : ` et ${s(dv)}${speed(Math.abs(dv))} en pointe`} par rapport au même foil neuf et bien ajusté.`);
  });
  const loose = A.filter((a) => a.margin < 0.05).map((a) => h('li', {}, `${a.title} est instable en tangage avec ce montage : prenez un stab plus grand ou un fuselage plus long.`));
  const cav = A.filter((a, i) => flying[i] && ops[i].cavitates).map((a) => h('li', {}, `${a.title} approche de la cavitation à ${speed(state.V)}.`));

  const open = [...document.querySelectorAll('#results details')].map((d) => d.open);
  $('results').replaceChildren(
    h('ul', { class: 'verdict' }, ...grounded, ...loose, ...wear, ...bumps, ...cav, ...verdict().map((t) => h('li', {}, t))),
    h('h2', {}, 'Caractère'), h('p', { class: 'sub' }, 'Notes sur 100, à ce poids et cette force motrice'),
    bars(SCORES.map(([label, title, fn]) => ({ label, title, items: A.map((a) => { const f = Math.max(0, Math.min(1, fn(a))); return { name: a.title, color: a.color, frac: f, text: nf(f * 100, 0) }; }) }))),
    h('h2', {}, 'Chiffres clés'),
    h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, ''), ...A.map((a) => h('th', { scope: 'col', 'aria-label': a.title }, h('span', { class: 'dot', style: `--c:${a.color}` }))))),
      h('tbody', {}, head('Sur toute la plage'),
        row('Vitesse mini de vol', (a) => [a.vStall, speed(a.vStall)], -1), row('Finesse maximale', (a) => [a.best.ld, nf(a.best.ld)], 1), row('… atteinte à', (a) => [a.best.V, speed(a.best.V)], 0),
        row('Vitesse de pointe', (a) => [a.vTop, a.vTop && speed(a.vTop)], 1), row('Cavitation dès', (a) => [a.vCav, a.vCav && speed(a.vCav)], 1, 'Estimation prudente, aile parfaitement lisse'),
        row('Puissance mini', (a) => [a.eco.power, `${nf(a.eco.power, 0)} W`], -1), row('Roulis (100 N·m, 7 m/s)', (a) => [a.roll, `${nf(a.roll, 0)} °/s`], 1),
        row('Marge statique', (a) => [a.margin, `${nf(a.margin * 100, 0)} %`], 0, 'En % de corde moyenne. Plus elle est grande, plus le foil est stable et moins il est réactif en tangage'),
        row("Avancée de l'appui", (a) => [-a.shift, `${nf(-a.shift * 100, 0)} cm`], 0, "De combien l'appui avance entre le vol lent et 11 m/s : pression à remettre sur le pied avant"),
        head(`À ${speed(state.V)}`),
        row('Traînée', at((o) => [o.drag, `${nf(o.drag, 0)} N`]), -1), row('Finesse', at((o) => [o.ld, nf(o.ld)]), 1), row('Assiette du fuselage', at((o) => [o.alpha, `${nf(o.alpha * 180 / Math.PI)}°`]), 0), row('Portance max utilisée', at((o) => [o.stall, `${nf(o.stall * 100, 0)} %`]), 0),
        head('Géométrie'),
        row('Surface', (a) => [a.s.cfg.front.area, `${nf(a.s.cfg.front.area * 1e4, 0)} cm²`], 0), row('Envergure', (a) => [a.s.cfg.front.span, `${nf(a.s.cfg.front.span * 100)} cm`], 0), row('Allongement', (a) => [a.ar, nf(a.ar)], 0), row('Charge alaire', (a) => [a.loading, `${nf(a.loading, 0)} g/cm²`], 0))),
    h('h2', {}, 'Traînée selon la vitesse'), h('p', { class: 'sub' }, 'En newtons. Plus bas, c’est mieux'),
    lineChart({ series: ser((p) => p.drag), xLabel: uName(), xFmt: (v) => `${nf(v)} ${uName()}`, yFmt: (v) => `${nf(v, 0)} N`, yMax: Math.max(state.cond.thrust * 1.25, 1.5 * maxOf((a) => a.best.drag)), refY: { v: state.cond.thrust, label: `Force motrice ${state.cond.thrust} N` }, refX: sp(state.V), label: 'Traînée totale selon la vitesse' }),
    h('h2', {}, 'Finesse selon la vitesse'), h('p', { class: 'sub' }, 'Portance divisée par traînée. Plus haut, c’est mieux'),
    lineChart({ series: ser((p) => p.ld), xLabel: uName(), xFmt: (v) => `${nf(v)} ${uName()}`, yFmt: (v) => nf(v), refX: sp(state.V), label: 'Finesse selon la vitesse' }),
    h('h2', {}, `D’où vient la traînée à ${speed(state.V)}`),
    bars(parts.map(([label, k]) => ({ label, items: A.map((a, i) => ({ name: a.title, color: a.color, frac: flying[i] ? ops[i][k] / pm : 0, text: flying[i] ? `${nf(ops[i][k], ops[i][k] < 10 ? 1 : 0)} N` : 'ne vole pas' })) }))),
    h('h2', {}, 'Portance le long de l’aile'), h('p', { class: 'sub' }, 'Coefficient de portance local, du centre vers le bout'),
    lineChart({ series: A.map((a, i) => ({ name: a.title, color: a.color, pts: a.s.W.list.map((p, k) => [p.y * 100, ops[i].cl[k]]).filter((p) => p[0] >= 0) })), xLabel: 'cm depuis le centre', xFmt: (v) => `${nf(v, 0)} cm`, yFmt: (v) => nf(v, 2), label: 'Coefficient de portance local le long de la demi-envergure' }),
    h('details', { open: open[0] }, h('summary', {}, 'Tableau des courbes'), curveTable()),
    h('details', { open: open[1] }, h('summary', {}, 'Méthode et limites'),
      h('p', {}, 'Portance et sillage : réseau tourbillonnaire 3D, aile et stab couplés, avec effet de la surface libre. Pression : méthode des panneaux 2D. Frottement, mât et raccords : corrélations de couche limite et de Hoerner.'),
      h('p', {}, 'Surfaces et envergures proviennent de fiches revendeurs et constructeurs. Le contour vu de dessus entre dans le calcul de portance, de traînée induite et de stabilité. Il est relevé sur une photo ou un plan quand il en existe un exploitable ; un même contour sert alors à toutes les tailles du modèle. Cambrure, dièdre, calages et le plus souvent épaisseur ne sont pas publiés : ils sont estimés selon le type d’aile.'),
      h('p', {}, 'Bords d’attaque à bosses : +6 % de portance maximale, d’après des essais publiés sur une aile de baleine à bosse ; d’autres essais ne trouvent aucun gain. Leur effet sur la traînée n’est pas compté, les études se contredisent. Non pris en compte : rigidité, ventilation, vagues, traînée du rider. Fiez-vous aux écarts entre foils plus qu’aux valeurs absolues.'),
      h('p', {}, 'État de surface : neuf, l’eau reste laminaire le plus longtemps possible ; usage normal, elle devient turbulente plus tôt ; rayé, elle l’est dès le bord d’attaque, avec une rugosité moyenne de 10 microns. Seul le frottement change : la perte de portance maximale et la cavitation avancée d’un bord d’attaque abîmé ne sont pas comptées. Jonctions : monobloc, la traînée du raccord aile-fuselage est divisée par deux ; avec jeu, une marche de 0,5 mm est comptée aux trois raccords. Ces réglages sont des ordres de grandeur, à choisir selon l’état de votre foil : ils ne notent pas la qualité d’une marque.'),
      h('ul', {}, ...A.map((a) => h('li', {}, `${a.title} (type estimé : ${a.shapeLabel.toLowerCase()}) `, a.src ? h('a', { href: a.src, target: '_blank', rel: 'noopener' }, 'source des cotes') : 'cotes saisies')))),
  );
}
function curveTable() {
  const rows = [], step = state.unit === 'nd' ? 2 : 4, k = sp(1);
  for (let v = state.unit === 'nd' ? 6 : 12; v / k <= 15.5; v += step) rows.push(h('tr', {}, h('th', { scope: 'row' }, `${v} ${uName()}`), ...A.map((a) => { if (v / k < a.vStall) return h('td', {}, '–'); const o = operate(a.s, v / k, state.cond.mass * G); return h('td', {}, `${nf(o.drag, 0)} N · ${nf(o.ld)}`); })));
  return h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Traînée · finesse'), ...A.map((a) => h('th', { scope: 'col', 'aria-label': a.title }, h('span', { class: 'dot', style: `--c:${a.color}` }))))), h('tbody', {}, ...rows));
}

// ---------- cycle de calcul ----------
function refresh() { // vitesse ou unité changée
  const L = state.cond.mass * G;
  ops = A.map((a) => operate(a.s, Math.max(state.V, a.vStall), L));
  $('speedOut').textContent = speed(state.V);
  state.anyCav = ops.some((o) => o.cavitates);
  scene.setState(ops, state.V, state.cond.depth); renderResults(); renderTools(); save();
}
function compute(newMeshes = true) {
  A = state.foils.map((f) => { const c = resolve(f), a = analyze(c, state.cond), worn = f.finish !== AS_NEW.finish || f.joints !== AS_NEW.joints;
    return { ...a, asNew: worn ? analyze(c, state.cond, { ...a.s, cfg: { ...c, ...AS_NEW } }) : null, title: c.title.replace(/-/g, "\u2011"), src: c.src, shapeLabel: c.shapeLabel, color: COLORS[f.slot] }; });
  const seen = {}; for (const a of A) { seen[a.title] = (seen[a.title] || 0) + 1; if (seen[a.title] > 1) a.title += ` (${seen[a.title]})`; }
  if (newMeshes) scene.setFoils(A); else scene.foils.forEach((f, i) => { f.s = A[i].s; });
  refresh();
}
function rebuild(meshes = true) { renderCards(); compute(meshes); }
let timer; const later = () => { clearTimeout(timer); timer = setTimeout(() => compute(false), 40); };

load();
let scene;
try {
  scene = new FoilScene($('view'), $('labels'), COLORS);
} catch (e) { // WebGL indisponible : les calculs restent utilisables
  console.error(e);
  $('view').append(h('p', { style: 'padding:90px 24px' }, 'La vue 3D a besoin de WebGL, indisponible dans ce navigateur. Les résultats chiffrés restent affichés.'));
  scene = { opts: { mode: 'cp', flow: true, water: true, overlay: false, play: true }, foils: [], set(o) { Object.assign(this.opts, o); }, setFoils() {}, setState() {}, view() {} };
}
if (matchMedia('(prefers-reduced-motion: reduce)').matches) scene.set({ play: false });
const setDensity = (n) => { state.density = n; $('density').setAttribute('aria-valuetext', `${n} filets par face`); scene.set({ density: n }); };
Object.assign($('density'), DENSITY, { value: state.density }); setDensity(state.density);
$('density').addEventListener('input', (e) => { setDensity(+e.target.value); save(); });
$('view').addEventListener('pointerdown', () => { scene.touched = true; });
$('speed').value = state.V;
$('speed').addEventListener('input', (e) => { state.V = +e.target.value; refresh(); });
$('add').addEventListener('click', () => {
  const slot = [0, 1, 2].find((n) => !state.foils.some((f) => f.slot === n));
  state.foils.push({ ...pick('Takuma', 'Kujira II', '1100'), slot }); rebuild();
});
renderTop(); renderConds(); rebuild();
