"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const breakout = require("../games/kimpoilu.js");
const seededRandom = require("./seeded-random.js");

test("Kimpoilu starts with five brick rows, a paddle, and three lives", function () {
  const game = breakout.create({ random: seededRandom(4) });
  assert.equal(game.bricks.length, 50);
  assert.equal(game.bricks.filter(function (brick) { return brick.row === 0; }).length, 10);
  assert.equal(game.lives, 3);
  assert.ok(game.paddle.width > 0);
});

test("Kimpoilu clamps paddle motion and bounces at the impact angle", function () {
  const game = breakout.create({ random: seededRandom(5) });
  breakout.movePaddle(game, -100);
  assert.equal(game.paddle.x, 0);
  breakout.movePaddle(game, game.width + 100);
  assert.equal(game.paddle.x, game.width - game.paddle.width);

  breakout.movePaddle(game, game.width / 2);
  game.ball.x = game.paddle.x + game.paddle.width * 0.75;
  game.ball.y = game.paddle.y - game.ball.radius - 1;
  game.ball.vx = 0;
  game.ball.vy = 900;
  breakout.step(game, 0.02);
  assert.ok(game.ball.vy < 0);
  assert.ok(game.ball.vx > 0);
});

test("Kimpoilu sweeps fast balls through brick space without tunneling", function () {
  const game = breakout.create({ random: seededRandom(6) });
  const target = game.bricks.find(function (brick) { return brick.row === 3 && brick.column === 4; });
  game.ball.x = target.x + target.width / 2;
  game.ball.y = target.y + target.height + 2;
  game.ball.vx = 0;
  game.ball.vy = -6000;
  breakout.step(game, 0.05);
  assert.equal(target.alive, false);
  assert.ok(game.score >= 10);
});

test("Kimpoilu accelerates each cleared level and ends after three lost balls", function () {
  const game = breakout.create({ random: seededRandom(1) });
  game.bricks.forEach(function (brick) { brick.alive = false; });
  const last = game.bricks[0];
  last.alive = true;
  game.ball.x = last.x + last.width / 2;
  game.ball.y = last.y + last.height + game.ball.radius + 1;
  game.ball.vx = 0;
  game.ball.vy = -500;
  breakout.step(game, 0.04);
  assert.equal(game.level, 2);
  assert.ok(game.levelSpeed > 1);
  assert.equal(game.bricks.filter(function (brick) { return brick.alive; }).length, 50);

  for (let life = 0; life < 3; life += 1) {
    game.ball.x = game.width / 2;
    game.ball.y = game.height + game.ball.radius + 2;
    game.ball.vx = 0;
    game.ball.vy = 100;
    breakout.step(game, 0.02);
  }
  assert.equal(game.lives, 0);
  assert.equal(game.status, "lost");
});

test("Kimpoilu stays finite through 10,000 seeded steps at increasing speeds", function () {
  const multipliers = [0.5, 1, 2, 4];
  let totalSteps = 0;
  multipliers.forEach(function (multiplier, mode) {
    const random = seededRandom(mode + 42);
    const game = breakout.create({ random: random });
    game.ball.vx *= multiplier;
    game.ball.vy *= multiplier;
    for (let step = 0; step < 2500; step += 1) {
      breakout.movePaddle(game, random() * game.width);
      breakout.step(game, [1 / 120, 1 / 60, 1 / 30][step % 3]);
      if (game.status === "lost") {
        game.status = "playing";
        game.lives = 3;
        game.bricks.forEach(function (brick) { brick.alive = true; });
        game.ball.x = game.width / 2;
        game.ball.y = game.height - 70;
        game.ball.vx = multiplier * 110;
        game.ball.vy = -multiplier * 250;
      }
      assert.ok(Number.isFinite(game.ball.x));
      assert.ok(Number.isFinite(game.ball.y));
      assert.ok(Number.isFinite(game.ball.vx));
      assert.ok(Number.isFinite(game.ball.vy));
      assert.ok(game.paddle.x >= 0 && game.paddle.x <= game.width - game.paddle.width);
      totalSteps += 1;
    }
  });
  assert.equal(totalSteps, 10000);
});
