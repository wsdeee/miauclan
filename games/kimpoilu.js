(function (root, factory) {
  "use strict";

  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.MiauGameEngines = root.MiauGameEngines || {};
  root.MiauGameEngines.kimpoilu = api;
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";

  const DEFAULT_WIDTH = 640;
  const DEFAULT_HEIGHT = 420;
  const BRICK_ROWS = 5;
  const BRICK_COLUMNS = 10;

  function randomValue(random) {
    return Math.max(0, Math.min(1, random()));
  }

  function makeBricks(state) {
    const gap = 5;
    const side = 18;
    const width = (state.width - side * 2 - gap * (BRICK_COLUMNS - 1)) / BRICK_COLUMNS;
    const height = 18;
    const top = 43;
    state.bricks = [];
    for (let row = 0; row < BRICK_ROWS; row += 1) {
      for (let column = 0; column < BRICK_COLUMNS; column += 1) {
        state.bricks.push({
          x: side + column * (width + gap),
          y: top + row * (height + gap),
          width: width,
          height: height,
          row: row,
          column: column,
          alive: true
        });
      }
    }
  }

  function resetBall(state) {
    state.ball.x = state.paddle.x + state.paddle.width / 2;
    state.ball.y = state.paddle.y - state.ball.radius - 1;
    const direction = randomValue(state.random) < 0.5 ? -1 : 1;
    const speed = state.baseSpeed * state.levelSpeed;
    state.ball.vx = direction * speed * 0.42;
    state.ball.vy = -speed * Math.sqrt(1 - 0.42 * 0.42);
  }

  function create(options) {
    const settings = options || {};
    const state = {
      width: settings.width || DEFAULT_WIDTH,
      height: settings.height || DEFAULT_HEIGHT,
      random: typeof settings.random === "function" ? settings.random : Math.random,
      score: 0,
      lives: 3,
      level: 1,
      levelSpeed: 1,
      baseSpeed: 300,
      status: "playing",
      paddle: { x: 0, y: 0, width: 96, height: 12, speed: 520 },
      ball: { x: 0, y: 0, vx: 0, vy: 0, radius: 7 },
      bricks: []
    };
    state.paddle.x = (state.width - state.paddle.width) / 2;
    state.paddle.y = state.height - 29;
    makeBricks(state);
    resetBall(state);
    return state;
  }

  function movePaddle(state, centerX) {
    state.paddle.x = Math.max(
      0,
      Math.min(state.width - state.paddle.width, centerX - state.paddle.width / 2)
    );
    return state.paddle.x;
  }

  function bounceFromPaddle(state) {
    const ball = state.ball;
    const offset = (ball.x - (state.paddle.x + state.paddle.width / 2)) / (state.paddle.width / 2);
    const angle = Math.max(-1.12, Math.min(1.12, offset * 1.12));
    const speed = Math.hypot(ball.vx, ball.vy);
    ball.vx = Math.sin(angle) * speed;
    ball.vy = -Math.cos(angle) * speed;
    ball.y = state.paddle.y - ball.radius - 0.01;
  }

  function hitBrick(state, brick, previousX, previousY) {
    const ball = state.ball;
    const nearX = Math.max(brick.x, Math.min(ball.x, brick.x + brick.width));
    const nearY = Math.max(brick.y, Math.min(ball.y, brick.y + brick.height));
    const dx = ball.x - nearX;
    const dy = ball.y - nearY;
    if (dx * dx + dy * dy > ball.radius * ball.radius) return false;

    const enteredFromSide = previousX + ball.radius <= brick.x
      || previousX - ball.radius >= brick.x + brick.width;
    const enteredFromTop = previousY + ball.radius <= brick.y
      || previousY - ball.radius >= brick.y + brick.height;
    if (enteredFromSide && enteredFromTop) {
      ball.vx *= -1;
      ball.vy *= -1;
    } else if (enteredFromSide) {
      ball.vx *= -1;
    } else {
      ball.vy *= -1;
    }
    brick.alive = false;
    state.score += 10;
    return true;
  }

  function advanceLevel(state) {
    state.level += 1;
    state.levelSpeed *= 1.12;
    makeBricks(state);
    resetBall(state);
  }

  function step(state, elapsedSeconds) {
    if (state.status !== "playing" || !Number.isFinite(elapsedSeconds) || elapsedSeconds <= 0) return state;
    const elapsed = Math.min(elapsedSeconds, 0.25);
    const distance = Math.hypot(state.ball.vx, state.ball.vy) * elapsed;
    const steps = Math.max(1, Math.ceil(distance / (state.ball.radius * 0.45)));
    const delta = elapsed / steps;

    for (let stepIndex = 0; stepIndex < steps; stepIndex += 1) {
      const ball = state.ball;
      const previousX = ball.x;
      const previousY = ball.y;
      ball.x += ball.vx * delta;
      ball.y += ball.vy * delta;

      if (ball.x - ball.radius < 0) {
        ball.x = ball.radius;
        ball.vx = Math.abs(ball.vx);
      } else if (ball.x + ball.radius > state.width) {
        ball.x = state.width - ball.radius;
        ball.vx = -Math.abs(ball.vx);
      }
      if (ball.y - ball.radius < 0) {
        ball.y = ball.radius;
        ball.vy = Math.abs(ball.vy);
      }

      if (ball.vy > 0
        && previousY + ball.radius <= state.paddle.y
        && ball.y + ball.radius >= state.paddle.y
        && ball.x + ball.radius >= state.paddle.x
        && ball.x - ball.radius <= state.paddle.x + state.paddle.width) {
        bounceFromPaddle(state);
      }

      if (ball.y - ball.radius > state.height) {
        state.lives -= 1;
        if (state.lives <= 0) {
          state.status = "lost";
        } else {
          resetBall(state);
        }
        break;
      }

      const brick = state.bricks.find(function (item) {
        return item.alive && hitBrick(state, item, previousX, previousY);
      });
      if (brick && state.bricks.every(function (item) { return !item.alive; })) {
        advanceLevel(state);
        break;
      }
    }
    return state;
  }

  return Object.freeze({
    create: create,
    movePaddle: movePaddle,
    step: step
  });
});
