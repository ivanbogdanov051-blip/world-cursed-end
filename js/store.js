'use strict';
// Where settings and progress are kept on this device. The IU Arena version has its own file for this, js/arena/store.js.
window.G = window.G || {};
(function (G) {
  const L = () => window.localStorage; // asking for it can already fail, for example in private windows
  G.store = {
    get(k) { try { return L().getItem(k); } catch (e) { return null; } },
    set(k, v) { try { L().setItem(k, v); } catch (e) { } },
    del(k) { try { L().removeItem(k); } catch (e) { } }
  };
  // what is shown of names and chat; js/arena/words.js is stricter
  G.safe = { text: s => s, name: s => s };
})(window.G);
