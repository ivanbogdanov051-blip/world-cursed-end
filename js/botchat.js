'use strict';
// What bots say, and how they make sense of what people type. Everything runs in the game itself, no outside service:
// a message is tidied up (typos, short forms), matched to who it is for, turned into one intent, and acted on.
(function (G) {
  const B = G.bots, C = G.chars, { R, pick, rnd, flat, wrap, gone, person, isBot, byId, nameOf, rel, like, leaderOf, mates, join, leave, setFoe, owner, ITEM, blast, parked } = B.x;

  // ---------- speaking ----------
  const said = []; let gap = 0, reactT = 0, lastCh = 0, chatter = 25;
  B.hush = () => { said.length = 0; };
  const say = B.say = (c, text, delay) => { if (said.length < 9) said.push({ c, text, t: (delay || 0) + 0.5 + text.length * 0.022 }); };
  // a passing remark; each bot waits `cool` seconds before the next one
  const quip = B.quip = (c, lines, cool, who, delay) => { if (c.bot.quiet > G.time) return; c.bot.quiet = G.time + cool; say(c, pick(lines).replace('@', who ? nameOf(who) : 'you'), delay); };
  B.talkStep = function (dt) {
    gap -= dt; for (const s of said) s.t -= dt; const i = said.findIndex(s => s.t <= 0);
    if (i >= 0 && gap <= 0) { const { c, text } = said.splice(i, 1)[0]; if (!gone(c)) { gap = 0.5; G.ui.chat(c.name + ' [BOT]', text, '#' + c.col[1].getHexString()); G.sfx('chat', null, 0.4); G.net.send({ t: 'chat', m: text, f: c.id }); } }
    const cur = G.chaos.cur, c = pick(B.list); if (!c) return;
    if (cur && cur.seed !== lastCh) { lastCh = cur.seed; reactT = R() < 0.4 ? rnd(1.5, 4) : 0; }
    if (reactT > 0) {
      reactT -= dt; if (reactT <= 0 && cur && !c.dead) { const n = cur.ev.n, t = cur.ev.tone; quip(c, t < 0 ? [n + '? Seriously?', 'Who ordered the ' + n + '?', 'Nope nope nope.', 'Everybody run!', 'This is fine.'] : t > 0 ? ['Finally, something nice.', n + '! Yes!', 'I love this city again.'] : ['What is even happening?', n + ', okay then.', 'This city is so weird.'], 20); }
    }
    chatter -= dt; if (chatter <= 0) { chatter = rnd(45, 110); if (!c.dead && !c.bot.foe) quip(c, ['Anyone want to team up?', 'I found a good roof. Not telling where.', 'Why is every car honking at me?', 'Who has rockets?', 'Dance party at my place. My place is the road.', 'I miss the old skyline.', 'Nice day for a disaster.'], 60); }
  };

  // ---------- reading ----------
  // the same word, give or take one typo
  function near1(a, b) {
    if (a === b) return true; if (b.length < 5 || a[0] !== b[0] || Math.abs(a.length - b.length) > 1) return false;
    const m = Math.min(a.length, b.length); let i = 0, j = 0; while (i < m && a[i] === b[i]) i++; while (j < m - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
    return Math.max(a.length, b.length) - i - j <= 1 || (a.length === b.length && a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  }
  const SHORT = { u: 'you', ya: 'you', ur: 'your', r: 'are', y: 'why', plz: 'please', pls: 'please', wanna: 'want to', gonna: 'going to', gimme: 'give me', lets: 'let us', "let's": 'let us', dont: 'do not', "don't": 'do not', im: 'i am', "i'm": 'i am', wat: 'what', wut: 'what', wassup: 'what is up', sup: 'what is up', whats: 'what is', "what's": 'what is', wheres: 'where is', "where's": 'where is', whos: 'who is', "who's": 'who is', hows: 'how is', "how's": 'how is', thx: 'thanks', ty: 'thanks', tysm: 'thanks', cya: 'bye', k: 'ok', okay: 'ok', yeah: 'yes', yep: 'yes', yup: 'yes', yea: 'yes', ye: 'yes', sure: 'yes', nope: 'no', nah: 'no', hii: 'hi', hiya: 'hi', heyy: 'hey', kil: 'kill', place: 'place', black: 'black', right: 'right', atack: 'attack', attak: 'attack', folow: 'follow', danse: 'dance', tem: 'team' };
  const WORDS = ['follow', 'attack', 'dance', 'truce', 'peace', 'friend', 'fight', 'drive', 'please', 'sorry', 'thanks', 'hello', 'weapon', 'medkit', 'building', 'zombies', 'backflip', 'everyone', 'protect', 'surrender', 'destroy'];
  const tidy = s => s.toLowerCase().replace(/[^a-z0-9' ?!]/g, ' ').replace(/(.)\1{2,}/g, '$1').replace(/([?!])/g, ' $1 ').trim().split(/\s+/).map(w => SHORT[w] || WORDS.find(x => near1(w, x)) || w).join(' ');
  const isName = (w, c) => near1(w, nameOf(c).toLowerCase()) || (w.length > 2 && nameOf(c).toLowerCase().split(/\s+/).includes(w));
  const findPerson = (text, not) => { const l = C.list.filter(o => person(o) && o !== not && !o.removed); for (const w of text.split(' ')) { const o = l.find(o => isName(w, o)); if (o) return o; } return null; };
  const VERB = '(?:attack|kill|get|fight|shoot|destroy|beat|hunt|punch|kick|wreck|hit|slap|push|smash)', isVerb = new RegExp('^' + VERB + '$');
  const ALL = /\b(bots|everyone|everybody|all of you|you all|yall|guys|both of you)\b/;
  const DANCES = ['Dance', 'Disco', 'Robot', 'Chicken', 'Floss', 'Breakdance', 'Moonwalk'];
  const SYN = { flip: 'Backflip', sleep: 'Nap', kiss: 'Blow a kiss', angry: 'Rage', scream: 'Rage', guitar: 'Air guitar', pushups: 'Push-ups', pushup: 'Push-ups', 'push ups': 'Push-ups', applaud: 'Clap', 'sit down': 'Sit' };

  // turn a sentence into one thing to do. team: an order my own team should take first
  function understand(t) {
    const has = r => r.test(t), K = (k, o) => ({ k, t, ...o }), T = (k, o) => ({ k, t, team: 1, ...o });
    if (has(/\b(peace|truce|surrender|mercy|chill|calm down|friendly|do not (attack|shoot|hurt|kill|hit|fight)|stop (attack|fight|shoot|hit|kill|hurt|punch|kick)\w*|leave me alone|spare me)\b/)) return K('peace');
    if (has(/\b(leave (the |my )?team|quit (the |my )?team|disband|unteam|no more team|stop following|do not follow|go away|get lost)\b/)) return T('leave');
    if (has(/\b(sorry|my bad|apolog\w+|forgive)\b/)) return K('sorry');
    if (has(/\b(give|drop|share|need|throw|hand|spare|lend)\b.*\b(gun|weapon|item|medkit|med|health|heal|loot|something|rocket|ammo|stuff)s?\b/) || has(/\b(heal|patch) (me|us)\b/)) return T('give', { what: has(/\b(med\w*|health|heal|patch)\b/) ? 'med' : has(/\b(item|something|loot|stuff)\b/) ? 'any' : 'gun' });
    if (has(/\b(fight|attack|kill) (each other|yourselves|one another)\b/)) return K('brawl');
    if (has(/\b(fight me|1 ?v ?1|one v one|come at me|duel|square up|let us fight|attack me|kill me|shoot me|hit me|try me)\b/) || has(/\bfight( !)*$/)) return K('duel');
    const m = t.match(new RegExp('\\b' + VERB + '\\b((?: [a-z0-9\']+)*)'));
    if (m && !has(/^(how|what|why|where|who)\b/) && !has(/\bget (in|out|on|off|over|a|me|some|up)\b/) && !has(/\bpush ?ups?\b/)) return T('attack', { on: m[1].trim() });
    if (has(/\b(blow|tear|bring) .*\b(up|down)\b|\b(demolish|break|boom|explode)\b/)) return T('smash');
    for (const [r, a] of [[/\bhi(gh)? ?five\b/, 'highfive'], [/\bhug\b/, 'hug'], [/\b(handshake|shake (my )?hands?)\b/, 'shake'], [/\bfist ?bump\b/, 'fist'], [/\brevive\b/, 'revive']]) if (has(r)) return K('act', { a });
    if (has(/\b(who|which)\b.*\b(team|with you)\b/)) return K('whose');
    if (has(/\b(team|ally|allies|squad|friends?|join (me|us)|partners?|together|on my side|recruit)\b/)) return K('team');
    if (has(/\b(where (are|is)|your location)\b/)) return K('where');
    if (has(/\b(follow|come|with me|over here|stick with|to me)\b/)) return T('follow', { come: !has(/\b(follow|stick|with me)\b/) });
    if (has(/\b(help|protect|guard|cover|save|defend) (me|us)\b/)) return T('guard');
    if (has(/\b(stay|wait|hold (on|position|still)|stop moving|stand still|do not move)\b/)) return T('stay');
    if (has(/\b(drive|get in)\b/) && !has(/\?/)) return T('drive');
    if (has(/\b(loot|find (a |some )?(gun|weapon|item)s?)\b/)) return T('loot');
    if (has(/\bjump\b/)) return T('jump');
    if (has(/\b(dance|party|boogie|groove)\b/)) return T('emote', { i: 'dance' });
    for (const k in SYN) if (has(new RegExp('\\b' + k + '\\b'))) return T('emote', { i: SYN[k] });
    for (const [n] of C.EMOTES) if (has(new RegExp('^(please )?(\\w+ )?(do (a |an |the )?)?' + n.toLowerCase().replace('-', ' ?') + '( please| for me| now)?( !)*$'))) return T('emote', { i: n });
    if (has(/^(\w+ )?stop( it| that| now)?( !)*$/)) return T('stop');
    if (has(/\b(real|human|bots?|ai|person|computer|npc|alive)\b/) && has(/\byou\b/)) return K('real');
    if (has(/\b(who are you|your name|what are you( \?)*$)/)) return K('name');
    if (has(/\b(commands?|what can you do|how do i|what (should|can) i say|help)\b/)) return K('help');
    if (has(/\b(what are you doing|what is up|up to)\b/)) return K('doing');
    if (has(/\b(how are you|how is it going|you (ok|good)|how do you feel|your (health|hp))\b/)) return K('how');
    if (has(/\b(what|which) (gun|weapon|item)|got (a|any) (gun|weapon)/)) return K('bag');
    if (has(/\b(happening|going on|disaster|chaos|event|next)\b/)) return K('chaos');
    if (has(/\b(joke|funny)\b/)) return K('joke'); if (has(/\b(thanks|thank you|appreciate)\b/)) return K('thanks');
    if (has(/\b(noob|suck|trash|loser|stupid|dumb|idiot|ugly|bad|worst|hate|shut up|clown|weak|useless)\b/)) return K('insult');
    if (has(/\b(nice|good (job|shot|one|bot|work)|love|cool|awesome|great|best|amazing|well played|wp|smart|cute)\b/)) return K('praise');
    if (has(/\b(bye|goodbye|see you|gtg|good night|gn)\b/)) return K('bye'); if (has(/\bgg\b/)) return K('gg');
    if (has(/\b(hi|hey|hello|yo|howdy|good (morning|evening)|greetings)\b/)) return K('hi');
    if (has(/\b(lol|lmao|haha\w*|rofl|xd)\b/)) return K('lol');
    if (has(/^(\w+ )?(yes|ok|of course|deal|fine|why not|let us go|absolutely)\b/)) return K('yes'); if (has(/^(\w+ )?(no|never|not now)\b/)) return K('no');
    return K('chat');
  }
  B.understand = s => understand(tidy(s)); // for testing

  // someone said something: work out which bots it is for, then let each of them answer
  B.hear = function (from, text) {
    if (!from || !G.net.isAuthority() || !B.list.length) return; const now = G.time; if (from.chatT > now && from.chatT < now + 1) return; from.chatT = now + 0.35;
    const t = tidy(String(text)); if (!t) return; const words = t.split(' '), q = understand(t), all = B.list.slice().sort((a, b) => a.pos.distanceTo(from.pos) - b.pos.distanceTo(from.pos));
    let who = all.filter(c => words.some(w => isName(w, c)));
    const v = q.k === 'attack' ? words.findIndex(w => isVerb.test(w)) : -1; if (v >= 0) who = who.filter(c => words.findIndex(w => isName(w, c)) < v); // "Luna attack Rex" is for Luna
    const free = all.filter(c => v < 0 || !q.on.split(' ').some(w => isName(w, c))), team = free.filter(c => c.bot.leader === from.id);
    const talking = free.find(c => (c.bot.talk.get(from.id) || 0) > now), asked = all.find(c => c.bot.ask && c.bot.ask.id === from.id && c.bot.ask.t > now), small = /^(yes|no|lol|chat)$/.test(q.k);
    if (!who.length) {
      if (ALL.test(t.replace(/(attack|kill|fight|shoot|get) (everyone|everybody|all)/, ''))) who = all;
      else if (asked && (q.k === 'yes' || q.k === 'no')) who = [asked];
      else if (q.team && team.length) who = team;
      else if (talking) who = [talking];
      else if (!small || /\?/.test(t)) who = [team[0] || free[0]];
      else if (q.k === 'chat' && B.humans().length === 1) who = free.slice(0, 1); // you are alone with them, so it must be for a bot
    }
    who = who.filter(Boolean); who.forEach((c, n) => { c.bot.talk.set(from.id, now + 40); obey(c, from, q, n, who.length); });
  };

  function heading(a, b) { const d = Math.round(flat(a.pos, b.pos)); return d < 8 ? 'right next to you' : d + ' metres ' + ['north', 'north east', 'east', 'south east', 'south', 'south west', 'west', 'north west'][Math.round(wrap(Math.atan2(b.pos.x - a.pos.x, a.pos.z - b.pos.z)) / 0.7854 + 8) % 8] + ' of you'; }
  function joinAsk(c, o) { // will this bot team up with that person? Asking again helps
    const b = c.bot, L = byId(b.leader); if (L === o) return pick(['We are already a team.', 'Still with you.']); b.begged = (b.begged || 0) + 1;
    if (L && !gone(L) && rel(c, o) < 4 && b.begged < 3) return 'I am already with ' + nameOf(L) + '. Ask again and I might switch.';
    if (rel(c, o) + b.p.soc * 2 - b.p.ag * 1.6 + b.begged * 1.1 - 0.9 + R() * 0.8 > 0) { b.begged = 0; for (const x of B.list) if (x.bot.leader === c.id) join(x, o); join(c, o); return pick(['Deal. I am with you, @.', 'Team up? Yes! Lead the way.', 'Okay @, I have your back.', 'Finally, a team.']); }
    return rel(c, o) < -2 ? pick(['After what you did to me? No.', 'You hurt me. Say sorry first.']) : pick(['I work alone. Convince me.', 'Hmm, not sure about you. Ask nicely.']);
  }
  function rockets(c) { if (c.inv.some(s => blast(ITEM(s).b))) return; if (c.inv.length > 5) c.inv.pop(); G.items.give(c, G.items.byName('Rocket Launcher')); }
  // n: this bot's place among the ones that were asked, so they do not all talk at once
  function obey(c, o, q, n) {
    const b = c.bot, me = nameOf(o), friend = mates(c, o), A = (...l) => { if (n < 3) say(c, pick(l).replace('@', me), 0.3 + n * 0.8); }, grumpy = !friend && rel(c, o) < -2.5;
    const plan = p => { b.foe = b.order = null; b.plan = { told: 1, ...p }; };
    if (/please/.test(q.t)) like(c, o, 0.4);
    if (b.ask && b.ask.id === o.id && (q.k === 'yes' || q.k === 'no' || q.k === 'team')) { b.ask = null; if (q.k === 'no') return A('No worries.', 'Your loss.'); join(c, o); return A('Nice! I am following you.', 'Great. Let us cause some trouble.'); }
    switch (q.k) {
      case 'peace': if (b.foe === o) b.foe = null; if (friend) return A('We are good, @.'); b.truce.set(o.id, G.time + 150); b.rel.set(o.id, Math.max(rel(c, o), 0)); return A('Okay, truce.', 'Fine. Peace, @.', 'Alright, I will leave you alone.');
      case 'sorry': b.rel.set(o.id, Math.max(0, rel(c, o) + 2.5)); b.oops = 0; b.truce.set(o.id, G.time + 60); if (b.foe === o) b.foe = null; return A('Apology accepted.', 'It is okay, @.', 'Fine, we are even.');
      case 'team': return A(joinAsk(c, o));
      case 'guard': {
        if (!friend) { const r = joinAsk(c, o); if (!mates(c, o)) return A(r); } b.order = null;
        const z = C.nearest(o.pos, 35, x => x !== c && x !== o && !x.dead && (x.team === 'enemy' || (x.kind === 'bot' && x.bot.foe === o))); if (z) setFoe(c, z, 20); return A('On my way, @!', 'I have got you.', 'Coming to help!');
      }
      case 'leave': if (!friend) return A('We were never a team.'); leave(c); return A('Okay. Good luck, @.', 'Fine, going solo.');
      case 'follow': {
        if (grumpy) return A('Why would I follow you?'); b.foe = b.plan = b.order = null; if (c.car) b.driveT = 0;
        if (q.come && !friend) { b.order = 'come'; b.to = o.id; return A('Coming.', 'On my way.'); } return A(friend ? pick(['Right behind you.', 'Following.']) : joinAsk(c, o));
      }
      case 'stay': if (grumpy) return A('You do not tell me what to do.'); b.foe = b.plan = null; b.order = 'stay'; return A('Staying here.', 'Okay, waiting.');
      case 'stop': b.foe = b.plan = b.order = null; c.emote = -1; if (!friend) b.truce.set(o.id, G.time + 60); return A('Okay, okay.', 'Stopped.');
      case 'duel': if (friend) leave(c); b.truce.delete(o.id); b.order = null; setFoe(c, o, 40); return A('You asked for it, @!', 'Alright @, let us go!', 'Fight!');
      case 'brawl': { const v = pick(B.list.filter(x => x !== c && !x.dead)); if (!v) return; leave(c); if (leaderOf(v) === c.id) leave(v); setFoe(c, v, 35); return A('Sorry ' + v.name + ', nothing personal.', v.name + ', you are mine!'); }
      case 'attack': {
        if (grumpy) return A('Do it yourself, @.'); if (/\b(building|buildings|city|wall|house|tower)\b/.test(q.on)) return obey(c, o, { ...q, k: 'smash' }, n);
        if (/\b(everyone|everybody|all|people|players|bots)\b/.test(q.on) && !/zomb/.test(q.on)) { b.foe = b.plan = null; b.order = 'fight'; return A('Everyone? My favourite.', 'On it. Nobody is safe.'); }
        const mob = /zomb|robot|monster|enem/.test(q.on), hurt = owner(o.lastSrc), v = mob ? C.nearest(c.pos, 90, x => x.team === 'enemy' && !x.dead) : findPerson(q.on, c) || (/^(him|her|them|it|)$/.test(q.on) && person(hurt) && hurt !== c ? hurt : null);
        if (!v) return A(mob ? 'I do not see any right now.' : q.on ? 'I do not see ' + q.on.split(' ').slice(0, 2).join(' ') + ' here.' : 'Attack who?');
        if (v === o) return obey(c, o, { ...q, k: 'duel' }, n); if (mates(c, v) && b.leader !== o.id) return A(nameOf(v) + ' is my friend. No.');
        if (leaderOf(v) === c.id) leave(v); if (leaderOf(v) && leaderOf(v) === b.leader) leave(v); b.order = null; b.truce.delete(v.id); setFoe(c, v, 40);
        return person(v) ? A('Going after ' + nameOf(v) + '.', nameOf(v) + ' is going down.') : A('On it.', 'Hunting.');
      }
      case 'smash': if (grumpy) return A('Do it yourself, @.'); rockets(c); plan({ k: 'smash', t: 12 }); return A('Stand back.', 'Goodbye, building.', 'Boom time.');
      case 'give': if (grumpy) return A('Give you something? After that?'); plan({ k: 'act', to: o.id, give: q.what, t: 20 }); return A('Sure, coming to you.', 'One delivery, on the way.');
      case 'act': if (grumpy) return A('No touching.'); plan({ k: 'act', to: o.id, a: q.a, t: 15 }); like(c, o, 0.6); return A('Come here!', 'Yes! On my way.');
      case 'drive': { const car = parked(c, 90); if (!car) return A('I do not see a free car.'); plan({ k: 'car', car, t: 20 }); return A('Beep beep.', 'I call the driver seat.'); }
      case 'loot': { const pk = G.world.nearestPickup(c.pos, 60); if (!pk) return A('Nothing around here.'); plan({ k: 'loot', pk, t: 14 }); return A('Going shopping.', 'Looking for loot.'); }
      case 'jump': if (c.onGround && !c.rag && !c.dead) { c.vel.y = 9; c.onGround = false; } return A('Wheee!', 'Like this?');
      case 'emote': { if (c.car) b.driveT = 0; const mine = C.dancing(o) && C.EMOTES[o.emote]; plan({ k: 'emote', i: q.i === 'dance' ? (mine ? mine[0] : pick(DANCES)) : q.i, t: q.i === 'dance' ? 14 : 5 }); if (!n) A('Watch this.', 'Easy.', 'Like this?'); return; }
      case 'where': return A('I am ' + heading(o, c) + '.');
      case 'whose': { const L = byId(b.leader); return A(L ? 'I am with ' + nameOf(L) + '.' : 'Nobody yet. Want to team up?'); }
      case 'real': return A('I am a bot. The tag above my head says so.', 'Bot, and proud of it.');
      case 'name': return A('I am ' + c.name + ', one of the bots here.');
      case 'help': { const x = pick(B.list.filter(x => x !== c)); return A('Try: team up, follow me, stay, attack ' + (x ? x.name : 'the zombies') + ', give me a gun, dance, hug, drive, or smash a building.'); }
      case 'doing': { const f = b.foe, L = byId(b.leader); return A(f ? 'Fighting ' + (person(f) ? nameOf(f) : 'a ' + (f.type || 'monster')) + ', kind of busy!' : c.car ? 'Driving around.' : b.order === 'stay' ? 'Standing here, like you said.' : L ? 'Sticking with ' + nameOf(L) + '.' : b.plan && b.plan.k === 'loot' ? 'Looking for loot.' : 'Just walking around. You?'); }
      case 'how': return A((c.hp > c.maxHp * 0.7 ? 'Feeling great, ' : c.hp > c.maxHp * 0.3 ? 'A bit beaten up, ' : 'Barely alive, ') + Math.round(c.hp) + ' health.');
      case 'bag': return A('I have got ' + c.inv.map(s => ITEM(s).name).slice(0, 3).join(', ') + '.');
      case 'chaos': { const a = G.chaos.active.map(e => e.ev.n); return A((a.length ? 'Right now: ' + a.slice(-3).join(', ') + '. ' : 'Nothing yet. ') + 'Next one in ' + Math.max(1, Math.ceil(G.chaos.timer)) + ' seconds.'); }
      case 'joke': return A('Why did the zombie cross the road? Gravity. It was falling.', 'I told a building a joke. It brought the house down.', 'My aim is the joke.');
      case 'thanks': like(c, o, 0.5); return A('Any time, @.', 'No problem.');
      case 'insult': like(c, o, -1.2); if (!friend && R() < b.p.ag * 0.7) { b.truce.delete(o.id); setFoe(c, o, 18); return A('Say that to my face, @!', 'Okay, now you have done it.'); } return A('Wow. Rude.', 'I am telling the other bots.');
      case 'praise': like(c, o, 0.9); return A('Thanks, @!', 'You are not bad yourself.', 'I know.');
      case 'bye': return A('See you, @!', 'Bye!'); case 'gg': return A('gg', 'gg, @.'); case 'hi': return A('Hey @!', 'Hi @. Want to team up?', 'Yo @.');
      case 'lol': return A('Haha.', 'Right?'); case 'yes': return A('Good.', 'Nice.'); case 'no': return A('Okay then.', 'Fair enough.');
    }
    if (!n) { if (/\?/.test(q.t)) A('Good question. No idea.', 'I am a simple bot. Say help to see what I understand.'); else A('I did not get that. Say help and I will tell you what I know.', 'Hm, not sure what you mean.'); }
  }
})(window.G);
