// Grid A* over the walkable island, so click-to-walk goes around things and over bridges.
const CELL = .5;

export function createPathfinder(blocked, { x0, x1, z0, z1 }) {
  const W = Math.ceil((x1 - x0) / CELL), H = Math.ceil((z1 - z0) / CELL);
  const X = i => x0 + (i % W + .5) * CELL, Z = i => z0 + (Math.floor(i / W) + .5) * CELL;
  const free = new Uint8Array(W * H);
  for (let i = 0; i < free.length; i++) free[i] = blocked(X(i), Z(i)) ? 0 : 1;

  const nearest = (x, z) => {
    let best = -1, bd = Infinity;
    for (let i = 0; i < free.length; i++) if (free[i]) { const d = (X(i) - x) ** 2 + (Z(i) - z) ** 2; if (d < bd) { bd = d; best = i; } }
    return best;
  };
  const clear = (ax, az, bx, bz) => {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / .15);
    for (let i = 1; i <= n; i++) if (blocked(ax + (bx - ax) * i / n, az + (bz - az) * i / n)) return false;
    return true;
  };

  /** Waypoints from a to b as [x, z] pairs, ending at the closest reachable point to b. */
  return function findPath(ax, az, bx, bz) {
    if (!blocked(bx, bz) && clear(ax, az, bx, bz)) return [[bx, bz]];
    const start = nearest(ax, az), goal = nearest(bx, bz);
    const cost = new Float32Array(W * H).fill(Infinity), from = new Int32Array(W * H).fill(-1), done = new Uint8Array(W * H);
    const h = i => Math.hypot(X(i) - X(goal), Z(i) - Z(goal));
    const heap = [[h(start), start]]; cost[start] = 0;
    const push = e => { let i = heap.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= e[0]) break; heap[i] = heap[p]; i = p; } heap[i] = e; };
    const pop = () => { const top = heap[0], e = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= e[0]) break; heap[i] = heap[c]; i = c; } heap[i] = e; } return top; };
    let end = start;
    while (heap.length) {
      const [, i] = pop(); if (done[i]) continue; done[i] = 1;
      if (h(i) < h(end)) end = i;
      if (i === goal) break;
      const cx = i % W, cz = Math.floor(i / W);
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const nx = cx + dx, nz = cz + dz; if (nx < 0 || nz < 0 || nx >= W || nz >= H) continue;
        const n = nz * W + nx;
        if (!free[n] || done[n] || (dx && dz && (!free[cz * W + nx] || !free[nz * W + cx]))) continue;
        const c = cost[i] + Math.hypot(dx, dz) * CELL;
        if (c < cost[n]) { cost[n] = c; from[n] = i; push([c + h(n), n]); }
      }
    }
    const pts = []; for (let i = end; i !== -1; i = from[i]) pts.unshift([X(i), Z(i)]);
    if (end === goal && !blocked(bx, bz)) pts.push([bx, bz]);
    // straighten: keep only the corners that are needed
    const out = []; let a = [ax, az], k = 0;
    while (k < pts.length) { let j = pts.length - 1; while (j > k && !clear(...a, ...pts[j])) j--; out.push(pts[j]); a = pts[j]; k = j + 1; }
    return out;
  };
}
