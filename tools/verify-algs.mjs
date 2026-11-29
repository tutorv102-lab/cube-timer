// Checks every OLL / PLL / F2L algorithm stored in index.html with a sticker-level cube simulator.
// Run: node tools/verify-algs.mjs        (exit code 1 if anything is wrong)
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const grab = name => JSON.parse(new RegExp(`const ${name} = (.*);\\s*$`, 'm').exec(html)[1]);
const CASE_DATA = grab('CASE_DATA'), F2L_DATA = grab('F2L_DATA');

const FACES = { U: [1, 1], D: [1, -1], R: [0, 1], L: [0, -1], F: [2, 1], B: [2, -1] };
function rot90(v, ax, k) { k = ((k % 4) + 4) % 4; for (let i = 0; i < k; i++) { const [x, y, z] = v; if (ax === 0) { v[1] = -z; v[2] = y; } else if (ax === 1) { v[0] = z; v[2] = -x; } else { v[0] = -y; v[1] = x; } } }
function makeCube() { const st = []; for (const f in FACES) { const [ax, s] = FACES[f], o = [0, 1, 2].filter(a => a !== ax); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const p = [0, 0, 0]; p[ax] = s * 2; p[o[0]] = -2 + 2 * i; p[o[1]] = -2 + 2 * j; const n = [0, 0, 0]; n[ax] = s; st.push({ p, n, c: f }); } } return st; }
// same move semantics as vParse() in index.html
function parse(tok) {
  const m = /^([URFDLBurfdlbMESxyz])(w?)(['2]*)$/.exec(tok); if (!m) throw new Error('bad move ' + tok);
  const b = m[1], t = m[3].includes('2') ? 2 : m[3].includes("'") ? -1 : 1;
  if ('URFDLB'.includes(b)) { const [ax, s] = FACES[b], d = m[2] ? 2 : 1; return { ax, k: -s * t, sel: p => s * p[ax] >= 2 - 2 * (d - 1) }; }
  if ('urfdlb'.includes(b)) { const [ax, s] = FACES[b.toUpperCase()]; return { ax, k: -s * t, sel: p => s * p[ax] >= 0 }; }
  if (b === 'M') return { ax: 0, k: t, sel: p => p[0] === 0 };
  if (b === 'E') return { ax: 1, k: t, sel: p => p[1] === 0 };
  if (b === 'S') return { ax: 2, k: -t, sel: p => p[2] === 0 };
  return { ax: 'xyz'.indexOf(b), k: -t, sel: () => true };
}
const apply = (st, seq) => { for (const tok of seq) { const s = parse(tok); for (const q of st) if (s.sel(q.p)) { rot90(q.p, s.ax, s.k); rot90(q.n, s.ax, s.k); } } return st; };
const toks = a => a.trim().split(/\s+/);
const inv = a => toks(a).reverse().map(x => x.endsWith("'") ? x.slice(0, -1) : x.endsWith('2') ? x : x + "'");
const solved = st => { const by = {}; for (const q of st) (by[q.n.join()] ??= new Set()).add(q.c); return Object.values(by).every(s => s.size === 1); };
const centre = (st, v) => st.find(q => q.p.join() === v.map(x => x * 2).join() && q.n.join() === v.join()).c;
const AUF = [[], ['U'], ['U2'], ["U'"]];

const problems = [];
const all = [
  ...CASE_DATA.PLL.map(([id, alg, setup]) => ({ name: 'PLL ' + id, alg, setup: toks(setup) })),
  ...CASE_DATA.OLL.map(([id, alg, setup]) => ({ name: 'OLL ' + id, alg, setup: toks(setup) })),
  ...F2L_DATA.map((c, i) => ({ name: 'F2L ' + (i + 1), alg: c.alg, setup: inv(c.alg), f2l: true })),
];
for (const c of all) {
  // 1) 3D viewer: start = real inverse of the alg, must begin yellow-top / green-front and end solved
  const st = apply(makeCube(), inv(c.alg));
  if (centre(st, [0, 1, 0]) !== 'U' || centre(st, [0, 0, 1]) !== 'F') problems.push(c.name + ': 3D start not in standard orientation');
  if (!solved(apply(st, toks(c.alg)))) problems.push(c.name + ': alg does not solve its own inverse');
  // 2) trainer: stored setup (+ any AUF before / after) must be solvable by the alg
  let ok = false;
  for (const a of AUF) for (const b of AUF) if (!ok && solved(apply(apply(makeCube(), c.setup), [...a, ...toks(c.alg), ...b]))) ok = true;
  if (!ok) problems.push(c.name + ': trainer setup is not solved by the alg');
  // 3) F2L: setup must keep the cross and the other three slots intact
  if (c.f2l) {
    const s = apply(makeCube(), c.setup);
    const keep = s.every(q => q.p[1] === 2 || q.p.join() === '2,-2,2' || q.p.join() === '2,0,2' || q.c === { '0,1,0': 'U', '0,-1,0': 'D', '1,0,0': 'R', '-1,0,0': 'L', '0,0,1': 'F', '0,0,-1': 'B' }[q.n.join()]);
    if (!keep) problems.push(c.name + ': setup disturbs the cross or another slot');
  }
}
console.log(`checked ${all.length} cases (PLL ${CASE_DATA.PLL.length}, OLL ${CASE_DATA.OLL.length}, F2L ${F2L_DATA.length})`);
if (problems.length) { console.log(problems.join('\n')); process.exit(1); }
console.log('all algorithms OK');
