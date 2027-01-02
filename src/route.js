// Minimap GPS: shortest path to a target that prefers the real roads and the mission trail.
import { ROADS, TRAIL } from './core.js';
const N = [], E = [], OFF = 3; // walking off-road counts 3x, so the line sticks to roads where that makes sense
const node = (x, z) => { N.push({ x, z }); E.push([]); return N.length - 1; };
const link = (a, b) => { const d = Math.hypot(N[a].x - N[b].x, N[a].z - N[b].z); E[a].push([b, d]); E[b].push([a, d]); };
const chains = [...ROADS.map(r => r.map(p => [p.x, p.z])), TRAIL.flatMap((p, i) => { if (!i) return [p]; const a = TRAIL[i - 1], n = Math.ceil(Math.hypot(p[0] - a[0], p[1] - a[1]) / 6); return Array.from({ length: n }, (_, j) => [a[0] + (p[0] - a[0]) * (j + 1) / n, a[1] + (p[1] - a[1]) * (j + 1) / n]); })].map(c => c.map((p, i) => { const id = node(p[0], p[1]); if (i) link(id - 1, id); return id; }));
// junctions: join each road end to the closest point of every other road nearby
for (const c of chains) for (const end of [c[0], c[c.length - 1]]) for (const o of chains) { if (o === c) continue; let best = -1, bd = 30; for (const j of o) { const d = Math.hypot(N[j].x - N[end].x, N[j].z - N[end].z); if (d < bd) { bd = d; best = j; } } if (best >= 0) link(end, best); }
// the trail starts in open country: connect its far end to the nearest road
{ const t = chains[chains.length - 1], end = t[t.length - 1]; let best = 0, bd = 1e9; for (let j = 0; j < t[0]; j++) { const d = Math.hypot(N[j].x - N[end].x, N[j].z - N[end].z); if (d < bd) { bd = d; best = j; } } link(end, best); }

export function route(a, b) {
  const n = N.length, dist = new Float64Array(n), prev = new Int32Array(n).fill(-1), heap = [];
  const push = (d, i) => { let k = heap.push([d, i]) - 1; while (k) { const p = k - 1 >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { let c = 2 * k + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[k][0] <= heap[c][0]) break; [heap[c], heap[k]] = [heap[k], heap[c]]; k = c; } } return top; };
  for (let i = 0; i < n; i++) { dist[i] = Math.hypot(N[i].x - a.x, N[i].z - a.z) * OFF; push(dist[i], i); }
  while (heap.length) { const [d, i] = pop(); if (d > dist[i]) continue; for (const [j, w] of E[i]) if (d + w < dist[j]) { dist[j] = d + w; prev[j] = i; push(dist[j], j); } }
  let best = -1, bc = Math.hypot(b.x - a.x, b.z - a.z) * OFF;
  for (let i = 0; i < n; i++) { const c = dist[i] + Math.hypot(N[i].x - b.x, N[i].z - b.z) * OFF; if (c < bc) { bc = c; best = i; } }
  const path = [{ x: b.x, z: b.z }]; for (let i = best; i >= 0; i = prev[i]) path.push(N[i]); path.push({ x: a.x, z: a.z });
  return path.reverse();
}
