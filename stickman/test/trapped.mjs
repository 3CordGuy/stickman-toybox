// Boxed in: a pile of crates on each side. Left to himself, does he get out, and how long does it take?
//   node test/trapped.mjs [name] [how many failures to print]
import { load, DT } from './load.mjs';
const want = process.argv[2], verb = +process.argv[3] || 0, S = .68, n = 12, T = 60;
const pile = (s, x, high, y = 0) => { for (let i = 0; i < high; i++) s.addCrate(x, y + S / 2 + .003 + i * (S + .003)).setAngle(0); };
const run = (name, mid, gap, left, right, thick = 1, y = 0) => {
  if (want && want !== 'all' && !name.includes(want)) return; const t = [], bad = [], ways = {}; let idle = 0, all = 0;
  for (let k = 1; k <= n; k++) {
    const s = load(k * 17, { plain: k % 3 === 0 }); if (k % 3 === 1) { s.addMan(6); s.removeMan(s.men[0]); } const m = s.men[0], B = m.B; m.place(mid, y + .01);
    const a = mid - gap / 2 - S / 2, b = mid + gap / 2 + S / 2; for (let j = 0; j < thick; j++) { if (left) pile(s, a - j * (S + .01), left, y); if (right) pile(s, b + j * (S + .01), right, y); }
    let out = 0, L = [], last = '', was = ''; for (let i = 0; i < T / DT && !out; i++) { s.step(DT); s.events.length = 0; if (B.st === 'stand' && B.act.name === 'idle') idle++; all++; const key = B.st + '/' + (B.st === 'vault' ? B.vl.way : B.act.name); if (key !== last) { L.push(s.time.toFixed(1) + ' ' + key); last = key; } if (B.st === 'vault' && was !== 'vault') ways[B.vl.way] = (ways[B.vl.way] || 0) + 1; if (B.act.name === 'push' && was !== 'push') ways.push = (ways.push || 0) + 1; was = B.st === 'vault' ? 'vault' : B.act.name; if ((B.com.x < a - S / 2 - (thick - 1) * S || B.com.x > b + S / 2 + (thick - 1) * S || B.refY < y - .3) && B.st === 'stand') out = s.time; }
    if (out) t.push(out); else bad.push('   #' + k + ' ' + L.slice(-14).join(' → '));
  }
  t.sort((a, b) => a - b); console.log(name.padEnd(44), `out ${t.length}/${n}`.padEnd(10), 'typically', (t[t.length >> 1] || 0).toFixed(0).padStart(3) + ' s', 'slowest', (t.at(-1) || 0).toFixed(0).padStart(3) + ' s', ' standing idle', Math.round(idle / all * 100) + '%', JSON.stringify(ways)); if (verb) console.log(bad.slice(0, verb).join('\n'));
};
const under = 6, open = 8.2;      // beneath the platform, and out from under it
for (const gap of [.6, .9, 1.4, 2]) run(`two-high both sides, ${gap} m, under platform`, under, gap, 2, 2);
for (const gap of [.6, .9]) run(`one-high both sides, ${gap} m, under platform`, under, gap, 1, 1);
run('three-high both sides, 1.4 m, under platform', under, 1.4, 3, 3);
for (const gap of [.6, .9]) run(`two-high both sides, ${gap} m, open`, 8.2 - gap / 2, gap, 2, 2);
for (const gap of [.7, 1]) run(`cliff one side, two-high the other, ${gap} m`, 2.6 + gap / 2, gap, 0, 2);
for (const gap of [.7, 1]) run(`cliff one side, three-high the other, ${gap} m`, 2.6 + gap / 2, gap, 0, 3);
run('two-high both sides, two thick, under platform', under, 1, 2, 2, 2);
run('one-high left, three-high right, platform', under, 1, 1, 3);
run('two-high both sides, on top of the platform', 6, 1, 2, 2, 1, 2.42);
run('three-high both sides, on top of the platform', 6, 1, 3, 3, 1, 2.42);
run('three-high both sides, open', 8.0, .8, 3, 3);
