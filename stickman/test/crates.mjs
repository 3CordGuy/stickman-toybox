// Crates as terrain: rows, gaps, stacks, steps, low ceilings. Does he get to the other side, or up on top?
//   node test/crates.mjs [name] [how many failures to print]
import { load, DT } from './load.mjs';
const want = process.argv[2], verb = +process.argv[3] || 0, H = .34, S = .68;
const row = (s, x0, n, gap = .1, y = 0) => { for (let i = 0; i < n; i++) s.addCrate(x0 + i * (S + gap), y + H + .003).setAngle(0); };
const run = (name, build, from, to, ok, T = 24, n = 12) => {
  if (want && want !== 'all' && !name.includes(want)) return; let good = 0, fell = 0, t = 0; const ways = {}, bad = [];
  for (let k = 1; k <= n; k++) {
    const s = load(k * 13, { plain: k % 3 === 0 }); if (k % 3 === 1) { s.addMan(6); s.removeMan(s.men[0]); } const m = s.men[0], B = m.B; m.place(from[0], from[1] || 0); build(s, k); for (let i = 0; i < 1.3 / DT; i++) s.step(DT);
    let f = 0, d = 0, last = '', L = [], was = '', lastPush = 0; const go = () => m.setAct('walk', 30, { x: to, v: 1.1 }); go(); const t0 = s.time;
    for (let i = 0; i < T / DT && !d; i++) { s.step(DT); s.events.length = 0; if (B.st === 'stand' && (B.act.name === 'idle' || !['walk', 'ponder', 'hopDown', 'push'].includes(B.act.name)) && B.act.t > .3 && B.rise >= 1) go(); if (B.st === 'vault' && was !== 'vault') ways[B.vl.way] = (ways[B.vl.way] || 0) + 1; was = B.st; if (B.st === 'down' && last !== 'down') f++; if (B.st !== 'vault' && B.st !== last) L.push([B.st + '!', B.com.x.toFixed(2) + ',' + B.com.y.toFixed(1)]); last = B.st; const key = B.st + '/' + (B.st === 'vault' ? B.vl.way + B.vl.step : B.act.name); if (key !== L.at(-1)?.[0]) L.push([key, m.B.com.x.toFixed(2)]); if (ok(s, m, B)) d = s.time - t0; }
    if (d) { good++; t += d; } else bad.push('   #' + k + ' ' + (process.argv[4] ? L.slice(0, 14) : L.slice(-9)).map(l => l.join('@')).join(' → ')); fell += f;
  }
  console.log(name.padEnd(46), `${good}/${n}`.padEnd(6), (t / (good || 1)).toFixed(1).padStart(5) + ' s ', 'falls', String(fell).padEnd(3), JSON.stringify(ways)); if (verb) console.log(bad.slice(0, verb).join('\n'));
};
const past = x => (s, m, B) => B.st === 'stand' && B.com.x < x && B.refY < .05;
run('one crate, open floor', s => row(s, 7.95, 1), [8.75], 3, past(6));
run('one crate, under the platform', s => row(s, 6, 1), [8], 3, past(5));
run('two side by side, under the platform', s => row(s, 5.6, 2), [8.2], 3, past(5));
run('two touching, under the platform', s => row(s, 5.6, 2, .005), [8.2], 3, past(5));
run('three side by side, under the platform', s => row(s, 5, 3), [8.2], 3, past(4.4));
run('four, gaps of 0.3, under the platform', s => row(s, 4.6, 4, .3), [8.5], 2.9, past(4), 30);
/* the stairs side of the room has no ceiling to worry about: x from 2.6 to 4.4 and 7.6 to 8.9, and all of the platform's top */
const up = y => (s, m, B) => B.st === 'stand' && B.rise >= 1 && B.refY > y;
const plat = (n, gap) => s => { for (let i = 0; i < n; i++) s.addCrate(5.5 + i * (S + gap), 2.42 + H + .003).setAngle(0); };
const crossed = (s, m, B) => B.st === 'stand' && B.com.x < 5.1 && B.refY > 2.3 && B.refY < 2.5;
run('two side by side, headroom', plat(2, .1), [7.28, 2.43], 4.8, crossed);
run('two touching, headroom', plat(2, .003), [7.28, 2.43], 4.8, crossed);
run('two, gap 0.25, headroom', plat(2, .25), [7.28, 2.43], 4.8, crossed);
run('two, gap 0.4, headroom', plat(2, .4), [7.3, 2.43], 4.8, crossed);
run('stack of two: gets up on it', s => { row(s, 3.4, 1); row(s, 3.4, 1, .1, S + .005); }, [4.4], 3.4, up(1.3));
run('steps: one, then two', s => { row(s, 3.0, 2, .02); row(s, 3.0, 1, .1, S + .005); }, [4.6], 3.0, up(1.3));
run('up on the cliff from a stack of two', s => { row(s, 2.96, 1); row(s, 2.96, 1, .1, S + .005); }, [4.3], 2.9, up(1.3));
run('off the end of a row again', s => row(s, 3.1, 2, .05), [3.1, .7], 4.9, (s, m, B) => B.st === 'stand' && B.refY < .05 && B.com.x > 4.3);
run('up on the platform from a stack of two', s => { row(s, 7.97, 1); row(s, 7.97, 1, .1, S + .005); }, [8.68], 6.6, (s, m, B) => B.st === 'stand' && B.rise >= 1 && B.refY > 2.3 && B.com.x < 7.5);
run('over a crate with one on its shoulder', s => { row(s, 3.2, 2, .02); s.addCrate(3.55, S + H + .005).setAngle(0); }, [4.7], 3.5, up(1.3));
