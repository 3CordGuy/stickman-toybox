// What do they do with themselves, and does it satisfy them?   node test/wants.mjs [minutes] [runs]
import { load, DT } from './load.mjs';
const mins = +process.argv[2] || 6, runs = +process.argv[3] || 5, names = ['Stick', 'Twig'], N = ['fun', 'company', 'rest', 'pride', 'calm'];
const time = [{}, {}], picks = [{}, {}], avg = [{}, {}], high = [{}, {}], why = [{}, {}]; let ticks = 0, loops = [], long = [], naps = [0, 0];
for (let k = 1; k <= runs; k++) {
  const s = load(k * 23); s.addMan(6.6); s.addCrate(5.6, .345).setAngle(0); s.addBall(3.4, .25); s.addLadder(7.9, 1.675); s.addTrampoline(12.35, 1.79); s.addBalloon(3.9, 2.6);
  const q = [null, null], R = [[], []], L = [['', 0], ['', 0]], nap = [0, 0];
  for (let i = 0; i < mins * 60 / DT; i++) {
    s.step(DT); s.events.length = 0;
    s.men.forEach((m, j) => { const B = m.B;
      if (B.quest && B.quest !== q[j]) { q[j] = B.quest; picks[j][B.quest.key] = (picks[j][B.quest.key] || 0) + 1; why[j][B.quest.why] = (why[j][B.quest.why] || 0) + 1; R[j].push([s.time, B.quest.key]); if (R[j].length > 10) R[j].shift(); if (R[j].length === 10 && R[j][9][0] - R[j][0][0] < 12) { loops.push(`${names[j]} run ${k} ${s.time.toFixed(0)}s ${R[j].map(r => r[1]).join(',')}`); R[j] = []; } }
      const key = B.st + '/' + B.act.name; if (key !== L[j][0]) { if (s.time - L[j][1] > 30 && L[j][0] !== 'sit/sit') long.push(`${names[j]} ${L[j][0]} ${(s.time - L[j][1]).toFixed(0)}s`); L[j] = [key, s.time]; }
      if (B.sitting && B.sitting.nap && !nap[j]) naps[j]++; nap[j] = B.sitting && B.sitting.nap;
      if (i % 60 === 0) { if (!j) ticks++; const a = B.st === 'stand' ? B.act.name : B.st; time[j][a] = (time[j][a] || 0) + 1; for (const n of N) { avg[j][n] = (avg[j][n] || 0) + B.needs[n]; if (B.needs[n] > .8) high[j][n] = (high[j][n] || 0) + 1; } } });
  }
}
const list = (o, t) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 18).map(([k, v]) => k + ' ' + (t ? Math.round(v / t * 100) + '%' : v)).join(', ');
names.forEach((n, j) => console.log(`\n${n}\n  needs, average:  ${N.map(x => x + ' ' + (avg[j][x] / ticks).toFixed(2)).join('  ')}\n  desperate for:   ${N.map(x => x + ' ' + Math.round((high[j][x] || 0) / ticks * 100) + '%').join('  ')}\n  chose because:   ${list(why[j])}\n  chose:           ${list(picks[j])}\n  time spent:      ${list(time[j], ticks)}\n  naps: ${naps[j]}`));
console.log('\nfrantic switching:', loops.length, loops.slice(0, 4).join('\n  '), '\nover 30 s on one thing:', long.length, long.slice(0, 6).join('; '));
