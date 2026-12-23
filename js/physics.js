// Modèle hydrodynamique. Aucune dépendance, aucun accès au DOM (testable sous Node).
//
// 1. Portance 3D : réseau tourbillonnaire (méthode de Weissinger : un fer à cheval par bande,
//    condition de glissement aux 3/4 de corde) sur l'aile ET le stab résolus ensemble, donc le
//    stab voit la déflexion de l'aile. Surface libre : image « biplan » (limite Froude élevé).
// 2. Traînée induite : intégrale dans le plan de Trefftz.
// 3. Profils 2D : méthode des panneaux de Hess-Smith -> champ de pression Cp, Cp min (cavitation).
// 4. Traînée visqueuse : frottement plaque plane transitionnel + facteur de forme, bande par bande ;
//    mât, fuselage, jonctions et gerbe : corrélations de Hoerner.
// Repère : x vers l'aval, y envergure, z vers le haut. Vitesses normalisées par V (Gamma/V).

export const RHO = 1025, NU = 1.19e-6, G = 9.81, P_ATM = 101325, P_VAP = 1700;
const RAD = Math.PI / 180;

// ---------- algèbre ----------
function solve(A, rhs) { // Gauss avec pivot partiel, plusieurs seconds membres
  const n = A.length, m = rhs.length;
  for (let k = 0; k < n; k++) {
    let p = k;
    for (let i = k + 1; i < n; i++) if (Math.abs(A[i][k]) > Math.abs(A[p][k])) p = i;
    if (p !== k) { [A[p], A[k]] = [A[k], A[p]]; for (const b of rhs) { const t = b[p]; b[p] = b[k]; b[k] = t; } }
    for (let i = k + 1; i < n; i++) {
      const f = A[i][k] / A[k][k];
      if (f === 0) continue;
      const Ai = A[i], Ak = A[k];
      for (let j = k; j < n; j++) Ai[j] -= f * Ak[j];
      for (let r = 0; r < m; r++) rhs[r][i] -= f * rhs[r][k];
    }
  }
  for (const b of rhs) for (let i = n - 1; i >= 0; i--) {
    let s = b[i];
    for (let j = i + 1; j < n; j++) s -= A[i][j] * b[j];
    b[i] = s / A[i][i];
  }
  return rhs;
}

// ---------- profil 2D ----------
// Points du bord de fuite vers l'intrados, le bord d'attaque, l'extrados, puis le bord de fuite.
export function airfoilPoints(tc, camber, half = 40) {
  const p = 0.4, pts = [];
  const thick = (x) => 5 * tc * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
  const yc = (x) => (x < p ? camber / p ** 2 * (2 * p * x - x * x) : camber / (1 - p) ** 2 * (1 - 2 * p + 2 * p * x - x * x));
  const dyc = (x) => (x < p ? 2 * camber / p ** 2 * (p - x) : 2 * camber / (1 - p) ** 2 * (p - x));
  for (let i = 0; i <= 2 * half; i++) {
    const x = 0.5 * (1 + Math.cos(Math.PI * i / half));
    const s = i < half ? -1 : 1, th = Math.atan(dyc(x)), t = thick(x);
    pts.push([x - s * t * Math.sin(th), yc(x) + s * t * Math.cos(th)]);
  }
  return pts;
}

const sectionCache = new Map();
export function section(tc, camber) {
  const key = tc.toFixed(4) + '/' + camber.toFixed(4);
  if (sectionCache.has(key)) return sectionCache.get(key);
  const pts = airfoilPoints(tc, camber), N = pts.length - 1;
  const mid = [], len = [], c = [], s = [];
  for (let i = 0; i < N; i++) {
    const dx = pts[i + 1][0] - pts[i][0], dz = pts[i + 1][1] - pts[i][1], l = Math.hypot(dx, dz);
    mid.push([(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2]); len.push(l); c.push(dx / l); s.push(dz / l);
  }
  const A = [], At = [];
  for (let i = 0; i < N; i++) {
    const row = new Float64Array(N + 1), rt = new Float64Array(N + 1);
    for (let j = 0; j < N; j++) {
      const ax = mid[i][0] - pts[j][0], az = mid[i][1] - pts[j][1], bx = mid[i][0] - pts[j + 1][0], bz = mid[i][1] - pts[j + 1][1];
      const lg = i === j ? 0 : 0.5 * Math.log((bx * bx + bz * bz) / (ax * ax + az * az));
      const be = i === j ? Math.PI : Math.atan2(ax * bz - az * bx, ax * bx + az * bz);
      const sn = s[i] * c[j] - c[i] * s[j], cs = c[i] * c[j] + s[i] * s[j];
      const sN = (sn * lg + cs * be) / (2 * Math.PI), sT = (sn * be - cs * lg) / (2 * Math.PI);
      row[j] = sN; rt[j] = sT;
      row[N] += (cs * lg - sn * be) / (2 * Math.PI); // tourbillon uniforme
      rt[N] += (sn * lg + cs * be) / (2 * Math.PI);
    }
    A.push(row); At.push(rt);
  }
  const kutta = new Float64Array(N + 1);
  for (let j = 0; j <= N; j++) kutta[j] = At[0][j] + At[N - 1][j];
  const M = A.map((r) => Float64Array.from(r)); M.push(kutta);
  const b0 = new Float64Array(N + 1), b90 = new Float64Array(N + 1);
  for (let i = 0; i < N; i++) { b0[i] = s[i]; b90[i] = -c[i]; }
  b0[N] = -(c[0] + c[N - 1]); b90[N] = -(s[0] + s[N - 1]);
  solve(M, [b0, b90]);
  const vt0 = new Float64Array(N), vt90 = new Float64Array(N);
  let per = 0;
  for (let i = 0; i < N; i++) {
    let a = c[i], b = s[i];
    for (let j = 0; j <= N; j++) { a += At[i][j] * b0[j]; b += At[i][j] * b90[j]; }
    vt0[i] = a; vt90[i] = b; per += len[i];
  }
  const cl0 = 2 * per * b0[N], cl90 = 2 * per * b90[N];
  const alphaL0 = -Math.atan2(cl0, cl90);
  // cl = cl0 cos(a) + cl90 sin(a) = K sin(a - alphaL0)
  const K = Math.hypot(cl0, cl90);
  const sec = {
    tc, camber, pts, cl0, cl90, alphaL0, vt0, vt90,
    alphaFor: (cl) => Math.asin(Math.max(-0.99, Math.min(0.99, cl / K))) + alphaL0,
    cp(cl) { const a = this.alphaFor(cl), ca = Math.cos(a), sa = Math.sin(a), out = new Float64Array(N); for (let i = 0; i < N; i++) out[i] = 1 - (vt0[i] * ca + vt90[i] * sa) ** 2; return out; },
    clMax: 1.05 + 12 * camber - Math.max(0, 0.12 - tc) * 5,
  };
  sec.cpMin = []; // table Cp min pour cl = -0.5 ... 1.5
  for (let k = 0; k <= 40; k++) sec.cpMin.push(Math.min(...sec.cp(-0.5 + k * 0.05)));
  sec.cpMinAt = (cl) => { const u = Math.max(0, Math.min(39.999, (cl + 0.5) / 0.05)), k = Math.floor(u); return sec.cpMin[k] + (u - k) * (sec.cpMin[k + 1] - sec.cpMin[k]); };
  sectionCache.set(key, sec);
  return sec;
}

// ---------- forme en plan ----------
// contour réel relevé sur image : la corde est recalée pour retrouver la surface publiée
function traced(w) {
  const { le, te, ar } = w.outline, n = le.length - 1, hb = w.span / 2, mean = w.area / w.span, k = 1e-4 * hb * ar / (w.span * w.span / w.area);
  const at = (e, y) => { const u = Math.min(1, Math.abs(y) / hb) * n, i = Math.min(n - 1, Math.floor(u)); return k * (e[i] + (u - i) * (e[i + 1] - e[i])); };
  // le solveur voit un contour lissé : ses bandes sont trop larges pour des ondulations
  const W = Math.max(1, Math.round(n * 0.06)), sm = (e) => e.map((_, i) => { const q = Math.min(W, n - i); let s = 0; for (let j = -q; j <= q; j++) s += e[Math.abs(i + j)]; return s / (2 * q + 1); });
  const L = sm(le), T = sm(te), c0 = at(T, 0) - at(L, 0), q0 = at(L, 0) + c0 / 4;
  return {
    c0, hb, mean, traced: true,
    chord: (y) => Math.max(0, at(T, y) - at(L, y)),
    x: (y) => at(L, y) + (at(T, y) - at(L, y)) / 4 - q0,
    z: (y) => -w.drop * hb * (y / hb) ** 2,
    le: (y) => at(le, y) - q0, te: (y) => at(te, y) - q0, // contour fin, pour l'affichage
  };
}
export function planform(w) {
  if (w.outline) return traced(w);
  const ratio = (n) => { let s = 0; for (let i = 0; i < 400; i++) s += Math.sqrt(1 - ((i + 0.5) / 400) ** n); return s / 400; };
  const mean = w.area / w.span;
  let n = w.n;
  if (w.chord) { // corde max publiée : on ajuste l'exposant pour la respecter
    const target = mean / w.chord; let lo = 1.2, hi = 9;
    for (let i = 0; i < 40; i++) { n = (lo + hi) / 2; if (ratio(n) < target) lo = n; else hi = n; }
  }
  const c0 = mean / ratio(n), hb = w.span / 2;
  return {
    c0, n, hb, mean,
    chord: (y) => c0 * Math.sqrt(Math.max(0, 1 - Math.min(1, Math.abs(y) / hb) ** n)),
    x: (y) => w.sweep * hb * (y / hb) ** 2,   // ligne du quart de corde
    z: (y) => -w.drop * hb * (y / hb) ** 2,
  };
}

// ---------- vitesses induites ----------
// accumule dans out la vitesse induite par un fer à cheval unité A->B, branches libres vers +x
function horseshoe(px, py, pz, a, b, e2, out) {
  const r1x = px - a[0], r1y = py - a[1], r1z = pz - a[2], r2x = px - b[0], r2y = py - b[1], r2z = pz - b[2];
  const n1 = Math.sqrt(r1x * r1x + r1y * r1y + r1z * r1z) + 1e-12, n2 = Math.sqrt(r2x * r2x + r2y * r2y + r2z * r2z) + 1e-12;
  const k4 = 1 / (4 * Math.PI);
  const h1 = r1y * r1y + r1z * r1z, h2 = r2y * r2y + r2z * r2z;
  const f1 = -k4 * (1 + r1x / n1) / (h1 + e2 + 1e-12), f2 = k4 * (1 + r2x / n2) / (h2 + e2 + 1e-12);
  out[1] += -r1z * f1 - r2z * f2; out[2] += r1y * f1 + r2y * f2;
  const cx = r1y * r2z - r1z * r2y, cy = r1z * r2x - r1x * r2z, cz = r1x * r2y - r1y * r2x, c2 = cx * cx + cy * cy + cz * cz;
  const lx = b[0] - a[0], ly = b[1] - a[1], lz = b[2] - a[2], l2 = lx * lx + ly * ly + lz * lz;
  const f = k4 * (lx * (r1x / n1 - r2x / n2) + ly * (r1y / n1 - r2y / n2) + lz * (r1z / n1 - r2z / n2)) / (c2 + e2 * l2 + 1e-14);
  out[0] += cx * f; out[1] += cy * f; out[2] += cz * f;
}

const NW = 40, NS = 20;

// Bosses au bord d'attaque : +6 % de portance maximale, mesuré en soufflerie sur une aile finie
// (Miklosovic et al. 2004, Re ~ 5e5). Aucun effet compté sur la traînée : les essais se contredisent.
export const TUBERCLE_LIFT = 1.06;

function strips(w, n, x0, z0, surf) {
  const pf = planform(w), base = section(w.tc, w.camber), out = [];
  const sec = w.outline && w.outline.tub ? { ...base, clMax: base.clMax * TUBERCLE_LIFT } : base;
  const edge = (i) => -pf.hb * Math.cos(Math.PI * i / n);
  for (let i = 0; i < n; i++) {
    const y1 = edge(i), y2 = edge(i + 1), ym = -pf.hb * Math.cos(Math.PI * (i + 0.5) / n), // milieu en angle : exact pour une charge elliptique
      c = Math.max(pf.chord(ym), 0.02 * pf.c0);
    const a = [x0 + pf.x(y1), y1, z0 + pf.z(y1)], b = [x0 + pf.x(y2), y2, z0 + pf.z(y2)];
    const dy = y2 - y1, dz = b[2] - a[2], ds = Math.hypot(dy, dz);
    out.push({ surf, a, b, c, ds, dy, ny: -dz / ds, nz: dy / ds, y: ym, xb: (a[0] + b[0]) / 2, zb: (a[2] + b[2]) / 2,
      cp: [(a[0] + b[0]) / 2 + c / 2, ym, (a[2] + b[2]) / 2], theta: w.incidence * RAD - sec.alphaL0 });
  }
  return { pf, sec, list: out };
}

// Résout la config une fois pour toutes : tout le reste est une forme fermée en (V, charge).
export function build(cfg, depth) {
  const Lf = cfg.fuselage.length, xw = -0.24 * Lf, xs = 0.68 * Lf;
  const W = strips(cfg.front, NW, xw, 0, 0), T = strips(cfg.stab, NS, xs, 0.012, 1), P = [...W.list, ...T.list], n = P.length;
  const core = (0.02 * cfg.front.span) ** 2, v = [0, 0, 0];
  const mir = (p) => [p[0], p[1], 2 * depth - p[2]];
  const im = P.map((p) => [mir(p.a), mir(p.b)]);
  const A = P.map((p) => {
    const row = new Float64Array(n);
    for (let j = 0; j < n; j++) {
      const q = P[j]; v[0] = v[1] = v[2] = 0;
      horseshoe(p.cp[0], p.cp[1], p.cp[2], q.a, q.b, q.surf === p.surf ? 0 : core, v);
      horseshoe(p.cp[0], p.cp[1], p.cp[2], im[j][0], im[j][1], core, v);
      row[j] = v[1] * p.ny + v[2] * p.nz;
    }
    return row;
  });
  const g1 = Float64Array.from(P, (p) => -p.nz), g0 = Float64Array.from(P, (p) => -p.theta), gp = Float64Array.from(P, (p) => -(-p.y * p.nz)); // roulis
  solve(A, [g1, g0, gp]);

  // Trefftz
  const wash = (g) => P.map((p) => {
    let w = 0;
    const add = (y, z, gam, e2) => { const ry = p.y - y, rz = p.zb - z, r2 = ry * ry + rz * rz + e2; w += gam / (2 * Math.PI * r2) * (-rz * p.ny + ry * p.nz); };
    for (let j = 0; j < n; j++) {
      const q = P[j], e2 = q.surf === p.surf ? 0 : core;
      add(q.a[1], q.a[2], -g[j], e2); add(q.b[1], q.b[2], g[j], e2);
      add(q.a[1], im[j][0][2], -g[j], core); add(q.b[1], im[j][1][2], g[j], core);
    }
    return w;
  });
  const w0 = wash(g0), w1 = wash(g1);
  let d00 = 0, d01 = 0, d11 = 0, l0 = 0, l1 = 0, m0 = 0, m1 = 0, rollDamp = 0;
  P.forEach((p, i) => {
    d00 -= 0.5 * g0[i] * w0[i] * p.ds; d11 -= 0.5 * g1[i] * w1[i] * p.ds; d01 -= 0.5 * (g0[i] * w1[i] + g1[i] * w0[i]) * p.ds;
    l0 += g0[i] * p.dy; l1 += g1[i] * p.dy; m0 += g0[i] * p.dy * p.xb; m1 += g1[i] * p.dy * p.xb;
    rollDamp += -gp[i] * p.dy * p.y;
  });
  // moment propre des profils (cambrure) : Cm0 ~ -0,0235 par % de cambrure
  let cmArea = 0;
  P.forEach((p) => { cmArea += (p.surf ? cfg.stab.camber : cfg.front.camber) * 2.35 * p.c * p.c * p.dy; }); // piqueur : recule le centre de poussée
  m0 += cmArea / 2;
  return { cfg, depth, W, T, P, g0, g1, l0, l1, d00, d01, d11, m0, m1, rollDamp, xw, xs };
}

// ---------- traînée visqueuse ----------
// État de surface. reT : Reynolds où l'écoulement devient turbulent (5e5 = plaque lisse, 0 = dès le bord
// d'attaque). ks : rugosité équivalente en grains de sable (m). Valeurs de plaque plane, choix par état estimés.
export const FINISH = {
  neuf: { label: 'Neuf et poli', tag: '', reT: 5e5, ks: 0 },
  usage: { label: 'Usage normal', tag: 'usagé', reT: 2e5, ks: 0 },
  raye: { label: 'Rayé, éclats', tag: 'rayé', reT: 0, ks: 10e-6 },
};
// Jonctions. wing : part de la traînée d'interférence aile-fuselage conservée. step : marche (m) à chaque raccord.
export const JOINTS = {
  mono: { label: 'Monobloc', tag: 'monobloc', wing: 0.5, step: 0 },
  ajuste: { label: 'Bien ajustées', tag: '', wing: 1, step: 0 },
  jeu: { label: 'Avec du jeu', tag: 'avec jeu', wing: 1, step: 0.5e-3 },
};
const STEP_CD = 0.6; // marche montante + descendante, rapporté à sa surface frontale (ordre de grandeur, Hoerner)
const turb = (re) => 0.455 / Math.log10(re) ** 2.58;
for (const k of Object.values(FINISH)) k.A = k.reT === 5e5 ? 1700 : k.reT ? k.reT * (turb(k.reT) - 1.328 / Math.sqrt(k.reT)) : 0; // raccord de Prandtl
export function cf(re, len = 1, fin = FINISH.neuf) { // len : longueur mouillée (m), pour la rugosité relative
  const lam = 1.328 / Math.sqrt(re), tr = turb(re) - fin.A / re;
  const rough = fin.ks ? (1.89 + 1.62 * Math.log10(len / fin.ks)) ** -2.5 : 0; // Prandtl-Schlichting, régime rugueux
  return Math.max(lam, tr, rough);
}
const form = (t) => 1 + 2 * t + 60 * t ** 4;

// Point de fonctionnement : vitesse V (m/s), portance L (N)
export function operate(s, V, L) {
  const fin = FINISH[s.cfg.finish] || FINISH.neuf, jt = JOINTS[s.cfg.joints] || JOINTS.ajuste;
  const q2 = RHO * V * V, alpha = (L / q2 - s.l0) / s.l1, q = q2 / 2;
  const r = { V, L, alpha, induced: q2 * (s.d00 + alpha * s.d01 + alpha * alpha * s.d11), wing: 0, stab: 0, stall: 0, cpMin: 0, cl: new Float64Array(s.P.length) };
  s.P.forEach((p, i) => {
    const sec = p.surf ? s.T.sec : s.W.sec, cl = 2 * (s.g0[i] + alpha * s.g1[i]) / p.c;
    r.cl[i] = cl;
    const clD = 11 * sec.camber, over = Math.max(0, Math.abs(cl) / sec.clMax - 0.85);
    const cd = 2 * cf(V * p.c / NU, p.c, fin) * form(sec.tc) + 0.0065 * (cl - clD) ** 2 + 0.9 * over * over;
    const d = q * p.c * p.ds * cd;
    if (p.surf) r.stab += d; else r.wing += d;
    if (p.c > 0.35 * (p.surf ? s.T.pf.c0 : s.W.pf.c0)) { // on ignore l'extrême saumon
      r.stall = Math.max(r.stall, Math.abs(cl) / sec.clMax);
      r.cpMin = Math.min(r.cpMin, sec.cpMinAt(p.surf ? Math.abs(cl) : cl));
    }
  });
  const { mast, fuselage: f } = s.cfg, wet = Math.min(s.depth, mast.length), t = mast.tc * mast.chord;
  r.mast = q * 2 * cf(V * mast.chord / NU, mast.chord, fin) * form(mast.tc) * mast.chord * wet;
  r.spray = wet < mast.length ? q * 0.24 * t * t : 0;
  const dl = f.diameter / f.length, junction = (tk, c) => Math.max(0, 17 * (tk / c) ** 2 - 0.05) * tk * tk;
  r.body = q * (cf(V * f.length / NU, f.length, fin) * (1 + 1.5 * dl ** 1.5 + 7 * dl ** 3) * Math.PI * f.diameter * f.length * 0.9
    + 2 * junction(t, mast.chord) + 2 * jt.wing * junction(s.cfg.front.tc * s.W.pf.c0, s.W.pf.c0) + 2 * junction(s.cfg.stab.tc * s.T.pf.c0, s.T.pf.c0)
    + 3 * STEP_CD * jt.step * Math.PI * f.diameter); // trois raccords : mât, aile, stab
  r.drag = r.induced + r.wing + r.stab + r.mast + r.spray + r.body;
  r.ld = L / r.drag; r.power = r.drag * V;
  r.xcp = (s.m0 + alpha * s.m1) / (s.l0 + alpha * s.l1);
  r.sigma = (P_ATM - P_VAP + RHO * G * s.depth) / q;
  r.cavitates = -r.cpMin > r.sigma;
  return r;
}

export const VMIN = 2, VMAX = 21;

export function analyze(cfg, { mass, depth, thrust }, s = build(cfg, depth)) {
  const L = mass * G;
  let lo = 0.8, hi = VMAX;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (operate(s, m, L).stall > 1) lo = m; else hi = m; }
  const vStall = hi, curve = [];
  for (let v = vStall; v < VMAX; v += 0.1) curve.push(operate(s, v, L));
  if (!curve.length) curve.push(operate(s, vStall, L));
  const best = curve.reduce((a, b) => (b.ld > a.ld ? b : a)), eco = curve.reduce((a, b) => (b.power < a.power ? b : a));
  let top = null; for (const p of curve) if (p.drag <= thrust) top = p;
  const cav = curve.find((p) => p.V > best.V && p.cavitates) || null;
  const mac = s.W.pf.mean, xnp = s.m1 / s.l1;
  return {
    s, curve, vStall, best, eco, vTop: top ? top.V : null, vCav: cav ? cav.V : null,
    margin: (xnp - best.xcp) / mac, xnp,
    // vitesse de roulis (deg/s) pour un couple de 100 N.m à 7 m/s
    roll: 100 / (RHO * 7 * s.rollDamp) / RAD,
    // déplacement du point d'appui entre vol lent et vol rapide (m)
    shift: operate(s, 11, L).xcp - operate(s, Math.max(vStall, 5), L).xcp,
    ar: cfg.front.span ** 2 / cfg.front.area, loading: mass / (cfg.front.area * 1e4) * 1000,
  };
}

// Champ de vitesse (V = 1) au point p, pour tracer les lignes de courant
export function velocity(s, alpha, gam, p, out) {
  out[0] = Math.cos(alpha); out[1] = 0; out[2] = Math.sin(alpha);
  const v = velocity.tmp, e2 = 0.00022;
  for (let j = 0; j < s.P.length; j++) {
    v[0] = v[1] = v[2] = 0; horseshoe(p[0], p[1], p[2], s.P[j].a, s.P[j].b, e2, v);
    out[0] += v[0] * gam[j]; out[1] += v[1] * gam[j]; out[2] += v[2] * gam[j];
  }
  return out;
}
velocity.tmp = [0, 0, 0];
export const gammas = (s, alpha) => Float64Array.from(s.g0, (g, i) => g + alpha * s.g1[i]);
