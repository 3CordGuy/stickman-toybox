// The two of them left alone with every prop: what do they get up to, and does anything get stuck?
import { load, DT } from './load.mjs';
const mins = +process.argv[2] || 5, seeds = +process.argv[3] || 6, arena = process.argv[4], all = {}; let lo = 9, hi = -9, mood = {}, downs = 0, resets = 0, long = [], gives = 0;
for (let k = 1; k <= seeds; k++) {
  const s = load(k * 31), b = s.addMan(6.6); if (arena) s.setArena(arena); else { s.addCrate(5.6, .345).setAngle(0); s.addBall(3.4, .25); s.addLadder(7.9, 1.675); s.addTrampoline(12.35, 1.79); s.addBalloon(3.9, 2.6); }
  const last = s.men.map(() => ({ key: '', t: 0, st: '' })), trail = [];
  for (let i = 0; i < mins * 60 / DT; i++) {
    s.step(DT); for (const e of s.events) if (e.type === 'fight') { const k = e.play ? '*PLAY FIGHT' : '*REAL FIGHT'; all[k] = (all[k] || 0) + 1; } else if (['clap', 'shove', 'throw'].includes(e.type)) all['*' + e.type] = (all['*' + e.type] || 0) + 1; else if (['thanks', 'laugh', 'snatch', 'lostTug', 'giveBalloon', 'beaned'].includes(e.key)) all['"' + e.key] = (all['"' + e.key] || 0) + 1; s.events.length = 0;
    s.men.forEach((m, j) => { const L = last[j], key = m.B.st + '/' + m.B.act.name; if (key !== L.key) { if (s.time - L.t > 20) long.push(k + ' ' + L.key + ' ' + (s.time - L.t).toFixed(0) + 's'); if (m.B.act.name !== L.act) all[m.B.act.name] = (all[m.B.act.name] || 0) + 1; L.act = m.B.act.name; L.key = key; L.t = s.time; } if (m.B.st !== L.st) { if (m.B.st === 'down') downs++; L.st = m.B.st; } });
    if (i % 240 === 0) { const v = s.bond.v, w = v > .6 ? 'best friends' : v > .22 ? 'friends' : v > -.2 ? 'getting along' : v > -.55 ? 'bickering' : 'rivals'; mood[w] = (mood[w] || 0) + 1; lo = Math.min(lo, v); hi = Math.max(hi, v); if (i % (240 * 20) === 0) trail.push(v.toFixed(1)); }
  } resets += s.resets || 0; console.log('seed', k, 'bond every 20 s:', trail.join(' '));
}
const tot = Object.values(mood).reduce((a, b) => a + b, 0); console.log(Object.entries(mood).map(([k, v]) => k + ' ' + Math.round(v / tot * 100) + '%').join(', '), `range ${lo.toFixed(2)}..${hi.toFixed(2)}`);
console.log(Object.entries(all).sort((a, b) => b[1] - a[1]).map(e => e.join(' ')).join(', ')); console.log({ downsPerMinute: +(downs / mins / seeds).toFixed(2), resets, stuckOver20s: long });
