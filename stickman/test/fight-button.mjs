// Press "Fight!" at a random moment: how long until it kicks off?
import { load, DT } from './load.mjs';
const t = [], log = [], n = 30;
for (let k = 1; k <= n; k++) {
  const s = load(k * 37); s.addMan(6.6); s.addCrate(5.6, .345).setAngle(0); s.addBall(3.4, .25); s.addLadder(7.9, 1.675); s.addTrampoline(12.35, 1.79); s.addBalloon(3.9, 2.6); for (let i = 0; i < (3 + k * 2.9) / DT; i++) { s.step(DT); s.events.length = 0; }
  const was = s.men.map(m => `${m.B.st}/${m.B.act.name}@${m.B.com.x.toFixed(0)},${m.B.refY.toFixed(1)}`).join(' '), t0 = s.time; s.askToFight(); let hit = 0; for (let i = 0; i < 25 / DT && !hit; i++) { s.step(DT); for (const e of s.events) if (e.type === 'fight') hit = s.time - t0; s.events.length = 0; }
  if (hit) t.push(hit); else log.push('   never: ' + was + ' → ' + s.men.map(m => `${m.B.st}/${m.B.act.name}@${m.B.com.x.toFixed(0)},${m.B.refY.toFixed(1)}`).join(' '));
}
t.sort((a, b) => a - b); console.log(`kicked off ${t.length}/${n}, typically after ${t[t.length >> 1]?.toFixed(1)} s, slowest ${t.at(-1)?.toFixed(1)} s`); console.log(log.slice(0, 6).join('\n'));
