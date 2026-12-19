(function (root, factory) {
  "use strict";

  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.MiauGameEngines = root.MiauGameEngines || {};
  root.MiauGameEngines.miinakentta = api;
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";

  const difficulties = Object.freeze({
    easy: Object.freeze({ rows: 9, columns: 9, mines: 10, label: "Helppo" }),
    medium: Object.freeze({ rows: 16, columns: 16, mines: 40, label: "Keskitaso" }),
    hard: Object.freeze({ rows: 16, columns: 30, mines: 99, label: "Vaikea" })
  });

  function randomIndex(random, length) {
    return Math.min(length - 1, Math.floor(Math.max(0, random()) * length));
  }

  function create(options) {
    const settings = options || {};
    const preset = difficulties[settings.difficulty || "easy"];
    if (!preset && (!settings.rows || !settings.columns || settings.mines === undefined)) {
      throw new RangeError("Tuntematon miinakentän vaikeustaso.");
    }
    const rows = settings.rows || preset.rows;
    const columns = settings.columns || preset.columns;
    const mines = settings.mines === undefined ? preset.mines : settings.mines;
    if (rows < 1 || columns < 1 || mines < 0 || mines >= rows * columns) {
      throw new RangeError("Miinakentän koko tai miinojen määrä ei kelpaa.");
    }
    return {
      rows: rows,
      columns: columns,
      mineCount: mines,
      cells: Array.from({ length: rows * columns }, function () {
        return { mine: false, adjacent: 0, revealed: false, flagged: false };
      }),
      firstRevealPending: true,
      status: "ready",
      revealedCount: 0,
      flagsUsed: 0,
      random: typeof settings.random === "function" ? settings.random : Math.random
    };
  }

  function indexOf(state, row, column) {
    if (row < 0 || row >= state.rows || column < 0 || column >= state.columns) return -1;
    return row * state.columns + column;
  }

  function neighbors(state, index) {
    const row = Math.floor(index / state.columns);
    const column = index % state.columns;
    const result = [];
    for (let y = Math.max(0, row - 1); y <= Math.min(state.rows - 1, row + 1); y += 1) {
      for (let x = Math.max(0, column - 1); x <= Math.min(state.columns - 1, column + 1); x += 1) {
        const neighbor = indexOf(state, y, x);
        if (neighbor !== index) result.push(neighbor);
      }
    }
    return result;
  }

  function layMines(state, safeIndex) {
    const candidates = [];
    for (let index = 0; index < state.cells.length; index += 1) {
      if (index !== safeIndex) candidates.push(index);
    }
    for (let index = candidates.length - 1; index > 0; index -= 1) {
      const swap = randomIndex(state.random, index + 1);
      const current = candidates[index];
      candidates[index] = candidates[swap];
      candidates[swap] = current;
    }
    for (let index = 0; index < state.mineCount; index += 1) {
      state.cells[candidates[index]].mine = true;
    }
    state.cells.forEach(function (cell, index) {
      if (cell.mine) return;
      cell.adjacent = neighbors(state, index).reduce(function (count, neighbor) {
        return count + (state.cells[neighbor].mine ? 1 : 0);
      }, 0);
    });
  }

  function reveal(state, row, column) {
    const initialIndex = indexOf(state, row, column);
    if (initialIndex < 0 || state.status === "won" || state.status === "lost") return [];
    const initialCell = state.cells[initialIndex];
    if (initialCell.flagged || initialCell.revealed) return [];
    if (state.firstRevealPending) {
      layMines(state, initialIndex);
      state.firstRevealPending = false;
      state.status = "playing";
    }
    if (initialCell.mine) {
      state.status = "lost";
      state.cells.forEach(function (cell) {
        if (cell.mine) cell.revealed = true;
      });
      return [initialIndex];
    }

    const queue = [initialIndex];
    const queued = new Set(queue);
    const newlyRevealed = [];
    for (let cursor = 0; cursor < queue.length; cursor += 1) {
      const index = queue[cursor];
      const cell = state.cells[index];
      if (cell.revealed || cell.flagged || cell.mine) continue;
      cell.revealed = true;
      state.revealedCount += 1;
      newlyRevealed.push(index);
      if (cell.adjacent === 0) {
        neighbors(state, index).forEach(function (neighbor) {
          if (!queued.has(neighbor)) {
            queued.add(neighbor);
            queue.push(neighbor);
          }
        });
      }
    }
    if (state.revealedCount === state.cells.length - state.mineCount) state.status = "won";
    return newlyRevealed;
  }

  function toggleFlag(state, row, column) {
    const index = indexOf(state, row, column);
    if (index < 0 || state.status === "won" || state.status === "lost") return false;
    const cell = state.cells[index];
    if (cell.revealed) return false;
    cell.flagged = !cell.flagged;
    state.flagsUsed += cell.flagged ? 1 : -1;
    return cell.flagged;
  }

  return Object.freeze({
    create: create,
    difficulties: difficulties,
    indexOf: indexOf,
    neighbors: neighbors,
    reveal: reveal,
    toggleFlag: toggleFlag
  });
});
