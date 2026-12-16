'use strict';
// What the IU checks may ask the running game. Every answer comes from the game itself.
(function (G) {
  const playing = () => G.game.state === 'play' && !!G.player, wait = ms => new Promise(r => setTimeout(r, ms));
  globalThis.IUArenaTest = {
    state: () => playing() ? (G.player.dead ? 'wrecked' : G.player.car ? 'driving' : 'city') : G.game.starting ? 'joining' : 'menu',
    // writes what I carry, wear and own right now, the same way the game does it by itself
    async save() { for (let i = 0; i < 100 && G.game.starting; i++) await wait(50); if (playing()) G.save.write(); G.game.saveSeen(true); return G.arena.rev; },
    // the checkpoint the game goes on from after a restart
    progress() {
      const d = G.save.read(); if (!d) return 'new'; const h = d.home, n = a => (a || []).map(q => q.join('.')).join(',');
      return ['v' + d.v, 'bag ' + n(d.inv), 'worn ' + n(d.worn), 'money ' + d.cash, 'score ' + d.score, 'house ' + (h ? Object.keys(h.up).sort().filter(k => h.up[k]).map(k => k + h.up[k]).join('') + ' chests ' + h.box.map(n).join('/') : 'none')].join('; ');
    },
    join() { if (G.game.state === 'menu' && !G.game.starting) document.getElementById('bplay').click(); else G.net.link.join(); return true; },
    // a wave for everybody, like pressing Emotes and Wave
    send() { if (!playing()) return false; const p = G.player; p.emote = -1; G.game.emote(0); const n = G.arena.room.sent; G.net.link.state(); return G.arena.room.sent > n; },
    received: () => G.arena.room.got
  };
})(window.G);
