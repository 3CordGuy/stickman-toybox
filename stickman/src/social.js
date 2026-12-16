/* ======================================================================
   THE TWO OF THEM: how stickmen treat each other.

   There is one number between them, sim.bond.v, from -1 (rivals) to +1
   (best friends). Everything they do to each other moves it, and it slowly
   wanders by itself, so neither state lasts forever.
   ====================================================================== */
const NAMES = PEOPLE.map(p => p.name);
const BOND_WORDS = [[0.6, 'Best friends'], [0.22, 'Friends'], [-0.2, 'Getting along'], [-0.55, 'Bickering'], [-9, 'Rivals']];
const bondWord = v => BOND_WORDS.find(w => v >= w[0])[1];

/* Little conversations. 0 is whoever started it. The last number is what it does to the bond. */
const CHATS = {
  friend: [
    [[0, 'You ever wonder what’s past the wall?'], [1, 'Another wall.'], [0, 'Deep.'], 0.05],
    [[0, 'Knock knock.'], [1, 'Who’s there?'], [0, 'Crate.'], [1, 'Crate who?'], [0, 'Crate to see you!'], [1, 'Get out.'], 0.06],
    [[0, 'I like your line work.'], [1, 'Stop it. You.'], 0.07],
    [[0, 'Race you to the stairs?'], [1, 'You always win.'], [0, 'I know.'], 0.04],
    [[0, 'If the hand grabs me, avenge me.'], [1, 'I’ll write a song.'], 0.06],
    [[0, 'Are we two-dimensional?'], [1, 'You have layers to me.'], 0.08],
    [[0, 'Best day ever?'], [1, 'Top three.'], 0.05],
    [[0, 'What’s your favourite prop?'], [1, 'The trampoline. Obviously.'], [0, 'Correct.'], 0.05],
    [[0, 'I got you something.'], [1, 'It’s invisible.'], [0, 'It’s friendship.'], 0.08],
  ],
  neutral: [
    [[0, 'Hey.'], [1, 'Hey.'], [0, 'Nice weather.'], [1, 'We’re indoors.'], 0.03],
    [[0, 'Come here often?'], [1, 'I can’t leave.'], 0.03],
    [[0, 'Is that your crate?'], [1, 'I thought it was yours.'], 0.02],
    [[0, 'So… stick figure, huh?'], [1, 'Born and raised.'], 0.04],
    [[0, 'Who drew you?'], [1, 'Same guy as you, I think.'], 0.04],
    [[0, 'Did you move my ball?'], [1, 'It’s round. It moves itself.'], -0.04],
    [[0, 'You’re in my spot.'], [1, 'It’s a floor.'], -0.06],
    [[0, 'How’s the knee?'], [1, 'Bendy. Yours?'], [0, 'Bendy.'], 0.04],
  ],
  rival: [
    [[0, 'This room isn’t big enough for us.'], [1, 'It’s thirteen metres.'], [0, 'Still.'], -0.04],
    [[0, 'Your head’s too big.'], [1, 'It’s the SAME head!'], -0.07],
    [[0, 'I saw you fall earlier.'], [1, 'You saw nothing.'], -0.05],
    [[0, 'My ball.'], [1, 'Nobody’s ball.'], [0, 'MY ball.'], -0.06],
    [[0, 'You stand weird.'], [1, 'You ARE weird.'], -0.06],
    [[0, 'I can jump higher.'], [1, 'You can fall harder.'], -0.05],
    [[0, 'Say that again.'], [1, 'Say what?'], [0, 'Exactly.'], -0.05],
  ],
  sorry: [
    [[0, 'Look… I’m sorry.'], [1, '…Fine. Me too.'], 0.34],
    [[0, 'Truce?'], [1, 'You started it.'], [0, 'Truce?'], [1, 'Truce.'], 0.36],
    [[0, 'I miss when we got along.'], [1, 'That was ten minutes ago.'], [0, 'Good times.'], 0.38],
    [[0, 'The hand wants us to fight.'], [1, '…You’re right. It does.'], 0.4],
  ],
  after: [   // one of them has just been thrown about
    [[0, 'You okay?'], [1, 'I’ve been better.'], 0.07],
    [[0, 'That looked bad.'], [1, 'It felt worse.'], 0.06],
    [[0, 'Anything broken?'], [1, 'Just my dignity.'], 0.07],
    [[0, 'How was the ceiling?'], [1, 'Hard.'], 0.05],
  ],
};

const SOCIAL = new Set(['chat', 'high5', 'shove', 'help', 'laugh', 'tug', 'ask', 'grabLeg', 'plead', 'gloat', 'receive', 'clingOn', 'boo', 'tut', 'cantLook', 'cheer', 'fight', 'puffed', 'beg']);
/* things he's happy to drop when his friend wants something */
const LOOSE = new Set(['idle', 'walk', 'hips', 'stretch', 'scratch', 'rub', 'peek', 'wave', 'fist', 'toBall', 'toBalloon', 'toLedge', 'toLadder', 'toTramp', 'ponder', 'moonhop', 'toDrop', 'toCrate', 'plead', 'gloat', 'laugh', 'cross', 'dance', 'flex', 'encore', 'inspect', 'tut', 'cheer', 'hide', 'toSeat']);

function createSocial(a) {
  const { eater, man, W, B, S, say, setAct, go, goTo, canStep, setFacing, armTo, arm, leg, upright, drive, pull, pos, at, handPos, headPos, shoulderPos, anklePos, holdBalloon, takeBall, zone, M, ego, like, scare } = a;
  const { sim, V, world, planck } = W, me = () => pos(man.pelvis);
  const mate = () => sim.men.find(m => m !== man), feel = (dv, why) => W.feel(man, mate(), dv, why), v = () => sim.bond.v;
  S.mate = NAMES[1 - man.id % 2]; B.grudge = 0;
  const free = m => m && !m.B.brawl && !(m.B.wantBall > sim.time) && m.B.st === 'stand' && m.B.rise >= 1 && !m.B.held && !m.B.carry && !m.B.cling && m.B.koT <= 0 && !(m.B.duck > 0) && m.B.stagger < 0.3 && LOOSE.has(m.B.act.name);
  const level = m => Math.abs(m.B.refY - B.refY) < 0.3 && zone(m.B.com.x, m.B.com.y) === zone(B.com.x, B.com.y);
  const dxTo = m => m.B.com.x - B.com.x, flat = () => !(B.com.x > STAIR_X - 0.3 && B.com.x < STAIR_X + STEPS * STEP_RUN);
  const together = (name, dur, o) => { setAct(name, dur, o); o.b.setAct(name, dur, o); };                            // both hold the same object
  const still = G => { const o = G.a === man ? G.b : G.a; return sim.men.includes(o) && o.B.st === 'stand' && o.B.act.name === B.act.name && o.B.act.G === G.G; };
  const faceMate = m => { const d = Math.sign(dxTo(m)); if (d && Math.abs(dxTo(m)) > 0.1 && d !== man.f) setFacing(d); B.look = { x: m.headPos().x, y: m.headPos().y }; };
  const relax = (lean = 0, crouch = 0, dt = 1 / 240) => { B.lean = lerp(B.lean, lean, dt * 8); B.crouch = lerp(B.crouch, crouch, dt * 9); };
  const nudge = (m, d, vx, vy) => { for (const p of m.parts) { const u = p.b.getLinearVelocity(); p.b.setLinearVelocity(V(u.x * 0.3 + d * vx, u.y * 0.5 + vy)); } };
  /* walk until there's `gap` between us. true once there */
  function close(A, m, gap, speed = 1.1) {
    const d = dxTo(m), side = Math.sign(d) || man.f, off = Math.abs(d) - gap; B.look = { x: m.headPos().x, y: m.headPos().y };
    if (Math.abs(off) < 0.07) { faceMate(m); return true; }
    if (off < 0) { if (Math.abs(off) > 0.12 && canStep(-side, 0.35)) B.walkV = -side * 0.5; else { faceMate(m); return true; } faceMate(m); return false; }
    goTo(A, m.B.com.x - side * gap, speed); return false;
  }

  const fight = createFight(a, { mate, dxTo, faceMate, level, relax });

  /* ---------- what he feels like doing with the other one ---------- */
  function ideas() {                 // [how keen, what to do, which entry in WORTH it counts as]
    const m = mate(), out = []; if (!m || B.wantBall > sim.time || !level(m) || !flat() || Math.abs(dxTo(m)) > 7 || sim.time < (B.socialCd || 0)) return out;
    const b = v(), busy = !free(m), mine = B.bal.length, his = m.B.bal.length, sat = m.B.st === 'sit', up = m.B.st === 'stand' && m.B.rise >= 1 && !m.B.held && !SOCIAL.has(m.B.act.name);
    if (!mine && up) out.push([1 + Math.max(0, -b) * 2.5, () => setAct('shove', 7, { who: m, ph: 'go' }), 'shove']);
    // creep up behind him and shout. Only works if he isn't looking, or he's nodded off
    if (like('boo') && !mine && !his && (up && !busy && m.f * (me().x - m.B.com.x) < 0 || sat && m.B.sitting && m.B.sitting.nap) && Math.abs(dxTo(m)) > 0.9 && sim.time > (B.booCd || 0)) out.push([0.5 + (sat ? 0.4 : 0), () => { B.booCd = sim.time + 22; setAct('boo', 9, { who: m, ph: 'go' }); }, 'boo']);
    if (up) out.push(...fight.ideas(m, b));
    if (busy) return out;
    out.push([1 + b * 0.35, () => startChat(m), 'chat']);
    if (b > 0.04) out.push([0.5 + b * 1.1, () => { const G = {}; together('high5', 7, { a: man, b: m, G }); say('high5', 2, 1.2); }, 'high5']);
    if (his && !mine) out.push(b > 0.1 ? [1.2, () => { const G = {}; together('ask', 9, { a: man, b: m, G }); }, 'ask'] : [0.7 + Math.max(0, -b) * 1.8, () => setAct('tug', 9, { a: man, b: m, G: { go: 0 } }), 'tug']);
    if (b < -0.35) out.push([0.8, () => startChat(m, 'sorry'), 'sorry']);
    return out;
  }
  function startChat(m, kind) {
    const b = v(), k = kind || (b > 0.22 ? 'friend' : b < -0.25 ? 'rival' : 'neutral'), used = sim.bond.told = sim.bond.told || [], theirs = DUO[k === 'after' ? (m.id % 2 ? 'afterT' : 'afterS') : k], all = [...CHATS[k], ...theirs, ...theirs], fresh = all.filter(c => !used.includes(c)), c = pick(fresh.length ? fresh : all);
    used.push(c); if (used.length > 30) used.shift();
    const G = { lines: c.slice(0, -1), dv: c[c.length - 1], i: 0, next: 0, kind: k }; together('chat', 24, { a: man, b: m, G });
  }

  /* ---------- things that can't wait ---------- */
  function react(dt) {
    const m = mate(); B.grudge = Math.max(0, B.grudge - dt * 0.02 * ego.forgive); if (!m) return false;
    if (B.cling) { if (B.act.name !== 'clingOn') setAct('clingOn', 30, { who: m }); return false; }      // both hands full, and nothing else matters
    const A = B.act, b = v(), d = Math.abs(dxTo(m)), o = m.B;
    if (B.brawl) {                                               // back on his feet, and it isn't over
      const G = B.brawl; if (G.over) B.brawl = null; else if (B.carry && A.name === 'throw') fight.counterThrow(G, m);
      else if (!level(m) && !(d < 1.6 && Math.abs(o.refY - B.refY) < 0.8) && o.st === 'stand' && !o.held) {       // on different levels: one of them goes after the other
        const same = zone(B.com.x, B.com.y) === zone(o.com.x, o.com.y), goer = same || (B.hp + (ego.thrill ? 0.3 : 0) + (man.id ? 0.01 : 0) > o.hp + (m.who.thrill ? 0.3 : 0) + (m.id ? 0.01 : 0)); B.sta = Math.min(1, B.sta + dt * 0.06);
        if (A.name === 'fight') { if (A.mode === 'flee' && A.t < 99 && sim.time - A.t0 < 3) return false; if ((B.seekT = (B.seekT || 0) + dt) < 1) return false; B.seekT = 0; setAct('idle', 1.2); }
        if (goer && (['idle', 'peek', 'hips', 'rub', 'scratch'].includes(A.name) || !(B.seekAt > sim.time) && A.name === 'walk')) { B.seekAt = sim.time + 2.5; if (Math.random() < 0.3) say('chase', 2, 1.2); man.comeTo(m); } else if (!goer && A.name === 'idle' && A.t > 1 && Math.random() < dt * 0.5) say('taunt', 2, 1.2); return false;
      } else if (A.name !== 'fight' && !(A.then && A.then.G === G) && !(A.name === 'push' && A.then)) { setAct('fight', 99, { G, who: m, mode: 'stance', next: sim.time + rand(0.2, 0.5), want: 1.3 }); if (Math.random() < 0.5) say('backUp', 2, 1.2); } return false;
    }
    if (fight.provoked(m, b)) return true;
    if (SOCIAL.has(A.name) && !['laugh', 'plead', 'gloat', 'cheer', 'tut'].includes(A.name)) return false;
    const loose = LOOSE.has(A.name) && !B.carry;
    // he's been picked up!
    if (o.held && o.heldT > 0.35 && B.sawHeld !== o.heldN && loose) {
      B.sawHeld = o.heldN; B.look = { x: o.com.x, y: o.com.y };
      if (b < -0.22) { if (d < 7) { setAct('gloat', 2.4, { who: m }); say('gloat', 2, 1.6); } }
      else if (d < 5.5 && ego.thrill && Math.random() < 0.4) { setAct('plead', 3, { who: m }); say('meNext', 2, 1.4); }      // why does HE get a go?
      else if (d < 5.5) { setAct('grabLeg', 8, { who: m }); say('saveHim', 3, 1.3); }
      return true;
    }
    // he's gone flying
    if (o.st === 'fall' && !o.held && o.speed > 6.5 && !o.tr && !(B.sawFly > sim.time) && d < 8) { B.sawFly = sim.time + 4; B.look = { x: o.com.x, y: o.com.y }; say(b < -0.25 ? 'flewRival' : 'flew', 2, 1.1); if (b > 0) scare(0.5); }
    // he's on the floor
    if ((o.st === 'down' || o.st === 'getup') && B.sawDown !== o.story.falls && loose && level(m) && d < 7 && !o.held) {
      if ((B.sawT = (B.sawT || 0) + dt) < 0.35) return false; B.sawT = 0; B.sawDown = o.story.falls; faceMate(m);
      const kind = clamp(0.42 + ego.kind + b * 0.8, 0.04, 0.97), funny = ego.tease && b >= 0.15 && b < 0.15 + ego.tease && Math.random() < ego.tease;
      if (funny) { setAct('laugh', 2.2, { who: m, soft: true }); say('laugh', 3, 1.3); return true; }      // laughs first, helps second
      if (Math.random() < kind && !B.bal.length) { setAct('help', 9, { who: m }); say('coming', 2, 1.1); return true; }
      if (b < 0.15) { setAct('laugh', 2.2, { who: m }); say('laugh', 3, 1.3); feel(-0.06); o.grudge = Math.min(1, o.grudge + 0.25 * m.who.spat); return true; }
    }
    // did you SEE that?
    const st = o.stunt; if (st && ego.fan && st !== B.sawStunt && sim.time - st.t < 1.6 && sim.time - st.t > 0.15 && loose && d < 8 && sim.time > (B.stuntCd || 0)) {
      B.sawStunt = st; const worry = ego.fan === 'worry'; if (worry ? st.kind !== 'vault' : b > -0.3) {
        B.stuntCd = sim.time + (worry ? 16 : 9); faceMate(m); if (worry && st.kind === 'flip') { setAct('cantLook', 2.4, { who: m }); say('cantLook', 2, 1.5); } else if (worry) { setAct('tut', 2.2, { who: m }); say('tut', 2, 1.6); } else { setAct('cheer', 1.8, { who: m }); say('cheer', 2, 1.4); m.B.joy = Math.max(m.B.joy, 1); feel(0.03); }
        return true;
      }
    }
    // somebody made him jump, and he'd like a word
    if (B.jumpy && loose && sim.time > B.jumpy && !(B.say && sim.time < B.say.until)) { B.jumpy = 0; if (d < 4) { faceMate(m); setAct('tut', 2, { who: m }); say('calmDown', 2, 1.6); return true; } }
    // a word afterwards
    if (B.owed && o.st === 'stand' && o.rise >= 1 && sim.time > B.owed) { B.owed = 0; if (free(m) && loose && level(m) && d < 4 && b > -0.1) { startChat(m, 'after'); return true; } }
    if (o.st === 'down' && d < 5) B.owed = sim.time + 1.5;
    // don't stand inside each other
    if (A.name === 'idle' && o.st === 'stand' && d < 0.5 && level(m) && !o.carry && man.id > m.id) { if ((B.crowd = (B.crowd || 0) + dt) > 0.7) { B.crowd = 0; const s = canStep(Math.sign(-dxTo(m)) || 1, 0.5) ? Math.sign(-dxTo(m)) || 1 : -(Math.sign(-dxTo(m)) || 1); setAct('walk', 3, { x: clamp(me().x + s * rand(0.8, 1.4), 0.5, WORLD.w - 0.5), v: 0.9 }); return true; } } else B.crowd = 0;
    // keep half an eye on him
    if (A.name === 'idle' && d < 4 && (o.say && sim.time < o.say.until || sim.time % 9 < 2.5)) B.look = { x: m.headPos().x, y: m.headPos().y };
    return false;
  }

  /* ---------- doing it ---------- */
  function act(A, dt) {
    const m = A.who || (A.a === man ? A.b : A.a), lead = A.a === man, b = v(), T = sim.time; A.arms = null; A.p = (A.p || 0) + dt;
    const quit = (cd = 4) => { B.socialCd = T + cd; setAct('idle', rand(0.5, 1.2)); };
    if (!sim.men.includes(m) || A.t > A.dur) { quit(); return; }
    if (A.name === 'fight') { fight.step(A, dt); return; }
    const o = m.B, side = Math.sign(dxTo(m)) || man.f; let lean = 0, crouch = 0;
    switch (A.name) {
      case 'puffed': faceMate(m); A.arms = 'knees'; lean = 0.62 + 0.05 * Math.sin(T * 5); crouch = 0.16; if (A.t > A.dur - 0.1) { if (A.then5 && b > -0.45 && free(m) && level(m)) { const G = {}; together('high5', 7, { a: man, b: m, G }); return; } quit(3); return; } break;
      case 'beg': faceMate(m); A.arms = 'beg'; crouch = 0.34; lean = 0.25; scare(0.5); if (A.t > A.dur - 0.1) { quit(3); return; } break;
      case 'chat': {
        const G = A.G; if (!still(A)) { if (G.i > 0 && G.i < G.lines.length && !lead) say('rude', 1, 1.2); quit(); return; }
        if (!G.on) { if (A.t > 6) { quit(2); return; } if (lead) { if (close(A, m, 1.05)) G.on = T + 0.25; } else faceMate(m); break; }
        faceMate(m); const L = G.lines[G.i], mineNow = L && (typeof L[0] === 'string' ? L[0] === 'ST'[man.id % 2] : (L[0] === 0) === lead);
        if (mineNow && T > G.on && T > G.next) { say.text(L[1], 1); G.next = B.say.until - 0.15; G.i++; G.who = man; }
        if (G.who === man && B.say && T < B.say.until) A.arms = 'talk'; else lean = 0.05 + 0.04 * Math.sin(T * 5);
        if (G.i >= G.lines.length && T > G.next && lead) {
          feel(G.dv); if (G.dv > 0.05) { B.joy = o.joy = 1.2; } m.setAct('idle', rand(0.6, 1.4)); o.socialCd = T + rand(5, 10);
          if (G.kind === 'rival' && Math.random() < 0.45) { setAct('shove', 6, { who: m, ph: 'go' }); return; }
          if (G.kind === 'sorry' || (G.kind === 'friend' && Math.random() < 0.4)) { const N = {}; together('high5', 7, { a: man, b: m, G: N }); return; }
          quit(rand(5, 10)); return;
        } break;
      }
      case 'high5': {
        const G = A.G; if (!still(A)) { quit(3); return; }
        const there = lead ? close(A, m, 0.66) : (faceMate(m), Math.abs(dxTo(m)) < 0.8); if (!there && !G.t) break;
        if (lead) G.t = (G.t || 0) + dt; A.arms = G.t > 0.05 ? (G.t < 0.42 ? 'wind' : G.t < 0.85 ? 'high' : null) : 'wind'; A.q = { x: (B.com.x + o.com.x) / 2, y: B.refY + 1.66 }; B.joy = 1;
        if (lead && G.t > 0.55 && !G.hit) { G.hit = true; sim.events.push({ type: 'clap', x: A.q.x, y: A.q.y }); feel(0.06); if (Math.random() < 0.6) say('nice5', 2, 1.1); else m.B.speak('nice5', 2, 1.1); }
        if (G.t > 1.3) { quit(8); return; } break;
      }
      case 'shove': {
        if (o.st !== 'stand' && A.ph === 'go') { quit(3); return; }
        if (A.ph === 'go') { if (close(A, m, 0.52, 1.3) && Math.abs(o.com.y - B.com.y) < 0.4) { A.ph = 'wind'; A.p = 0; say('shoveLine', 3, 1); } break; }
        faceMate(m);
        if (A.ph === 'wind') { A.arms = 'cock'; lean = -0.12; crouch = 0.1; if (A.p > 0.34) { A.ph = 'push'; A.p = 0; } }
        else if (A.ph === 'push') {
          A.arms = 'push'; lean = 0.42; if (A.p > 0.09 && !A.hit) {
            A.hit = true; const force = rand(1.5, 2.5) + B.grudge * 0.8; if (Math.abs(dxTo(m)) < 0.85 && o.st === 'stand') {
              if (o.carry) m.setAct('idle', 0.5); nudge(m, side, force, 0.35); sim.events.push({ type: 'shove', x: (B.com.x + o.com.x) / 2, y: B.refY + 1.2, f: side, v: force });
              feel(-0.13); o.grudge = Math.min(1, o.grudge + 0.55 * m.who.spat); o.anger = Math.max(o.anger, 0.42); o.provoked = T; o.joy = 0; o.relief = 0; B.grudge *= 0.3; o.socialCd = T + 0.9; o.speak('shoved', 3, 1.1); o.sawDown = -1;
            }
          }
          if (A.p > 0.45) { A.ph = 'done'; A.p = 0; }
        } else if (A.p > 0.5) { if (b < 0.1 && (o.st === 'down' || o.st === 'fall') && Math.random() < 0.7) { B.sawDown = o.story.falls; setAct('laugh', 2, { who: m }); say('laugh', 3, 1.2); } else quit(5); return; }
        break;
      }
      case 'help': {
        if (o.held || o.st === 'fall') { quit(1); return; }
        if (o.st === 'stand' && o.rise >= 1) { if (A.near) { o.helper = null; feel(0.2); B.joy = 1.4; o.joy = 1.4; o.anger *= 0.4; o.grudge = 0; o.speak('thanks', 2, 1.4); o.afterUp = false; quit(5); } else quit(2); return; }
        if (close(A, m, 0.62, 1.3) || A.near) {
          faceMate(m); if (!A.near) { A.near = true; say('handUp', 2, 1.2); } o.helper = man;
          const up = clamp((o.com.y - B.refY - 0.2) / 0.8, 0, 1); crouch = 0.24 * (1 - up); lean = 0.55 * (1 - up) - 0.18 * up; A.arms = 'offer'; const h = m.handPos(1), s = shoulderPos(); A.q = { x: clamp((h.x + s.x + side * 0.4) / 2, Math.min(s.x, s.x + side * 0.5), Math.max(s.x, s.x + side * 0.5)), y: clamp(h.y, B.refY + 0.45, B.refY + 1.15) };
        } break;
      }
      case 'boo': {                                              // tiptoe, tiptoe…
        if (A.ph === 'go') {
          if (o.st !== 'stand' && o.st !== 'sit' || o.held) { quit(2); return; }
          if (!(o.sitting && o.sitting.nap) && m.f * (me().x - o.com.x) > 0 && Math.abs(dxTo(m)) < 2.4) { if ((A.seen = (A.seen || 0) + dt) > 0.25) { say('innocent', 2, 1.6); setAct('hips', 1.6); B.socialCd = T + 3; return; } } else A.seen = 0;      // rumbled
          const near = Math.abs(dxTo(m)) < 2.2; if (near) { crouch = 0.16; lean = 0.2; A.arms = 'sneak'; } if (close(A, m, 0.6, near ? 0.62 : 1.1) && B.act === A) { A.ph = 'boo'; A.p = 0; say('boo', 4, 1); }
        } else {
          faceMate(m); A.arms = 'claws'; lean = 0.2; crouch = -0.0; if (A.p > 0.1 && !A.hit) { A.hit = true; if (m.startle(side)) { o.jumpy = T + 1.1; o.sawDown = -1; if (b < 0.3) { feel(-0.05); o.grudge = Math.min(1, o.grudge + 0.2); } else feel(0.02); B.prank = (B.prank || 0) + 1; } }
          if (A.p > 0.8) { setAct('laugh', 1.9, { who: m, soft: true }); say('laugh', 2, 1.2); return; }
        } break;
      }
      case 'tut': faceMate(m); A.arms = 'wag'; lean = 0.08; if (A.t > A.dur - 0.1) { quit(1.5); return; } break;
      case 'cantLook': faceMate(m); B.look = { x: o.com.x, y: o.com.y }; A.arms = 'hide'; lean = 0.18; crouch = 0.1; scare(0.6); if (A.t > A.dur - 0.1) { setAct('tut', 1.8, { who: m }); say('tut', 2, 1.6); return; } break;
      case 'cheer': faceMate(m); B.look = { x: o.com.x, y: o.com.y }; A.arms = 'cheer'; crouch = 0.07 * (1 + Math.sin(T * 13)); B.joy = 1; if (A.t > A.dur - 0.1) { quit(1.5); return; } break;
      case 'laugh': if (A.soft && A.t > 1.5 && o.st === 'down' && !o.held && level(m) && !B.bal.length) { setAct('help', 9, { who: m }); say('coming', 2, 1.1); return; } faceMate(m); A.arms = 'laugh'; lean = 0.22 + 0.13 * Math.sin(T * 15); crouch = 0.05 + 0.03 * Math.sin(T * 15); B.joy = 1; if (A.t > 2) { quit(3); return; } break;
      case 'ask': {                                              // may I have a turn?
        const G = A.G; if (!still(A)) { quit(3); return; } const giver = lead ? m : man, taker = lead ? man : m;
        if (!giver.B.bal.length) { quit(3); return; }
        if (!G.on) { if (lead ? close(A, m, 0.7) : (faceMate(m), false)) { G.on = T; say('askBalloon', 2, 1.4); } break; }
        faceMate(m); const u = T - G.on; if (lead) A.arms = 'reach'; A.q = handPos(0); if (lead) A.q = m.handPos(0);
        if (!lead && u > 1.5 && !G.yes) { G.yes = true; say('giveBalloon', 2, 1.3); }
        if (lead && u > 2.5) { const b = o.bal.pop(); if (b) { holdBalloon(b); feel(0.13); o.joy = 1; } m.setAct('idle', 1); quit(10); return; } break;
      }
      case 'tug': {                                              // it's MY balloon
        const G = A.G; if (lead && !G.go) { if (!o.bal.length || o.st !== 'stand') { quit(2); return; } if (close(A, m, 0.62, 1.25)) { G.go = T; G.T = rand(1.7, 2.9); G.bal = o.bal[o.bal.length - 1]; G.win = Math.random() < 0.5 + (B.grudge - o.grudge) * 0.2 ? man : m; say('stealLine', 3, 1.2); m.setAct('tug', 9, A); B.act = A; } break; }
        if (!lead && !G.go) { quit(1); return; } if (!still(A) || !W.alive(G.bal)) { quit(2); return; }
        faceMate(m); const u = T - G.go, w = Math.sin(u * 7.5) * 0.24 * (lead ? 1 : -1); A.arms = 'tug'; A.q = { x: (B.com.x + o.com.x) / 2 + Math.sin(u * 7.5) * 0.12 * (lead ? -side : side), y: B.refY + 1.62 }; lean = -0.12 + w; crouch = 0.1; B.effort = 0.2;
        const near = Math.abs(dxTo(m)); if (near < 0.56 && canStep(-side, 0.4)) B.walkV = -side * 0.55; else if (near > 0.86) B.walkV = side * 0.5;      // heels in
        if (!(A.chat > T)) { A.chat = T + rand(0.9, 1.5); if ((Math.floor(u * 1.3) % 2 === 0) === lead) say('tug', 3, 0.9); }
        if (lead && u > G.T) {
          const win = G.win, lose = win === man ? m : man; if (lose.B.bal.includes(G.bal)) { lose.B.bal = lose.B.bal.filter(x => x !== G.bal); }
          if (!win.B.bal.includes(G.bal)) win.hold(G.bal); feel(-0.12); lose.B.sad = 2; lose.B.provoked = T + 1; lose.B.grudge = Math.min(1, lose.B.grudge + 0.5); lose.B.socialCd = T + 2; win.B.socialCd = T + 5; win.B.joy = 2;
          m.setAct('idle', 0.8); setAct('idle', 0.8); nudge(lose, Math.sign(lose.B.com.x - win.B.com.x) || 1, 1.5, 0.3); lose.B.speak('lostTug', 3, 1.3); return;
        } break;
      }
      case 'grabLeg': {                                          // the hand has got him: hang on to whatever's in reach
        if (!o.held) { quit(1); return; } const p = me(), k = [0, 1].map(i => m.anklePos(i)), i = k[0].y < k[1].y ? 0 : 1, q = k[i], s = shoulderPos(), dx = q.x - p.x; B.look = { x: q.x, y: q.y }; A.q = q;
        if (q.y > s.y + 1.35 || Math.abs(dx) > 6) { if (A.p > 0.8) { setAct('plead', 3.5, { who: m }); say('putDown', 2, 1.5); return; } break; }
        A.p = 0; const spot = q.x - side * 0.3; if (Math.abs(spot - p.x) > 0.1) goTo(A, spot, 1.35); if (B.act !== A) return; const ds = hyp(q.x - s.x, q.y - s.y);      // a step to the side: arms can't fold up small enough to grab straight overhead
        if (q.y < s.y - 0.4) { const low = clamp((s.y - 0.4 - q.y) * 0.9, 0, 1); crouch = 0.4 * low; lean = 0.6 * low; }
        if (Math.abs(dx) < 0.8) { A.arms = 'grab'; if (cling(m, i)) return; if (ds > ARM - 0.02 && q.y > s.y + 0.3 && Math.abs(dx) < 0.5) { crouch = 0.24; A.load = (A.load || 0) + dt; if (A.load > 0.24) { A.load = 0; const need = clamp(q.y - s.y - 0.4, 0.15, 0.7); nudge(man, 1, 0, 0); for (const z of man.parts) z.b.setLinearVelocity(V(clamp(dx * 2, -0.7, 0.7), Math.sqrt(20 * need) + 0.3)); B.leap = { m, i, t: 0.9 }; B.crouch = 0; go('fall'); return; } } else A.load = 0; }
        break;
      }
      case 'plead': B.look = { x: o.com.x, y: o.com.y }; faceMate(m); B.look = { x: o.com.x, y: o.com.y }; A.arms = 'wave2'; scare(0.5); if (!o.held) { quit(1); return; } if (m.anklePos(0).y < shoulderPos().y + 1.1 && A.t > 0.6) { setAct('grabLeg', 8, { who: m }); return; } break;
      case 'gloat': faceMate(m); B.look = { x: o.com.x, y: o.com.y }; A.arms = 'bye'; B.joy = 1; if (!o.held && A.t > 1) { quit(2); return; } break;
      case 'receive': faceMate(m); A.arms = 'ready'; crouch = 0.07; if (A.t > 4.5 || (A.t > 1 && !o.carry && A.t > (A.gone = A.gone || A.t) + 1.6)) { quit(1); return; } break;
      case 'clingOn': { const C = B.cling; if (!C) { quit(1); return; } const q = C.m.anklePos(C.i); B.look = { x: q.x, y: q.y }; A.arms = 'grab'; A.q = q; lean = -0.15; crouch = 0.08; if (!(A.chat > T)) { A.chat = T + 2.4; say('gotYou', 3, 1.2); } break; }
    }
    relax(lean, crouch, dt);
  }

  /* ---------- hanging on to each other ---------- */
  function cling(m, i) {
    const q = m.anklePos(i), h = [0, 1].map(handPos).sort((a, b) => hyp(a.x - q.x, a.y - q.y) - hyp(b.x - q.x, b.y - q.y))[0]; if (hyp(h.x - q.x, h.y - q.y) > 0.24 || B.cling) return false;
    const j = world.createJoint(planck.RevoluteJoint({ bodyA: man.fa0.b, bodyB: m['ft' + i].b, localAnchorA: V(0, -FARM), localAnchorB: V(0, 0.02), collideConnected: false }));
    B.cling = { m, i, j, t: 0, pull: 0 }; B.leap = null; feel(0.1); sim.events.push({ type: 'grip', x: q.x, y: q.y }); say('gotYou', 4, 1.2); m.B.speak('holdOn', 3, 1.3); if (B.st === 'stand') setAct('clingOn', 30, { who: m }); return true;
  }
  function letGoOfHim(line) { const C = B.cling; if (!C) return; B.cling = null; if (sim.men.includes(C.m)) world.destroyJoint(C.j); B.socialCd = sim.time + 2; if (line) say(line, 4, 1.1); if (B.act.name === 'clingOn') setAct('idle', 0.8); }
  function clingStep(dt) {
    if (B.leap && (B.leap.t -= dt) < 0) B.leap = null;
    const C = B.cling; if (!C) return; C.t += dt; const o = C.m.B;
    const f = C.j.getReactionForce(240), tug = hyp(f.x, f.y); C.pull = lerp(C.pull, tug, 0.05); C.off = o.held ? 0 : (C.off || 0) + dt;
    if (!sim.men.includes(C.m) || B.held || B.koT > 0 || C.t > 14) letGoOfHim();
    else if (C.pull > 2300 || B.speed > 13) letGoOfHim('slip');
    else if (C.off > 0.7 && (o.st === 'stand' || B.st === 'stand' || C.off > 1.6)) letGoOfHim();
  }
  /* in the air because of him. Returns true if this was handled */
  function air(dt) {
    if (B.fly) return fight.air(dt);
    const L = B.leap, C = B.cling, T = sim.time; if (!L && !C) return false;
    const m = (L || C).m, i = (L || C).i, q = m.anklePos(i); B.look = { x: q.x, y: q.y }; B.trip = false;
    for (const k of [0, 1]) armTo(k, q.x, q.y - k * 0.06, 0.8, C ? (k ? 40 : 0) : 70);
    for (const k of [0, 1]) leg(k, 0.3 + 0.4 * Math.sin(T * 8 + k * Math.PI), -0.6 + 0.35 * Math.cos(T * 8 + k * Math.PI), 0.3);
    drive(man.jWaist, 0, 0.4); drive(man.jNeck, 0.35, 0.6);
    if (C) { scare(0.7); B.restT = 0; if (!(B.chatT > T)) { B.chatT = T + 2.6; say(B.com.y - 0.9 > 1.5 ? 'dangling' : 'gotYou', 3, 1.3); } } else if (m.B.held) cling(m, i);
    return true;
  }

  /* ---------- throwing to him, or at him ---------- */
  function target(A) {
    const m = mate(); if (!m || A.pal === false) return null; if (A.pal) return sim.men.includes(A.pal.m) && (A.pal.m.B.st === 'stand' || A.ph === 'wind' || A.ph === 'fling') && !A.pal.m.B.held ? aimAt(A.pal) : (A.pal = false, null);
    const b = v(), d = Math.abs(dxTo(m)), p = m.B, canCatch = p.st === 'stand' && p.rise >= 1 && !p.held && !p.carry && !p.bal.length && d > 1.3 && d < 9, hard = b < -0.22 || B.grudge > 0.35;
    if (!canCatch || Math.random() > (sim.pointer.active ? 0.62 : 0.85) || (S.rally = (S.rally || 0) + 1) > 9) { S.rally = 0; A.pal = false; return null; }
    if (!hard && LOOSE.has(p.act.name)) m.setAct('receive', 8, { who: man }); else if (!hard && SOCIAL.has(p.act.name) && p.act.name !== 'receive') { A.pal = false; return null; }
    A.pal = { m, hard }; if (!hard && Math.random() < 0.5) say('toYou', 2, 1.1); return aimAt(A.pal);
  }
  const aimAt = P => { const c = P.m.B.com, d = Math.sign(c.x - me().x) || 1; return { x: c.x - (P.hard ? 0 : d * 0.32), y: P.m.B.refY + (P.hard ? 1.3 : 1.32), hard: P.hard }; };
  /* a ball he threw has been caught, or has hit me */
  function caught(b) { const u = b.getUserData(), m = mate(); if (!m || u.by !== m || sim.time - u.at > 3.5) return; u.by = null; feel(0.045); B.joy = 1.5; m.B.joy = 1.2; if (Math.random() < 0.45) m.B.speak('niceCatch', 2, 1.1); m.B.socialCd = sim.time + 3; if (m.B.act.name === 'idle' && Math.random() < 0.85) m.setAct('receive', 7, { who: man }); }
  function hitBy(other, sev, vn = 0, p = null) {
    const u = other.getUserData(), m = mate(); if (p && (u.ball || u.crate) && u.by) fight.pelted(u, vn, p); if (!m || sim.time < (B.blameCd || 0)) return;
    if (u.ball && u.by === m && sim.time - u.at < 2.5 && sev > 0.9) { B.blameCd = sim.time + 1.5; feel(-0.1); B.grudge = Math.min(1, B.grudge + 0.45 * ego.spat); B.provoked = sim.time; say('beaned', 4, 1.3); }
    else if (u.part && u.part.man === m && sev > 1.6) { B.blameCd = sim.time + 3; const thrown = sim.time - (m.B.released || -9) < 3 || m.B.held; feel(thrown ? -0.03 : -0.07); if (Math.random() < 0.8) say(thrown ? 'usedAsBall' : 'getOff', 4, 1.4); }
  }
  /* a friend is on the way: stay down and hold out a hand */
  const waiting = () => { const m = mate(); return !!m && m.B.act.name === 'help' && m.B.act.who === man && !m.B.act.near && m.B.act.t < 4.5 && Math.abs(dxTo(m)) < 6 && m.B.st === 'stand'; };
  /* someone's pulling him up */
  const hand = () => { const h = B.helper; if (!h) return null; if (!sim.men.includes(h) || h.B.act.name !== 'help' || Math.abs(h.B.com.x - B.com.x) > 1.2) { B.helper = null; return null; } return h.handPos(0); };

  /* ---------- arms ---------- */
  function arms(i, A) {
    if (A.name === 'fight') return fight.arms(i, A);
    const f = man.f, T = sim.time, s = shoulderPos(), q = A.q, n = i === 0;
    switch (A.arms) {
      case 'talk': arm(i, 0.9 + 0.35 * Math.sin(T * 7 + i * 2.1), 1.1 + 0.4 * Math.sin(T * 9 + i), 0.4, 12); return true;
      case 'wind': if (!n) return false; arm(0, 2.2, 1.2, 0.6, 14); return true;
      case 'high': if (!n) return false; armTo(0, q.x, q.y, 0.9, 80); return true;
      case 'cock': arm(i, 0.5, 2.0, 0.6, 16); return true;
      case 'push': armTo(i, s.x + f * 0.52, s.y - 0.06 - i * 0.06, 1, 110); return true;
      case 'offer': if (!n) { arm(1, 0.3, 0.9, 0.3); return true; } armTo(0, q.x, q.y, 0.9, 80); return true;
      case 'laugh': if (n) { const p = me(); armTo(0, p.x + f * 0.1, p.y + 0.18, 0.6, 40); } else arm(1, 1.35 + 0.1 * Math.sin(T * 15), 0.1, 0.6, 14); return true;
      case 'reach': if (!n) return false; armTo(0, q.x - f * 0.12, q.y - 0.1, 0.7, 50); return true;
      case 'tug': armTo(i, q.x - f * 0.03 * i, q.y - i * 0.12, 0.9, 80); return true;
      case 'grab': armTo(i, q.x, q.y - i * 0.07, 0.9, B.cling && n ? 0 : 70); return true;
      case 'wave2': arm(i, 2.5 + 0.35 * Math.sin(T * 10 + i * 2), 0.5 + 0.3 * Math.sin(T * 12 + i), 0.6, 16); return true;
      case 'bye': if (!n) { arm(1, 0.5, 1.6, 0.4); return true; } arm(0, 2.5, 0.35 + 0.4 * (1 + Math.sin(T * 10)), 0.6, 16); return true;
      case 'wag': if (n) arm(0, 1.45 + 0.1 * Math.sin(T * 10), 1.25 + 0.4 * Math.sin(T * 10), 0.6, 16); else { const p = me(); armTo(1, p.x - f * 0.02, p.y + 0.1, 0.5, 30); } return true;
      case 'hide': { const h = headPos(); armTo(i, h.x + f * 0.16, h.y + (n ? 0.06 : -0.02), 0.9, 70); return true; }
      case 'cheer': arm(i, (n ? 2.05 : -2.15) + 0.22 * Math.sin(T * 13), 0.1, 0.7, 16); return true;
      case 'knees': { const k = man.kneePos(i); armTo(i, k.x, k.y + 0.1, 0.7, 50); return true; }
      case 'beg': armTo(i, s.x + f * 0.3, s.y + 0.1 + 0.02 * Math.sin(T * 14), 0.8, 60); return true;
      case 'sneak': arm(i, 1.15 + 0.15 * Math.sin(T * 8 + i * Math.PI), 1.5, 0.5, 14); return true;
      case 'claws': arm(i, 2.35 + 0.12 * Math.sin(T * 30 + i), 0.75, 0.9, 20); return true;
      case 'ready': arm(i, 1.35 + i * 0.18, 0.85, 0.5, 12); return true;
    }
    return false;
  }
  man.hold = holdBalloon;
  /* stop chatting, you've been asked to do something */
  const drop = () => { if (B.brawl) fight.finish(B.brawl, 'hand'); if (SOCIAL.has(B.act.name) && B.act.name !== 'clingOn') setAct('idle', 0.6); B.socialCd = sim.time + 6; };
  return { fight, mate, ideas, react, act, arms, air, clingStep, letGoOfHim, target, caught, hitBy, hand, waiting, drop, free, level };
}
