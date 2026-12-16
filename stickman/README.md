# Stickman ragdoll

The source for `../stickman-ragdoll.html`. Edit the files here, then rebuild. Changes made directly to the HTML are lost on the next build.

    node stickman/build.mjs

| File | What's in it |
|---|---|
| `src/room.js` | The arenas (`ARENAS`), body proportions, muscle strengths (`MUSCLE`), how much hits hurt (`PAIN`) |
| `src/people.js` | **Who they are**: each one's traits, habits and own lines, and the conversations only those two would have |
| `src/lines.js` | Everything anyone might say. Each situation is a list; add to it freely |
| `src/world.js` | Props, the cursor's grip, collisions, the bond between them, the main step |
| `src/body.js` | One ragdoll: segments, joints, muscles |
| `src/brain.js` | One mind: balance, reflexes, getting up, playing, deciding |
| `src/wants.js` | **What they want**: the five needs, what everything in the room is good for (`WORTH`), and choosing |
| `art/art.mjs` | Draws the favicon and the share image. `og.png` and `touch.png` are screenshots of what it makes; the page links to them on the live site |
| `src/rope.js` | Ropes, tied at both ends or cut loose at one (`sim.cutRope`, `sim.tieRope`): the physics, and walking, climbing, hanging from and swinging on them |
| `src/food.js` | Food: what each kind is worth (`FOODS`), seeing it, fetching it and eating it |
| `src/fight.js` | Fighting: punches and kicks (`MOVES`), wrestling and throws, using the ball or a crate, running away and chasing |
| `src/social.js` | How they treat each other, and their scripted conversations (`CHATS`) |
| `src/view.js`, `src/page.html` | Drawing, sound, input, buttons |

## Changing a personality

Open `src/people.js`. `PLAIN` lists every trait with its ordinary value and what it means; `PEOPLE` lists only where each of them differs. For example, `fear: 0.5` makes everything half as frightening, and `likes: { tramp: 2.6 }` makes him choose the trampoline 2.6 times as often. `lines` are his own words for a situation, and are used most of the time; in the situations listed under `only`, always.

## How they decide

1. **Reflexes** come first and can't be argued with: balance, catching himself, ducking, getting up.
2. **Things that can't wait**: you asked for something, the other one is in trouble, he's just been hit.
3. **Otherwise, needs.** Fun, company, rest, pride and calm each run from 0 (fine) to 1 (desperate). Every prop and ledge carries a list of `offers`. `survey()` collects the ones possible right now; `score()` weighs each against his needs, the distance, the risk, how tired he is, his tastes (`likes`) and how recently he did it. What an activity really does for him is in `DOING`, so if something doesn't help, he goes off it for a while.

To add a prop, give it some `offers` in `src/world.js`. If they're verbs that exist already, such as `seat` or `top`, there's nothing else to teach them.

In the game, click the box in the corner (or press N) to watch the needs.

## Fights

Each has health (`B.hp`) and stamina (`B.sta`). A fight only ends when somebody's health is gone. `TOUGH` in `src/fight.js` sets how long that takes; `punch`, `guard`, `combo`, `wind` and `grit` in `src/people.js` set how each of them fights. Both bars mend slowly afterwards, and quickly with food.

## Adding an arena

Add an entry to `ARENAS` in `src/room.js`: its `solids` (`block`, `shelf` and `stairs` help), the `ledges` that can be grabbed, and the `zones` that count as upper levels. `wayTo()` works out routes between zones from the ledges, ladders and ropes, so nothing else needs to know. Colours and background go in `THEMES` in `src/view.js`. Then run `test/arenas.mjs` to see whether they can get around it.

## Crates as terrain

`wayOver()` in `src/brain.js` picks how to get past a crate: `vault` a single one, `mount` it and walk along the top, or `scramble` across a row on hands and feet when there isn't headroom to stand. He can climb anything up to 1.5 m, which is two crates.

When something's in the way, `decide()` works down a list: go over it, shove it (toppling a pile if need be), try the other side, then shove harder each time. `boxedIn()` spots a trap and `escape()` picks the easier way out.

## Tests

They run without a browser and take seconds to a minute each.

    node stickman/test/unchanged.mjs      # machinery identical to the saved reference? (ordinary traits)
    node stickman/test/person.mjs         # are they really different? each situation, side by side
    node stickman/test/crates.mjs all 2   # rows, gaps, stacks and steps of crates
    node stickman/test/trapped.mjs all 2 # boxed in by piles of crates: does he get out?
    node stickman/test/wants.mjs          # what do they choose, why, and does it satisfy them?
    node stickman/test/fight.mjs          # who wins, what lands, how fights end
    node stickman/test/arenas.mjs all 3   # can they get from every level to every other?
    node stickman/test/rope.mjs 1         # tightrope, hand over hand, climbing, swinging, catching it
    node stickman/test/vine.mjs 1         # a rope with one end cut: leaping for it, swinging, getting across
    node stickman/test/trapeze.mjs 1      # jumping from one hanging rope to the next
    node stickman/test/food.mjs 1         # do they see it, reach it, eat it, share it?
    node stickman/test/fight-button.mjs   # does "Fight!" always start one?
    node stickman/test/sit.mjs            # sitting down and getting up
    node stickman/test/two.mjs all 2      # every interaction between the two
    node stickman/test/together.mjs       # 30 minutes left alone: what do they do, does anything stick?
    node stickman/test/chaos.mjs          # fling, copy and delete everything at random
    node stickman/test/props.mjs all      # ladders, balloons, trampoline, crates
    node stickman/test/catch.mjs          # catching and ducking
    node stickman/test/aim.mjs            # throwing around the platform
    node stickman/test/play-button.mjs    # does "Play ball" always get a game going?

Uses [Planck.js](https://github.com/piqnt/planck.js) (MIT) and the Caveat Brush font (OFL), both in `vendor/`.
