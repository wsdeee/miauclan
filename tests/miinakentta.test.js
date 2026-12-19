"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const mines = require("../games/miinakentta.js");
const seededRandom = require("./seeded-random.js");

test("Miinakenttä presets use the requested board sizes and mine counts", function () {
  assert.deepEqual(mines.difficulties.easy, { rows: 9, columns: 9, mines: 10, label: "Helppo" });
  assert.deepEqual(mines.difficulties.medium, { rows: 16, columns: 16, mines: 40, label: "Keskitaso" });
  assert.deepEqual(mines.difficulties.hard, { rows: 16, columns: 30, mines: 99, label: "Vaikea" });
});

test("Miinakenttä first reveal is safe, adjacency counts are exact, and flood fill is bounded", function () {
  const empty = mines.create({ rows: 6, columns: 7, mines: 0, random: seededRandom(2) });
  const revealed = mines.reveal(empty, 2, 3);
  assert.equal(empty.status, "won");
  assert.equal(revealed.length, 42);
  assert.equal(empty.revealedCount, 42);

  const game = mines.create({ difficulty: "easy", random: seededRandom(11) });
  mines.reveal(game, 4, 4);
  assert.equal(game.cells[4 * game.columns + 4].mine, false);
  for (let index = 0; index < game.cells.length; index += 1) {
    if (game.cells[index].mine) continue;
    const expected = mines.neighbors(game, index).filter(function (neighbor) {
      return game.cells[neighbor].mine;
    }).length;
    assert.equal(game.cells[index].adjacent, expected);
  }
});

test("Miinakenttä flags block reveals and all safe cells can be cleared to win", function () {
  const game = mines.create({ rows: 4, columns: 4, mines: 2, random: seededRandom(18) });
  assert.equal(mines.toggleFlag(game, 0, 0), true);
  assert.deepEqual(mines.reveal(game, 0, 0), []);
  assert.equal(game.firstRevealPending, true);
  assert.equal(mines.toggleFlag(game, 0, 0), false);
  mines.reveal(game, 0, 1);
  assert.equal(game.cells[1].mine, false);
  for (let index = 0; index < game.cells.length && game.status === "playing"; index += 1) {
    if (!game.cells[index].mine) mines.reveal(game, Math.floor(index / game.columns), index % game.columns);
  }
  assert.equal(game.status, "won");
});

test("Miinakenttä safely generates 2,000 boards at each difficulty", function () {
  const names = ["easy", "medium", "hard"];
  for (let mode = 0; mode < names.length; mode += 1) {
    const difficulty = names[mode];
    for (let seed = 0; seed < 2000; seed += 1) {
      const game = mines.create({ difficulty: difficulty, random: seededRandom(seed + mode * 3000) });
      const row = seed % game.rows;
      const column = (seed * 7) % game.columns;
      mines.reveal(game, row, column);
      assert.equal(game.cells[row * game.columns + column].mine, false);
      assert.equal(game.cells.filter(function (cell) { return cell.mine; }).length, game.mineCount);
      for (let index = 0; index < game.cells.length; index += 1) {
        if (game.cells[index].mine) continue;
        const expected = mines.neighbors(game, index).filter(function (neighbor) {
          return game.cells[neighbor].mine;
        }).length;
        assert.equal(game.cells[index].adjacent, expected);
      }
    }
  }
});
