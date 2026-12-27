// The professor: loads the rigged model and drives idle, walk, run and wave.
import * as THREE from 'three';

const decode = (b64, T) => {
  const s = atob(b64), u = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  return new T(u.buffer);
};
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

export const WAVE_TIME = 2.6;

/** Build the skinned professor, `height` units tall, feet at y = 0, facing +z. */
export function createProfessor(model, texture, height) {
  // normals and weights are stored as 8-bit values to keep the download small
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(decode(model.pos, Float32Array), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(decode(model.nrm, Int8Array), n => n / 127), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(decode(model.uv, Float32Array), 2));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(Uint16Array.from(decode(model.si, Uint8Array)), 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(Float32Array.from(decode(model.sw, Uint8Array), w => w / 255), 4));
  geo.setIndex(new THREE.BufferAttribute(decode(model.idx, Uint16Array), 1));

  texture.colorSpace = THREE.SRGBColorSpace; texture.flipY = false; texture.anisotropy = 8;
  const mesh = new THREE.SkinnedMesh(geo, new THREE.MeshStandardMaterial({ map: texture, roughness: .62, side: THREE.DoubleSide }));
  mesh.castShadow = true;
  mesh.frustumCulled = false; // limbs move outside the rest-pose bounds

  // joints are stored in model space (height = 1); bones want parent-relative positions
  const B = {}, at = {};
  const bones = model.bones.map(({ name, parent, at: p }) => {
    const b = new THREE.Bone(); b.name = name; B[name] = b; at[name] = p;
    const o = parent ? at[parent] : [0, 0, 0];
    b.position.set(p[0] - o[0], p[1] - o[1], p[2] - o[2]);
    if (parent) B[parent].add(b);
    return b;
  });
  const group = new THREE.Group();
  mesh.add(bones[0]); group.add(mesh);
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));
  group.scale.setScalar(height);

  const hipY = B.hips.position.y;
  let phase = 0, time = 0, move = 0, run = 0, waveT = WAVE_TIME;

  /**
   * @param dt     seconds since the last frame
   * @param speed  ground speed actually covered this frame, units per second
   * @param calm   0..1, lower for people who prefer reduced motion
   */
  function update(dt, speed, calm = 1) {
    time += dt; waveT += dt;
    const ease = 1 - Math.exp(-10 * dt);
    move += ((speed > .4 ? 1 : 0) - move) * ease;
    run += (smooth(6, 8.5, speed) - run) * ease;
    if (speed > .4) { phase += dt * mix(11, 16, run) * Math.min(1, speed / 4); waveT = Math.max(waveT, WAVE_TIME - .25); }

    const s = Math.sin(phase), c = Math.cos(phase);
    const breathe = Math.sin(time * 2) * calm, sway = Math.sin(time * .9) * calm, idle = 1 - move;

    // legs: rotation.x < 0 swings forward; the knee folds while the leg travels forward
    const stride = mix(.62, .9, run) * move, fold = mix(.75, 1.25, run) * move;
    const leg = (n, sn, cs) => {
      const thigh = -stride * sn, knee = fold * Math.max(0, cs) ** 1.4 + .08 * move;
      B['leg' + n].rotation.x = thigh;
      B['shin' + n].rotation.x = knee;
      B['foot' + n].rotation.x = -(thigh + knee) * .55 + Math.max(0, -sn) * .3 * move;
    };
    leg('L', s, c); leg('R', -s, -c);

    // hips drop when the legs are spread and rise as they pass; running adds a hop
    B.hips.position.y = hipY - .028 * s * s * move + mix(.008, .035, run) * c * c * move + breathe * .0012 * idle;
    B.hips.rotation.y = -s * .1 * move;
    B.hips.rotation.z = c * .035 * move + sway * .012 * idle;
    B.spine.rotation.set(mix(.05, .2, run) * move + breathe * .012 * idle, s * .2 * move, -c * .045 * move - sway * .02 * idle);
    B.head.rotation.set(-mix(.03, .14, run) * move + Math.sin(time * .7) * .025 * calm * idle, -s * .09 * move + Math.sin(time * .45) * .16 * calm * idle, sway * .02 * idle);

    // arms swing against the legs, elbows bend forward
    const swing = mix(.6, .95, run) * move, elbow = mix(.35, 1.25, run) * move + .1 * idle;
    const lift = smooth(0, .35, waveT) * (1 - smooth(WAVE_TIME - .4, WAVE_TIME, waveT));
    const beat = Math.sin(waveT * 11) * .34;
    const arm = (n, side, sn, up) => {
      const out = side * (.05 + .05 * move + breathe * .012 * idle);
      B['arm' + n].rotation.set(mix(swing * sn, -.18, up), 0, mix(out, side * 1.25, up));
      B['fore' + n].rotation.set(mix(-elbow - Math.max(0, -sn) * .25 * move, 0, up), 0, mix(0, side * (1.2 + beat), up));
    };
    arm('L', 1, s, lift); arm('R', -1, -s, 0);
    if (lift) { B.head.rotation.z = mix(B.head.rotation.z, -.1, lift); B.head.rotation.y *= 1 - lift; }
  }
  update(0, 0);

  return { group, bones: B, update, wave() { waveT = 0; }, get waving() { return waveT < WAVE_TIME; } };
}
