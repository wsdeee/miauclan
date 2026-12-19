(function (root, factory) {
  "use strict";

  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.MiauGameEngines = root.MiauGameEngines || {};
  root.MiauGameEngines.muistipeli = api;
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";

  function randomIndex(random, length) {
    return Math.min(length - 1, Math.floor(Math.max(0, random()) * length));
  }

  function create(options) {
    const settings = options || {};
    const pairs = settings.pairs || 8;
    if (pairs < 1 || pairs > 32) throw new RangeError("Muistipelin parimäärä ei kelpaa.");
    const random = typeof settings.random === "function" ? settings.random : Math.random;
    const cards = [];
    for (let pair = 0; pair < pairs; pair += 1) {
      cards.push({ pair: pair, faceUp: false, matched: false });
      cards.push({ pair: pair, faceUp: false, matched: false });
    }
    for (let index = cards.length - 1; index > 0; index -= 1) {
      const swap = randomIndex(random, index + 1);
      const current = cards[index];
      cards[index] = cards[swap];
      cards[swap] = current;
    }
    return {
      pairs: pairs,
      columns: pairs === 8 ? 4 : Math.ceil(Math.sqrt(pairs * 2)),
      cards: cards,
      selected: [],
      pendingMismatch: null,
      moves: 0,
      matchedPairs: 0,
      status: "playing"
    };
  }

  function flip(state, index) {
    if (state.status !== "playing" || !Number.isInteger(index) || index < 0 || index >= state.cards.length) {
      return "ignored";
    }
    const card = state.cards[index];
    if (card.faceUp || card.matched || state.pendingMismatch) return "ignored";
    card.faceUp = true;
    state.selected.push(index);
    if (state.selected.length === 1) return "revealed";

    state.moves += 1;
    const first = state.cards[state.selected[0]];
    if (first.pair === card.pair) {
      first.matched = true;
      card.matched = true;
      state.selected = [];
      state.matchedPairs += 1;
      if (state.matchedPairs === state.pairs) state.status = "won";
      return "matched";
    }
    state.pendingMismatch = state.selected.slice();
    return "mismatch";
  }

  function hideMismatch(state) {
    if (!state.pendingMismatch) return false;
    state.pendingMismatch.forEach(function (index) {
      state.cards[index].faceUp = false;
    });
    state.pendingMismatch = null;
    state.selected = [];
    return true;
  }

  return Object.freeze({ create: create, flip: flip, hideMismatch: hideMismatch });
});
