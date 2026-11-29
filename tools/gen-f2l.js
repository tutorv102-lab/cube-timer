// Regenerates the 41 F2L cases (shortest <R,U,F> solutions, IDA*). Run: node tools/gen-f2l.js > f2l.json  (takes a few minutes)
// Generate the 41 F2L cases for the front-right slot (cross on D) with shortest <R,U,F> solutions.
const FACES = { U: [1, 1], D: [1, -1], R: [0, 1], L: [0, -1], F: [2, 1], B: [2, -1] };
function rot90(v, ax, k) { k = ((k % 4) + 4) % 4; for (let i = 0; i < k; i++) { const [x, y, z] = v; if (ax === 0) { v[1] = -z; v[2] = y; } else if (ax === 1) { v[0] = z; v[2] = -x; } else { v[0] = -y; v[1] = x; } } }
const key = (p, n) => p.join(',') + '|' + n.join(',');
// enumerate piece states (position + reference sticker direction)
const EDGES = [], CORNERS = [];
for (const x of [-2, 0, 2]) for (const y of [-2, 0, 2]) for (const z of [-2, 0, 2]) {
  const p = [x, y, z], nz = p.filter(v => v !== 0).length;
  for (let a = 0; a < 3; a++) if (p[a] !== 0) { const n = [0, 0, 0]; n[a] = Math.sign(p[a]); (nz === 2 ? EDGES : nz === 3 ? CORNERS : []).push([p.slice(), n]); }
}
const eIdx = new Map(EDGES.map(([p, n], i) => [key(p, n), i])), cIdx = new Map(CORNERS.map(([p, n], i) => [key(p, n), i]));
const MOVES = [];
for (const f of ['R', 'U', 'F']) for (const [suf, t] of [['', 1], ["'", -1], ['2', 2]]) MOVES.push({ name: f + suf, f, t });
function table(list, idx) {
  return MOVES.map(m => list.map(([p0, n0]) => {
    const p = p0.slice(), n = n0.slice(), [ax, s] = FACES[m.f];
    if (s * p[ax] === 2) { rot90(p, ax, -s * m.t); rot90(n, ax, -s * m.t); }
    return idx.get(key(p, n));
  }));
}
const ME = table(EDGES, eIdx), MC = table(CORNERS, cIdx);
const E = (p, n) => eIdx.get(key(p, n)), C = (p, n) => cIdx.get(key(p, n));
const DN = [0, -1, 0];
// tracked: [c0, e0, cDRB, cDLF, eDR, eDF, eBR, eFL]
const GOAL = [C([2, -2, 2], DN), E([2, 0, 2], [0, 0, 1]), C([2, -2, -2], DN), C([-2, -2, 2], DN), E([2, -2, 0], DN), E([0, -2, 2], DN), E([2, 0, -2], [0, 0, -1]), E([-2, 0, 2], [0, 0, 1])];
const KIND = ['c', 'e', 'c', 'c', 'e', 'e', 'e', 'e'];
const step = (st, mi) => st.map((v, i) => (KIND[i] === 'c' ? MC : ME)[mi][v]);
// pruning tables over pairs of tracked pieces
function pairTable(i, j) {
  const T = new Int8Array(24 * 24).fill(-1), q = [GOAL[i] * 24 + GOAL[j]]; T[q[0]] = 0;
  for (let h = 0; h < q.length; h++) {
    const s = q[h], a = Math.floor(s / 24), b = s % 24;
    for (let m = 0; m < MOVES.length; m++) {
      const na = (KIND[i] === 'c' ? MC : ME)[m][a], nb = (KIND[j] === 'c' ? MC : ME)[m][b], ns = na * 24 + nb;
      if (T[ns] < 0) { T[ns] = T[s] + 1; q.push(ns); }
    }
  }
  return st => T[st[i] * 24 + st[j]];
}
function tripleTable(i, j, k) {
  const T = new Int8Array(24 * 24 * 24).fill(-1), enc = (a, b, c) => (a * 24 + b) * 24 + c;
  const q = [enc(GOAL[i], GOAL[j], GOAL[k])]; T[q[0]] = 0;
  for (let h = 0; h < q.length; h++) {
    const s = q[h], a = Math.floor(s / 576), b = Math.floor(s / 24) % 24, c = s % 24;
    for (let m = 0; m < MOVES.length; m++) {
      const ns = enc((KIND[i] === 'c' ? MC : ME)[m][a], (KIND[j] === 'c' ? MC : ME)[m][b], (KIND[k] === 'c' ? MC : ME)[m][c]);
      if (T[ns] < 0) { T[ns] = T[s] + 1; q.push(ns); }
    }
  }
  return st => T[enc(st[i], st[j], st[k])];
}
const H = [tripleTable(0, 1, 4), tripleTable(0, 1, 5), tripleTable(2, 6, 4), tripleTable(3, 7, 5), pairTable(2, 3), pairTable(6, 7), tripleTable(0, 2, 6), tripleTable(1, 3, 7)];
const h = st => Math.max(...H.map(f => f(st)));
const isGoal = st => st.every((v, i) => v === GOAL[i]);
function solve(start, maxD = 14) {
  for (let lim = h(start); lim <= maxD; lim++) {
    const path = [];
    const dfs = (st, g, lastF) => {
      const hv = h(st); if (g + hv > lim) return false;
      if (hv === 0 && isGoal(st)) return true;
      for (let m = 0; m < MOVES.length; m++) {
        if (MOVES[m].f === lastF) continue;
        path.push(m);
        if (dfs(step(st, m), g + 1, MOVES[m].f)) return true;
        path.pop();
      }
      return false;
    };
    if (dfs(start, 0, null)) return path.map(m => MOVES[m].name);
  }
  return null;
}
// enumerate cases
const Uidx = MOVES.findIndex(m => m.name === 'U');
const uCorner = [], uEdge = [];
CORNERS.forEach(([p], i) => { if (p[1] === 2) uCorner.push(i); });
EDGES.forEach(([p], i) => { if (p[1] === 2) uEdge.push(i); });
const slotC = CORNERS.map(([p], i) => p.join() === '2,-2,2' ? i : -1).filter(i => i >= 0);
const slotE = EDGES.map(([p], i) => p.join() === '2,0,2' ? i : -1).filter(i => i >= 0);
const classes = new Map();
for (const c of [...uCorner, ...slotC]) for (const e of [...uEdge, ...slotE]) {
  const st = GOAL.slice(); st[0] = c; st[1] = e;
  if (isGoal(st)) continue;
  const reps = []; let s = st;
  for (let k = 0; k < 4; k++) { reps.push(s); s = [MC[Uidx][s[0]], ME[Uidx][s[1]], ...s.slice(2)]; }
  // U only rotates pieces that are in the U layer, which ME/MC handle
  const keyc = reps.map(r => r[0] * 24 + r[1]).sort((a, b) => a - b)[0];
  if (!classes.has(keyc)) classes.set(keyc, reps);
}
console.error('classes', classes.size);
const out = [];
for (const reps of classes.values()) {
  let best = null;
  for (const r of reps) {
    const sol = solve(r);
    if (!sol) continue;
    const score = sol.length * 10 + sol.filter(x => x[0] === 'F').length;
    if (!best || score < best.score) best = { sol, score, rep: r };
  }
  const [cp, cn] = CORNERS[best.rep[0]], [ep] = EDGES[best.rep[1]];
  const cIn = cp[1] === -2, eIn = ep[1] === 0;
  const whiteUp = !cIn && cn[1] === 1;
  const group = cIn && eIn ? 'both' : cIn ? 'cslot' : eIn ? 'eslot' : whiteUp ? 'up' : 'side';
  out.push({ group, alg: best.sol.join(' ') });
  process.stderr.write('.');
}
const order = ['side', 'up', 'cslot', 'eslot', 'both'];
out.sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || a.alg.length - b.alg.length);
console.log(JSON.stringify(out));
