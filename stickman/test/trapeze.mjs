// From rope to rope: do they line up the jump, catch the next one, and get down again?   node test/trapeze.mjs [failures to print]
import { load, DT } from './load.mjs';
const verb = +process.argv[2] || 0, vine = (s, x, y, len) => { const r = s.addRope(x, y, x + 1, y, 1); s.cutRope(r, 'b'); s.tuneRope(r, (len - r.len) / 4); return r; };
const run = (name, n, arena, setup, at) => { for (const who of [0, 1]) { let tried = 0, caught = 0, jumps = 0, ended = 0, most = 0, none = 0, secs = 0; const bad = []; for (let k = 1; k <= n; k++) {
  const s = load(k * 47); s.addMan(6.7); s.setArena(arena); for (const b of [...s.props]) s.remove(b); for (const r of [...s.ropes]) s.removeRope(r); s.removeMan(s.men[1 - who]); const m = s.men[0]; setup(s); m.place(...at); for (let i = 0; i < 1.6 / DT; i++) s.step(DT);
  const o = m.roper.options().find(o => o.verb === 'trapeze'); if (!o) { none++; bad.push('   #' + k + ' no option: ' + m.roper.options().map(o => o.verb)); continue; } tried++; o.go(); let on = null, run = 0, got = 0, L = [], last = '', up = 0; const t0 = s.time;
  for (let i = 0; i < 60 / DT; i++) { s.step(DT); if (!Number.isFinite(m.B.com.x)) throw Error('nan'); const B = m.B, r = B.rope && B.rope.r; if (r && on && r !== on) { caught++; got++; } if (!r && on && B.ropePlan && B.ropePlan.hop && !up) { jumps++; up = 1; } if (r) { up = 0; on = r; } const q = B.st + (B.rope ? '.' + B.rope.mode : ''); if (q !== last) { L.push((s.time - t0).toFixed(1) + q + '@' + B.com.x.toFixed(1) + ',' + B.com.y.toFixed(1)); last = q; } if (on && B.st === 'stand') { ended++; secs += s.time - t0; break; } }
  most = Math.max(most, got); if (!got) bad.push('   #' + k + ' ' + L.join(' → ').slice(0, 400)); }
  console.log(name.padEnd(34), ['Stick', 'Twig '][who], `tried ${tried}/${n}  caught ${caught} of ${jumps} jumps, best run ${most}  down again ${ended}/${tried}  ${(secs / (ended || 1)).toFixed(0)} s`); for (const b of bad.slice(0, verb)) console.log(b); } };
run('two, 2 m apart, off the floor', 12, 'ring', s => { vine(s, 5.6, 6.8, 4.6); vine(s, 7.6, 6.8, 4.6); }, [4.6, .66]);
run('two, 3 m apart, off the floor', 12, 'ring', s => { vine(s, 5.2, 7.2, 5); vine(s, 8.2, 7.2, 5); }, [4.2, .66]);
run('three in a row', 12, 'ring', s => { for (const x of [4.6, 6.8, 9]) vine(s, x, 7.1, 4.9); }, [4.2, .66]);
run('treehouse, off the platform', 12, 'treehouse', s => { vine(s, 9, 7, 4); vine(s, 10.9, 7, 4); }, [7, 2.5]);
run('rooftops, over the alley', 12, 'rooftops', s => { vine(s, 5.3, 7.2, 4); vine(s, 7.7, 7.2, 4); }, [3, 2.25]);
run('onto a level rope', 12, 'ring', s => { vine(s, 4.6, 7, 4.6); s.addRope(6.4, 4.2, 10.5, 4.2, 1.03); }, [3.9, .66]);
