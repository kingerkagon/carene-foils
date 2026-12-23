import { section, build, operate, analyze, cf, RHO, FINISH } from '../js/physics.js';
import { BRANDS, resolve, defaultParts, partsFor } from '../js/catalog.js';

let bad = 0;
const near = (name, got, want, tol) => { const ok = Math.abs(got - want) <= tol; if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', name, got.toFixed(4), '~', want, '+/-', tol); };
const yes = (name, c) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', name); };
const deg = 180 / Math.PI;

// --- 2D, valeurs de référence (théorie potentielle, Abbott & von Doenhoff)
const s12 = section(0.12, 0), s24 = section(0.12, 0.02);
near('NACA 0012 : cl à 0°', s12.cl0, 0, 1e-6);
near('NACA 0012 : pente cl/2pi', s12.cl90 / (2 * Math.PI), 1.09, 0.03);
near('NACA 2412 : angle de portance nulle (deg)', s24.alphaL0 * deg, -2.1, 0.2);
near('NACA 0012 : Cp min à 0°', Math.min(...s12.cp(0)), -0.41, 0.01);
near('NACA 0012 : Cp max (le point d\'arrêt tombe entre deux panneaux)', Math.max(...s12.cp(0)), 1, 0.1);

// --- 3D : aile elliptique isolée, eau profonde, stab négligeable
const wing = (AR) => ({ front: { area: 1 / AR, span: 1, chord: null, tc: 0.12, camber: 0, sweep: 0, drop: 0, n: 2, incidence: 0 }, stab: { area: 1e-6, span: 0.01, chord: null, tc: 0.09, camber: 0, sweep: 0, drop: 0, n: 2, incidence: 0 }, fuselage: { length: 0.7, diameter: 0.02 }, mast: { length: 0.8, chord: 0.12, tc: 0.12 } });
for (const AR of [6, 10]) {
  const c = wing(AR), b = build(c, 50), S = 1 / AR;
  near(`ellipse AR ${AR} : pente dCL/da`, 2 * b.l1 / S, 2 * Math.PI * AR / (AR + 2), 0.35);
  const CL = 2 * b.l1 * 0.1 / S, CD = 2 * b.d11 * 0.01 / S;
  near(`ellipse AR ${AR} : efficacité d'Oswald`, CL * CL / (Math.PI * AR * CD), 1, 0.01);
}
// biplan / surface libre : moins de portance près de la surface
yes('la surface libre réduit la portance', build(wing(8), 0.15).l1 < build(wing(8), 5).l1 * 0.97);
near('Cf turbulent à Re = 1e7', cf(1e7), 0.0028, 0.0003);

// --- état de surface et jonctions
near('Cf plaque turbulente à Re = 1e6', cf(1e6, 1, { ...FINISH.raye, ks: 0 }), 0.00447, 0.0001);
near('Cf plaque rugueuse, L/ks = 1e4', cf(1e8, 1, { ...FINISH.raye, ks: 1e-4 }), 0.0049, 0.0001);
near('raccord laminaire-turbulent à Re = 2e5', cf(2.001e5, 1, FINISH.usage) / cf(1.999e5, 1, FINISH.usage), 1, 0.01);
{
  const base = { brand: 'KT Foiling', model: 'Atlas', size: '960', ...defaultParts('KT Foiling'), shim: 0 }, c = { mass: 85, depth: 0.5, thrust: 130 };
  const go = (finish, joints) => analyze(resolve({ ...base, finish, joints }), c), ref = go('neuf', 'ajuste'), old = analyze(resolve(base), c);
  yes('sans réglage = neuf et ajusté', old.best.ld === ref.best.ld && old.vTop === ref.vTop);
  const u = go('usage', 'ajuste'), r = go('raye', 'ajuste'), m = go('neuf', 'mono'), j = go('neuf', 'jeu');
  yes('finesse : neuf > usage > rayé', ref.best.ld > u.best.ld && u.best.ld > r.best.ld);
  yes('finesse : monobloc > ajusté > jeu', m.best.ld > ref.best.ld && ref.best.ld > j.best.ld);
  yes('vitesse mini inchangée', r.vStall === ref.vStall && j.vStall === ref.vStall);
  for (const [n, a] of [['neuf', ref], ['usage', u], ['rayé', r], ['monobloc', m], ['jeu', j]]) console.log('    ', n.padEnd(9), 'finesse', a.best.ld.toFixed(1), 'pointe', (a.vTop * 1.944).toFixed(1), 'nd, traînée à 8 m/s', operate(a.s, 8, 85 * 9.81).drag.toFixed(1), 'N');
}

// --- équilibre et cohérence sur tout le catalogue
const cond = { mass: 85, depth: 0.5, thrust: 130 };
const rows = [];
for (const brand of Object.keys(BRANDS)) for (const f of BRANDS[brand].fronts) for (const z of f.sizes) {
  const cfg = resolve({ brand, model: f.model, size: z.name, ...defaultParts(brand, z.area), shim: 0 }), a = analyze(cfg, cond);
  if (a.ar < 3.1 || a.ar > 16.5) { bad++; console.log('FAIL allongement', cfg.title, a.ar); }
  if (cfg.front.chord && !(cfg.front.area / cfg.front.span / cfg.front.chord > 0.66 && cfg.front.area / cfg.front.span / cfg.front.chord < 0.97)) { bad++; console.log('FAIL corde', cfg.title); }
  for (const [k, l] of [['stab', partsFor(brand).stabs], ['fuselage', partsFor(brand).fuselages], ['mast', partsFor(brand).masts]]) if (!l.some((x) => x.name === defaultParts(brand)[k])) { bad++; console.log('FAIL pièce par défaut', brand, k); }
  if (new Set(f.sizes.map((x) => x.name)).size !== f.sizes.length) { bad++; console.log('FAIL doublon', cfg.title); }
  const p = operate(a.s, 8, cond.mass * 9.81);
  const lift = RHO * 64 * (a.s.l0 + p.alpha * a.s.l1);
  if (Math.abs(lift - cond.mass * 9.81) > 1e-6) { bad++; console.log('FAIL équilibre', cfg.title); }
  if (!(a.best.ld > 6 && a.best.ld < 40 && a.vStall > 1.5 && a.vStall < 7 && a.margin > 0)) { bad++; console.log('FAIL plausibilité', cfg.title); }
  rows.push({ foil: cfg.title, AR: +a.ar.toFixed(1), Vmin: +(a.vStall * 1.944).toFixed(1), finesse: +a.best.ld.toFixed(1), a_nd: +(a.best.V * 1.944).toFixed(1), Pmin: Math.round(a.eco.power), Vtop: a.vTop && +(a.vTop * 1.944).toFixed(1), Vcav: a.vCav && +(a.vCav * 1.944).toFixed(1), roulis: +a.roll.toFixed(0), marge: +a.margin.toFixed(2), xcp: +(a.best.xcp * 100).toFixed(1), shift: +(a.shift * 100).toFixed(1), alpha: +(p.alpha * deg).toFixed(1) });
}
if (process.argv.includes('--table')) console.table(rows);
console.log(`${rows.length} ailes calculées`);
console.log(bad ? `${bad} échec(s)` : 'Tous les tests passent');
process.exit(bad ? 1 : 0);
