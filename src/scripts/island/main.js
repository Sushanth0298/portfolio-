// Professor's Island: game layer (character, input, camera, prompts, panels).
import * as THREE from 'three';
import { buildWorld } from './world.js';
import { createProfessor } from './character.js';
import { createPathfinder } from './pathfind.js';
import { withBase } from '../../utils/base';

const $ = id => document.getElementById(id);
const data = JSON.parse($('island-data').textContent);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// ---------- renderer ----------
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true }); }
catch (e) { document.body.classList.add('no-webgl'); throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.domElement.setAttribute('aria-label', "Professor's Island, a 3D world. Use the map button or the classic site link for a list of everything here.");
renderer.domElement.tabIndex = 0;
$('stage').append(renderer.domElement);

const scene = new THREE.Scene();
const SKY = new THREE.Color('#a9dcd5');
scene.background = SKY; scene.fog = new THREE.Fog(SKY, 90, 220);
const camera = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, .5, 600);
scene.add(new THREE.HemisphereLight('#fff4e2', '#6d8f5c', 1.15));
const sun = new THREE.DirectionalLight('#ffe6c2', 2.3);
sun.position.set(-45, 75, 40); sun.castShadow = true;
const big = !coarse && innerWidth > 900;
sun.shadow.mapSize.set(big ? 4096 : 2048, big ? 4096 : 2048);
Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 65, bottom: -65, near: 1, far: 220 });
sun.shadow.bias = -.0004; sun.shadow.normalBias = .04;
scene.add(sun);

await Promise.all(['700 64px Fredoka', '600 64px Fredoka'].map(f => document.fonts.load(f))).catch(() => {});
const world = buildWorld(scene, renderer, data);

// ---------- the professor ----------
const bar = $('loadbar'), pctEl = $('loadpct');
async function fetchJSON(url) {
  const r = await fetch(url), total = +r.headers.get('content-length') || 0, rd = r.body.getReader(), parts = []; let got = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; if (total) { const p = Math.round(got / total * 100); bar.style.width = p + '%'; pctEl.textContent = p + '%'; } }
  return JSON.parse(await new Blob(parts).text());
}
const [mdl, mtex] = await Promise.all([fetchJSON(withBase('/models/professor.json')), new THREE.TextureLoader().loadAsync(withBase('/models/professor.jpg'))]);
const CH = 2.5; // character height on the island
const prof = createProfessor(mdl, mtex, CH);
const hero = new THREE.Group(); hero.add(prof.group); scene.add(hero);
const blob = new THREE.Mesh(new THREE.CircleGeometry(.7, 24), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .16, depthWrite: false }));
blob.rotation.x = -Math.PI / 2; blob.position.y = .03; hero.add(blob);

// ---------- movement + collision ----------
const { walk, obstacles, spots, anchors, bridges } = world;
const WALK = 5.6, RUN = 9.5;
const CR = .45;
const pos = new THREE.Vector2();
let heading = 0, target = null, route = [], pendingSpot = null, stuck = 0;
function blocked(x, z) {
  if (!walk.some(r => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1)) return true;
  for (const o of obstacles) {
    if (o.kind === 'circle') { if ((x - o.x) ** 2 + (z - o.z) ** 2 < (o.r + CR) ** 2) return true; }
    else if (Math.abs(x - o.x) < o.w / 2 + CR && Math.abs(z - o.z) < o.d / 2 + CR) return true;
  }
  return false;
}
function groundY(x, z) {
  if (Math.abs(z - 20) < 5.2 && Math.abs(x) < 7.2) return .14; // dock planks
  if (Math.abs(z + 3) < 1.2 && Math.abs(x) > 11.6 && Math.abs(x) < 18.4) return .14 + .45 * Math.sin(Math.PI * (Math.abs(x) - 11.6) / 6.8);
  if (Math.abs(x) < 1.2 && z > 5.6 && z < 15.4) return .14 + .45 * Math.sin(Math.PI * (z - 5.6) / 9.8);
  if (Math.abs(z - 20) < 1.2 && ((x < -6.6 && x > -13.4) || (x > 6.6 && x < 12.4))) { const t = x < 0 ? (-6.6 - x) / 6.8 : (x - 6.6) / 5.8; return .14 + .45 * Math.sin(Math.PI * t); }
  return 0;
}
function place(x, z) { pos.set(x, z); if (blocked(x, z)) { for (let r = .5; r < 6; r += .5) for (let a = 0; a < 6.28; a += .5) if (!blocked(x + Math.cos(a) * r, z + Math.sin(a) * r)) { pos.set(x + Math.cos(a) * r, z + Math.sin(a) * r); return; } } }
function step(dx, dz) {
  const ox = pos.x, oz = pos.y;
  if (!blocked(pos.x + dx, pos.y)) pos.x += dx;
  if (!blocked(pos.x, pos.y + dz)) pos.y += dz;
  if (Math.hypot(pos.x - ox, pos.y - oz) < Math.hypot(dx, dz) * .3) guideToBridge(dx, dz);
  return Math.hypot(pos.x - ox, pos.y - oz);
}
// Walking at a bridge slightly off-centre: slide sideways onto it instead of stopping at the water.
function guideToBridge(dx, dz) {
  const L = Math.hypot(dx, dz);
  for (const [x1, z1, x2, z2] of bridges) {
    const alongX = z1 === z2, fwd = alongX ? dx : dz;
    if (Math.abs(fwd) < L * .6) continue;
    const p = alongX ? pos.x : pos.y, side = alongX ? pos.y : pos.x, mid = alongX ? z1 : x1;
    const [a, b] = alongX ? [Math.min(x1, x2), Math.max(x1, x2)] : [Math.min(z1, z2), Math.max(z1, z2)];
    const near = fwd > 0 ? a : b, off = mid - side;
    if (Math.abs(p - near) > 2.2 || Math.abs(off) > 3 || Math.abs(off) < .05) continue;
    const m = Math.sign(off) * Math.min(Math.abs(off), L);
    if (alongX ? !blocked(pos.x, pos.y + m) : !blocked(pos.x + m, pos.y)) { if (alongX) pos.y += m; else pos.x += m; return; }
  }
}
const findPath = createPathfinder(blocked, { x0: -47, x1: 43, z0: -19, z1: 28 });
const zoneOf = (x, z) => { for (const [k, a] of Object.entries(world.zones)) if (Math.abs(x - a.cx) < a.w / 2 && Math.abs(z - a.cz) < a.d / 2) return k; return null; };

// ---------- camera ----------
let zoom = coarse ? 1.35 : 1.25, camZoom = zoom;
const camT = new THREE.Vector3(), camOff = new THREE.Vector3(0, 18, 14);
function snapCam() { camT.set(pos.x, 1.2, pos.y); camera.position.copy(camT).addScaledVector(camOff, zoom); camera.lookAt(camT); }
addEventListener('wheel', e => { if (panelOpen()) return; zoom = THREE.MathUtils.clamp(zoom * (e.deltaY > 0 ? 1.08 : .92), .55, 2.2); }, { passive: true });

// ---------- input ----------
const keys = new Set();
const typing = e => e.target?.closest?.('input,textarea,select,[contenteditable]');
addEventListener('keydown', e => {
  if (typing(e)) return;
  const k = e.key.toLowerCase();
  if (k === 'escape') { if (panelOpen()) closePanel(); return; }
  if (panelOpen() || !entered) return;
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (k === 'e' || k === ' ' || k === 'enter') { if (active) openSpot(active); return; }
  if (k === 'm') { openPanel('map'); return; }
  if (k === '?' || k === 'h') { openPanel('help'); return; }
  if (k === '+' || k === '=') zoom = Math.max(.55, zoom * .9);
  if (k === '-') zoom = Math.min(2.2, zoom * 1.1);
  keys.add(k); if (e.shiftKey) keys.add('shift');
});
addEventListener('keyup', e => { keys.delete(e.key.toLowerCase()); if (!e.shiftKey) keys.delete('shift'); });
addEventListener('blur', () => keys.clear());
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
let downAt = null;
renderer.domElement.addEventListener('pointerdown', e => { downAt = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('pointerup', e => {
  if (!downAt || !entered || panelOpen() || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 8) return;
  ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
  // clicking an interactable's gem (or its spot) walks there and opens it
  const gemHit = ray.intersectObjects(world.gems.map(g => g.m))[0];
  if (gemHit) { const s = world.gems.find(g => g.m === gemHit.object).s; walkTo(s.x, s.z, s); return; }
  if (!ray.ray.intersectPlane(ground, hit)) return;
  const near = spots.reduce((b, s) => { const d = Math.hypot(s.x - hit.x, s.z - hit.z); return d < 1.6 && (!b || d < b.d) ? { s, d } : b; }, null);
  if (near) walkTo(near.s.x, near.s.z, near.s); else walkTo(hit.x, hit.z);
});
function walkTo(x, z, s = null) {
  route = findPath(pos.x, pos.y, x, z).map(([a, b]) => new THREE.Vector2(a, b));
  target = route.shift() || null; pendingSpot = s; stuck = 0;
  const end = route[route.length - 1] || target; if (end) showMarker(end.x, end.y);
}
const marker = new THREE.Mesh(new THREE.RingGeometry(.35, .55, 32), new THREE.MeshBasicMaterial({ color: '#fff7e8', transparent: true, opacity: 0, depthWrite: false }));
marker.rotation.x = -Math.PI / 2; scene.add(marker);
function showMarker(x, z) { marker.position.set(x, groundY(x, z) + .05, z); marker.material.opacity = .9; }

// joystick for touch screens
const joy = { x: 0, y: 0, id: null };
if (coarse) {
  document.body.classList.add('touch');
  const base = $('joy'), knob = base.firstElementChild;
  const move = e => { const r = base.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, R = r.width / 2; let dx = (e.clientX - cx) / R, dy = (e.clientY - cy) / R; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } joy.x = dx; joy.y = dy; knob.style.transform = `translate(${dx * R * .55}px, ${dy * R * .55}px)`; };
  base.addEventListener('pointerdown', e => { joy.id = e.pointerId; base.setPointerCapture(e.pointerId); target = null; move(e); });
  base.addEventListener('pointermove', e => { if (e.pointerId === joy.id) move(e); });
  const end = () => { joy.id = null; joy.x = joy.y = 0; knob.style.transform = ''; };
  base.addEventListener('pointerup', end); base.addEventListener('pointercancel', end);
  $('act').addEventListener('click', () => { if (active) openSpot(active); });
}

// ---------- prompts, tags, speech ----------
const promptEl = $('prompt'), bubble = $('bubble'), banner = $('banner'), tagsEl = $('tags');
let active = null;
promptEl.addEventListener('click', () => { if (active) openSpot(active); });
const tagEls = Object.entries(anchors).map(([k, a]) => {
  const b = document.createElement('button'); b.className = 'tag'; b.textContent = a.name; b.onclick = () => travel(k); tagsEl.append(b);
  return { el: b, p: new THREE.Vector3(...a.tag) };
});
const v3 = new THREE.Vector3();
const toScreen = (x, y, z) => { v3.set(x, y, z).project(camera); return [(v3.x + 1) / 2 * innerWidth, (1 - v3.y) / 2 * innerHeight, v3.z < 1]; };
let speech = [], speechT = 0;
function say(lines) { speech = [].concat(lines); speechT = 0; }
let bannerT = 0;
function showBanner(t) { banner.textContent = t; banner.classList.add('show'); bannerT = 2.2; }

// ---------- travel ----------
function travel(k, { instant = false } = {}) {
  const a = anchors[k]; if (!a) return;
  closePanel(true); target = null;
  place(a.x, a.z); heading = 0;
  if (instant || reduce) snapCam();
  history.replaceState(null, '', '#' + k);
}

// ---------- panels ----------
const panel = $('panel'), body = $('panelBody');
let lastFocus = null;
const panelOpen = () => !panel.hidden;
function closePanel(silent) { if (panel.hidden) return; body.innerHTML = ''; panel.hidden = true; if (!silent) (lastFocus || renderer.domElement).focus({ preventScroll: true }); }
panel.addEventListener('click', e => { if (e.target === panel || e.target.closest('[data-close]')) closePanel(); });
function openPanel(kind, s = {}) {
  lastFocus = document.activeElement; target = null; keys.clear();
  body.innerHTML = render(kind, s);
  panel.hidden = false; body.scrollTop = 0;
  panel.querySelector('[data-close]').focus({ preventScroll: true });
}
function openSpot(s) { openPanel(s.id, s); }
panel.addEventListener('keydown', e => {
  if (e.key !== 'Tab') return;
  const f = [...panel.querySelectorAll('button, a[href], iframe, [tabindex="0"]')].filter(el => !el.hidden);
  if (!f.length) return; const first = f[0], last = f[f.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
});
body.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const act = b.dataset.act;
  if (act === 'tab') { openPanel('track', { track: b.dataset.track }); }
  else if (act === 'play') { const box = body.querySelector('.player'); box.innerHTML = playerHTML(b.dataset.yt, b.dataset.title); box.hidden = false; box.scrollIntoView({ block: 'nearest' }); }
  else if (act === 'stop') { openPanel('stop', { index: +b.dataset.i }); }
  else if (act === 'travel') { travel(b.dataset.zone); renderer.domElement.focus({ preventScroll: true }); }
});

const chips = list => (list || []).map(t => `<span class="chip">${esc(t)}</span>`).join('');
const trackName = id => (data.tracks.find(t => t.id === id) || { title: id }).title;
const conceptUrl = slug => withBase(`/learn/concepts/${encodeURIComponent(slug)}/`);
const playerHTML = (id, title) => `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0" title="${esc(title)}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
function videoCard(v) {
  const thumb = v.youtube ? `<img src="https://i.ytimg.com/vi/${encodeURIComponent(v.youtube)}/hqdefault.jpg" alt="" loading="lazy">` : '';
  const notes = v.notes && data.concepts.some(c => c.slug === v.notes) ? `<a href="${conceptUrl(v.notes)}">Read the notes</a>` : '';
  return `<article class="vid${v.youtube ? '' : ' soon'}">
    ${v.youtube ? `<button class="th" data-act="play" data-yt="${esc(v.youtube)}" data-title="${esc(v.title)}" aria-label="Play ${esc(v.title)}">${thumb}<i></i>${v.duration ? `<em>${esc(v.duration)}</em>` : ''}</button>` : `<div class="th"><i></i><em>Coming soon</em></div>`}
    <h4>${esc(v.title)}</h4><p>${esc(v.course || trackName(v.track))}${notes ? ' · ' + notes : ''}</p></article>`;
}
function render(kind, s) {
  const close = `<button class="x" data-close aria-label="Close">Close <span aria-hidden="true">✕</span></button>`;
  const S = data.site;
  if (kind === 'about') return `${close}<p class="kicker">Prof's House</p><h2 id="panelTitle">${esc(S.name)}</h2><p class="meta">${esc(S.role)}</p>
    <p>${esc(S.intro)}</p><div class="stats">${S.stats.map(x => `<div><b>${esc(x.value)}</b><span>${esc(x.label)}</span></div>`).join('')}</div>
    <p class="meta">Based in ${esc(S.location)}</p><div class="btns"><a class="btn" href="${withBase('/about/')}">Full story</a><button class="btn ghost" data-act="travel" data-zone="theatre">Go to the videos</button></div>`;
  if (kind === 'today') {
    const v = data.videos.find(x => x.youtube) || data.videos[0], c = data.concepts[0];
    return `${close}<p class="kicker">Chalkboard</p><h2 id="panelTitle">Today in class</h2>
      ${v ? `<div class="vids one">${videoCard(v)}</div><div class="player" hidden></div>` : ''}
      ${c ? `<p class="meta">Start reading</p><a class="row" href="${conceptUrl(c.slug)}"><b>${esc(c.title)}</b><span>${esc(c.difficulty)}</span></a>` : ''}`;
  }
  if (kind === 'voices') return `${close}<p class="kicker">Mailbox</p><h2 id="panelTitle">Student voices</h2>${data.reviews.map(r => `<blockquote><p>${esc(r.quote)}</p><footer>${esc(r.author)} · ${esc(r.context)}</footer></blockquote>`).join('') || '<p>No letters yet.</p>'}`;
  if (kind === 'screen' || kind === 'track') {
    const tid = kind === 'track' ? s.track : (data.videos.find(x => x.youtube) || {}).track || data.tracks[0]?.id;
    const list = data.videos.filter(v => v.track === tid), live = kind === 'screen' && data.videos.find(x => x.youtube);
    return `${close}<p class="kicker">Video Theatre</p><h2 id="panelTitle">${esc(trackName(tid))}</h2>
      <div class="tabs" role="tablist">${data.tracks.map(t => `<button role="tab" aria-selected="${t.id === tid}" class="chip${t.id === tid ? ' on' : ''}" data-act="tab" data-track="${esc(t.id)}">${esc(t.title)}</button>`).join('')}</div>
      <div class="player"${live ? '' : ' hidden'}>${live ? playerHTML(live.youtube, live.title) : ''}</div>
      <div class="vids">${list.map(videoCard).join('') || '<p class="meta">No videos in this course yet. They\'ll appear here as soon as they\'re published.</p>'}</div>
      <p class="meta"><a href="${withBase('/learn/videos/')}">All videos on one page</a></p>`;
  }
  if (kind === 'project') {
    const p = data.projects.find(x => x.slug === s.slug); if (!p) return close;
    return `${close}<p class="kicker">${esc(p.category)} · ${esc(p.year)}</p><h2 id="panelTitle">${esc(p.title)}</h2><p>${esc(p.description)}</p>
      <div class="chips">${chips(p.tech)}</div>${p.highlights.length ? `<ul>${p.highlights.map(h => `<li>${esc(h)}</li>`).join('')}</ul>` : ''}
      <div class="btns"><a class="btn" href="${withBase(`/projects/${encodeURIComponent(p.slug)}/`)}">Read the case study</a>${p.repo ? `<a class="btn ghost" href="${esc(p.repo)}" target="_blank" rel="noopener">View the code</a>` : ''}${p.link ? `<a class="btn ghost" href="${esc(p.link)}" target="_blank" rel="noopener">Open it</a>` : ''}</div>`;
  }
  if (kind === 'concepts') return `${close}<p class="kicker">Reading Nook</p><h2 id="panelTitle">Concept notes</h2><p>Each note explains one idea with a real system, code and takeaways.</p>
    <div class="list">${data.concepts.map(c => `<a class="row" href="${conceptUrl(c.slug)}"><b>${esc(c.title)}</b><span>${esc(c.difficulty)}</span><small>${esc(c.description)}</small></a>`).join('')}</div>
    <div class="btns"><a class="btn ghost" href="${withBase('/learn/')}">All tracks</a></div>`;
  if (kind === 'stop') {
    const i = Math.max(0, Math.min(data.timeline.length - 1, s.index ?? 0)), t = data.timeline[i]; if (!t) return close;
    return `${close}<p class="kicker">Career Trail · ${i + 1} of ${data.timeline.length}</p><h2 id="panelTitle">${esc(t.role)}</h2><p class="meta">${esc(t.organization)} · ${esc(t.start)} to ${esc(t.end)}</p>
      <p>${esc(t.summary)}</p>${t.highlights.length ? `<ul>${t.highlights.map(h => `<li>${esc(h)}</li>`).join('')}</ul>` : ''}
      <div class="btns">${i > 0 ? `<button class="btn ghost" data-act="stop" data-i="${i - 1}">Earlier</button>` : ''}${i < data.timeline.length - 1 ? `<button class="btn" data-act="stop" data-i="${i + 1}">Next stop</button>` : ''}</div>`;
  }
  if (kind === 'map') return `${close}<p class="kicker">Island map</p><h2 id="panelTitle">Where to?</h2>
    <div class="map">${Object.entries(anchors).map(([k, a]) => `<button data-act="travel" data-zone="${k}"><b>${esc(a.name)}</b><span>${esc(data.zoneInfo[k] || '')}</span></button>`).join('')}</div>
    <p class="meta">Prefer a normal page? <a href="${withBase('/classic/')}">Open the classic site</a>.</p>`;
  if (kind === 'help') return `${close}<p class="kicker">Controls</p><h2 id="panelTitle">How to explore</h2>
    <div class="keys">${coarse ? '<div>Drag the round pad to walk</div><div>Tap the ground to walk there</div><div>Tap the button or the prompt to open things</div>' : '<div><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or arrows: walk</div><div>Hold <kbd>Shift</kbd> to run</div><div><kbd>E</kbd> or <kbd>Space</kbd>: open what is in front of you</div><div>Click the ground to walk there</div><div><kbd>M</kbd>: island map · scroll to zoom</div>'}<div>Orange gems mark everything you can open</div></div>
    <p class="meta">Everything here is also on the <a href="${withBase('/classic/')}">classic site</a>.</p>`;
  return close;
}
$('btnMap').onclick = () => entered && openPanel('map');
$('btnHelp').onclick = () => entered && openPanel('help');

// ---------- start ----------
const startZone = anchors[location.hash.slice(1)] ? location.hash.slice(1) : 'dock';
place(anchors[startZone].x, anchors[startZone].z);
snapCam();
let entered = false;
const intro = $('intro'), go = $('go');
go.disabled = false; go.textContent = 'Enter the island'; $('loadwrap').hidden = true;
go.addEventListener('click', () => {
  entered = true; intro.classList.add('gone'); setTimeout(() => intro.remove(), 600);
  renderer.domElement.focus({ preventScroll: true });
  prof.wave();
  let seen = false; try { seen = localStorage.getItem('pi-seen') === '1'; localStorage.setItem('pi-seen', '1'); } catch (e) {}
  say(seen ? [`Welcome back! Press ${coarse ? 'the map button' : 'M'} for the map.`] : [`Hi, I'm ${data.site.name.split(' ')[0]}!`, 'This island is our classroom.', coarse ? 'Drag the pad or tap the ground to walk.' : 'Walk with WASD or click the ground.', 'Orange gems mark things you can open.']);
});
addEventListener('hashchange', () => { const k = location.hash.slice(1); if (anchors[k]) travel(k); });
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
if (import.meta.env.DEV) window.__island = { pos, travel, openPanel, blocked, findPath, walkTo, prof, bridges, spots, anchors, get active() { return active; } };

// ---------- loop ----------
const clock = new THREE.Clock(), dir = new THREE.Vector2();
let t = 0, lastZone = zoneOf(pos.x, pos.y);
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), .05); t += dt; const m = reduce ? .25 : 1;
  // input direction
  dir.set(0, 0);
  if (entered && !panelOpen()) {
    if (keys.has('w') || keys.has('arrowup')) dir.y -= 1;
    if (keys.has('s') || keys.has('arrowdown')) dir.y += 1;
    if (keys.has('a') || keys.has('arrowleft')) dir.x -= 1;
    if (keys.has('d') || keys.has('arrowright')) dir.x += 1;
    if (joy.x || joy.y) dir.set(joy.x, joy.y);
    if (dir.lengthSq() > 0) { target = null; pendingSpot = null; }
    else if (target) {
      dir.set(target.x - pos.x, target.y - pos.y);
      if (dir.length() < .25 && route.length) { target = route.shift(); dir.set(target.x - pos.x, target.y - pos.y); }
      else if (dir.length() < .25) { target = null; dir.set(0, 0); if (pendingSpot) { const s = pendingSpot; pendingSpot = null; openSpot(s); } }
    }
  }
  let speed = 0;
  const far = target && route.length + target.distanceTo(pos) / 6 > 2; // jog on long click-to-walk trips
  const run = keys.has('shift') || far || (joy.x * joy.x + joy.y * joy.y > .85);
  if (dir.lengthSq() > 0) {
    const l = Math.min(1, dir.length()); dir.normalize();
    const sp = (run ? RUN : WALK) * (target ? 1 : l) * dt;
    const moved = step(dir.x * sp, dir.y * sp); if (dt) speed = moved / dt;
    if (target && moved < sp * .2) { stuck += dt; if (stuck > .35) { target = null; if (pendingSpot && Math.hypot(pendingSpot.x - pos.x, pendingSpot.z - pos.y) < pendingSpot.r + .6) openSpot(pendingSpot); pendingSpot = null; } } else stuck = 0;
    const want = Math.atan2(dir.x, dir.y);
    let d = want - heading; d = Math.atan2(Math.sin(d), Math.cos(d)); heading += d * Math.min(1, dt * 14);
  }
  hero.position.set(pos.x, groundY(pos.x, pos.y), pos.y);
  hero.rotation.y = heading;
  prof.update(dt, speed, m);
  marker.material.opacity = Math.max(0, marker.material.opacity - dt * (target ? .3 : 2.5));
  world.animate(t, m);
  // camera follow
  const k = reduce ? 1 : 1 - Math.exp(-6 * dt);
  camT.lerp(v3.set(pos.x, 1.2, pos.y), k);
  camZoom += (zoom - camZoom) * k;
  camera.position.copy(camT).addScaledVector(camOff, camZoom); // fixed angle, so the keys always match the screen
  camera.lookAt(camT);
  renderer.render(scene, camera);
  // nearest interactable
  let best = null, bd = 1e9;
  if (entered && !panelOpen()) for (const s of spots) { const d = Math.hypot(s.x - pos.x, s.z - pos.y); if (d < s.r && d < bd) { best = s; bd = d; } }
  if (best !== active) { active = best; promptEl.hidden = !active; document.body.classList.toggle('can-act', !!active); if (active) $('promptLabel').textContent = active.label; }
  if (active) { const [x, y] = toScreen(active.x, (active.y || 3.4) + .7, active.z); promptEl.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`; }
  // zone banner
  const z = zoneOf(pos.x, pos.y);
  if (z && z !== lastZone && entered) showBanner(anchors[z].name);
  if (z) lastZone = z;
  if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) banner.classList.remove('show'); }
  // speech
  if (speech.length) {
    speechT += dt; const idx = Math.floor(speechT / 2.8);
    if (idx >= speech.length) { speech = []; bubble.classList.remove('show'); }
    else { bubble.textContent = speech[idx]; bubble.classList.toggle('show', !active); // never cover a prompt
      const [x, y] = toScreen(pos.x, CH + .9, pos.y); bubble.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`; }
  }
  // zone tags
  for (const tg of tagEls) {
    const [x, y, ok] = toScreen(tg.p.x, tg.p.y, tg.p.z);
    const vis = ok && x > -50 && x < innerWidth + 50 && y > -20 && y < innerHeight + 20;
    tg.el.style.opacity = vis ? 1 : 0; tg.el.style.pointerEvents = vis && entered ? 'auto' : 'none';
    tg.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
  }
});
