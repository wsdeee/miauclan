(function (root, factory) {
  "use strict";

  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.MiauGameEngines = root.MiauGameEngines || {};
  root.MiauGameEngines.mato = api;
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";

  const directions = {
    up: { x: 0, y: -1 },
    right: { x: 1, y: 0 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 }
  };
  const opposite = { up: "down", right: "left", down: "up", left: "right" };

  function randomIndex(random, length) {
    return Math.min(length - 1, Math.floor(Math.max(0, random()) * length));
  }

  function placeFood(state) {
    const occupied = new Set(state.snake.map(function (cell) {
      return cell.y * state.size + cell.x;
    }));
    const available = [];
    for (let index = 0; index < state.size * state.size; index += 1) {
      if (!occupied.has(index)) available.push(index);
    }
    if (available.length === 0) return null;
    const index = available[randomIndex(state.random, available.length)];
    return { x: index % state.size, y: Math.floor(index / state.size) };
  }

  function create(options) {
    const settings = options || {};
    const size = settings.size || 20;
    const middle = Math.floor(size / 2);
    const state = {
      size: size,
      snake: [
        { x: middle + 1, y: middle },
        { x: middle, y: middle },
        { x: middle - 1, y: middle }
      ],
      direction: "right",
      turnQueue: [],
      food: null,
      score: 0,
      speed: 150,
      status: "playing",
      reason: null,
      random: typeof settings.random === "function" ? settings.random : Math.random
    };
    state.food = placeFood(state);
    return state;
  }

  function queueDirection(state, nextDirection) {
    if (state.status !== "playing" || !directions[nextDirection] || state.turnQueue.length >= 2) return false;
    const plannedDirection = state.turnQueue.length
      ? state.turnQueue[state.turnQueue.length - 1]
      : state.direction;
    if (nextDirection === plannedDirection || opposite[plannedDirection] === nextDirection) return false;
    state.turnQueue.push(nextDirection);
    return true;
  }

  function step(state) {
    if (state.status !== "playing") return state;
    if (state.turnQueue.length) state.direction = state.turnQueue.shift();
    const delta = directions[state.direction];
    const head = state.snake[0];
    const next = { x: head.x + delta.x, y: head.y + delta.y };
    const grows = Boolean(state.food && next.x === state.food.x && next.y === state.food.y);

    if (next.x < 0 || next.y < 0 || next.x >= state.size || next.y >= state.size) {
      state.status = "lost";
      state.reason = "wall";
      return state;
    }

    const body = state.snake.slice(0, grows ? state.snake.length : state.snake.length - 1);
    if (body.some(function (cell) { return cell.x === next.x && cell.y === next.y; })) {
      state.status = "lost";
      state.reason = "self";
      return state;
    }

    state.snake.unshift(next);
    if (grows) {
      state.score += 1;
      state.speed = Math.max(55, 150 - Math.floor(state.score / 4) * 10);
      state.food = placeFood(state);
      if (!state.food) {
        state.status = "won";
        state.reason = "board-full";
      }
    } else {
      state.snake.pop();
    }
    return state;
  }

  return Object.freeze({ create: create, queueDirection: queueDirection, placeFood: placeFood, step: step });
});
