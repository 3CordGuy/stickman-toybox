// Every arena: can each of them get from every level to every other, and where do they spend their time?   node test/arenas.mjs [arena] [failures to print]
import { load, DT, rooms } from './load.mjs';
const want = process.argv[2], verb = +process.argv[3] || 0;
for (const id of Object.keys(rooms)) {
  if (want && want !== 'all' && want !== id) continue; const R = rooms[id], zones = ['floor', ...R.zones.map(z => z.name)], spot = z => { const q = R.zones.find(q => q.name === z); if (!q) return [(R.open[0] + R.open[1]) / 2, 0]; const L = Math.max(0, q.x0), H = Math.min(13.5, q.x1), top = R.solids.filter(s => s.x0 <= (L + H) / 2 && s.x1 >= (L + H) / 2 && s.y1 > q.y - .05).reduce((m, s) => Math.min(m, s.y1), 99); return [(L + H) / 2, top]; };
  let ok = 0, n = 0, t = 0; const bad = []; for (const who of [0, 1]) for (const from of zones) for (const to of zones) if (from !== to) for (let k = 1; k <= 3; k++) {
    const s = load(k * 17 + 5); s.addMan(6); s.setArena(id); const m = s.men[who], o = s.men[1 - who], a = spot(from), b = spot(to); s.removeMan(o); m.place(a[0], a[1] + .01); for (let i = 0; i < 1.5 / DT; i++) s.step(DT); const t0 = s.time; let d = 0, at = 0, L = [], last = ''; n++;
    for (let i = 0; i < 60 / DT && !d; i++) { s.step(DT); s.events.length = 0; const B = m.B, q = B.st + ':' + B.act.name; if (q !== last) { L.push(q + '@' + B.com.x.toFixed(1) + ',' + B.refY.toFixed(1)); last = q; } if (s.time > at && B.st === 'stand' && B.rise >= 1 && ['idle', 'walk', 'hips', 'peek', 'scratch', 'stretch', 'cross', 'dance', 'flex'].includes(B.act.name)) { at = s.time + 2; m.comeTo({ B: { com: { x: b[0], y: b[1] + .9 } } }); } if (B.st === 'stand' && rooms.zone(B.com.x, B.com.y) === to && B.rise >= 1) d = 1; }
    if (d) { ok++; t += s.time - t0; } else bad.push(`   ${who ? 'Twig' : 'Stick'} ${from} → ${to}: ${L.slice(-7).join(' → ')}`); }
  console.log(R.name.padEnd(16), n ? `got there ${ok}/${n}, ${(t / (ok || 1)).toFixed(0)} s on average` : 'all on one level'); if (verb) console.log(bad.slice(0, verb).join('\n'));
}
