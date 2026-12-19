(function () {
  "use strict";

  const programs = [
    { id: "home", label: "Ohjelma", icon: "computer" },
    { id: "chat", label: "Chat", icon: "chat" },
    { id: "shop", label: "Kauppa", icon: "shop" },
    { id: "about", label: "Meistä", icon: "info" },
    { id: "founders", label: "Perustajat", icon: "people" },
    { id: "contact", label: "Yhteystiedot", icon: "mail" }
  ];

  const contentFiles = {
    home: "home.html",
    chat: "chat.html",
    shop: "shop.html",
    about: "about.html",
    founders: "founders.html",
    contact: "contact.html"
  };
  const featureFiles = { chat: "/chat.js", shop: "/shop.js" };
  const featureLoads = new Map();
  const icons = {
    computer: '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="4" y="5" width="40" height="29" rx="4" fill="#d8eaf3" stroke="#fff" stroke-width="2"/><rect x="8" y="9" width="32" height="21" rx="2" fill="#258dcc"/><path d="M23 34v6m-8 2h18" stroke="#e9f8ff" stroke-width="3" stroke-linecap="round"/></svg>',
    chat: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 8h32a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4H23L11 44v-8H8a4 4 0 0 1-4-4V12a4 4 0 0 1 4-4Z" fill="#278fce" stroke="#fff" stroke-width="2"/><path d="M13 18h22M13 25h17" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>',
    shop: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M9 17h30l-3 25H12L9 17Z" fill="#e1f1f8" stroke="#fff" stroke-width="2"/><path d="M17 19v-5a7 7 0 0 1 14 0v5" fill="none" stroke="#4aa5d2" stroke-width="3"/><path d="M18 29h12" stroke="#4aa5d2" stroke-width="3" stroke-linecap="round"/></svg>',
    info: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20" fill="#348fce" stroke="#fff" stroke-width="2"/><path d="M24 21v12m0-19v1" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg>',
    people: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="18" cy="16" r="8" fill="#ffe4c5" stroke="#fff" stroke-width="2"/><circle cx="34" cy="19" r="6" fill="#ffe4c5" stroke="#fff" stroke-width="2"/><path d="M3 42v-4a15 15 0 0 1 30 0v4H3Z" fill="#398fc5" stroke="#fff" stroke-width="2"/><path d="M32 29a11 11 0 0 1 13 11v2H34" fill="#4a9fda" stroke="#fff" stroke-width="2"/></svg>',
    mail: '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="4" y="10" width="40" height="29" rx="4" fill="#e6f4fb" stroke="#fff" stroke-width="2"/><path d="m6 13 18 15 18-15" fill="none" stroke="#3b9dd3" stroke-width="3" stroke-linejoin="round"/><path d="m7 36 12-10m22 10L29 26" stroke="#79b8db" stroke-width="2"/></svg>'
  };
  const openWindows = new Map();
  let nextZIndex = 10;
  let listenersBound = false;
  let taskbarListenerBound = false;
  let taskbarWindowsElement = null;
  let clockTimer = 0;

  function emitOpen(programId) {
    document.dispatchEvent(new CustomEvent("miau:open-program", {
      detail: { id: programId }
    }));
  }

  function getProgram(programId) {
    return programs.find(function (program) {
      return program.id === programId;
    });
  }

  function announceWindowChange() {
    document.dispatchEvent(new CustomEvent("miau:windows-changed", {
      detail: Array.from(openWindows.entries()).map(function (entry) {
        return {
          id: entry[0],
          title: entry[1].program.label,
          minimized: entry[1].element.classList.contains("is-minimized"),
          active: entry[1].element.classList.contains("is-active")
        };
      })
    }));
  }

  function showToast(message) {
    const desktop = document.getElementById("desktop");
    if (!desktop) return;
    const previous = desktop.querySelector(".desktop-toast");
    if (previous) previous.remove();
    const toast = document.createElement("div");
    toast.className = "desktop-toast";
    toast.setAttribute("role", "status");
    toast.textContent = message;
    desktop.appendChild(toast);
    window.setTimeout(function () {
      toast.remove();
    }, 2200);
  }

  function focusWindow(state) {
    openWindows.forEach(function (windowState) {
      windowState.element.classList.remove("is-active");
    });
    state.element.classList.remove("is-minimized");
    state.element.classList.add("is-active");
    state.element.style.zIndex = String(++nextZIndex);
    state.element.focus({ preventScroll: true });
    announceWindowChange();
  }

  function closeWindow(state) {
    state.element.remove();
    openWindows.delete(state.program.id);
    announceWindowChange();
  }

  function setWindowAction(state, action) {
    if (action === "close") {
      closeWindow(state);
      return;
    }
    if (action === "minimize") {
      state.element.classList.remove("is-active");
      state.element.classList.add("is-minimized");
      announceWindowChange();
      return;
    }
    if (action === "maximize") {
      if (state.element.classList.contains("is-maximized")) {
        state.element.classList.remove("is-maximized");
        state.element.style.left = state.previousBounds.left;
        state.element.style.top = state.previousBounds.top;
        state.element.style.width = state.previousBounds.width;
        state.element.style.height = state.previousBounds.height;
      } else {
        state.previousBounds = {
          left: state.element.style.left,
          top: state.element.style.top,
          width: state.element.style.width,
          height: state.element.style.height
        };
        state.element.classList.add("is-maximized");
      }
      focusWindow(state);
    }
  }

  function beginDrag(event, state) {
    if (event.button !== 0 || event.target.closest("button")) return;
    if (state.element.classList.contains("is-maximized")) return;
    const bounds = state.element.getBoundingClientRect();
    const layer = state.element.parentElement.getBoundingClientRect();
    const offsetX = event.clientX - bounds.left;
    const offsetY = event.clientY - bounds.top;

    function move(moveEvent) {
      const maxLeft = Math.max(0, layer.width - state.element.offsetWidth);
      const maxTop = Math.max(0, layer.height - state.element.offsetHeight);
      const left = Math.min(maxLeft, Math.max(0, moveEvent.clientX - layer.left - offsetX));
      const top = Math.min(maxTop, Math.max(0, moveEvent.clientY - layer.top - offsetY));
      state.element.style.left = left + "px";
      state.element.style.top = top + "px";
    }

    function stop() {
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerup", stop);
      document.removeEventListener("pointercancel", stop);
    }

    event.preventDefault();
    focusWindow(state);
    document.addEventListener("pointermove", move);
    document.addEventListener("pointerup", stop, { once: true });
    document.addEventListener("pointercancel", stop, { once: true });
  }

  function createWindow(program, layer) {
    const windowElement = document.createElement("section");
    windowElement.className = "program-window is-active";
    windowElement.dataset.program = program.id;
    windowElement.tabIndex = -1;
    windowElement.setAttribute("role", "dialog");
    windowElement.setAttribute("aria-label", program.label);
    windowElement.style.left = Math.max(12, 118 + (openWindows.size % 5) * 28) + "px";
    windowElement.style.top = Math.max(12, 24 + (openWindows.size % 5) * 26) + "px";
    windowElement.style.zIndex = String(++nextZIndex);

    const titlebar = document.createElement("header");
    titlebar.className = "window-titlebar";
    const title = document.createElement("span");
    title.className = "window-title";
    const titleIcon = document.createElement("span");
    titleIcon.className = "window-title-icon";
    titleIcon.setAttribute("aria-hidden", "true");
    titleIcon.innerHTML = icons[program.icon];
    title.append(titleIcon, document.createTextNode(program.label + " — miau clan."));

    const controls = document.createElement("div");
    controls.className = "window-controls";
    [
      { action: "minimize", label: "Minimoi", text: "_" },
      { action: "maximize", label: "Suurenna", text: "□" },
      { action: "close", label: "Sulje", text: "×" }
    ].forEach(function (control) {
      const button = document.createElement("button");
      button.className = "window-control";
      button.type = "button";
      button.dataset.windowAction = control.action;
      button.setAttribute("aria-label", control.label);
      button.textContent = control.text;
      controls.appendChild(button);
    });
    titlebar.append(title, controls);

    const body = document.createElement("div");
    body.className = "window-body";
    body.innerHTML = '<p class="window-loading" role="status">Ladataan ohjelmaa...</p>';
    windowElement.append(titlebar, body);

    const state = { program: program, element: windowElement, body: body, previousBounds: null };
    titlebar.addEventListener("pointerdown", function (event) {
      beginDrag(event, state);
    });
    controls.addEventListener("click", function (event) {
      const button = event.target.closest("[data-window-action]");
      if (button) setWindowAction(state, button.dataset.windowAction);
    });
    windowElement.addEventListener("pointerdown", function () {
      focusWindow(state);
    });
    windowElement.addEventListener("click", function (event) {
      const link = event.target.closest("a[href]");
      if (!link || link.target === "_blank") return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      const route = routeForPath(url.pathname);
      if (!route) return;
      event.preventDefault();
      emitOpen(route);
    });
    layer.appendChild(windowElement);
    openWindows.set(program.id, state);
    focusWindow(state);
    return state;
  }

  function routeForPath(pathname) {
    const path = pathname.replace(/\/+$/, "") || "/";
    const routes = {
      "/": "home",
      "/chat": "chat",
      "/meista": "about",
      "/merch": "shop",
      "/perustajat": "founders",
      "/yhteystiedot": "contact"
    };
    return routes[path] || null;
  }

  async function openProgram(programId) {
    const program = getProgram(programId);
    const layer = document.getElementById("windowLayer");
    if (!program || !layer) return;
    const existing = openWindows.get(programId);
    if (existing) {
      focusWindow(existing);
      return;
    }
    const state = createWindow(program, layer);
    try {
      const response = await fetch("/content/" + contentFiles[programId], { cache: "no-store" });
      if (!response.ok) throw new Error("HTTP " + response.status);
      state.body.innerHTML = await response.text();
      state.body.dataset.loaded = "true";
      if (featureFiles[programId]) {
        await loadFeature(programId);
        if (!state.element.isConnected) return;
        if (programId === "chat") window.MiauChat.init(state.body);
        if (programId === "shop") window.MiauShop.init(state.body);
      }
    } catch (error) {
      if (!state.element.isConnected) return;
      state.body.replaceChildren();
      const message = document.createElement("p");
      message.className = "window-error";
      message.setAttribute("role", "alert");
      message.textContent = "Ohjelman lataus epäonnistui (" + error.message + ").";
      state.body.appendChild(message);
      const status = document.getElementById("desktopStatus");
      status.textContent = "Virhe: " + program.label + " ei latautunut.";
      status.classList.add("is-visible");
    }
  }

  function loadFeature(programId) {
    if (featureLoads.has(programId)) return featureLoads.get(programId);
    const loading = new Promise(function (resolve, reject) {
      const script = document.createElement("script");
      script.src = featureFiles[programId];
      script.onload = resolve;
      script.onerror = function () {
        featureLoads.delete(programId);
        reject(new Error("Sovelluskoodin lataus epäonnistui."));
      };
      document.head.appendChild(script);
    });
    featureLoads.set(programId, loading);
    return loading;
  }

  function onKeydown(event) {
    if (event.key !== "Escape") return;
    if (event.target.closest && event.target.closest("dialog[open]")) return;
    const menu = document.getElementById("startMenu");
    const startButton = document.getElementById("startButton");
    if (menu && !menu.hidden) {
      menu.hidden = true;
      startButton.setAttribute("aria-expanded", "false");
      startButton.focus();
      event.preventDefault();
      return;
    }
    const active = Array.from(openWindows.values()).find(function (state) {
      return state.element.classList.contains("is-active");
    });
    if (active) {
      event.preventDefault();
      closeWindow(active);
    }
  }

  function createTaskbar(desktop) {
    const taskbar = document.createElement("footer");
    taskbar.className = "taskbar";

    const startButton = document.createElement("button");
    startButton.id = "startButton";
    startButton.className = "start-button";
    startButton.type = "button";
    startButton.setAttribute("aria-haspopup", "menu");
    startButton.setAttribute("aria-expanded", "false");
    startButton.setAttribute("aria-controls", "startMenu");
    startButton.innerHTML = '<img src="/miauclanlogowhite.png" alt=""><span>Start</span>';

    const buttons = document.createElement("nav");
    buttons.id = "taskbarWindows";
    buttons.className = "taskbar-windows";
    buttons.setAttribute("aria-label", "Avoimet ikkunat");

    const clock = document.createElement("time");
    clock.id = "taskbarClock";
    clock.className = "taskbar-clock";
    clock.setAttribute("aria-label", "Paikallinen aika");
    function updateClock() {
      const now = new Date();
      clock.dateTime = now.toISOString();
      clock.textContent = now.toLocaleTimeString("fi-FI", { hour: "2-digit", minute: "2-digit" });
    }
    updateClock();
    if (clockTimer) window.clearInterval(clockTimer);
    clockTimer = window.setInterval(updateClock, 30000);

    const menu = document.createElement("div");
    menu.id = "startMenu";
    menu.className = "start-menu";
    menu.hidden = true;
    menu.setAttribute("role", "menu");
    menu.innerHTML =
      '<div class="start-menu-brand"><img src="/miauclanlogowhite.png" alt=""><span>miau clan.</span></div>' +
      '<div class="start-menu-items"></div>';
    const menuItems = menu.querySelector(".start-menu-items");
    programs.forEach(function (program) {
      const item = document.createElement("button");
      item.className = "start-menu-item";
      item.type = "button";
      item.role = "menuitem";
      item.dataset.program = program.id;
      item.innerHTML = '<span class="start-menu-item-icon" aria-hidden="true">' + icons[program.icon] + '</span><span>' + program.label + '</span>';
      item.addEventListener("click", function () {
        menu.hidden = true;
        startButton.setAttribute("aria-expanded", "false");
        emitOpen(program.id);
      });
      menuItems.appendChild(item);
    });

    const separator = document.createElement("div");
    separator.className = "start-menu-separator";
    separator.setAttribute("role", "separator");
    menuItems.appendChild(separator);

    const lockItem = document.createElement("button");
    lockItem.className = "start-menu-item";
    lockItem.type = "button";
    lockItem.role = "menuitem";
    lockItem.innerHTML = '<span class="start-menu-item-icon" aria-hidden="true">⏻</span><span>Lukitse työasema</span>';
    lockItem.addEventListener("click", function () {
      document.dispatchEvent(new CustomEvent("miau:lock"));
    });
    menuItems.appendChild(lockItem);

    startButton.addEventListener("click", function () {
      menu.hidden = !menu.hidden;
      startButton.setAttribute("aria-expanded", String(!menu.hidden));
      if (!menu.hidden) menuItems.querySelector(".start-menu-item").focus();
    });
    desktop.addEventListener("click", function (event) {
      if (!menu.hidden && !event.target.closest("#startMenu") && !event.target.closest("#startButton")) {
        menu.hidden = true;
        startButton.setAttribute("aria-expanded", "false");
      }
    });
    taskbarWindowsElement = buttons;
    if (!taskbarListenerBound) {
      document.addEventListener("miau:windows-changed", function (event) {
        if (!taskbarWindowsElement) return;
        taskbarWindowsElement.replaceChildren();
        event.detail.forEach(function (item) {
          const button = document.createElement("button");
          button.className = "taskbar-window";
          button.type = "button";
          button.dataset.program = item.id;
          button.textContent = item.title;
          button.title = item.title;
          button.setAttribute("aria-pressed", String(item.active));
          if (item.active) button.classList.add("is-active");
          if (item.minimized) button.classList.add("is-minimized");
          button.addEventListener("click", function () {
            const state = openWindows.get(item.id);
            if (!state) return;
            if (state.element.classList.contains("is-active")) {
              setWindowAction(state, "minimize");
            } else {
              focusWindow(state);
            }
          });
          taskbarWindowsElement.appendChild(button);
        });
      });
      taskbarListenerBound = true;
    }

    taskbar.append(startButton, buttons, clock);
    desktop.append(taskbar, menu);
  }

  function createShortcut(program) {
    const button = document.createElement("button");
    button.className = "desktop-shortcut";
    button.type = "button";
    button.dataset.program = program.id;
    button.setAttribute("aria-label", program.label);

    const icon = document.createElement("span");
    icon.className = "desktop-shortcut-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.innerHTML = icons[program.icon];

    const label = document.createElement("span");
    label.className = "desktop-shortcut-label";
    label.textContent = program.label;

    button.append(icon, label);
    button.addEventListener("click", function () {
      emitOpen(program.id);
    });
    return button;
  }

  function init() {
    const root = document.getElementById("app");
    if (!root || root.querySelector(".desktop")) return;
    openWindows.clear();
    nextZIndex = 10;

    const desktop = document.createElement("main");
    desktop.id = "desktop";
    desktop.className = "desktop";
    desktop.setAttribute("aria-label", "miau clan. -työpöytä");

    const shortcutGrid = document.createElement("nav");
    shortcutGrid.className = "desktop-icons";
    shortcutGrid.setAttribute("aria-label", "Työpöydän ohjelmat");
    programs.forEach(function (program) {
      shortcutGrid.appendChild(createShortcut(program));
    });

    const windows = document.createElement("div");
    windows.id = "windowLayer";
    windows.className = "window-layer";

    const status = document.createElement("output");
    status.id = "desktopStatus";
    status.className = "desktop-status";
    status.setAttribute("aria-live", "polite");
    status.textContent = "miau clan. // paikallinen työasema";

    desktop.append(shortcutGrid, windows, status);
    createTaskbar(desktop);
    root.replaceChildren(desktop);
    if (!listenersBound) {
      document.addEventListener("miau:open-program", function (event) {
        openProgram(event.detail.id);
      });
      document.addEventListener("keydown", onKeydown);
      document.addEventListener("miau:toast", function (event) {
        showToast(event.detail);
      });
      listenersBound = true;
    }
  }

  window.MiauDesktop = { init: init, openProgram: openProgram, routeForPath: routeForPath };
})();
