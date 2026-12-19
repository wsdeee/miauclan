"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const memory = require("../games/muistipeli.js");
const seededRandom = require("./seeded-random.js");

test("Muistipeli exposes 4x4 cards with exactly eight pairs", function () {
  const game = memory.create({ pairs: 8, random: seededRandom(31) });
  assert.equal(game.cards.length, 16);
  assert.equal(game.columns, 4);
  for (let pair = 0; pair < 8; pair += 1) {
    assert.equal(game.cards.filter(function (card) { return card.pair === pair; }).length, 2);
  }
});

test("Muistipeli limits mismatches to two visible cards until they are hidden", function () {
  const game = memory.create({ random: seededRandom(10) });
  const firstPair = game.cards[0].pair;
  const secondIndex = game.cards.findIndex(function (card, index) {
    return index > 0 && card.pair !== firstPair;
  });
  assert.equal(memory.flip(game, 0), "revealed");
  assert.equal(memory.flip(game, secondIndex), "mismatch");
  assert.equal(memory.flip(game, 5), "ignored");
  assert.equal(game.pendingMismatch.length, 2);
  assert.equal(memory.hideMismatch(game), true);
  assert.equal(game.cards[0].faceUp, false);
  assert.equal(game.cards[secondIndex].faceUp, false);
  assert.equal(memory.hideMismatch(game), false);
});

test("Muistipeli counts moves and completes 1,000 seeded decks", function () {
  for (let seed = 0; seed < 1000; seed += 1) {
    const game = memory.create({ pairs: 8, random: seededRandom(seed + 1) });
    for (let pair = 0; pair < 8; pair += 1) {
      const indices = [];
      game.cards.forEach(function (card, index) {
        if (card.pair === pair) indices.push(index);
      });
      assert.equal(memory.flip(game, indices[0]), "revealed");
      assert.equal(memory.flip(game, indices[1]), "matched");
    }
    assert.equal(game.status, "won");
    assert.equal(game.matchedPairs, 8);
    assert.equal(game.moves, 8);
  }
});
