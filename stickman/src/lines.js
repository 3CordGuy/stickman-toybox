/* ======================================================================
   WHAT THEY SAY
   Each key is a situation. A line can also be a function of what's been
   going on (S); it returns null when it has nothing to say. `key:mad` and
   `key:scared` join in with the mood.
   ====================================================================== */
const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const metres = m => m >= 1.5 ? Math.round(m) + ' metres' : null;
const LINES = {
  // --- being picked up
  grabArm: ['Hey! My arm!', 'Easy! I need that arm!', 'Ow, the shoulder!', 'Let go!', 'That’s attached, you know!', 'Not the good arm!', 'Elbows don’t go that way!', 'We’re shaking hands now?', 'Watch the wrist!', 'I’m not a coat!'],
  grabLeg: ['Not the leg!', 'Hey! I was using that!', 'Whoa, upside down!', 'My foot!', 'I need that for walking!', 'That tickles! Stop!', 'Leg! LEG!', 'You’ll wrinkle my shin!', 'One foot down! One foot down!', 'This is not how stairs work!'],
  grabHead: ['Not the face!', 'Mmmph!', 'Watch the head!', 'My thinking part!', 'Mind the hair! …Oh.', 'I can’t see!', 'Hey, that’s where I keep my eyes!', 'Unhand my head!'],
  grabBody: ['Whoa!', 'Put me down!', 'Hey, hey, hey!', 'Excuse me?!', 'I can walk, thanks!', 'Is this a hug?', 'Where are we going?!', 'Personal space!', 'Oof, warn a guy!', 'Unhand me!'],
  again: ['Not again!', 'Oh, come ON!', 'Seriously?!', 'Why me?!', 'We talked about this!', 'I just got up!', 'Pick on someone your own size!', 'Is this a hobby for you?', S => S.throws > 3 && `That’s ${S.throws} times now!`, S => S.throws > 4 && `Here comes number ${S.throws + 1}…`],
  'again:mad': ['I am DONE being luggage!', 'You again!', 'I swear, if you let go…', 'I’m keeping a list!'],
  heldLong: ['So… this is my life now.', 'Nice view, actually.', 'Any time now.', 'My arm fell asleep.', 'Are you okay up there?', 'I had plans, you know.', 'Hm-hmm-hmm…', 'You forgot about me, didn’t you.', 'I can see my crate from here.', 'This is fine.', 'Do you do this to everyone?'],
  heldUpside: ['Blood… rushing… to head…', 'Everything is upside down.', 'I’m a bat now.', 'The floor is the ceiling.', 'My pockets are empty. I don’t have pockets.', 'Is it lunch? It feels like lunch.'],
  shake: ['St-st-stop th-that!', 'I’m g-gonna be s-sick!', 'I’m n-not a s-snow globe!', 'M-m-my t-teeth!', 'W-w-what is w-wrong with you?!', 'N-nothing’s g-gonna fall out!'],
  thrown: ['AAAAAH!', 'WAAAAH!', 'NOOOO!', 'YAAAAGH!', 'WHYYYY?!', 'AAAAND I’M FLYING!', 'HEEEELP!', 'NOT LIKE THIIIS!', 'MOMMYYYY!', 'WOOOOAH!'],
  'thrown:mad': ['I’LL REMEMBER THIIIS!', 'YOOOOU!', 'OH YOU DIIID NOT!'],
  gentle: ['Thank you.', 'Finally.', 'Much better.', 'See? That was easy.', 'A soft landing! Fancy.', 'Five stars.', 'Ground! I missed you.', 'Manners. I like it.'],
  // --- pain
  ow: ['Ow!', 'Oof!', 'Ack!', 'Hey!', 'Yowch!', 'Gah!', 'Eek!', 'Urk!', 'Ouch!', 'Hff!', 'Agh!', 'Ow, ow, ow!'],
  owBig: ['OOOF!', 'My spine!', 'ARGH!', 'That’s gonna bruise.', 'Right on the hip!', 'My everything!', 'I heard a crunch!', 'That was a load-bearing bone!', 'OWWW!', 'My insides moved!', 'Every. Single. Rib.', S => metres(S.drop) && `That was ${metres(S.drop)}!`],
  owHead: ['My head!', 'OW! My face!', 'I see stars…', 'My nose! …Do I have one?', 'Who turned off the lights?', 'I forgot the number four.', 'Bonk. I said bonk.', 'My beautiful head!', 'Right in the thinker!', S => S.bonks > 4 && `That’s the ${nth(S.bonks)} head bonk!`],
  wall: ['Who put that there?!', 'Found the wall.', 'Oof… wall.', 'Wall: one. Me: zero.', 'That’s solid. Good to know.', 'I meant to check that wall.', 'Splat.', 'Hello, wall.'],
  groan: ['Uuugh…', 'Five more minutes…', 'Is it over?', 'Owww…', 'Tell my crate I loved it.', 'I live here now.', 'Nobody move me.', 'Floor’s nice. Cold. Nice.', 'Just… give me a second.', S => S.kos > 1 && 'I was having a lovely dream.', S => metres(S.drop) && `${metres(S.drop)[0].toUpperCase() + metres(S.drop).slice(1)}. Straight down.`],
  // --- getting up
  up: ['I’m okay!', 'I’m up, I’m up.', 'Still got it.', 'Shake it off.', 'Nothing broken. I think.', 'All limbs accounted for.', 'Nobody saw that, right?', 'Ta-da.', 'And he’s back!', 'Walk it off, walk it off.', 'Takes more than that.', S => S.falls > 5 && `Fall number ${S.falls}. New personal best.`],
  upAngry: ['Rude.', 'I felt that one.', 'You done?', 'I’m telling someone.', 'Very funny.', 'I hope you’re proud.', 'Not cool.', 'I’m writing a strongly worded letter.', 'Laugh it up.', 'You’d better run.', S => S.throws > 4 && `${S.throws} throws. I’m counting.`],
  roll: ['Nngh…', 'Okay… rolling over…', 'Other side…', 'Like a pancake…', 'Heave…'],
  // --- balance
  teeter: ['Whoa whoa whoa!', 'Nope nope nope!', 'Wh-whoa!', 'Balance! BALANCE!', 'Too close! Too close!', 'Don’t look down, don’t look d—', 'Flap! Flap!', 'I’m a tree! I’m a steady tree!'],
  peek: ['That’s a long way down.', 'Nope.', 'Who designed this?', 'No railing? Really?', 'I can see the floor’s house from here.', 'Hello down there!', 'Echo! …No echo.', 'My knees say no.', 'One day I’ll fly. Not today.', 'That’s at least a broken ankle.'],
  stagger: ['Whoa!', 'Hey!', 'Easy!', 'Wup!', 'Woop!', 'Steady…', 'I’m good, I’m good!', 'Who pushed me?!', 'Legs! Work!', 'Hup— got it.'],
  caught: ['GOTCHA!', 'Got it! Got it!', 'Don’t let go, don’t let go…', 'HA! Fingers!', 'Thank you, ledge!', 'Not today, gravity!', 'I’m holding on! I’M HOLDING ON!', 'Ten fingers. Best friends.'],
  climb: ['Hnnngh!', 'Come… on…', 'One… pull-up…', 'Should’ve… stretched…', 'I skipped… arm day…', 'Up… we… go…', 'Almost… there…', 'Why… am I… so heavy…'],
  climbed: ['Phew!', 'Nailed it.', 'Never doing that again.', 'King of the ledge!', 'Piece of cake. Terrible cake.', 'I’m basically a mountaineer.', 'Arms: jelly.', S => S.climbs > 2 && `Climb number ${S.climbs}. Getting good.`],
  slip: ['No no no no—', 'My fingers!', 'Slipping!', 'Tell them I was brave!', 'Oh, here we go—', 'Bye!', 'This is gonna hurt—', 'Not the plaaan—'],
  // --- you
  wave: ['Hi!', 'Hello up there!', 'Hey, big hand.', 'Oh, hey! It’s you.', 'Howdy!', 'You’re being nice today.', 'Good to see you. Probably.', 'High five? …No? Okay.', 'Looking good up there!'],
  fist: ['You come down here!', 'I know where you live!', 'One of these days…', 'Fight me!', 'Put ’em up, big hand!', 'I’ve got two fists and no plan!', 'You’re on my list!', 'I bite, you know!', S => S.throws > 4 && `${S.throws} times! ${S.throws}!`],
  wary: ['Stay back!', 'Oh no. The hand.', 'Don’t you dare.', 'I see you.', 'Nice hand… good hand…', 'Whatever it is, no.', 'Keep it where I can see it.', 'We don’t have to do this.', S => S.throws > 3 && 'I know that look.'],
  // --- passing the time
  hum: ['♪ dum de dum ♪', '♪ la la la ♪', 'What a nice room.', 'Hmm.', '♪ doo bee doo ♪', '♪ walkin’, just walkin’ ♪', 'Left, right, left, right…', 'Where was I going?', 'Step count: excellent.', '♪ ba-da bap bap ♪', 'I should get a chair.'],
  muse: ['Do I have a name?', 'I wonder what’s past that wall.', 'Is it always this green in here?', 'What am I standing on, really?', 'I’m all lines. Think about that.', 'My head is so round.', 'Quiet today.', 'Somebody should sweep.', 'I could go for a sandwich.', 'Do crates dream?', 'I miss the third dimension.', 'Was that tape always there?', S => S.falls > 3 && `Only fell ${S.falls} times today.`, S => S.throws > 2 && 'My chiropractor won’t believe this.', S => S.kicks + S.tosses > 4 && 'I could go pro.'],
  'muse:scared': ['It’s too quiet.', 'It’s watching me, isn’t it.', 'Act natural. Act natural.'],
  'muse:mad': ['I had a good day planned.', 'Next time, I throw YOU.', 'Deep breaths. Deep breaths.'],
  stretch: ['Mmmmh, stretch.', 'Crack! Ahh.', 'Reach for the sky…', 'Limber. So limber.', 'Was that my back?', 'Long day of being a stick.', 'And… hold… two… three…'],
  jump: ['Hup!', 'And… hop!', 'Boing!', 'Geronimo!', 'Alley—', 'Up we go!'],
  // --- crates
  push: ['Move… it…', 'Heavy!', 'What’s IN here?', 'Put your back into it…', 'Budge!', 'Come on, box…', 'Is this bolted down?', 'Nnnngh, freight!'],
  heave: ['HNNNG!', 'Timber!', 'Come… DOWN!', 'Put your back into it!', 'Over… you… GO!', 'Everything I’ve got!', 'MOVE, you big… box!'],
  boxed: ['Who boxed me in?!', 'Okay. Walls. Think.', 'This is a very small room.', 'There’s got to be a way out.', 'Hello? Crates? Excuse me?', 'Right. One of you is moving.', 'I’m not living in here.'],
  shove: ['Out of my way!', 'Outta the way, box!', 'Scoot!', 'Coming through!', 'You. Move.', 'Beep beep!', 'Relocating you!'],
  ponder: ['Hmm. Over… or through?', 'Who left this here?', 'Okay, crate. You and me.', 'Over? Or push?', 'We meet again, box.', 'An obstacle! Delightful.', 'Think, think, think…', 'That wasn’t there before.', 'Up and over? Or nudge it?', S => S.vaults > 2 && 'I’ve cleared bigger.'],
  vault: ['Up and over!', 'Alley-oop!', 'Parkour!', 'Hop, skip, and…', 'Watch this!', 'Over the top!', 'Hiii-yup!', 'Make way!'],
  vaulted: ['Easy.', 'Nailed the landing.', 'Too smooth.', 'Ten out of ten.', 'And the crowd goes wild!', 'Barely touched it.', 'Who needs doors?', S => S.vaults > 2 && `That’s ${S.vaults} for ${S.vaults}.`],
  onTop: ['King of the crate!', 'Nice view from up here.', 'Everything looks smaller.', 'I claim this crate.', 'Taller. Much better.', 'Up here I can think.', 'Speech! Speech!'],
  // --- the ball
  ball: ['Incoming!', 'Eep!', 'Not the ball!', 'Duck!', 'Yikes!', 'Shields up!', 'Nope!', 'Not the face, not the face!'],
  play: ['Ooh, a ball!', 'Dibs!', 'Watch this.', 'Ball!', 'Game on!', 'Come here, you.', 'Finally, sports!', 'Warm-up time.', 'Let’s see what I’ve got.', S => S.kicks + S.tosses > 3 && 'One more. Just one more.'],
  boot: ['Hyah!', 'And he shoots!', 'BOOT!', 'Kapow!', 'Off you go!', 'Top corner!', 'Eat leather!', 'Laces!'],
  toss: ['Catch!', 'Heads up!', 'Go long!', 'Hup!', 'Think you can get it?', 'Special delivery!', 'Yeet!', 'All yours!', 'Coming at you!'],
  tossMad: ['Take THIS!', 'Think fast!', 'See how YOU like it!', 'Payback!', 'This is for the ceiling!', 'Right at your pointer!', S => S.throws > 3 && `That’s for all ${S.throws} throws!`],
  proud: ['Did you see that?!', 'Still got the arm.', 'GOOOAL!', 'Nice.', 'Physics is my friend.', 'Frame that one.', 'Around the corner, baby!', 'Textbook.', 'Somebody write that down.', 'I should charge for this.'],
  whiff: ['I meant to do that.', '…Nobody saw that.', 'The ball moved.', 'Practice swing!', 'Wind. It was the wind.', 'Trick kick. Very advanced.'],
  want: ['Ooh! Pass it!', 'Here! Here!', 'I’m open!', 'Gimme, gimme!', 'Me! Me! Me!', 'Is that for me?', 'Over here!', 'Right to the hands!', 'I’ll be good, I promise!', 'Pretty please?'],
  hop: ['Almost…!', 'Not fair!', 'Lower!', 'Got i— nope.', 'So… close!', 'I’m not tall!', 'Meanie!', 'My legs are all shin!'],
  tug: ['Mine!', 'Let go!', 'I had it first!', 'Give… it…!', 'Finders keepers!', 'No, YOU let go!', 'Share! SHARE!', 'It likes me better!'],
  snatch: ['Got it!', 'Ha! Mine!', 'Yoink!', 'Come to papa!', 'Caught it!', 'Butter fingers? Not me!', 'And it’s good!', 'Thank you very much!', S => S.catches > 3 && `${S.catches} catches! Sign me up!`],
  catchCall: ['I got it! I got it!', 'Mine, mine, mine!', 'Eyes on the ball…', 'Back, back, back…', 'Under it!', 'Easy catch.', 'Come on, come on…', 'This one’s mine!'],
  missed: ['Sun in my eyes!', 'So close!', 'It curved!', 'That counts. Does that count?', 'Throw it better!', 'Butterfingers.', 'I’ll get the next one.', 'Again! Again!'],
  robbed: ['Hey! Give it back!', 'I was using that!', 'Thief!', 'That was MY ball!', 'We had something special!', 'Referee!'],
  // --- what he needs
  'need:fun': ['I’m bored.', 'Nothing ever happens.', 'There must be something to do.', 'I need a hobby.'],
  'need:company': ['Anyone want to talk?', 'It’s a big room for one.', 'Hello? Anybody?', 'I could use a friend.'],
  'need:rest': ['I’m worn out.', 'I need to sit down.', 'So… tired…', 'My legs are noodles.'],
  'need:pride': ['I should do something impressive.', 'I haven’t achieved much today.', 'Time to prove myself.'],
  'need:calm': ['I need a minute.', 'Deep breaths.', 'I don’t feel safe out here.', 'Too much. Too much today.'],
  sit: ['Ahh, that’s better.', 'Taking a break.', 'Oof. Sit.', 'Just for a minute.', 'Good seat.'],
  sitEdge: ['Nice breeze up here.', 'Don’t look down. I looked down.', 'What a view.'],
  sitTogether: ['This is nice.', 'Comfy?', 'We should do this more.', 'Quiet, isn’t it.'],
  dozeOff: ['So… sleepy…', 'Just a quick… zzz…', 'Resting my eyes…'],
  wake: ['Huh?! What?!', 'I’m awake!', 'Who? What? Where?', 'I was not snoring.'],
  dance: ['♪ da da dum ♪', 'Nobody’s watching. Go.'], flex: ['Not bad for a line.'], hopSpot: ['Hop.', 'Boing.'], inspect: ['Good crate.', 'Seems solid.'], cross: ['Hmm.', 'I’ll wait.'], boo: ['BOO!'], startled: ['AAH!', 'Don’t DO that!'], calmDown: ['Not funny.'],
  hide: ['Nobody here. Just a crate.', 'You can’t see me.', 'Shhh.'],
  confide: ['Just you and me, crate.', 'You get me, crate.', 'Do you ever feel boxed in, crate?'],
  // --- fighting
  fightStart: ['That’s it!', 'You want some?!', 'Put ’em up!', 'Right. Come here.'], sparStart: ['Play fight?', 'Come on, show me!', 'Just for fun!'],
  landed: ['Ha!', 'Got you!', 'Take that!', 'Bullseye!'], taunt: ['Come on then!', 'Missed!', 'That all?'], dodge: ['Whoa!', 'Missed!', 'Too slow!'],
  gassed: ['Hff… hff…', 'Hold… on…', 'Need… air…'],
  andAnother: ['And ANOTHER thing!', 'Wait. I’m not done.', 'Actually… no. Come here.', 'I’ve changed my mind!'],
  tease: ['Can’t catch me!', 'Catch me if you can!', 'Tag! You’re it!', 'Too slow!'],
  runAway: ['AAAAH!', 'Run away!', 'I’m out of here!', 'Nope!'], chase: ['Come back here!', 'You’re not getting away!', 'Get back here!'], slipPast: ['Coming through!', 'Excuse me!', 'Not today!', 'Yoink!'], cornered: ['Nowhere left to run!', 'Okay. New plan.'],
  mercy: ['I give up!', 'Mercy!', 'Okay! You win!'], spare: ['Fine. Go on.', 'That’ll teach you.'], win: ['And stay down!', 'Who’s next?!', 'Winner!'], lose: ['Owww…', 'You got lucky.', 'I had you.'],
  ranOff: ['Yeah, you’d better run!', 'And don’t come back!'], gotAway: ['Phew. Lost him.', 'Too quick for you!'], draw: ['Time… out…', 'Call it a draw?'], puff: ['Hff… hff…', 'Agreed…'], backUp: ['I’m not finished!', 'Okay. Again.'], flyKick: ['HIII-YAH!', 'Look ouuut!'],
  grabLine: ['Come here!', 'Got you!', 'Gotcha now!', 'Hug time!'], grabbed: ['Let GO!', 'Hey! Hands!', 'Off! OFF!', 'This is NOT a hug!'], throwLine: ['Up you go!', 'And AWAY!', 'Have a nice trip!', 'Heave…!'], airborne: ['Put me DOOOWN!', 'Waaah!', 'Not like this!', 'WHOOOA!'],
  crateLine: ['Right. The crate.', 'I need a bigger fist.', 'This’ll do.'], boxThrow: ['SPECIAL DELIVERY!', 'Catch THIS!', 'Return to sender!', 'FRAGILE!'], seesBox: ['Is that a CRATE?!', 'Put that down!', 'That’s cheating!', 'Oh no. Oh no no.'],
  // --- you've dragged the dial
  warmer: ['You know what? You’re all right.', 'I feel… friendly?', 'Aw. Come here.', 'Why were we fighting?', 'I like you today.'], colder: ['I’ve gone off you.', 'Ugh. You.', 'Suddenly, I’m furious.', 'What are YOU looking at?', 'I never liked your face.'],
  // --- food
  seeFood: ['Ooh, food!', 'Is that for me?', 'Snack!', 'I can smell that from here.', 'Food! Actual food!'], fightFood: ['Wait. Snack.', 'Ooh. Time out. Food.', 'I need that!', 'Dibs!'],
  wantFood: ['Gimme!', 'Ahhh!', 'Is it lunch?', 'Closer… closer…', 'I’ll be good!'], handFed: ['Nom!', 'Mmf!', 'More!', 'Mmm!'], gotFood: ['Come to me.', 'Mine.', 'Don’t mind if I do.', 'Finders, eaters.'],
  yum: ['Delicious.', 'Needed that.', 'I feel like a new stick!', 'That hit the spot.', 'Burp. Excuse me.', 'Good as new!'], missedFood: ['Hey! I saw that first!', 'I was going to eat that!', 'Aww.', 'You could’ve shared!'], shareFood: ['Here. Last bite’s yours.', 'Want some?', 'Halvesies?', 'You look hungry.'],
  // --- rope
  ropeWalk: ['Don’t look down.', 'Arms out. Breathe.', 'One foot in front of the other…'], ropeWobble: ['Whoa! WHOA!', 'Wobbling! Wobbling!', 'Steady… steady…'], ropeGrab: ['Got the rope!', 'Up we go.', 'Hand over hand…'], ropeSwing: ['Here goes!', 'Swing!'], ropeWhee: ['Wheee!', 'Woohoo!', 'Whoaaa!'], ropeCut: ['Whoa! It’s come loose!', 'Who cut that?!', 'Hold on!'], ropeHop: ['Next one!', 'And… GO!', 'Here I come!'], ropeHopGot: ['Got it!', 'And again!', 'Ha!'], ropeAgain: ['One more go.', 'Nearly had it!', 'Again.'], ropeIdea: ['Two ropes… I wonder…', 'I could reach that.'], ropeDare: ['I could do that.', 'My turn.'], trapezeDone: ['Did you SEE that?', 'Rope to rope!', 'Still in one piece!'], ropeFly: ['Letting go!', 'Catch meee!'], ropeDone: ['Made it!', 'Easy.', 'Phew. Solid ground.'], ropeDrop: ['Hup.', 'Down I go.', 'Good enough.'], ropeCaught: ['GOT IT!', 'Rope! ROPE!', 'Phew! Hello, rope!'],
  lower: ['Down the careful way.', 'Fingers… hold…', 'Just lower myself…'], lowerGo: ['Hup!', 'And… drop.'],
  // --- each other
  high5: ['Up top!', 'High five!', 'Put it there!', 'Don’t leave me hanging!', S => `${S.mate}! Up top!`],
  nice5: ['Nailed it!', 'Crisp.', 'Ow. Worth it.', 'Teamwork!', 'We’re so good.', 'That echoed!'],
  shoveLine: ['Outta my way!', 'Oops.', 'Scooch!', 'Have a nice trip!', 'Boop!', 'Excuse ME!', 'Timber!', S => `Hey ${S.mate}, catch this!`],
  shoved: ['HEY!', 'Whoa! What was THAT for?!', 'You did NOT just—', 'Oh, it’s ON!', 'Hands OFF!', 'Rude!', S => `${S.mate}! You pushed me!`, 'I’m telling the hand!'],
  laugh: ['HA HA HA!', 'Did you SEE that?!', 'Oh, that’s good. That’s good.', 'Do it again!', 'Ten out of ten!', 'I can’t breathe!', 'Graceful!', S => `Classic ${S.mate}!`],
  coming: ['Hang on!', 'I’m coming!', 'Don’t move!', 'I got you!', S => `${S.mate}! Hold still!`, 'Man down!', 'Stay with me!'],
  handUp: ['Up you get.', 'Take my hand.', 'Give me your hand!', 'One, two, three…', 'Easy. I’ve got you.', 'On your feet!'],
  thanks: ['Thanks, buddy.', 'I owe you one.', 'You’re a good stick.', S => `Thanks, ${S.mate}.`, 'My hero!', 'You came back for me!', 'Appreciate it.'],
  rude: ['Uh. Okay. Bye.', 'I was talking!', 'Was it something I said?', 'And he’s gone.', 'Great chat.'],
  askBalloon: ['Can I have a turn?', 'Ooh, can I hold it?', 'Share?', 'Just for a second? Please?', S => `${S.mate}, can I try?`],
  giveBalloon: ['Sure, here.', 'Be gentle with him.', 'Okay, but I want him back.', 'All yours!', 'Hold tight!', 'His name is Gary.'],
  stealLine: ['That’s mine now!', 'Give me that!', 'I saw it first!', 'My turn!', 'Hand it over!', 'Nice balloon. MY balloon.'],
  lostTug: ['Noooo!', 'You big bully!', 'I wasn’t ready!', 'Fine! FINE!', 'That was MINE!', 'I’m not crying!', S => `I’ll remember this, ${S.mate}!`],
  saveHim: [S => `${S.mate}! NO!`, 'Let go of him!', 'I’ve got your leg!', 'Not on my watch!', 'Hold on! I’m coming!', 'Take me instead!', S => `${S.mate}! Hang in there!`],
  putDown: ['Put him down!', 'He didn’t do anything!', 'Pick on someone your own size!', 'Gently! GENTLY!', S => `Bring back ${S.mate}!`, 'He’s afraid of heights!'],
  gotYou: ['I’ve got you!', 'I’m not letting go!', 'Tug of war!', 'You can’t have him!', 'Pull! PULL!', 'Give him BACK!'],
  holdOn: ['Don’t let go!', 'You’re stretching me!', 'Thank you! Ow! Thank you!', 'My leg!', S => `${S.mate}! You came!`, 'Pull harder! No, softer!'],
  dangling: ['This was a mistake!', 'I didn’t think this through!', 'Now we’re BOTH up here!', 'Don’t kick!', 'I can see my crate!', 'Whose idea was this?!'],
  gloat: ['Bye-bye!', 'Higher! Throw him higher!', 'Have a nice flight!', 'Take your time with him!', 'Better him than me!', S => `So long, ${S.mate}!`, 'You can keep that one!'],
  flew: ['Oh no!', 'Whoa!', 'Is he okay?!', S => `${S.mate}!!`, 'Look out below!', 'That’s not good.', 'He’s flying!'],
  flewRival: ['HA! Look at him go!', 'Beautiful.', 'And stay up there!', 'Nice form!', 'Again! Again!', 'I give it a six.'],
  toYou: ['Here, catch!', 'To you!', S => `${S.mate}! Heads up!`, 'Ready?', 'Nice and easy…', 'Hands up!', 'Your turn!'],
  niceCatch: ['Nice catch!', 'Hands like glue!', 'Right back at me!', 'We should go pro!', 'Smooth!', S => `Look at ${S.mate} go!`],
  beaned: ['OW! You threw that!', 'In the FACE?!', 'Oh, you’re dead.', 'That was on purpose!', S => `${S.mate}!!`, 'Real mature!', 'Dodgeball, is it?!'],
  usedAsBall: ['You threw him AT me?!', 'Incoming stick!', 'He’s not a projectile!', 'Stop throwing people at people!', 'Two for one. Great.', S => `Hello, ${S.mate}. Ow.`],
  getOff: ['Get off me!', 'Watch it!', 'Mind the ribs!', 'Personal space!', 'You’re all elbows!', S => `${S.mate}, your knee is in my eye.`],
  // --- things appearing and disappearing
  vanished: ['Where’d it go?!', 'Um. That was just there.', 'Magic!', 'Did you see that?!', 'It’s gone. It’s just… gone.', 'Am I next?', 'Put it back! I wasn’t done!', 'Huh. Tidy.'],
  doubled: ['There’s two now?!', 'Wait… was there always two?', 'I’m seeing double.', 'Buy one, get one!', 'It had a baby!', 'Copy, paste. Nice.', 'Do me next! …Actually, don’t.'],
  // --- crates as steps
  crateStep: ['Oh, a crate! That’ll do.', 'Crate makes it fine.', 'Who needs stairs?', 'Now THAT I can jump.', 'A step! How thoughtful.', 'Thanks for the crate.', 'Halfway house!'],
  dropOk: ['Hup.', 'That’s nothing.', 'Easy drop.', 'Down we hop.', 'Bend the knees…', 'Alley—'],
  // --- the balloon
  wantBalloon: ['A balloon!', 'Ooh, I want that!', 'Balloon! BALLOON!', 'Lower! The string!', 'Can I hold it?', 'It’s so bouncy!', 'Here, balloon balloon…', 'I’ve never had a balloon!'],
  gotBalloon: ['Mine forever.', 'I shall call it Gary.', 'Got the string!', 'Look! LOOK!', 'Best day ever.', 'Don’t you dare pop this.', 'I feel lighter already.', 'We match! We’re both round!'],
  float: ['Uh… uh-oh!', 'Too many! Too many balloons!', 'I’m going up!', 'Wait, wait, wait—', 'Up, up and away!', 'My feet! Where’s the floor?!'],
  floatHigh: ['Don’t look down!', 'It’s nice up here. I hate it.', 'Is there a down button?', 'I can see the tops of things!', 'Bird! I’m a bird!', 'Somebody tell me what to do!', S => S.high && 'Hello, ceiling.', S => S.high && 'I’m running out of up!', 'This seemed smaller from the ground.'],
  letGo: ['Bye, Gary!', 'Sorry, red one!', 'One of you has to go!', 'Okay, down we go…', 'Letting go! Letting go!', 'It was you or me!'],
  bye: ['Be free!', 'Fly, little guy!', 'Go see the world. Well, the ceiling.', 'My arm’s tired. Off you go.', 'Until next time.'],
  moon: ['One small step…', 'Wheee!', 'So floaty!', 'Gravity who?', 'Boing… slowly.', 'I’m an astronaut!'],
  popped: ['GARY! NO!', 'My balloon…', 'You monster!', 'He was so young!', 'Why would you DO that?!', 'We had plans!', 'Noooo!'],
  popNear: ['AH! What was that?!', 'Was that a gunshot?!', 'My heart!', 'Who popped?!', 'Warn me next time!', 'Jeepers!'],
  // --- the ladder
  ladderUp: ['Up we go.', 'One rung at a time…', 'Three points of contact.', 'Like stairs, but worse.', 'Don’t wobble, don’t wobble.', 'Going up!', 'I wonder what’s up there.'],
  ladderDown: ['Down we go.', 'Backwards. Always backwards.', 'Where’s the next rung…', 'Easy does it.', 'Feet first this time.', 'Going down!'],
  ladderTop: ['Much better than jumping.', 'Look at this view.', 'Civilised.', 'And not one pull-up!', 'Why didn’t we have this before?', 'I’m tall now.'],
  ladderGone: ['Hey! I was ON that!', 'The ladder! The LADDER!', 'That was load-bearing!', 'Not funnyyy!', 'Who took the—'],
  ladderFar: ['Ooh, a ladder!', 'Hook it on the ledge!', 'By the yellow tape! The tape!', 'Careful, that’s long!', 'Watch the swing on that thing!', 'A bit to the left…'],
  haul: ['I’ll set this up.', 'Somebody has to do it.', 'Right. Ladder time.', 'Heave… ho!', 'This goes over there.', 'Lift with the legs…'],
  placed: ['There. Safe as houses.', 'Perfect.', 'I’m handy, you know.', 'And it’s even straight!', 'Who needs instructions?', 'Solid. Ish.'],
  // --- the trampoline
  tramp: ['Cannonball!', 'Here goes!', 'Geronimooo!', 'Incoming!', 'Watch this one!', 'Shoes off! …No shoes. Great.'],
  trampFar: ['Is that a TRAMPOLINE?!', 'Put it down! Put it down here!', 'Yes. Yes yes yes.', 'Somewhere with headroom!', 'This is the best day.'],
  boing: ['Boing!', 'Wheee!', 'WOOHOO!', 'Higher!', 'Again! Again!', 'Boi-oi-oing!', 'Yippee!', 'Ha ha HA!', 'I can touch the sky!'],
  flip: ['Flip!', 'Check THIS out!', 'Triple— okay, single!', 'Round we gooo!', 'Wheeeel!', 'Judges?!'],
  offTramp: ['And… dismount!', 'Okay. Dizzy. Off.', 'My knees are still bouncing.', 'Stuck the landing!', 'Phew. What a workout.', 'Legs: noodles.'],
  // --- a crate on the move
  under: ['Don’t drop that!', 'Nope! Nope! Moving!', 'Not over my head!', 'Is that thing SAFE?!', 'I’ve seen this cartoon!', 'Wrong spot, wrong spot!', 'Hard hat! I need a hard hat!', 'Please have good grip!'],
  crateNear: ['Easy with that!', 'Watch where you swing it!', 'Back, back, back!', 'That’s close enough!', 'Too much crate!', 'I’m standing here!', 'Okay, I get it, it’s a crate!', 'Beep beep yourself!'],
  crateFar: ['What are you doing with that?', 'I don’t like this.', 'Careful with that…', 'Lift with your knees.', 'Where’s that going?', 'You’re redecorating?', 'Just set it down. Slowly.', 'That’s my good crate.'],
  phew: ['Phew.', 'Thank you for putting that down.', 'That was close.', 'My heart. My tiny line heart.', 'Let’s never do that again.', 'And… breathe.', 'Good. Leave it there.'],
};
/* Each key is a shuffled deck: he goes through all of it before anything comes round again. */

/* One voice per stickman. `recent` is shared, so they don't parrot each other. */
function createVoice(sim, B, S, recent, who, P) {
  const decks = {}, own = P.lines, only = new Set(P.only);
  function choose(key) {
    const mood = B.anger > 0.45 ? ':mad' : B.fear > 0.55 ? ':scared' : '', pool = [key]; if (mood && LINES[key + mood]) pool.push(key + mood, key + mood); if (mood && own[key + mood]) pool.push('own ' + key + mood);
    if (own[key]) { if (only.has(key)) pool.length = 0; pool.push('own ' + key, 'own ' + key); }      // mostly his own words
    const usable = pool.filter(k => k.startsWith('own ') || LINES[k]); if (!usable.length) return null;                      // he's got nothing to say about that
    const k = pick(usable), all = k.startsWith('own ') ? own[k.slice(4)] : LINES[k];
    for (let tries = 0; tries < all.length * 2 + 2; tries++) {
      let d = decks[k]; if (!d || !d.length) { d = decks[k] = all.map((_, i) => i); for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; } if (d.length > 1 && all[d[d.length - 1]] === S.last) d.reverse(); }
      const e = all[d.pop()], text = typeof e === 'function' ? e(S) : e;
      if (text && (!recent.includes(text) || tries > all.length)) { S.last = e; recent.push(text); if (recent.length > 14) recent.shift(); return text; }
    }
    return all.find(e => typeof e === 'string');
  }
  function say(key, prio = 1, dur = 1.5) {
    const s = B.say;
    if (s && sim.time < s.until && s.prio > prio) return;
    if (s && s.key === key && sim.time < s.at + 0.7) return;
    if (prio < 1 && sim.men.some(m => m.B !== B && m.B.say && sim.time < m.B.say.until)) return;      // don't talk over the other one
    const text = choose(key); if (!text) return;
    dur = Math.max(dur, prio >= 3 ? 0.5 + text.length * 0.035 : 0.7 + text.length * 0.05);   // long enough to read
    B.say = { key, text, prio, at: sim.time, until: sim.time + dur };
    sim.events.push({ type: 'say', key, text, prio, who });
  }
  /* scripted dialogue */
  say.text = (text, prio = 1) => { const dur = 0.75 + text.length * 0.052; B.say = { key: 'chat', text, prio, at: sim.time, until: sim.time + dur }; sim.events.push({ type: 'say', key: 'chat', text, prio, who }); };
  return say;
}
