import * as THREE from 'three';
import { OrbitControls } from '../vendor/three/OrbitControls.js';
import { airfoilPoints, velocity, gammas } from './physics.js';

const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const SUCTION = lin('#0b3f9e'), SUCTION2 = lin('#338ced'), MID = lin('#8d989d'), PRESS = lin('#dc3c3d'), CAV = lin('#ff4fd8');
const EXPO = 0.5; // compense l'éclairage, pour que la teinte affichée reste celle de l'échelle
const LOW = lin('#12303f'), HIGH = lin('#cce3fd'), CARBON = lin('#20262b');
const cpColor = (cp, sigma) => (-cp > sigma ? CAV : cp >= 0 ? mix(MID, PRESS, Math.min(1, cp)) : cp > -0.5 ? mix(MID, SUCTION2, -cp / 0.5) : mix(SUCTION2, SUCTION, Math.min(1, (-cp - 0.5) / 0.7)));

// repère solveur (x aval, y envergure, z haut) -> three (x, z, -y)
const put = (arr, i, x, y, z) => { arr[3 * i] = x; arr[3 * i + 1] = z; arr[3 * i + 2] = -y; };

function loftWing(pf, w, pts, x0, z0) {
  const ST = pf.traced ? 180 : 56, n = pts.length, pos = new Float32Array((ST + 1) * n * 3), idx = [], ys = [], th = w.incidence * Math.PI / 180;
  for (let j = 0; j <= ST; j++) {
    const y = -pf.hb * Math.cos(Math.PI * j / ST); ys.push(y);
    const c = Math.max(pf.traced ? pf.te(y) - pf.le(y) : pf.chord(y), (pf.traced ? 0.03 : 0.07) * pf.c0), cx = x0 + (pf.traced ? pf.le(y) + c / 4 : pf.x(y)), cz = z0 + pf.z(y);
    for (let i = 0; i < n; i++) {
      const u = (pts[i][0] - 0.25) * c, v = pts[i][1] * c;
      put(pos, j * n + i, cx + u * Math.cos(th) + v * Math.sin(th), y, cz - u * Math.sin(th) + v * Math.cos(th));
      if (j < ST && i < n - 1) { const a = j * n + i, b = a + n; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    }
  }
  for (const j of [0, ST]) for (let i = 1; i < n - 2; i++) idx.push(j * n, j * n + i, j * n + i + 1); // saumons fermés
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pos.length), 3));
  g.setIndex(idx); g.computeVertexNormals();
  return { g, ys, n };
}

function mastGeometry(m, y0) {
  const pts = airfoilPoints(m.tc, 0, 16), n = pts.length, pos = new Float32Array(n * 2 * 3), idx = [];
  for (let k = 0; k < 2; k++) pts.forEach((p, i) => { const q = 3 * (k * n + i); pos[q] = (p[0] - 0.4) * m.chord; pos[q + 1] = k ? m.length : y0; pos[q + 2] = p[1] * m.chord; });
  for (let i = 0; i < n - 1; i++) idx.push(i, i + 1, i + n, i + 1, i + n + 1, i + n);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

function fuselageGeometry(d, a, b) {
  const L = b - a, prof = [];
  for (let i = 0; i <= 40; i++) { const u = i / 40, nose = Math.min(1, u / 0.09), tail = Math.min(1, (1 - u) / 0.2); prof.push(new THREE.Vector2(d / 2 * Math.sqrt(1 - (1 - nose) ** 2) * (0.35 + 0.65 * Math.sqrt(1 - (1 - tail) ** 2)), u * L)); }
  return new THREE.LatheGeometry(prof, 20).rotateZ(-Math.PI / 2).translate(a, 0, 0);
}

const streamMat = (color) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { uT: { value: 0 }, uC: { value: new THREE.Color(color) }, uV: { value: 1 } },
  vertexShader: 'attribute vec2 aS; varying vec2 vS; void main(){ vS=aS; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform float uT,uV; uniform vec3 uC; varying vec2 vS;
    void main(){ float p=fract(vS.x*2.2-uT*uV*.26+vS.y); float k=smoothstep(.45,1.,p)*(1.-smoothstep(.985,1.,p));
      float fade=smoothstep(0.,.12,vS.x)*(1.-smoothstep(1.35,1.75,vS.x));
      gl_FragColor=vec4(mix(uC,vec3(1.),k*.3),(.13+.8*k)*fade);
#include <colorspace_fragment>
    }`,
});

// Densité de l'écoulement : nombre de filets répartis sur l'envergure, sur chaque face de l'aile.
export const DENSITY = { min: 3, max: 45, def: 15 };

export class FoilScene {
  constructor(host, labelHost, colors) {
    this.host = host; this.labelHost = labelHost; this.colors = colors; this.foils = []; this.time = 0;
    this.opts = { mode: 'cp', flow: true, water: true, overlay: false, play: true, density: DENSITY.def };
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true });
    r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15;
    host.append(r.domElement);
    const sc = this.scene = new THREE.Scene(); sc.fog = new THREE.FogExp2(0x0b2a36, 0.16);
    this.camera = new THREE.PerspectiveCamera(36, 1, 0.02, 60);
    this.controls = new OrbitControls(this.camera, r.domElement);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.08, minDistance: 0.25, maxDistance: 9 });

    const sky = new THREE.Mesh(new THREE.SphereGeometry(30, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec3 p; void main(){ float h=p.y; vec3 deep=vec3(.004,.016,.026), mid=vec3(.008,.055,.08), top=vec3(.05,.24,.31); gl_FragColor=vec4(h<0.?mix(mid,deep,min(1.,-h*1.6)):mix(mid,top,min(1.,h*1.3)),1.);\n#include <colorspace_fragment>\n }' }));
    sc.add(sky);
    // environnement pour les reflets : un plafond lumineux et deux panneaux
    const env = new THREE.Scene(), lamp = (x, y, z, w, hh, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), new THREE.MeshBasicMaterial({ color: new THREE.Color(i * 0.8, i * 0.95, i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
    env.background = new THREE.Color(0x0c2731); lamp(0, 6, 0, 9, 4, 5); lamp(-6, 2, 4, 2, 5, 3); lamp(5, 1, -6, 3, 2, 2);
    const pm = new THREE.PMREMGenerator(r); sc.environment = pm.fromScene(env, 0.03).texture; pm.dispose();
    const sun = new THREE.DirectionalLight(0xe8fbff, 1.7); sun.position.set(-2, 5, 2.5); const fill = new THREE.DirectionalLight(0xe8fbff, 1.5); fill.position.set(-2, -4, 1.5); // l'intrados doit rester lisible
    sc.add(sun, fill, new THREE.HemisphereLight(0xa9dbe6, 0x7fa6b0, 0.9));

    this.water = new THREE.Mesh(new THREE.PlaneGeometry(16, 16, 1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uV: { value: 1 } },
      vertexShader: 'varying vec3 w; void main(){ vec4 q=modelMatrix*vec4(position,1.); w=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }',
      fragmentShader: `uniform float uT,uV; varying vec3 w;
        float net(vec2 p,float t){ float a=sin(p.x*1.3+1.4*sin(p.y*.8+t))+sin(p.y*1.7+1.6*sin(p.x*.7-t*.8)); return pow(1.-.5*abs(a),14.); }
        void main(){ vec2 p=vec2(w.x*5.-uT*uV*.6,w.z*5.); float k=net(p,uT*.5); float d=length(w.xz); float f=1.-smoothstep(1.2,5.5,d);
          gl_FragColor=vec4(vec3(.35,.72,.8)+k*.4,(.025+.2*k)*f);
#include <colorspace_fragment>
        }` }));
    this.water.renderOrder = 5; sc.add(this.water);

    // particules en suspension, entraînées par le courant
    const N = 420, dp = new Float32Array(N * 3); for (let i = 0; i < N; i++) { dp[3 * i] = Math.random() * 6 - 3; dp[3 * i + 1] = Math.random() * 1.6 - 1.1; dp[3 * i + 2] = Math.random() * 5 - 2.5; }
    this.dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(dp, 3)), new THREE.PointsMaterial({ color: 0x9fd0da, size: 0.006, transparent: true, opacity: 0.5, depthWrite: false }));
    this.dust.frustumCulled = false; sc.add(this.dust);

    new ResizeObserver(() => this.resize()).observe(host); this.resize();
    let last = performance.now();
    r.setAnimationLoop((t) => {
      const dt = Math.min(0.05, (t - last) / 1000); last = t;
      if (this.opts.play) {
        this.time += dt;
        const a = this.dust.geometry.attributes.position; for (let i = 0; i < N; i++) { let x = a.getX(i) + dt * (this.V || 8) * 0.12; if (x > 3) x -= 6; a.setX(i, x); } a.needsUpdate = true;
      }
      this.water.material.uniforms.uT.value = this.time; this.water.material.uniforms.uV.value = (this.V || 8) / 8;
      for (const f of this.foils) f.sm.uniforms.uT.value = this.time;
      this.controls.update(); r.render(sc, this.camera); this.placeLabels();
    });
  }

  resize() { const w = this.host.clientWidth || 1, hh = this.host.clientHeight || 1; this.renderer.setSize(w, hh); this.camera.aspect = w / hh; this.camera.updateProjectionMatrix(); if (this.foils.length && !this.touched) this.view(this.lastView || 'trois'); }

  // foils : [{ s (config résolue), color, title }]
  setFoils(list) {
    for (const f of this.foils) { this.scene.remove(f.root); f.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
    this.labelHost.replaceChildren();
    this.foils = list.map(({ s, color, title }) => {
      const root = new THREE.Group(), tilt = new THREE.Group(); root.add(tilt); this.scene.add(root);
      const skin = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, envMapIntensity: 0.45, clearcoat: 0.25, clearcoatRoughness: 0.3, side: THREE.DoubleSide });
      const carbon = new THREE.MeshPhysicalMaterial({ color: 0x20262b, roughness: 0.42, metalness: 0.2, clearcoat: 0.7, clearcoatRoughness: 0.2, side: THREE.DoubleSide });
      const wings = [s.W, s.T].map((srf, k) => { const w = k ? s.cfg.stab : s.cfg.front, m = loftWing(srf.pf, w, srf.sec.pts, k ? s.xs : s.xw, k ? 0.012 : 0); tilt.add(new THREE.Mesh(m.g, skin)); return { ...m, srf }; });
      tilt.add(new THREE.Mesh(fuselageGeometry(s.cfg.fuselage.diameter, s.xw - 0.07, s.xs + 0.05), carbon), new THREE.Mesh(mastGeometry(s.cfg.mast, 0), carbon));
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.008, 0.045), carbon); plate.position.y = s.cfg.mast.length; tilt.add(plate);
      const sm = streamMat(color), stream = new THREE.Mesh(new THREE.BufferGeometry(), sm); stream.frustumCulled = false; stream.renderOrder = 3; tilt.add(stream);
      const label = document.createElement('div'), dot = document.createElement('span'); dot.className = 'dot'; dot.style.setProperty('--c', color); label.append(dot, title); this.labelHost.append(label);
      return { s, color, root, tilt, skin, carbon, wings, stream, sm, label, span: s.cfg.front.span };
    });
    this.arrange();
  }

  arrange() {
    const gap = 0.28, total = this.foils.reduce((a, f) => a + f.span, 0) + gap * (this.foils.length - 1); let z = -total / 2;
    this.width = this.opts.overlay ? Math.max(...this.foils.map((f) => f.span)) : total;
    this.foils.forEach((f, i) => {
      f.root.position.z = this.opts.overlay ? 0 : z + f.span / 2; z += f.span + gap;
      const ghost = this.opts.overlay && i > 0;
      for (const m of [f.skin, f.carbon]) { m.transparent = ghost; m.opacity = ghost ? 0.5 : 1; m.needsUpdate = true; }
    });
    if (this.foils.length) this.view(this.lastView || 'trois');
  }

  // ops : point de fonctionnement de chaque foil
  setState(ops, V, depth) {
    this.V = V; this.water.position.y = depth;
    this.foils.forEach((f, i) => { f.op = ops[i]; f.tilt.rotation.z = -ops[i].alpha; f.sm.uniforms.uV.value = V / 8; this.paint(f); });
    clearTimeout(this.job); this.job = setTimeout(() => this.streams(), 90);
  }

  paint(f) {
    const { mode, overlay } = this.opts, id = lin(f.color);
    let k0 = 0;
    for (const w of f.wings) {
      const list = w.srf.list, cl = f.op.cl.subarray(k0, k0 + list.length); k0 += list.length;
      const col = w.g.attributes.color, { sec } = w.srf;
      w.ys.forEach((y, j) => {
        let a = 0; while (a < list.length - 2 && list[a + 1].y < y) a++;
        const t = Math.max(0, Math.min(1, (y - list[a].y) / (list[a + 1].y - list[a].y))), c = cl[a] + t * (cl[a + 1] - cl[a]);
        const cp = mode === 'cp' && !overlay ? sec.cp(c) : null, st = mix(LOW, HIGH, Math.min(1, Math.abs(c) / sec.clMax));
        for (let i = 0; i < w.n; i++) {
          const rgb = overlay ? id : mode === 'cp' ? cpColor((cp[Math.max(0, i - 1)] + cp[Math.min(cp.length - 1, i)]) / 2, f.op.sigma) : mode === 'stall' ? st : CARBON;
          col.setXYZ(j * w.n + i, rgb[0] * EXPO, rgb[1] * EXPO, rgb[2] * EXPO);
        }
      });
      col.needsUpdate = true;
    }
  }

  streams() {
    // peu de filets : plus épais, pour suivre chacun ; beaucoup : plus fins, pour ne pas masquer l'aile
    const N = this.opts.density, TIP = Math.max(2, Math.min(12, Math.round(N * 0.4))), R = 0.0021 * Math.max(0.6, Math.min(1.5, Math.sqrt(DENSITY.def / N)));
    for (const f of this.foils) {
      f.stream.visible = this.opts.flow; if (!this.opts.flow || !f.op) continue;
      const { s } = f, gam = gammas(s, f.op.alpha), pf = s.W.pf, seeds = [], hb = pf.hb;
      for (let i = 0; i < N; i++) { const y = -hb * 0.93 * Math.cos(Math.PI * (i + 0.5) / N); for (const d of [0.028, -0.026]) seeds.push([y, pf.z(y) + d]); }
      for (const sg of [-1, 1]) for (let k = 0; k < TIP; k++) { const a = k * 2 * Math.PI / TIP; seeds.push([sg * hb + 0.02 * Math.cos(a), pf.z(hb) + 0.02 * Math.sin(a)]); }
      const STEPS = 86, dx = 0.021, SIDES = 5, P = [], S = [], I = [], v = [0, 0, 0], v2 = [0, 0, 0];
      seeds.forEach(([y, z], q) => {
        const x0 = s.xw - 0.33;
        let p = [x0, y, z + (x0 - s.xw) * Math.tan(f.op.alpha)]; const base = P.length / 3;
        for (let n = 0; n <= STEPS; n++) {
          velocity(s, f.op.alpha, gam, p, v);
          const mid = [p[0] + v[0] * dx / 2, p[1] + v[1] * dx / 2, p[2] + v[2] * dx / 2]; velocity(s, f.op.alpha, gam, mid, v2);
          for (let k = 0; k < SIDES; k++) { const a = 2 * Math.PI * k / SIDES; P.push(p[0], p[2] + R * Math.cos(a), -(p[1] + R * Math.sin(a))); S.push(n * dx, (q * 0.618) % 1); }
          if (n < STEPS) for (let k = 0; k < SIDES; k++) { const a = base + n * SIDES + k, b = base + n * SIDES + (k + 1) % SIDES; I.push(a, a + SIDES, b, b, a + SIDES, b + SIDES); }
          p = [p[0] + v2[0] * dx, p[1] + v2[1] * dx, p[2] + v2[2] * dx];
        }
      });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 2)); g.setIndex(I);
      f.stream.geometry.dispose(); f.stream.geometry = g;
    }
  }

  set(o) {
    const re = 'overlay' in o && o.overlay !== this.opts.overlay; Object.assign(this.opts, o);
    this.water.visible = this.opts.water; if (re) this.arrange();
    for (const f of this.foils) if (f.op) this.paint(f);
    if ('flow' in o) this.streams();
    if ('density' in o) { clearTimeout(this.job); this.job = setTimeout(() => this.streams(), 30); }
  }

  view(name) {
    this.lastView = name;
    const W = this.width || 1, tan = Math.tan(this.camera.fov * Math.PI / 360), need = Math.max(W * 0.62 / (tan * this.camera.aspect), 0.62 / tan) + 0.25;
    const dir = { trois: [-0.8, 0.52, 0.42], face: [-1, 0.06, 0], dessus: [-0.02, 1, 0], profil: [0, 0.05, 1] }[name];
    const target = new THREE.Vector3(name === 'face' ? 0 : 0.08, name === 'dessus' ? 0 : 0.17, 0);
    const d = name === 'profil' ? W / 2 + 1.9 : name === 'trois' ? need * 0.98 + 0.15 : need;
    this.controls.target.copy(target); this.camera.position.copy(target).addScaledVector(new THREE.Vector3(...dir).normalize(), d);
    if (name === 'dessus') { this.camera.position.x = target.x - 0.01; }
    this.controls.update();
  }

  placeLabels() {
    const w = this.host.clientWidth, hh = this.host.clientHeight, v = new THREE.Vector3();
    this.foils.forEach((f, i) => {
      v.set(f.s.xw - 0.12, this.opts.overlay ? -0.06 : -0.09, f.root.position.z).project(this.camera);
      f.label.style.transform = `translate(-50%, 0) translate(${((v.x + 1) / 2 * w).toFixed(1)}px, ${((1 - v.y) / 2 * hh + (this.opts.overlay ? 24 * i : 0)).toFixed(1)}px)`;
      f.label.style.visibility = v.z < 1 ? 'visible' : 'hidden';
    });
  }
}
