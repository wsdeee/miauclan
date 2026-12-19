"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const snake = require("../games/mato.js");
const seededRandom = require("./seeded-random.js");

test("Mato uses a 20x20 board and places food outside the snake", function () {
  const game = snake.create({ random: seededRandom(12) });
  assert.equal(game.size, 20);
  assert.equal(game.snake.length, 3);
  assert.equal(game.food.x < 20 && game.food.y < 20, true);
  assert.equal(game.snake.some(function (part) {
    return part.x === game.food.x && part.y === game.food.y;
  }), false);
});

test("Mato queues at most two turns and rejects a 180-degree reversal", function () {
  const game = snake.create({ random: seededRandom(7) });
  assert.equal(snake.queueDirection(game, "left"), false);
  assert.equal(snake.queueDirection(game, "up"), true);
  assert.equal(snake.queueDirection(game, "left"), true);
  assert.equal(snake.queueDirection(game, "down"), false);
  snake.step(game);
  assert.equal(game.direction, "up");
  snake.step(game);
  assert.equal(game.direction, "left");
});

test("Mato grows on food, increases speed, and permits moving into the departing tail", function () {
  const game = snake.create({ random: seededRandom(22) });
  const initialLength = game.snake.length;
  for (let index = 0; index < 4; index += 1) {
    game.food = { x: game.snake[0].x + 1, y: game.snake[0].y };
    snake.step(game);
  }
  assert.equal(game.snake.length, initialLength + 4);
  assert.equal(game.score, 4);
  assert.equal(game.speed, 140);

  const tailMove = snake.create({ random: seededRandom(4) });
  tailMove.snake = [{ x: 2, y: 2 }, { x: 2, y: 3 }, { x: 1, y: 3 }, { x: 1, y: 2 }];
  tailMove.direction = "left";
  tailMove.food = { x: 10, y: 10 };
  snake.step(tailMove);
  assert.equal(tailMove.status, "playing");
});

test("Mato detects wall and self collisions and wins on a full board", function () {
  const wall = snake.create({ random: seededRandom(2) });
  wall.snake = [{ x: 19, y: 4 }, { x: 18, y: 4 }, { x: 17, y: 4 }];
  wall.direction = "right";
  snake.step(wall);
  assert.equal(wall.status, "lost");
  assert.equal(wall.reason, "wall");

  const self = snake.create({ random: seededRandom(3) });
  self.snake = [
    { x: 2, y: 2 },
    { x: 2, y: 3 },
    { x: 1, y: 3 },
    { x: 1, y: 2 },
    { x: 0, y: 2 }
  ];
  self.direction = "left";
  snake.step(self);
  assert.equal(self.status, "lost");
  assert.equal(self.reason, "self");

  const full = snake.create({ random: seededRandom(9) });
  const occupied = [];
  for (let y = 0; y < full.size; y += 1) {
    for (let x = 0; x < full.size; x += 1) {
      if (x !== 0 || y !== 10) occupied.push({ x: x, y: y });
    }
  }
  full.snake = [{ x: 1, y: 10 }].concat(occupied.filter(function (part) {
    return part.x !== 1 || part.y !== 10;
  }));
  full.direction = "left";
  full.food = { x: 0, y: 10 };
  snake.step(full);
  assert.equal(full.status, "won");
  assert.equal(full.reason, "board-full");
  assert.equal(full.snake.length, 400);
});

test("Mato survives 1,000 seeded games without placing food under the snake", function () {
  for (let seed = 0; seed < 1000; seed += 1) {
    const random = seededRandom(seed + 100);
    const game = snake.create({ random: random });
    for (let step = 0; step < 300 && game.status === "playing"; step += 1) {
      if (step % 3 === 0) {
        const choices = ["up", "right", "down", "left"];
        snake.queueDirection(game, choices[Math.floor(random() * choices.length)]);
      }
      snake.step(game);
      if (game.food) {
        assert.equal(game.snake.some(function (part) {
          return part.x === game.food.x && part.y === game.food.y;
        }), false);
      }
    }
    assert.ok(["playing", "lost", "won"].includes(game.status));
  }
});
