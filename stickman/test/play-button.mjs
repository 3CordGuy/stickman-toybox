// Press "Play ball" at a random moment while the two of them are busy: how long until somebody kicks or throws?
import { load, DT } from './load.mjs';
const t = [], log = []; const n = 30;
for (let k = 1; k <= n; k++) {
  const s = load(k * 11); s.addMan(6.6); s.addCrate(5.6, .345).setAngle(0); s.addBall(3.4, .25); s.addLadder(7.9, 1.675); s.addTrampoline(12.35, 1.79); s.addBalloon(3.9, 2.6);
  for (let i = 0; i < (3 + k * 2.3) / DT; i++) { s.step(DT); s.events.length = 0; }
  const was = s.men.map(m => m.B.st + '/' + m.B.act.name).join(' '), found = s.askToPlay(), t0 = s.time; if (!found) { const p = s.men[0].B.com; s.addBall(Math.min(8, Math.max(3, p.x + 1.1)), p.y + .4); }
  let hit = 0; for (let i = 0; i < 20 / DT && !hit; i++) { s.step(DT); for (const e of s.events) if (e.type === 'throw' || e.type === 'kick') hit = s.time - t0; s.events.length = 0; }
  if (hit) t.push(hit); else log.push('   none in 20 s: ' + was + ' → ' + s.men.map(m => m.B.st + '/' + m.B.act.name + ' ' + m.B.com.x.toFixed(1)).join(' '));
}
t.sort((a, b) => a - b); console.log(`played ${t.length}/${n}, typically after ${t[t.length >> 1]?.toFixed(1)} s, slowest ${t.at(-1)?.toFixed(1)} s`); console.log(log.slice(0, 6).join('\n'));
