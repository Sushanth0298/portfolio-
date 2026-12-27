// Builds Professor's Island: terrain, buildings, props, and the data the game
// layer needs (walkable areas, obstacles, interactable spots, zone anchors).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export function buildWorld(scene, renderer, data) {
  const rng = (s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; })(11);
  const R = (a, b) => a + (b - a) * rng();
  const pick = a => a[Math.floor(rng() * a.length)];
  const mats = {};
  const M = (c, o = {}) => { const k = c + JSON.stringify(o); return mats[k] || (mats[k] = new THREE.MeshStandardMaterial({ color: c, roughness: .82, metalness: 0, ...o })); };
  const geos = {};
  const RB = (w, h, d, r = .15) => { const k = [w, h, d, r].join(); return geos[k] || (geos[k] = new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001))); };
  function mesh(geo, mat, x = 0, y = 0, z = 0, p = scene) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; p.add(m); return m; }
  const box = (w, h, d, c, x, y, z, r = .15, p = scene) => mesh(RB(w, h, d, r), M(c), x, y, z, p);
  function group(x = 0, z = 0, p = scene, y = 0) { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; }
  function rr(w, d, r) { const s = new THREE.Shape(), x = -w / 2, y = -d / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + d - r); s.quadraticCurveTo(x + w, y + d, x + w - r, y + d); s.lineTo(x + r, y + d); s.quadraticCurveTo(x, y + d, x, y + d - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
  function slab(w, d, r, depth, c, x, y, z, bev = .25, p = scene) {
    const g = new THREE.ExtrudeGeometry(rr(w, d, r), { depth, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 10 });
    g.rotateX(-Math.PI / 2);
    return mesh(g, M(c), x, y + bev, z, p);
  }
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  function tex(lines, { w = 512, h = 256, bg = '#f7efe1', fg = '#3a2c22', size = 72, border = '#9a6a43', dash = true, sub = true } = {}) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
    x.fillStyle = bg; x.fillRect(0, 0, w, h);
    if (border) { x.strokeStyle = border; x.lineWidth = h * .035; if (dash) x.setLineDash([h * .07, h * .05]); x.beginPath(); x.roundRect(h * .08, h * .08, w - h * .16, h - h * .16, h * .1); x.stroke(); x.setLineDash([]); }
    x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
    const L = [].concat(lines), lh = size * 1.12, y0 = h / 2 - (L.length - 1) * lh / 2;
    L.forEach((s, i) => { const small = i && sub; x.font = `${small ? 600 : 700} ${small ? size * .62 : size}px Fredoka, sans-serif`; x.fillText(s, w / 2, y0 + i * lh + (small ? -size * .08 : 0), w * .84); });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; return t;
  }
  function sign(lines, x, y, z, w, h, p = scene, opts = {}, ry = 0) {
    const g = group(x, z, p, y); g.rotation.y = ry;
    box(w + .3, h + .3, .22, opts.frame || '#9a6a43', 0, 0, 0, .1, g);
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex(lines, { w: 512, h: Math.round(512 * h / w), ...opts }), roughness: .9 }));
    pl.position.z = .12; g.add(pl); return g;
  }
  const C = { grass: '#8cc05a', dirt: '#a8774b', band: '#c98f55', path: '#e8c995', wood: '#9a6a43', woodL: '#c98f55', cream: '#f3e6cf', stone: '#cdbfa8', terra: '#d0663f', char: '#3e3a37', leaf: ['#6fae4f', '#7dbb57', '#5f9e48', '#86c25e'] };
  const glow = (c = '#ffe3a3', e = '#ffb648', i = .8) => M(c, { emissive: e, emissiveIntensity: i });

  // ---- game data collected while building ----
  const markers = [];   // obstacles + interactables, resolved to world space at the end
  const obs = (p, x, z, r) => { const o = new THREE.Object3D(); o.position.set(x, 0, z); p.add(o); markers.push({ o, kind: 'circle', r }); };
  const obsRect = (p, x, z, w, d) => { const o = new THREE.Object3D(); o.position.set(x, 0, z); p.add(o); markers.push({ o, kind: 'rect', w, d }); };
  const spot = (p, x, z, info) => { const o = new THREE.Object3D(); o.position.set(x, 0, z); p.add(o); markers.push({ o, kind: 'spot', info }); };
  const spinners = [], bobbers = [];

  // ---- islands ----
  const islands = [];
  function island(name, cx, cz, w, d, r = 3, walk = true) {
    islands.push({ name, cx, cz, w, d, walk });
    slab(w, d, r, 3.2, C.dirt, cx, -4.2, cz, .3);
    slab(w + .9, d + .9, r + .45, .22, C.band, cx, -1.55, cz, .12);
    slab(w + .3, d + .3, r + .15, .3, C.grass, cx, -.6, cz, .15);
  }
  const ZONES = {
    home: { cx: 0, cz: -4, w: 24, d: 20 },
    theatre: { cx: -32, cz: -5, w: 28, d: 26 },
    workshop: { cx: 32, cz: -5, w: 28, d: 26 },
    dock: { cx: 0, cz: 20, w: 14, d: 10 },
    library: { cx: -22, cz: 20, w: 18, d: 14 },
    trail: { cx: 27, cz: 20, w: 30, d: 12 },
  };
  for (const [k, z] of Object.entries(ZONES)) island(k, z.cx, z.cz, z.w, z.d);
  island('backwoods', 0, -28, 124, 10, 4, false);
  island('westwoods', -60, 6, 14, 58, 4, false);
  island('eastwoods', 60, 6, 14, 58, 4, false);
  island('islet1', -40, 31, 8, 6, 2.5, false); island('islet2', 46, 32, 7, 6, 2.5, false); island('islet3', 12, 33, 6, 5, 2, false);

  const water = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), M('#5cb8b6', { roughness: .3 }));
  water.rotation.x = -Math.PI / 2; water.position.y = -1.9; water.receiveShadow = true; scene.add(water);
  const deep = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), M('#4aa3a6'));
  deep.rotation.x = -Math.PI / 2; deep.position.y = -2.6; scene.add(deep);
  const path = (x, z, w, d, r = 1, p = scene) => slab(w, d, Math.min(r, w / 2 - .01, d / 2 - .01), .02, C.path, x, .0, z, .04, p);

  // ---- props ----
  function tree(x, z, s = 1, p = scene, solid = true) {
    const g = group(x, z, p);
    mesh(new THREE.CylinderGeometry(.22 * s, .32 * s, 1.8 * s, 8), M('#8a5a3a'), 0, .9 * s, 0, g);
    if (rng() < .3) {
      for (let i = 0; i < 3; i++) mesh(new THREE.ConeGeometry((1.6 - i * .4) * s, 1.8 * s, 9), M(pick(['#4f8f45', '#5a9a4a'])), 0, (2 + i * 1.1) * s, 0, g);
    } else {
      mesh(new THREE.IcosahedronGeometry(1.5 * s, 2), M(pick(C.leaf)), 0, 2.6 * s, 0, g);
      mesh(new THREE.IcosahedronGeometry(1.05 * s, 2), M(pick(C.leaf)), .5 * s, 3.5 * s, .2 * s, g);
      mesh(new THREE.IcosahedronGeometry(.9 * s, 2), M(pick(C.leaf)), -.7 * s, 3.1 * s, -.3 * s, g);
    }
    g.rotation.y = R(0, 6.28);
    if (solid) obs(p, x, z, .55 * s);
    return g;
  }
  const bush = (x, z, w = 2, h = 1.2, d = 1.4, p = scene) => { obsRect(p, x, z, w, d); return box(w, h, d, pick(C.leaf), x, h / 2, z, .45, p); };
  function lamp(x, z, p = scene) {
    const g = group(x, z, p);
    box(.6, .3, .6, C.wood, 0, .15, 0, .08, g);
    box(.28, 2.5, .28, '#6e4a30', 0, 1.4, 0, .06, g);
    box(.7, .8, .7, '#f7d68a', 0, 2.95, 0, .12, g).material = glow('#ffe3a3', '#ffb648', .9);
    box(.95, .22, .95, '#6e4a30', 0, 3.45, 0, .08, g);
    obs(p, x, z, .4);
    return g;
  }
  function bench(x, z, ry = 0, p = scene, c = C.woodL) {
    const g = group(x, z, p); g.rotation.y = ry;
    box(2.4, .25, .8, c, 0, .7, 0, .08, g); box(2.4, .6, .2, c, 0, 1.15, -.35, .08, g);
    for (const sx of [-1, 1]) box(.2, .7, .7, C.wood, sx * 1, .35, 0, .05, g);
    return g;
  }
  function gable(w, d, h, c, p, y) {
    const sh = new THREE.Shape(); sh.moveTo(-d / 2, 0); sh.lineTo(d / 2, 0); sh.lineTo(0, h); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false }); g.rotateY(Math.PI / 2); g.translate(-w / 2, 0, 0);
    mesh(g, M(c), 0, y, 0, p);
  }
  function roof(w, d, rise, c, p, y, over = .7) {
    const half = d / 2 + over, a = Math.atan2(rise, d / 2), L = half / Math.cos(a) + .2;
    for (const s of [1, -1]) {
      const m = box(w + over * 2, .45, L, c, 0, y + rise - (L / 2) * Math.sin(a) + .2, s * (L / 2) * Math.cos(a), .18, p);
      m.rotation.x = s * a;
    }
  }
  const short = s => String(s).split(/\s[—–:-]\s|\s\(|:\s/)[0];

  // ---- HOME: Prof's House ----
  const H = group(0, -4);
  path(0, 4.6, 3.2, 11, 1.2, H); path(0, 2, 23, 2.6, 1.2, H);
  {
    const g = group(0, -4.5, H);
    box(10.4, 1, 7.8, C.stone, 0, .5, 0, .3, g);
    box(9.2, 4.4, 6.6, C.cream, 0, 3.2, 0, .25, g);
    box(9.4, .35, 6.8, C.wood, 0, 1.25, 0, .12, g);
    gable(9.2, 6.6, 2.4, C.cream, g, 5.4);
    roof(9.2, 6.6, 2.4, C.terra, g, 5.4);
    box(1.2, 2.6, 1.2, '#b9a58a', 2.7, 7.4, -1.3, .15, g);
    box(1.8, 2.8, .35, '#8a5634', 0, 2.4, 3.35, .15, g);
    box(1.95, .3, .5, C.wood, 0, 3.9, 3.4, .08, g);
    for (const sx of [-1, 1]) {
      box(1.6, 1.4, .25, '#fff', sx * 2.9, 3.4, 3.33, .08, g).material = glow();
      box(1.9, .25, .45, C.wood, sx * 2.9, 2.6, 3.42, .06, g);
      box(.4, .8, .4, '#fff', sx * 1.35, 3.3, 3.6, .1, g).material = glow();
    }
    box(3.4, .35, 1.5, C.stone, 0, .95, 4.4, .12, g);
    sign(["Prof's House"], 0, 4.6, 3.6, 2.4, .7, g, { size: 64 });
    obsRect(g, 0, 0, 10.6, 8);
  }
  spot(H, 0, .3, { id: 'about', label: 'Knock: about me', r: 2.4, y: 3.2 });
  // chalkboard easel
  const today = data.videos.find(v => v.youtube) || data.videos[0];
  const todayTitle = today ? short(today.title) : (data.concepts[0] ? short(data.concepts[0].title) : 'Design patterns');
  {
    const g = group(-6.5, -.6, H); g.rotation.y = .35;
    for (const sx of [-1, 1]) box(.18, 3.2, .18, C.wood, sx * 1.3, 1.5, 0, .05, g).rotation.z = sx * -.08;
    box(.18, 3, .18, C.wood, 0, 1.4, -.8, .05, g).rotation.x = .3;
    const b = sign(['Today in class', todayTitle], 0, 2.1, .12, 2.6, 1.6, g, { bg: '#2f4a3c', fg: '#f2efe6', border: '#c9d5c4', size: 58 });
    b.rotation.x = -.12;
    obs(H, -6.5, -.6, 1.3);
  }
  spot(H, -6.5, 1.4, { id: 'today', label: 'Read the chalkboard', r: 2.4, y: 3.6 });
  {
    const g = group(-7, 5.2, H);
    mesh(new THREE.CylinderGeometry(1.3, 1.3, .25, 24), M(C.woodL), 0, 1.15, 0, g);
    mesh(new THREE.CylinderGeometry(.2, .3, 1.05, 10), M(C.wood), 0, .52, 0, g);
    for (const a of [0, 2.1, 4.2]) mesh(new THREE.CylinderGeometry(.45, .45, .7, 16), M(C.woodL), Math.cos(a) * 2, .35, Math.sin(a) * 2, g);
    box(.9, .12, .65, '#f7f2e6', .2, 1.33, 0, .04, g).rotation.y = .4;
    mesh(new THREE.CylinderGeometry(.22, .18, .4, 14), M('#ffffff'), -.6, 1.47, .3, g);
    obs(H, -7, 5.2, 2.3);
  }
  {
    const g = group(5.8, -.4, H);
    box(.3, 1.6, .3, C.wood, 0, .8, 0, .06, g);
    box(1.1, .9, 1.5, '#c9733e', 0, 1.95, 0, .35, g);
    box(.1, .8, .12, '#e04d3a', .6, 2.3, -.3, .03, g);
    sign(['Student', 'voices'], 1.6, 1.2, .3, 1.5, .9, g, { size: 70, sub: false });
    obs(H, 5.8, -.4, .7); obs(H, 7.4, -.1, .5);
  }
  spot(H, 5.6, 1.4, { id: 'voices', label: 'Open the mailbox', r: 2.2, y: 3 });
  {
    const g = group(7, 5.8, H);
    mesh(new THREE.CylinderGeometry(2.2, 2.2, .1, 32), M('#69c4c4', { roughness: .2 }), 0, .1, 0, g);
    for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; mesh(new THREE.SphereGeometry(R(.45, .6), 12, 8), M('#ece6dc'), Math.cos(a) * 2.5, .2, Math.sin(a) * 2.5, g).scale.y = .6; }
    const pad = mesh(new THREE.CylinderGeometry(.5, .5, .06, 16), M('#6aa84f'), .5, .17, -.4, g); bobbers.push({ m: pad, y: .17, a: .03 });
    obs(H, 7, 5.8, 2.9);
  }
  for (const [x, z] of [[-2.2, 9.6], [2.2, 9.6], [-2.2, .5], [2.2, .5], [-11, 2], [11, 2]]) lamp(x, z - 4, H);
  for (const [x, z] of [[-10, -12.5], [-7.5, -12.5], [8, -12.5], [10.5, -12.5]]) bush(x, z + 4, 2.2, 1.3, 1.4, H);
  tree(-10, -7, 1.1, H); tree(10, -7.5, 1.2, H); tree(-10.5, 8.6, .8, H); tree(10.5, 8.8, .85, H);

  // ---- THEATRE: course videos ----
  const T = group(-32, -5);
  const tracks = data.tracks;
  const latest = data.videos.find(v => v.youtube);
  {
    box(16, 1, 6, C.woodL, 0, .5, -8.5, .3, T);
    box(16.6, .3, 6.6, C.wood, 0, .15, -8.5, .1, T);
    obsRect(T, 0, -9, 17, 7.6);
    for (const sx of [-1, 1]) { box(.7, 10.5, .7, '#6e4a30', sx * 7.6, 5.25, -10.6, .15, T); box(1.4, 8.6, .7, '#c0503a', sx * 6.6, 5.6, -10.3, .3, T); }
    box(14.6, .8, 1, '#6e4a30', 0, 10.4, -10.6, .2, T);
    box(12.6, 7.6, .5, '#3a2a20', 0, 5.9, -10.7, .2, T);
    const c = document.createElement('canvas'); c.width = 1024; c.height = 576; const x = c.getContext('2d');
    const gr = x.createLinearGradient(0, 0, 0, 576); gr.addColorStop(0, '#26363f'); gr.addColorStop(1, '#1b262d'); x.fillStyle = gr; x.fillRect(0, 0, 1024, 576);
    x.fillStyle = '#d9893f'; x.beginPath(); x.arc(512, 200, 88, 0, 7); x.fill();
    x.fillStyle = '#f7efe1'; x.beginPath(); x.moveTo(484, 154); x.lineTo(484, 246); x.lineTo(564, 200); x.closePath(); x.fill();
    x.textAlign = 'center'; x.fillStyle = '#b9c8c6'; x.font = '600 34px Fredoka, sans-serif'; x.fillText(latest ? 'Now showing' : 'Concept videos', 512, 350);
    x.fillStyle = '#f7efe1'; x.font = '700 62px Fredoka, sans-serif'; x.fillText(latest ? short(latest.title) : tracks.map(t => t.title).join('  ·  '), 512, 420, 940);
    x.fillStyle = '#b9c8c6'; x.font = '600 30px Fredoka, sans-serif'; x.fillText(latest ? 'Walk up to the stage to watch' : 'New videos coming soon', 512, 480);
    const st = new THREE.CanvasTexture(c); st.colorSpace = THREE.SRGBColorSpace;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(11.8, 6.64), new THREE.MeshBasicMaterial({ map: st, toneMapped: false }));
    scr.position.set(0, 5.9, -10.43); T.add(scr);
    const cz = -7.5;
    for (let i = 0; i < 3; i++) {
      const r = 7.5 + i * 2.6, y = .3 + i * .4, n = 6 + i * 2;
      for (let j = 0; j < n; j++) {
        const f = (25 + (130 * (j + .5)) / n) * Math.PI / 180;
        const len = (130 / n) * Math.PI / 180 * r * .82;
        const g = group(Math.cos(f) * r, cz + Math.sin(f) * r, T);
        g.rotation.y = Math.PI / 2 - f;
        box(len, y + .15, 1.5, '#d8b07a', 0, (y + .15) / 2, 0, .12, g);
        box(len * .92, .3, 1, i % 2 ? '#e2a35c' : '#d98a4a', 0, y + .35, 0, .14, g);
        obs(T, Math.cos(f) * r, cz + Math.sin(f) * r, len * .42);
      }
    }
    path(11, 6, 2.6, 8.6, 1.1, T); path(0, 11.6, 26, 2.8, 1.3, T); path(12.6, 2, 3.6, 2.6, 1.1, T); path(0, -4.4, 15, 2.4, 1.1, T);
    spot(T, 0, -4.3, { id: 'screen', label: latest ? 'Watch now showing' : 'Concept videos', r: 3, y: 2.5 });
    const cols = ['#d9893f', '#5a9bb0', '#c0503a', '#7a9a4a', '#8a6ab0'];
    const n = tracks.length, span = Math.min(8, 22 / Math.max(1, n - 1));
    tracks.forEach((tr, i) => {
      const kx = (i - (n - 1) / 2) * span, col = cols[i % cols.length];
      const g = group(kx, 9.4, T);
      box(3.4, 1.3, 1.6, C.cream, 0, .65, 0, .2, g);
      box(3.6, .25, 1.8, C.wood, 0, 1.4, 0, .08, g);
      for (const sx of [-1, 1]) box(.22, 3, .22, C.wood, sx * 1.6, 1.5, -.7, .05, g);
      const aw = box(4, .3, 2.2, col, 0, 3.15, .1, .1, g); aw.rotation.x = .18;
      box(2.6, .8, .15, '#1f2a30', -.1, 1.95, -.2, .06, g);
      box(.9, .55, .05, '#fff', -.8, 1.95, -.11, .02, g).material = glow('#cfe9ea', '#7fd0d4', .7);
      box(.9, .55, .05, '#fff', .6, 1.95, -.11, .02, g).material = glow('#ffe3c2', '#ffb06a', .6);
      sign([tr.title], 0, .72, .86, 3, .8, g, { size: 70, border: col, sub: false });
      obsRect(T, kx, 9.4, 3.8, 2);
      spot(T, kx, 11.3, { id: 'track', track: tr.id, label: `${tr.title} videos`, r: 2.2, y: 3.6 });
    });
    for (const [x, z] of [[-12.5, -11], [12.5, -11], [-12.5, 7.5], [12.5, 7.5], [9.1, 5.6]]) lamp(x, z, T);
    tree(-12, -2, 1.1, T); tree(-12.2, 2.5, .9, T); tree(12, -4.5, 1, T);
  }

  // ---- WORKSHOP: projects ----
  const W = group(32, -5);
  {
    const g = group(0, -8.6, W);
    box(13, 1, 7.6, C.stone, 0, .5, 0, .3, g);
    box(12, 5.2, 6.6, '#b8613d', 0, 3.4, 0, .25, g);
    gable(12, 6.6, 2.6, '#b8613d', g, 6);
    roof(12, 6.6, 2.6, C.char, g, 6, .8);
    box(5, 4.2, .2, '#3a2a20', 0, 3.1, 3.3, .05, g);
    for (const sx of [-1, 1]) { const d = box(2.5, 4.2, .25, '#e9d9bc', sx * 3.4, 3.1, 4, .08, g); d.rotation.y = sx * -.9; d.position.x = sx * 3.3; d.position.z = 4.1; }
    box(5.8, .4, .5, C.wood, 0, 5.4, 3.45, .1, g);
    sign(['Projects Workshop'], 0, 6.9, 3.5, 5.4, 1.1, g, { size: 66 });
    for (const sx of [-1, 1]) box(1.4, 1.2, .25, '#fff', sx * 4.6, 3.8, 3.33, .08, g).material = glow();
    box(1.8, 1.6, 1.4, '#c98f55', 7.3, .8, 1.5, .15, g); box(1.4, 1.2, 1.2, '#b47a46', 7.5, 2.2, 1.3, .15, g);
    obsRect(g, 0, -.2, 13.4, 8.2); obsRect(g, 7.4, 1.5, 2, 1.6);
  }
  path(0, 3, 26, 14.5, 2, W); path(-13, 2, 3, 2.6, 1, W);
  const KINDS = [['network', 'globe'], ['java course', 'cup'], ['parking', 'car'], ['url', 'chain'], ['shortener', 'chain'], ['spring', 'leaf'], ['thread', 'threads'], ['fleet', 'bus'], ['microservice', 'rack'], ['verizon', 'rack']];
  const kindOf = p => { const s = (p.slug + ' ' + p.title).toLowerCase(); return (KINDS.find(([k]) => s.includes(k)) || [0, 'cube'])[1]; };
  function trophy(kind) {
    const g = new THREE.Group();
    const add = (geo, c, x = 0, y = 0, z = 0, o) => mesh(geo, o || M(c), x, y, z, g);
    if (kind === 'globe') { add(new THREE.SphereGeometry(.8, 24, 16), '#5a9bb0'); const t = add(new THREE.TorusGeometry(1.15, .07, 8, 40), '#d9893f'); t.rotation.x = 1.2; for (const [a, b] of [[.5, .3], [-.4, .5], [.1, -.6]]) add(new THREE.SphereGeometry(.18, 10, 8), '#8cc05a', a, b, Math.sqrt(Math.max(0, .64 - a * a - b * b))); }
    else if (kind === 'cup') { add(new THREE.CylinderGeometry(.6, .48, 1.1, 20), '#f7f2e6'); add(new THREE.TorusGeometry(.32, .1, 8, 20), '#f7f2e6', .65, 0, 0); add(new THREE.CylinderGeometry(.52, .52, .05, 20), '#6b3f22', 0, .5, 0); }
    else if (kind === 'car') { add(RB(1.8, .6, 1, .2), '#d0663f'); add(RB(1, .5, .9, .2), '#f3e6cf', -.1, .5, 0); for (const [x, z] of [[-.6, .5], [.6, .5], [-.6, -.5], [.6, -.5]]) { const w = add(new THREE.CylinderGeometry(.24, .24, .2, 14), '#3e3a37', x, -.3, z); w.rotation.x = Math.PI / 2; } }
    else if (kind === 'chain') { add(new THREE.TorusGeometry(.45, .14, 10, 24), '', -.35, 0, 0, M('#9aa4a8', { metalness: .5, roughness: .4 })); const b = add(new THREE.TorusGeometry(.45, .14, 10, 24), '', .35, 0, 0, M('#d9893f', { metalness: .3, roughness: .4 })); b.rotation.y = Math.PI / 2; }
    else if (kind === 'leaf') { add(new THREE.TorusKnotGeometry(.5, .14, 64, 10), '#6db33f'); }
    else if (kind === 'threads') { ['#d9893f', '#5a9bb0', '#c0503a'].forEach((c, i) => { const m = add(new THREE.CylinderGeometry(.14, .14, 1.6, 12), c, (i - 1) * .4, 0, 0); m.rotation.z = (i - 1) * .25; }); }
    else if (kind === 'bus') { add(RB(1.9, .9, .9, .2), '#e8b64a'); add(RB(1.6, .3, .92, .1), '#cfe9ea', 0, .15, 0); for (const x of [-.6, .6]) for (const z of [-.45, .45]) { const w = add(new THREE.CylinderGeometry(.2, .2, .15, 12), '#3e3a37', x, -.45, z); w.rotation.x = Math.PI / 2; } }
    else if (kind === 'rack') { add(RB(1, 1.6, .8, .12), '#3e3a37'); for (let i = 0; i < 4; i++) add(RB(.8, .22, .05, .03), '', 0, -.55 + i * .37, .41, glow('#9be3b0', '#4fcf7a', .9)); }
    else { add(RB(1, 1, 1, .2), '#d9893f'); add(RB(.6, .6, .6, .15), '#f3e6cf', .3, .7, .2); }
    return g;
  }
  {
    const P = data.projects, rows = Math.max(1, Math.ceil(P.length / 4));
    const rowZ = rows === 1 ? [2] : rows === 2 ? [-.6, 6] : [-1.6, 3.4, 8.4];
    P.slice(0, 12).forEach((p, i) => {
      const row = Math.floor(i / 4), inRow = Math.min(4, P.length - row * 4);
      const x = (i % 4 - (inRow - 1) / 2) * 6, z = rowZ[row];
      const g = group(x, z, W);
      box(2.2, 1.2, 2.2, C.cream, 0, .6, 0, .2, g);
      box(2.5, .25, 2.5, p.featured ? '#d9893f' : '#c9a77a', 0, 1.3, 0, .1, g);
      if (p.featured) { const ring = mesh(new THREE.TorusGeometry(.95, .06, 8, 40), glow('#ffe3a3', '#ffb648', 1.2), 0, 1.47, 0, g); ring.rotation.x = Math.PI / 2; }
      const t = trophy(kindOf(p)); t.position.y = 2.7; g.add(t); spinners.push({ m: t, y: 2.7, o: i });
      sign([short(p.title)], 0, .62, 1.24, 2.3, .7, g, { size: 84, border: null });
      obs(W, x, z, 1.45);
      spot(W, x, z + 2.2, { id: 'project', slug: p.slug, label: short(p.title), r: 2.1, y: 4.2 });
    });
  }
  for (const [x, z] of [[-12.5, -11.5], [12.5, -11.5], [-12.5, 10.5], [12.5, 10.5]]) lamp(x, z, W);
  tree(12.3, 1.5, 1, W); tree(12, -4.5, .8, W); tree(-12.4, 11, .8, W);

  // ---- READING NOOK: concepts ----
  const L = group(-22, 20);
  {
    const g = group(-2.5, -2.4, L);
    box(8.4, .8, 5.8, C.stone, 0, .4, 0, .25, g);
    box(7.6, 3.8, 5, C.cream, 0, 2.7, 0, .25, g);
    gable(7.6, 5, 2, C.cream, g, 4.6); roof(7.6, 5, 2, '#4f8a8b', g, 4.6, .6);
    box(1.5, 2.4, .3, '#4f8a8b', 0, 2, 2.55, .12, g);
    for (const sx of [-1, 1]) box(1.3, 1.2, .25, '#fff', sx * 2.4, 2.9, 2.53, .08, g).material = glow();
    obsRect(g, 0, 0, 8.6, 6);
  }
  spot(L, -2.5, 1.6, { id: 'concepts', label: 'Browse the notes', r: 2.2, y: 3 });
  {
    const g = group(4.6, -2.4, L);
    for (const sx of [-1, 1]) box(.25, 3.2, .25, C.wood, sx * 1.8, 1.6, 0, .06, g);
    box(4, 2.4, .25, '#b98a5a', 0, 2.2, 0, .1, g);
    const notes = data.concepts.slice(0, 3), tints = ['#fff7e0', '#e8f3f0', '#fde8dc'];
    notes.forEach((c, i) => { const x = (i - (notes.length - 1) / 2) * 1.1; const nn = sign([short(c.title).split(' ').slice(0, 2).join(' ')], x, 2.2 + (i % 2 ? -.15 : .15), .16, 1, 1.15, g, { bg: tints[i], size: 64, border: null, frame: tints[i] }); nn.rotation.z = (i - 1) * .07; });
    obsRect(L, 4.6, -2.4, 4.4, .8);
  }
  spot(L, 4.6, -.5, { id: 'concepts', label: 'Read the notice board', r: 2.2, y: 4.4 });
  path(5.5, 1.6, 7, 2.4, 1, L); path(-2.5, .8, 2, 3.4, .9, L);
  { const g = group(1.6, .2, L); box(.25, 1.6, .25, C.wood, 0, .8, 0, .05, g); sign(['Reading Nook'], 0, 1.75, .15, 2.6, .8, g, { size: 66 }); obs(L, 1.6, .2, .35); }
  {
    const g = group(-1, 3.8, L);
    box(3, .25, 1.6, C.woodL, 0, 1, 0, .08, g); for (const sx of [-1, 1]) box(.25, 1, 1.3, C.wood, sx * 1.2, .5, 0, .05, g);
    ['#c0503a', '#5a9bb0', '#d9893f'].forEach((c, i) => box(.7, .18, .5, c, -.6 + i * .15, 1.2 + i * .18, 0, .04, g).rotation.y = i * .3);
    bench(0, -1.3, 0, g); bench(0, 1.3, Math.PI, g);
    obsRect(L, -1, 3.8, 3.2, 4);
  }
  lamp(7, -5, L); lamp(-7.5, 5, L); tree(-7.5, -4.5, 1, L); tree(7.3, 5, .8, L);

  // ---- CAREER TRAIL: timeline ----
  const Tr = group(27, 20);
  path(0, 0, 28, 2.6, 1.2, Tr);
  {
    const stops = data.timeline, n = stops.length;
    stops.forEach((s, i) => {
      const x = n > 1 ? -12 + i * (21 / (n - 1)) : -4, z = i % 2 ? 2.6 : -2.6;
      const g = group(x, z, Tr);
      box(.3, 2.2, .3, C.wood, 0, 1.1, 0, .06, g);
      const yr = (String(s.start).match(/\d{4}/) || [''])[0];
      sign([yr, short(s.organization).split(/[\s,]/)[0]], 0, 2.4, .2, 2.6, 1.5, g, { size: 80, border: i === n - 1 ? '#d9893f' : '#9a6a43' });
      for (let k = 0; k < 2; k++) mesh(new THREE.CylinderGeometry(.55, .6, .14, 14), M('#e9e2d4'), (k - .5) * 1.4 + 1.2, .07, -z * .55, g);
      obs(Tr, x, z, .5);
      spot(Tr, x, z * .25, { id: 'stop', index: i, label: `${yr} · ${short(s.role)}`, r: 2, y: 4.2 });
    });
  }
  {
    const g = group(13, -.2, Tr);
    box(3.4, 1, 3.4, C.stone, 0, .5, 0, .3, g);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(.45, 4.4, .45, C.cream, sx * 1.25, 3.2, sz * 1.25, .1, g);
    const cap = mesh(new THREE.ConeGeometry(2.7, 2.4, 4), M(C.terra), 0, 6.6, 0, g); cap.rotation.y = Math.PI / 4;
    box(3.2, .4, 3.2, C.wood, 0, 5.4, 0, .1, g);
    const bell = mesh(new THREE.CylinderGeometry(.45, .8, 1.1, 18, 1, true), M('#d9a441', { metalness: .45, roughness: .35, side: THREE.DoubleSide }), 0, 4.5, 0, g);
    bobbers.push({ m: bell, rot: true });
    sign(['Now'], 0, 1.5, 1.75, 1.4, .6, g, { size: 80 });
    obsRect(g, 0, 0, 3.6, 3.6);
  }
  spot(Tr, 10.4, -.2, { id: 'stop', index: data.timeline.length - 1, label: 'Ring the bell: where I am now', r: 2.2, y: 5 });
  tree(-13.5, -4.2, .8, Tr); tree(-6, -4.3, .7, Tr); tree(9, 4.2, .8, Tr);

  // ---- DOCK: arrival ----
  const D = group(0, 20);
  for (let x = -6.3; x <= 6.31; x += .9) box(.82, .14, 9.6, x % 1.8 < .9 ? '#d1a46c' : '#c4955e', x, .07, 0, .05, D);
  for (const [x, z] of [[-6.8, -4.8], [6.8, -4.8], [-6.8, 4.8], [6.8, 4.8], [-2.5, 6.8], [2.5, 6.8]]) box(.6, 3, .6, C.wood, x, -.6, z, .2, D);
  for (let z = 5.4; z <= 8.2; z += .9) box(4.6, .14, .8, '#c4955e', 0, .07, z, .05, D);
  {
    const g = group(0, -4.3, D);
    for (const sx of [-1, 1]) box(.5, 4.6, .5, C.wood, sx * 3, 2.3, 0, .12, g);
    box(7.2, .5, .7, '#6e4a30', 0, 4.7, 0, .15, g);
    sign(["Professor's Island", 'Welcome, class'], 0, 3.85, .4, 5.2, 1.3, g, { size: 74 });
    obs(D, -3, -4.3, .4); obs(D, 3, -4.3, .4);
  }
  {
    const g = group(-4.5, -2.7, D); g.rotation.y = .12; // north of the west bridge lane
    for (const sx of [-1, 1]) box(.22, 2.4, .22, C.wood, sx * 1.1, 1.2, 0, .05, g);
    sign(['Island map', 'quick travel'], 0, 1.9, .14, 2.2, 1.3, g, { size: 62 });
    obsRect(D, -4.5, -2.7, 2.6, .5);
  }
  spot(D, -4.4, -1.2, { id: 'map', label: 'Open the island map', r: 2, y: 3.6 });
  const boat = group(0, 30.5, scene, -1.75);
  box(5.6, 1.3, 2.4, '#c9733e', 0, 0, 0, .55, boat); box(4.6, .3, 1.7, C.cream, 0, .62, 0, .12, boat);
  box(.2, 2.8, .2, C.wood, .8, 1.8, 0, .05, boat);
  { const f = new THREE.Shape(); f.moveTo(0, 0); f.lineTo(1.4, -.45); f.lineTo(0, -.9); mesh(new THREE.ShapeGeometry(f), M('#d9893f', { side: THREE.DoubleSide }), .9, 3.1, 0, boat); }
  bobbers.push({ m: boat, y: -1.75, a: .12, boat: true });
  lamp(-5.7, 3.4, D); lamp(5.7, 3.4, D);

  // ---- bridges ----
  function bridge(x1, z1, x2, z2, wd = 3.2) {
    const dx = x2 - x1, dz = z2 - z1, Ln = Math.hypot(dx, dz);
    const g = group((x1 + x2) / 2, (z1 + z2) / 2); g.rotation.y = Math.atan2(-dz, dx);
    const n = Math.round(Ln / .62);
    for (let i = 0; i <= n; i++) { const t = i / n, x = -Ln / 2 + t * Ln; box(.52, .22, wd, i % 2 ? '#c4955e' : '#d1a46c', x, .06 + .45 * Math.sin(Math.PI * t), 0, .06, g); }
    for (const s of [-1, 1]) {
      for (let i = 0; i <= 3; i++) { const t = i / 3, x = -Ln / 2 + t * Ln; box(.3, 1.4, .3, C.wood, x, .65 + .45 * Math.sin(Math.PI * t), s * wd / 2, .06, g); }
      for (let i = 0; i < 3; i++) { const t = (i + .5) / 3; const r = box(Ln / 3 + .2, .2, .2, '#6e4a30', -Ln / 2 + t * Ln, 1.25 + .45 * Math.sin(Math.PI * t), s * wd / 2, .06, g); r.rotation.z = Math.atan(.45 * Math.PI * Math.cos(Math.PI * t) / Ln); }
    }
  }
  const BR = [[-11.6, -3, -18.4, -3], [11.6, -3, 18.4, -3], [0, 5.6, 0, 15.4], [-6.6, 20, -13.4, 20], [6.6, 20, 12.4, 20]];
  BR.forEach(b => bridge(...b));

  // ---- scatter ----
  const inIsland = (x, z, pad = 0) => islands.some(i => Math.abs(x - i.cx) < i.w / 2 + pad && Math.abs(z - i.cz) < i.d / 2 + pad);
  for (let i = 0; i < 70; i++) tree(R(-60, 60), R(-31.5, -24.5), R(.9, 1.5), scene, false);
  for (const sx of [-1, 1]) for (let i = 0; i < 26; i++) tree(sx * 60 + R(-5, 5), R(-20, 33), R(.9, 1.5), scene, false);
  tree(-40, 31, 1, scene, false); tree(-42, 30, .7, scene, false); tree(46, 32, 1.1, scene, false); tree(12, 33, .8, scene, false);
  const ends = BR.flatMap(([a, b, c, d]) => [[a, b], [c, d]]);
  function rim(z, inset, n) {
    const pts = [], P = 2 * (z.w + z.d);
    for (let i = 0; i < n; i++) {
      let s = R(0, P), x, y;
      const hw = z.w / 2 - inset, hd = z.d / 2 - inset;
      if (s < z.w) { x = -hw + s / z.w * 2 * hw; y = hd; } else if ((s -= z.w) < z.d) { x = hw; y = -hd + s / z.d * 2 * hd; } else if ((s -= z.d) < z.w) { x = -hw + s / z.w * 2 * hw; y = -hd; } else { s -= z.w; x = -hw; y = -hd + s / z.d * 2 * hd; }
      const wx = z.cx + x, wz = z.cz + y;
      if (ends.some(([ex, ez]) => Math.hypot(ex - wx, ez - wz) < 3.6)) continue;
      pts.push([wx, wz]);
    }
    return pts;
  }
  const flowers = [];
  for (const k of ['home', 'theatre', 'workshop', 'library', 'trail']) {
    const z = ZONES[k];
    for (const [x, y] of rim(z, .9, 34)) flowers.push([x, y]);
    if (k !== 'trail') for (const [x, y] of rim(z, .9, 10)) if (rng() < .5 && !(k === 'theatre' && y > z.cz + z.d / 2 - 2)) bush(x, y, R(1.4, 2.2), R(.8, 1.2), 1.2);
  }
  for (let i = 0; i < 60; i++) flowers.push([R(-58, 58), R(-23.5, -22.6)]);
  {
    const n = flowers.length, cen = new THREE.InstancedMesh(new THREE.SphereGeometry(.14, 10, 8), M('#f4c542'), n);
    const pet = new THREE.InstancedMesh(new THREE.SphereGeometry(.16, 10, 6), M('#fbf8f0'), n * 5);
    const o = new THREE.Object3D();
    flowers.forEach(([x, z], i) => {
      const s = R(.8, 1.3), y = .22;
      o.position.set(x, y + .02, z); o.rotation.set(0, 0, 0); o.scale.set(s, s * .7, s); o.updateMatrix(); cen.setMatrixAt(i, o.matrix);
      for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283 + i; o.position.set(x + Math.cos(a) * .24 * s, y, z + Math.sin(a) * .24 * s); o.scale.set(s * 1.2, s * .35, s * .8); o.rotation.set(0, -a, 0); o.updateMatrix(); pet.setMatrixAt(i * 5 + k, o.matrix); }
    });
    cen.castShadow = pet.castShadow = true; scene.add(cen, pet);
  }
  for (let i = 0; i < 140; i++) {
    const x = R(-55, 55), z = R(-21, 36);
    if (inIsland(x, z, .6) || !inIsland(x, z, 4.5)) continue;
    if (rng() < .55) { const p = mesh(new THREE.CylinderGeometry(R(.4, .8), R(.4, .8), .06, 18), M(pick(['#6aa84f', '#78b45a'])), x, -1.86, z); bobbers.push({ m: p, y: -1.86, a: .03, o: i }); if (rng() < .25) mesh(new THREE.SphereGeometry(.14, 8, 6), M('#f6b3c4'), x, -1.75, z); }
    else { const g = group(x, z, scene, -1.9); for (let k = 0; k < 3; k++) { const h = R(1.2, 2.2), ox = R(-.3, .3), oz = R(-.3, .3); mesh(new THREE.CylinderGeometry(.04, .05, h, 5), M('#7aa04a'), ox, h / 2, oz, g); mesh(RB(.16, .45, .16, .07), M('#8a5634'), ox, h + .1, oz, g); } }
  }
  const glints = [];
  for (let i = 0; i < 50; i++) {
    const x = R(-50, 50), z = R(-20, 40); if (inIsland(x, z, 1)) continue;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(R(.6, 1.6), .12), new THREE.MeshBasicMaterial({ color: '#e9fbf8', transparent: true, opacity: 0 }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, -1.84, z); scene.add(m); glints.push({ m, o: R(0, 6.28), s: R(.6, 1.4) });
  }

  // ---- resolve game data ----
  scene.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  const obstacles = [], spots = [];
  for (const mk of markers) {
    mk.o.getWorldPosition(v);
    if (mk.kind === 'spot') spots.push({ ...mk.info, x: v.x, z: v.z });
    else obstacles.push({ kind: mk.kind, x: v.x, z: v.z, r: mk.r, w: mk.w, d: mk.d });
    mk.o.parent.remove(mk.o);
  }
  const walk = Object.values(ZONES).map(z => ({ x0: z.cx - z.w / 2 + .7, x1: z.cx + z.w / 2 - .7, z0: z.cz - z.d / 2 + .7, z1: z.cz + z.d / 2 - .7 }));
  for (const [x1, z1, x2, z2] of BR) {
    if (z1 === z2) walk.push({ x0: Math.min(x1, x2) - 1.2, x1: Math.max(x1, x2) + 1.2, z0: z1 - 1.25, z1: z1 + 1.25 });
    else walk.push({ x0: x1 - 1.25, x1: x1 + 1.25, z0: Math.min(z1, z2) - 1.2, z1: Math.max(z1, z2) + 1.2 });
  }
  // marker gems above every interactable spot
  const gemMat = M('#ffb648', { emissive: '#ff9a2e', emissiveIntensity: .6, roughness: .4 });
  const gems = spots.map(s => { const g = mesh(new THREE.OctahedronGeometry(.32), gemMat, s.x, s.y || 3.4, s.z); g.castShadow = false; return { m: g, y: s.y || 3.4, s }; });

  const anchors = {
    dock: { name: 'Dock', x: 0, z: 21.5, tag: [0, 7.4, 15.7] },
    home: { name: "Prof's House", x: 0, z: -1.5, tag: [0, 10.5, -8.5] },
    theatre: { name: 'Video Theatre', x: -32, z: 5.5, tag: [-32, 12.4, -15.6] },
    workshop: { name: 'Projects Workshop', x: 32, z: 8.5, tag: [32, 10, -13.6] },
    library: { name: 'Reading Nook', x: -19, z: 22.5, tag: [-24.5, 8, 17.6] },
    trail: { name: 'Career Trail', x: 16, z: 20, tag: [40, 9.5, 19.8] },
  };

  function animate(t, m) {
    for (const s of spinners) { s.m.rotation.y = t * .8 * m + s.o; s.m.position.y = s.y + Math.sin(t * 1.6 + s.o) * .15 * m; }
    for (const b of bobbers) {
      if (b.rot) { b.m.rotation.z = Math.sin(t * 1.3) * .12 * m; continue; }
      b.m.position.y = b.y + Math.sin(t * 1.4 + (b.o || 0)) * b.a * m;
      if (b.boat) { b.m.rotation.z = Math.sin(t * 1.1) * .04 * m; b.m.rotation.x = Math.sin(t * .8) * .03 * m; }
    }
    for (const g of glints) g.m.material.opacity = Math.max(0, Math.sin(t * g.s + g.o)) * .55 * m;
    for (const g of gems) { g.m.position.y = g.y + Math.sin(t * 2 + g.s.x) * .15 * m; g.m.rotation.y = t * 1.2 * m; }
  }

  return { obstacles, spots, walk, anchors, gems, animate, zones: ZONES, bridges: BR };
}
