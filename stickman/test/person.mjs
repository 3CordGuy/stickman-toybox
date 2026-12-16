// Are they really different people? Each situation is played by both of them, and by somebody with ordinary traits.
//   node test/person.mjs
import { load, DT } from './load.mjs';
const WHO = [['ordinary', { plain: true }, 0], ['Stick', undefined, 0], ['Twig', undefined, 1]];
/* one of them on his own in the room */
const solo = (o, id, seed) => { const s = load(seed, o); if (id) { s.addMan(6.6); s.removeMan(s.men[0]); } return [s, s.men[0]]; };
const steps = (s, t, f) => { for (let i = 0; i < t / DT; i++) { s.step(DT); for (const e of s.events) f && f(e); s.events.length = 0; } };
const props = s => { s.addCrate(5.6, .345).setAngle(0); s.addBall(3.4, .25); s.addLadder(7.9, 1.675); s.addTrampoline(12.35, 1.79); s.addBalloon(3.9, 2.6); };
console.log('ALONE FOR 5 MINUTES, 6 times'); const cols = {};
for (const [name, o, id] of WHO) {
  const n = {}, add = k => n[k] = (n[k] || 0) + 1; let falls = 0, time = {}, stuck = 0, down = 0, was = '', kinds = {}, resets = 0;
  for (let k = 1; k <= 6; k++) { const [s, m] = solo(o, id, k * 41); props(s); let last = '', t0 = 0, act = null;
    for (let i = 0; i < 300 / DT; i++) { s.step(DT); s.events.length = 0; const B = m.B; if (B.act !== act) { act = B.act; add(act.name); } const st = B.st; if (st !== was) { if (st === 'down') { falls++; const w = n._last || '?'; kinds[w] = (kinds[w] || 0) + 1; } if (st === 'vault') add('VAULT'); if (st === 'hang') add('HANG'); if (st === 'ladder') add('LADDER'); was = st; } if (st === 'stand') n._last = B.act.name; const key = st + act.name; if (key !== last) { if (s.time - t0 > 25 && !m.B.tr) stuck++; last = key; t0 = s.time; } } resets += s.resets || 0; }
  delete n._last; cols[name] = n; console.log(name.padEnd(9), 'falls/min', (falls / 30).toFixed(2), 'stuck', stuck, 'lost', resets, 'fell after', JSON.stringify(kinds));
}
const keys = [...new Set(Object.values(cols).flatMap(Object.keys))].filter(k => Math.max(...Object.values(cols).map(c => c[k] || 0)) > 3); console.log(''.padEnd(11), Object.keys(cols).map(k => k.padStart(9)).join('')); for (const k of keys) console.log(k.padEnd(11), Object.values(cols).map(c => String(c[k] || 0).padStart(9)).join(''));
console.log('\nTHROWN (24 times each)');
for (const [name, o, id] of WHO) {
  let up = 0, n = 0, never = 0; const faces = {}, says = {}, after = {};
  for (let k = 1; k <= 24; k++) { const [s, m] = solo(o, id, k * 9); steps(s, 1.2); m.B.throws = m.B.story.throws = 1 + k % 3; m.B.released = s.time; m.place(k % 2 ? 3.3 : 9.4, .5, (k % 2 ? 1 : -1) * (3 + k % 4), 4 + k % 3, .3);      // out in the open, not inside the platform
    let t = 0, done = 0; const c = {}; for (let i = 0; i < 15 / DT && !done; i++) { s.step(DT); t += DT; for (const e of s.events) if (e.type === 'say') says[e.key] = (says[e.key] || 0) + 1; s.events.length = 0; if (m.B.st === 'fall') c[m.B.face] = 1; if (t > .5 && m.B.st === 'stand' && m.B.rise >= 1) done = t; } for (const f in c) faces[f] = (faces[f] || 0) + 1; if (done) { up += done; n++; steps(s, .1); after[m.B.act.name] = (after[m.B.act.name] || 0) + 1; } else never++; }
  console.log(name.padEnd(9), 'back on his feet after', (up / n).toFixed(1) + 's', 'never', never, '| faces in the air', JSON.stringify(faces), '| then', JSON.stringify(after));
}
console.log('\nTHE EDGE OF THE PLATFORM, 2.4 m up (20 times each)');
for (const [name, o, id] of WHO) { let r = {}; for (let k = 1; k <= 20; k++) { const [s, m] = solo(o, id, k * 5); m.place(6, 2.43); steps(s, 1.2); m.setAct('walk', 8, { x: k % 2 ? 9 : 3, v: 1 }); let w = ''; for (let i = 0; i < 7 / DT && !w; i++) { s.step(DT); s.events.length = 0; const B = m.B; if (B.act.name === 'peek') w = 'looks and turns back'; else if (B.dropping) w = 'jumps'; } if (w === 'jumps') { let f = 0; for (let i = 0; i < 3 / DT; i++) { s.step(DT); s.events.length = 0; if (m.B.st === 'down') f = 1; } w += f ? ', tumbles' : ', sticks the landing'; } r[w || 'neither'] = (r[w || 'neither'] || 0) + 1; } console.log(name.padEnd(9), JSON.stringify(r)); }
console.log('\nTOGETHER');
const said = (ev, k) => ev.some(e => e.key === k);
const still = { name: 'idle', t: 0, dur: 99 };
const run = (name, n, setup, ok, T, hold) => { let y = 0, f = 0; const bad = []; for (let k = 1; k <= n; k++) { const s = load(k * 7), a = s.men[0], b = s.addMan(6.7); a.place(6.2, 0); b.place(8.4, 0); steps(s, 1.3); a.setAct('idle', 9); b.setAct('idle', 9); setup(s, a, b); const ev = []; let d = 0, L = []; for (let i = 0; i < T / DT && !d; i++) { if (hold && !said(ev, 'startled') && a.B.st === 'stand') { a.B.act = still; still.t = 1; } s.step(DT); ev.push(...s.events); s.events.length = 0; const q = a.B.st + '/' + a.B.act.name + ' ' + b.B.st + '/' + b.B.act.name; if (q !== L.at(-1)) L.push(q); d = ok(s, a, b, ev); if (a.B.st === 'down') f++; } y += !!d; if (!d) bad.push(L.slice(0, 7).join(' → ')); } console.log(name.padEnd(44), y + '/' + n, f ? 'Stick fell over' : '', bad.slice(0, 2).join('\n      ')); };
run('Twig creeps up on him: BOO, he jumps', 16, (s, a, b) => { if (a.f > 0) a.setFacing(-1); b.setAct('boo', 9, { who: a, ph: 'go' }); }, (s, a, b, ev) => said(ev, 'startled'), 8, true);
run('…and Stick tells him off afterwards', 16, (s, a, b) => { if (a.f > 0) a.setFacing(-1); b.setAct('boo', 9, { who: a, ph: 'go' }); }, (s, a, b, ev) => said(ev, 'calmDown') && a.B.st === 'stand', 10, true);
run('Stick turns round: Twig acts innocent', 16, (s, a, b) => { a.setFacing(1); a.setAct('idle', 20); b.setAct('boo', 9, { who: a, ph: 'go' }); }, (s, a, b, ev) => said(ev, 'innocent'), 6);
run('Twig does a flip: Stick can’t look', 16, (s, a, b) => { b.B.stunt = { t: s.time, kind: 'flip' }; }, (s, a, b, ev) => said(ev, 'cantLook') && said(ev, 'tut'), 7);
run('Stick climbs a ledge: Twig cheers', 16, (s, a, b) => { a.B.stunt = { t: s.time, kind: 'climb' }; }, (s, a, b, ev) => said(ev, 'cheer'), 4);
run('Stick is picked up: Twig wants a go, or helps', 16, (s, a, b) => { const h = a.headPos(); s.grabAt(h.x, h.y, .2); s.moveGrab(6.2, 2.6); }, (s, a, b, ev) => said(ev, 'meNext') || said(ev, 'saveHim'), 5);
