// Two stickmen: each interaction on its own.  node test/two.mjs [name] [how many failures to print] [--character]
// They have ordinary traits unless you say --character: otherwise Twig wanders off to do something more fun halfway through.
import { load, DT } from './load.mjs';
const want = process.argv[2], verb = +process.argv[3] || 0;
const run = (name, n, setup, done, T = 14) => {
  if (want && want !== 'all' && want !== name) return; let ok = 0, fell = 0, sum = 0; const logs = [];
  for (let k = 1; k <= n; k++) {
    const s = load(k * 7, { plain: !process.argv.includes('--character') }), a = s.men[0], b = s.addMan(6.7); const N = t => { for (let i = 0; i < t / DT; i++) { s.step(DT); s.events.length = 0; } };
    if (!process.argv.includes('--character')) a.B.fightCd = b.B.fightCd = 999;      // no scrapping in the middle of it
    a.place(7.6, 0); b.place(6.2, 0); N(1.4); const c = setup(s, a, b, N, k) || {}; c.ev = []; let f = 0, d = 0, last = ''; const log = [], t0 = s.time;
    for (let i = 0; i < T / DT; i++) { c.tick && c.tick(s.time - t0); s.step(DT); for (const e of s.events) c.ev.push(e); s.events.length = 0; const key = [a, b].map(m => m.B.st + ':' + m.B.act.name + (m.B.act.ph ? '.' + m.B.act.ph : '')).join(' | '); if (key !== last) { log.push((s.time - t0).toFixed(1) + ' ' + key); last = key; } if (a.B.st === 'down' || b.B.st === 'down') f = 1; if (done(s, a, b, c)) { d = 1; break; } }
    ok += d; fell += f; sum += s.time - t0; if (!d) logs.push('   #' + k + ' ' + log.slice(-9).join('  →  ') + `  at ${a.B.com.x.toFixed(2)} / ${b.B.com.x.toFixed(2)} bond ${s.bond.v.toFixed(2)}`);
  }
  console.log(name.padEnd(22), `${ok}/${n}`.padEnd(7), 'somebody fell', String(fell).padEnd(4), 'avg', (sum / n).toFixed(1) + 's'); if (verb) console.log(logs.slice(0, verb).join('\n'));
};
const act = (m, name, dur, o) => m.setAct(name, dur, o), both = (a, b, name, dur) => { const o = { a, b, G: {} }; a.setAct(name, dur, o); b.setAct(name, dur, o); };
const V = (x, y) => ({ x, y }), all = (m, v) => { for (const p of m.parts) p.b.setLinearVelocity(v); };
run('high five', 16, (s, a, b) => both(a, b, 'high5', 7), (s, a, b, c) => c.ev.some(e => e.type === 'clap'));
run('shove', 16, (s, a, b) => act(a, 'shove', 7, { who: b, ph: 'go' }), (s, a, b, c) => c.ev.some(e => e.type === 'shove'));
run('chat', 16, (s, a, b) => { s.bond.v = .3; a.social.ideas().find(() => true); const G = { lines: [[0, 'Hi.'], [1, 'Hi.'], [0, 'Bye.']], dv: .05, i: 0, next: 0, kind: 'neutral' }, o = { a, b, G }; a.setAct('chat', 24, o); b.setAct('chat', 24, o); }, (s, a, b, c) => c.ev.filter(e => e.key === 'chat').length === 3 && a.B.act.name !== 'chat');
run('help up', 16, (s, a, b, N) => { s.bond.v = .9; all(b, V(-3.4, 1)); b.knock(); }, (s, a, b, c) => c.ev.some(e => e.key === 'thanks') && b.B.st === 'stand', 18);
run('laugh when rivals', 16, (s, a, b, N) => { s.bond.v = -.9; s.bond.goal = -.7; all(b, V(-3.4, 1)); b.knock(); }, (s, a, b, c) => c.ev.some(e => e.key === 'laugh'));
run('ask for balloon', 16, (s, a, b, N) => { b.hold(s.addBalloon(6.2, 2.6)); N(.5); both(a, b, 'ask', 9); }, (s, a, b) => a.B.bal.length === 1 && !b.B.bal.length);
run('fight over balloon', 16, (s, a, b, N) => { b.hold(s.addBalloon(6.2, 2.6)); N(.5); act(a, 'tug', 9, { a, b, G: { go: 0 } }); }, (s, a, b, c) => c.ev.some(e => e.key === 'lostTug'));
run('play catch (3 throws)', 16, (s, a, b, N, k) => { s.bond.v = .5; s.addBall(8.2, .24); a.B.wantBall = s.time + 14; a.B.playN = 1; return { n: 0 }; }, (s, a, b, c) => { c.n = c.ev.filter(e => e.type === 'throw').length; return c.n >= 3 && c.ev.some(e => e.key === 'snatch' || e.key === 'niceCatch'); }, 40);
run('rival throws at him', 16, (s, a, b, N, k) => { s.bond.v = -.8; s.bond.goal = -.7; s.addBall(8.2, .24); a.B.wantBall = s.time + 14; a.B.playN = 1; }, (s, a, b, c) => c.ev.some(e => e.type === 'throw'), 20);
run('grab his leg', 16, (s, a, b, N) => { s.bond.v = .6; const c = b.headPos(); s.grabAt(c.x, c.y, .2); return { tick: t => { const y = Math.min(3.1, 1.6 + t * .5); s.moveGrab(6.2, y); s.pointer.x = 6.2; s.pointer.y = y; } }; }, (s, a) => !!a.B.cling, 12);
run('both lifted', 8, (s, a, b, N) => { b.place(3.5, 0); a.place(4.2, 0); N(1.2); s.bond.v = .8; const c = b.headPos(); s.grabAt(c.x, c.y, .2); return { tick: t => { const up = a.B.cling ? (a.up = (a.up || 0) + DT) : 0, y = Math.min(6.4, Math.min(3, 1.6 + t * .5) + up * 1.4); s.moveGrab(3.5, y); } }; }, (s, a, b) => a.B.cling && a.pos(a.pelvis).y > 1.8, 14);
run('thrown into him', 16, (s, a, b, N, k) => { a.place(8.2, 1.2, 0, 0); a.place(8.6, .6, -8, 2.5, .3); }, (s, a, b, c) => c.ev.some(e => ['usedAsBall', 'getOff'].includes(e.key)) || b.B.st === 'fall', 5);
run('leave', 6, (s, a, b, N) => { b.hold(s.addBalloon(6.2, 2.6)); N(1); s.removeMan(b); }, s => s.men.length === 1 && s.time > 6, 8);
