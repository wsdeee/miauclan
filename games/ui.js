(function () {
  "use strict";

  const gameConfigs = {
    mato: { label: "Mato", script: "/games/mato.js" },
    miinakentta: { label: "Miinakenttä", script: "/games/miinakentta.js" },
    muistipeli: { label: "Muistipeli", script: "/games/muistipeli.js" },
    kimpoilu: { label: "Kimpoilu", script: "/games/kimpoilu.js" }
  };
  const engineLoads = new Map();
  const memorySymbols = [
    '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M9 22 12 8l11 8 12-8 4 15c2 11-5 18-16 18S7 34 9 22Z" fill="#f3b6a2" stroke="#8c4c49" stroke-width="2"/><circle cx="18" cy="27" r="2" fill="#3b4658"/><circle cx="30" cy="27" r="2" fill="#3b4658"/><path d="M21 33q3 3 6 0" fill="none" stroke="#8c4c49" stroke-width="2"/></svg>',
    '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M10 28c-7-8 3-16 9-9 2 2 3 5 5 5s3-3 5-5c6-7 16 1 9 9l-13 13L10 28Z" fill="#ef8e9b" stroke="#9c4052" stroke-width="2"/><circle cx="18" cy="16" r="3" fill="#ef8e9b"/><circle cx="26" cy="13" r="3" fill="#ef8e9b"/><circle cx="34" cy="16" r="3" fill="#ef8e9b"/></svg>',
    '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M6 24 31 11l-2 10 12 4-28 13 3-11-10-3Z" fill="#76c4df" stroke="#267394" stroke-width="2"/><path d="m31 11 8-5-3 9m-19 13 7 2" fill="none" stroke="#267394" stroke-width="2"/></svg>',
    '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="m24 4 5.5 13.5L44 19l-11 9.5L36 43l-12-7.5L12 43l3-14.5L4 19l14.5-1.5L24 4Z" fill="#ffd46a" stroke="#ad741f" stroke-width="2"/></svg>',
    '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 42 7 25C-2 13 12 4 21 13l3 3 3-3c9-9 23 0 14 12L24 42Z" fill="#e9868e" stroke="#a93f5a" stroke-width="2"/></svg>',
    '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M28 7v25a7 7 0 1 1-4-6V14l17-4v18a7 7 0 1 1-4-6V6L28 9Z" fill="#9c8bd7" stroke="#554884" stroke-width="2" stroke-linejoin="round"/></svg>',
    '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M14 18h20c5 0 9 4 10 10l2 9c1 5-4 8-8 5l-8-7H18l-8 7c-4 3-9 0-8-5l2-9c1-6 5-10 10-10Z" fill="#74bf91" stroke="#2d7651" stroke-width="2"/><path d="M14 23v10m-5-5h10m15-3h1m5 6h1" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>',
    '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="m7 16 9 7 8-13 8 13 9-7-3 25H10L7 16Z" fill="#f3bd55" stroke="#9a6823" stroke-width="2" stroke-linejoin="round"/><circle cx="16" cy="21" r="3" fill="#fff2b0"/><circle cx="24" cy="13" r="3" fill="#fff2b0"/><circle cx="32" cy="21" r="3" fill="#fff2b0"/></svg>'
  ];
  const symbolNames = ["Kissa", "Tassu", "Kala", "Tähti", "Sydän", "Nuotti", "Peliohjain", "Kruunu"];

  function loadEngine(programId) {
    const config = gameConfigs[programId];
    if (!config) return Promise.reject(new Error("Tuntematon peli."));
    if (window.MiauGameEngines && window.MiauGameEngines[programId]) {
      return Promise.resolve(window.MiauGameEngines[programId]);
    }
    if (engineLoads.has(programId)) return engineLoads.get(programId);
    const loading = new Promise(function (resolve, reject) {
      const script = document.createElement("script");
      script.src = config.script;
      script.onload = function () {
        const engine = window.MiauGameEngines && window.MiauGameEngines[programId];
        if (engine) resolve(engine);
        else reject(new Error("Pelin moottori ei latautunut."));
      };
      script.onerror = function () {
        engineLoads.delete(programId);
        reject(new Error("Pelin moottorin lataaminen epäonnistui."));
      };
      document.head.appendChild(script);
    });
    engineLoads.set(programId, loading);
    return loading;
  }

  function init(body, windowState) {
    const programId = windowState.program.id;
    const config = gameConfigs[programId];
    const shell = body.querySelector("[data-game-shell]");
    if (!config || !shell) throw new Error("Pelin käyttöliittymää ei löydy.");
    loadEngine(programId).then(function (engine) {
      if (!windowState.element.isConnected) return;
      mount(shell, windowState, programId, config, engine);
    }).catch(function (error) {
      if (!windowState.element.isConnected) return;
      const status = shell.querySelector("[data-game-status]");
      status.textContent = error.message;
      status.classList.add("is-error");
    });
  }

  function mount(shell, windowState, programId, config, engine) {
    const stage = shell.querySelector("[data-game-stage]");
    const status = shell.querySelector("[data-game-status]");
    const options = shell.querySelector("[data-game-options]");
    const dialog = shell.querySelector("[data-game-dialog]");
    const dialogTitle = shell.querySelector("[data-dialog-title]");
    const dialogMessage = shell.querySelector("[data-dialog-message]");
    const pauseButton = shell.querySelector('[data-game-action="pause"]');
    const listeners = [];
    let game;
    let paused = false;
    let started = false;
    let finished = false;
    let seconds = 0;
    let tickTimer = 0;
    let clockTimer = 0;
    let animationFrame = 0;
    let mismatchTimer = 0;
    let longPressTimer = 0;
    let suppressTimer = 0;
    let suppressNextClick = false;
    let lastFrameTime = 0;
    let canvas = null;
    let context = null;
    let canvasScale = { x: 1, y: 1 };
    let swipeStart = null;

    function listen(target, type, callback, listenerOptions) {
      target.addEventListener(type, callback, listenerOptions);
      listeners.push(function () {
        target.removeEventListener(type, callback, listenerOptions);
      });
    }

    function isActive() {
      return windowState.element.isConnected
        && windowState.element.classList.contains("is-active")
        && !windowState.element.classList.contains("is-minimized");
    }

    function clearLoops() {
      if (tickTimer) window.clearInterval(tickTimer);
      if (clockTimer) window.clearInterval(clockTimer);
      if (animationFrame) window.cancelAnimationFrame(animationFrame);
      tickTimer = 0;
      clockTimer = 0;
      animationFrame = 0;
      lastFrameTime = 0;
    }

    function elapsedText() {
      const minutes = Math.floor(seconds / 60);
      const remainder = String(seconds % 60).padStart(2, "0");
      return minutes + ":" + remainder;
    }

    function scoreText() {
      if (programId === "mato" || programId === "kimpoilu") {
        return "Pisteet " + game.score;
      }
      if (programId === "miinakentta") {
        return "Miinoja " + game.mineCount + " · liput " + game.flagsUsed;
      }
      return "Parit " + game.matchedPairs + "/" + game.pairs + " · siirrot " + game.moves;
    }

    function updateStatus(message) {
      const stateLabel = finished
        ? (game.status === "won" ? "Voitit" : "Peli päättyi")
        : paused ? "Tauolla" : (started ? "Peli käynnissä" : "Valmis aloittamaan");
      status.textContent = (message ? message + " · " : "")
        + stateLabel + " · " + scoreText() + " · Aika " + elapsedText();
      pauseButton.textContent = paused ? "Jatka" : "Tauko";
      pauseButton.setAttribute("aria-pressed", String(paused));
    }

    function clearLongPress() {
      if (longPressTimer) window.clearTimeout(longPressTimer);
      longPressTimer = 0;
    }

    function clearSuppressedClick() {
      if (suppressTimer) window.clearTimeout(suppressTimer);
      suppressTimer = 0;
      suppressNextClick = false;
    }

    function clearMismatch() {
      if (mismatchTimer) window.clearTimeout(mismatchTimer);
      mismatchTimer = 0;
    }

    function showDialog(title, message) {
      dialogTitle.textContent = title;
      dialogMessage.textContent = message;
      if (!dialog.open) dialog.showModal();
      shell.querySelector('[data-game-action="dialog-close"]').focus();
    }

    function bestResult() {
      try {
        const stored = window.localStorage.getItem("miauclan.game.best." + programId);
        return stored === null ? null : JSON.parse(stored);
      } catch (error) {
        return null;
      }
    }

    function saveResult() {
      const result = {
        score: game.score || 0,
        seconds: seconds,
        moves: game.moves || 0,
        won: game.status === "won"
      };
      try {
        const previous = bestResult();
        const isBetter = !previous
          || (programId === "miinakentta" || programId === "muistipeli"
            ? result.won && (!previous.won || result.seconds < previous.seconds
              || (result.seconds === previous.seconds && result.moves < previous.moves))
            : result.score > previous.score);
        if (isBetter) window.localStorage.setItem("miauclan.game.best." + programId, JSON.stringify(result));
      } catch (error) {
        window.dispatchEvent(new CustomEvent("miau:toast", { detail: "Tulosta ei voitu tallentaa tähän selaimeen." }));
      }
    }

    function showBest() {
      const best = bestResult();
      if (!best) {
        showDialog("Parhaat tulokset", "Tälle pelille ei ole vielä tallennettu tulosta.");
        return;
      }
      const detail = (best.won ? "Voitto" : "Pisteet " + best.score)
        + " · " + best.seconds + " s"
        + (best.moves ? " · " + best.moves + " siirtoa" : "");
      showDialog("Parhaat tulokset", detail);
    }

    function finishGame() {
      if (finished) return;
      finished = true;
      clearLoops();
      saveResult();
      updateStatus();
      const won = game.status === "won";
      const detail = programId === "mato"
        ? (won ? "Täydellinen ruudukko!" : "Törmäys. Pisteet: " + game.score + ".")
        : programId === "miinakentta"
          ? (won ? "Kaikki turvalliset ruudut avattu." : "Miina löytyi.")
          : programId === "muistipeli"
            ? "Kaikki parit löytyivät " + game.moves + " siirrolla."
            : "Elämät loppuivat. Pisteet: " + game.score + ".";
      showDialog(won ? "Voitto!" : "Peli päättyi", detail);
    }

    function createOptionSelect(items, selected, label, onChange) {
      const select = document.createElement("select");
      select.className = "game-select";
      select.setAttribute("aria-label", label);
      items.forEach(function (item) {
        const option = document.createElement("option");
        option.value = item.value;
        option.textContent = item.label;
        select.appendChild(option);
      });
      select.value = selected;
      listen(select, "change", onChange);
      options.appendChild(select);
      return select;
    }

    function createSnakeBoard() {
      const board = document.createElement("div");
      board.className = "snake-board";
      board.setAttribute("role", "img");
      board.setAttribute("aria-label", "Mato, 20 kertaa 20 ruudukko");
      board.style.setProperty("--game-columns", "20");
      for (let index = 0; index < 400; index += 1) {
        const cell = document.createElement("span");
        cell.className = "snake-cell";
        board.appendChild(cell);
      }
      stage.replaceChildren(board);
      renderSnake();
    }

    function renderSnake() {
      const board = stage.querySelector(".snake-board");
      if (!board) return;
      const cells = board.children;
      for (let index = 0; index < cells.length; index += 1) {
        cells[index].className = "snake-cell";
      }
      game.snake.forEach(function (part, index) {
        const cell = cells[part.y * game.size + part.x];
        if (cell) cell.classList.add(index === 0 ? "is-snake-head" : "is-snake");
      });
      if (game.food) cells[game.food.y * game.size + game.food.x].classList.add("is-food");
      updateStatus();
    }

    function createMineBoard() {
      const board = document.createElement("div");
      board.className = "mine-board";
      board.setAttribute("role", "grid");
      board.setAttribute("aria-label", "Miinakenttä");
      stage.replaceChildren(board);
      renderMines();
    }

    function renderMines(focusIndex) {
      const board = stage.querySelector(".mine-board");
      if (!board) return;
      board.style.setProperty("--mine-columns", String(game.columns));
      const fragment = document.createDocumentFragment();
      game.cells.forEach(function (cell, index) {
        const button = document.createElement("button");
        button.className = "mine-cell";
        button.type = "button";
        button.dataset.cellIndex = String(index);
        button.tabIndex = -1;
        button.setAttribute("role", "gridcell");
        if (cell.revealed) {
          button.classList.add("is-revealed");
          if (cell.mine) {
            button.classList.add("is-mine");
            button.textContent = "✹";
            button.setAttribute("aria-label", "Miina");
          } else {
            button.textContent = cell.adjacent ? String(cell.adjacent) : "";
            button.setAttribute("aria-label", cell.adjacent ? "Miinoja lähellä: " + cell.adjacent : "Tyhjä ruutu");
            if (cell.adjacent) button.dataset.number = String(cell.adjacent);
          }
        } else if (cell.flagged) {
          button.classList.add("is-flagged");
          button.textContent = "⚑";
          button.setAttribute("aria-label", "Lippu, peitetty ruutu");
        } else {
          button.setAttribute("aria-label", "Peitetty ruutu " + (index + 1));
        }
        fragment.appendChild(button);
      });
      board.replaceChildren(fragment);
      const focusTarget = board.querySelector('[data-cell-index="' + (Number.isInteger(focusIndex) ? focusIndex : 0) + '"]');
      if (focusTarget) {
        focusTarget.tabIndex = 0;
        if (Number.isInteger(focusIndex)) focusTarget.focus({ preventScroll: true });
      }
      updateStatus();
    }

    function createMemoryBoard() {
      const board = document.createElement("div");
      board.className = "memory-board";
      board.setAttribute("role", "grid");
      board.setAttribute("aria-label", "Muistipelin kortit");
      stage.replaceChildren(board);
      renderMemory();
    }

    function renderMemory(focusIndex) {
      const board = stage.querySelector(".memory-board");
      if (!board) return;
      board.style.setProperty("--memory-columns", String(game.columns));
      const fragment = document.createDocumentFragment();
      game.cards.forEach(function (card, index) {
        const button = document.createElement("button");
        button.className = "memory-card";
        button.type = "button";
        button.dataset.cardIndex = String(index);
        button.tabIndex = -1;
        button.setAttribute("role", "gridcell");
        const visible = card.faceUp || card.matched;
        button.setAttribute("aria-label", visible
          ? symbolNames[card.pair] + ", kortti " + (index + 1)
          : "Peitetty kortti " + (index + 1));
        if (visible) {
          button.classList.add("is-open");
          if (card.matched) button.classList.add("is-matched");
          button.innerHTML = memorySymbols[card.pair];
        } else {
          button.textContent = "?";
        }
        fragment.appendChild(button);
      });
      board.replaceChildren(fragment);
      const focusTarget = board.querySelector('[data-card-index="' + (Number.isInteger(focusIndex) ? focusIndex : 0) + '"]');
      if (focusTarget) {
        focusTarget.tabIndex = 0;
        if (Number.isInteger(focusIndex)) focusTarget.focus({ preventScroll: true });
      }
      updateStatus();
    }

    function resizeCanvas() {
      if (!canvas || !context) return;
      const bounds = canvas.getBoundingClientRect();
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      if (!bounds.width || !bounds.height) return;
      canvas.width = Math.round(bounds.width * ratio);
      canvas.height = Math.round(bounds.height * ratio);
      canvasScale = { x: canvas.width / game.width, y: canvas.height / game.height };
      drawBreakout();
    }

    function drawBreakout() {
      if (!canvas || !context || !game) return;
      const ctx = context;
      ctx.setTransform(canvasScale.x, 0, 0, canvasScale.y, 0, 0);
      ctx.clearRect(0, 0, game.width, game.height);
      const background = ctx.createLinearGradient(0, 0, 0, game.height);
      background.addColorStop(0, "#f7fcff");
      background.addColorStop(1, "#dceef8");
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, game.width, game.height);
      const brickColors = ["#54a9d2", "#5db8c8", "#72be91", "#f0bf65", "#e98f8b"];
      game.bricks.forEach(function (brick) {
        if (!brick.alive) return;
        ctx.fillStyle = brickColors[brick.row];
        ctx.strokeStyle = "rgba(255,255,255,.82)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(brick.x, brick.y, brick.width, brick.height, 4);
        ctx.fill();
        ctx.stroke();
      });
      const paddleGradient = ctx.createLinearGradient(0, game.paddle.y, 0, game.paddle.y + game.paddle.height);
      paddleGradient.addColorStop(0, "#8bd4f5");
      paddleGradient.addColorStop(1, "#287eb6");
      ctx.fillStyle = paddleGradient;
      ctx.beginPath();
      ctx.roundRect(game.paddle.x, game.paddle.y, game.paddle.width, game.paddle.height, 6);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.shadowColor = "rgba(24,93,135,.38)";
      ctx.shadowBlur = 7;
      ctx.beginPath();
      ctx.arc(game.ball.x, game.ball.y, game.ball.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#31546a";
      ctx.font = "14px Segoe UI, sans-serif";
      ctx.fillText("Taso " + game.level + " · Elämät " + game.lives, 16, game.height - 12);
    }

    function createBreakoutBoard() {
      canvas = document.createElement("canvas");
      canvas.className = "breakout-canvas";
      canvas.width = 640;
      canvas.height = 400;
      canvas.setAttribute("role", "img");
      canvas.setAttribute("aria-label", "Kimpoilu: liikuta mailaa nuolinäppäimillä tai koskettamalla.");
      stage.replaceChildren(canvas);
      context = canvas.getContext("2d");
      if (!context) throw new Error("Tämä selain ei tue pelin piirtoaluetta.");
      resizeCanvas();
      listen(window, "resize", resizeCanvas);
    }

    function render() {
      if (programId === "mato") renderSnake();
      else if (programId === "miinakentta") renderMines();
      else if (programId === "muistipeli") renderMemory();
      else drawBreakout();
    }

    function onSnakeTick() {
      engine.step(game);
      renderSnake();
      if (game.status !== "playing") finishGame();
      else {
        if (tickTimer) window.clearInterval(tickTimer);
        tickTimer = window.setInterval(onSnakeTick, game.speed);
      }
    }

    function onBreakoutFrame(timestamp) {
      animationFrame = 0;
      if (paused || finished || !isActive()) return;
      if (lastFrameTime) engine.step(game, Math.min(0.05, (timestamp - lastFrameTime) / 1000));
      lastFrameTime = timestamp;
      drawBreakout();
      updateStatus();
      if (game.status !== "playing") {
        finishGame();
        return;
      }
      animationFrame = window.requestAnimationFrame(onBreakoutFrame);
    }

    function startLoops() {
      if (paused || finished || !isActive()) return;
      if (started && !clockTimer) {
        clockTimer = window.setInterval(function () {
          seconds += 1;
          updateStatus();
        }, 1000);
      }
      if (programId === "mato" && started && !tickTimer) {
        tickTimer = window.setInterval(onSnakeTick, game.speed);
      }
      if (programId === "kimpoilu" && started && !animationFrame) {
        lastFrameTime = 0;
        animationFrame = window.requestAnimationFrame(onBreakoutFrame);
      }
    }

    function pause(automatic) {
      if (finished) return;
      paused = true;
      clearLoops();
      clearLongPress();
      if (programId === "muistipeli" && game.pendingMismatch) {
        clearMismatch();
        engine.hideMismatch(game);
        renderMemory();
      }
      updateStatus(automatic ? "Ikkuna ei ole aktiivinen" : "");
    }

    function resume() {
      if (finished) return;
      paused = false;
      startLoops();
      updateStatus();
    }

    function beginTimedGame() {
      if (started) return;
      started = true;
      if (!paused) startLoops();
    }

    function restart() {
      clearLoops();
      clearMismatch();
      clearLongPress();
      clearSuppressedClick();
      seconds = 0;
      paused = false;
      finished = false;
      started = programId === "mato" || programId === "kimpoilu";
      if (programId === "mato") {
        game = engine.create();
        createSnakeBoard();
      } else if (programId === "miinakentta") {
        const select = options.querySelector("select");
        game = engine.create({ difficulty: select ? select.value : "easy" });
        createMineBoard();
      } else if (programId === "muistipeli") {
        game = engine.create({ pairs: 8 });
        createMemoryBoard();
      } else {
        game = engine.create({ width: 640, height: 420 });
        createBreakoutBoard();
      }
      updateStatus();
      if (started) startLoops();
      stage.focus({ preventScroll: true });
    }

    function endMineGame() {
      if (game.status === "won" || game.status === "lost") finishGame();
    }

    function handleCellReveal(index) {
      if (paused || finished) return;
      const row = Math.floor(index / game.columns);
      const column = index % game.columns;
      const revealed = engine.reveal(game, row, column);
      if (revealed.length) {
        beginTimedGame();
        renderMines(index);
        endMineGame();
      }
    }

    function handleFlip(index) {
      if (paused || finished) return;
      const result = engine.flip(game, index);
      if (result === "ignored") return;
      beginTimedGame();
      renderMemory(index);
      if (result === "mismatch") {
        clearMismatch();
        mismatchTimer = window.setTimeout(function () {
          mismatchTimer = 0;
          engine.hideMismatch(game);
          renderMemory(index);
        }, 700);
      }
      if (game.status === "won") finishGame();
    }

    function toggleFlag(index) {
      if (paused || finished) return;
      const row = Math.floor(index / game.columns);
      const column = index % game.columns;
      const cell = game.cells[index];
      if (!cell || cell.revealed) return;
      engine.toggleFlag(game, row, column);
      renderMines(index);
    }

    function routeKey(event) {
      if (!isActive() || paused || finished) return false;
      const target = event.target;
      const mineCell = target.closest && target.closest(".mine-cell");
      const memoryCard = target.closest && target.closest(".memory-card");
      const arrows = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
      if (programId === "miinakentta" && arrows.indexOf(event.key) >= 0
        && (mineCell || target === stage)) {
        const currentIndex = mineCell ? Number(mineCell.dataset.cellIndex) : 0;
        const offsets = { ArrowUp: -game.columns, ArrowDown: game.columns, ArrowLeft: -1, ArrowRight: 1 };
        const nextIndex = currentIndex + offsets[event.key];
        if (nextIndex >= 0 && nextIndex < game.cells.length
          && !(event.key === "ArrowLeft" && currentIndex % game.columns === 0)
          && !(event.key === "ArrowRight" && currentIndex % game.columns === game.columns - 1)) {
          const next = stage.querySelector('[data-cell-index="' + nextIndex + '"]');
          if (next) {
            stage.querySelectorAll(".mine-cell").forEach(function (cell) { cell.tabIndex = -1; });
            next.tabIndex = 0;
            next.focus();
          }
        }
        return true;
      }
      if (programId === "muistipeli" && arrows.indexOf(event.key) >= 0
        && (memoryCard || target === stage)) {
        const current = memoryCard ? Number(memoryCard.dataset.cardIndex) : 0;
        const column = current % game.columns;
        const row = Math.floor(current / game.columns);
        const nextIndex = event.key === "ArrowUp" ? (row > 0 ? current - game.columns : current)
          : event.key === "ArrowDown" ? (current + game.columns < game.cards.length ? current + game.columns : current)
            : event.key === "ArrowLeft" ? (column > 0 ? current - 1 : current)
              : (column < game.columns - 1 && current + 1 < game.cards.length ? current + 1 : current);
        const next = stage.querySelector('[data-card-index="' + nextIndex + '"]');
        if (next) {
          stage.querySelectorAll(".memory-card").forEach(function (card) { card.tabIndex = -1; });
          next.tabIndex = 0;
          next.focus();
        }
        return true;
      }
      if (target.closest && target.closest("button, input, select, textarea, summary, dialog")) {
        return false;
      }
      const directions = {
        ArrowUp: "up", w: "up", W: "up",
        ArrowRight: "right", d: "right", D: "right",
        ArrowDown: "down", s: "down", S: "down",
        ArrowLeft: "left", a: "left", A: "left"
      };
      if (programId === "mato" && directions[event.key]) {
        engine.queueDirection(game, directions[event.key]);
        return true;
      }
      if (programId === "kimpoilu" && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
        const direction = event.key === "ArrowLeft" ? -1 : 1;
        engine.movePaddle(game, game.paddle.x + game.paddle.width / 2 + direction * game.paddle.speed * 0.06);
        drawBreakout();
        return true;
      }
      return false;
    }

    listen(shell, "click", function (event) {
      const action = event.target.closest("[data-game-action]");
      if (action) {
        const name = action.dataset.gameAction;
        if (name === "new") {
          restart();
          const menu = shell.querySelector(".game-menu");
          if (menu) menu.open = false;
        }
        else if (name === "pause") paused ? resume() : pause(false);
        else if (name === "best") showBest();
        else if (name === "dialog-close" && dialog.open) dialog.close();
        return;
      }
      const mineCell = event.target.closest("[data-cell-index]");
      if (mineCell && programId === "miinakentta") {
        if (suppressNextClick) {
          clearSuppressedClick();
          return;
        }
        handleCellReveal(Number(mineCell.dataset.cellIndex));
        return;
      }
      const memoryCard = event.target.closest("[data-card-index]");
      if (memoryCard && programId === "muistipeli") handleFlip(Number(memoryCard.dataset.cardIndex));
    });

    listen(shell, "change", function (event) {
      if (event.target.matches(".game-select")) restart();
    });
    listen(shell, "contextmenu", function (event) {
      const mineCell = event.target.closest("[data-cell-index]");
      if (mineCell && programId === "miinakentta") {
        event.preventDefault();
        toggleFlag(Number(mineCell.dataset.cellIndex));
      }
    });
    listen(shell, "pointerdown", function (event) {
      if (programId === "mato" && event.target.closest(".snake-board")) {
        swipeStart = { x: event.clientX, y: event.clientY };
      }
      if (programId === "miinakentta") {
        const mineCell = event.target.closest("[data-cell-index]");
        if (!mineCell || event.button !== 0) return;
        const index = Number(mineCell.dataset.cellIndex);
        clearLongPress();
        longPressTimer = window.setTimeout(function () {
          longPressTimer = 0;
          suppressNextClick = true;
          suppressTimer = window.setTimeout(clearSuppressedClick, 1000);
          toggleFlag(index);
        }, 480);
      }
      if (programId === "kimpoilu" && canvas) {
        const bounds = canvas.getBoundingClientRect();
        engine.movePaddle(game, (event.clientX - bounds.left) * game.width / bounds.width);
        drawBreakout();
      }
    });
    listen(shell, "pointerup", function (event) {
      if (longPressTimer) clearLongPress();
      if (programId === "mato" && swipeStart) {
        const dx = event.clientX - swipeStart.x;
        const dy = event.clientY - swipeStart.y;
        if (Math.max(Math.abs(dx), Math.abs(dy)) > 22) {
          const direction = Math.abs(dx) > Math.abs(dy)
            ? (dx > 0 ? "right" : "left")
            : (dy > 0 ? "down" : "up");
          engine.queueDirection(game, direction);
        }
        swipeStart = null;
      }
    });
    listen(shell, "pointercancel", function () {
      clearLongPress();
      swipeStart = null;
    });
    listen(shell, "pointermove", function (event) {
      if (programId === "kimpoilu" && canvas && event.buttons) {
        const bounds = canvas.getBoundingClientRect();
        engine.movePaddle(game, (event.clientX - bounds.left) * game.width / bounds.width);
        drawBreakout();
      }
    });
    listen(dialog, "close", function () {
      stage.focus({ preventScroll: true });
    });
    listen(document, "visibilitychange", function () {
      if (document.hidden) pause(true);
    });

    if (programId === "miinakentta") {
      const presets = Object.keys(engine.difficulties).map(function (key) {
        return { value: key, label: engine.difficulties[key].label };
      });
      createOptionSelect(presets, "easy", "Vaikeustaso", function () {});
    }
    if (programId === "mato") {
      const help = document.createElement("p");
      help.className = "game-hint";
      help.textContent = "Ohjaa nuolinäppäimillä tai WASD-näppäimillä; puhelimella pyyhkäise ruudukossa.";
      stage.before(help);
    } else if (programId === "miinakentta") {
      const help = document.createElement("p");
      help.className = "game-hint";
      help.textContent = "Avaa ruutu napauttamalla. Merkitse miina oikealla painikkeella tai pitkällä painalluksella.";
      stage.before(help);
    } else if (programId === "muistipeli") {
      const help = document.createElement("p");
      help.className = "game-hint";
      help.textContent = "Avaa kaksi korttia kerrallaan. Nuolinäppäimet siirtävät valintaa.";
      stage.before(help);
    } else {
      const help = document.createElement("p");
      help.className = "game-hint";
      help.textContent = "Liikuta mailaa koskettamalla tai nuolinäppäimillä.";
      stage.before(help);
    }

    if (programId === "miinakentta") {
      const originalRestart = restart;
      restart = function () {
        originalRestart();
        const board = stage.querySelector(".mine-board");
        if (board) board.focus({ preventScroll: true });
      };
    }

    windowState.onKeydown = routeKey;
    windowState.onDeactivate = function () { pause(true); };
    windowState.onClose = function () {
      if (windowState.onKeydown === routeKey) windowState.onKeydown = null;
      clearLoops();
      clearMismatch();
      clearLongPress();
      clearSuppressedClick();
      listeners.forEach(function (removeListener) { removeListener(); });
      if (dialog.open) dialog.close();
      windowState.onKeydown = null;
      windowState.onDeactivate = null;
      windowState.onClose = null;
    };

    restart();
    if (programId === "miinakentta") {
      const firstCell = stage.querySelector("[data-cell-index]");
      if (firstCell) firstCell.tabIndex = 0;
    }
  }

  window.MiauGameUI = { init: init };
})();
