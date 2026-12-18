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

  const icons = {
    computer: '<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="#c0c0c0" stroke="#111" d="M3 4h26v19H3z"/><path fill="#000080" d="M5 6h22v15H5z"/><path fill="#d4d0c8" stroke="#111" d="M12 23h8v4h4v2H8v-2h4z"/></svg>',
    chat: '<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="#c0c0c0" stroke="#111" d="M4 5h24v18H15l-7 6v-6H4z"/><path stroke="#000080" stroke-width="2" d="M8 11h16M8 16h12"/></svg>',
    shop: '<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="#d4d0c8" stroke="#111" d="M5 12h22l-2 16H7z"/><path fill="#800000" stroke="#111" d="M3 7h26l-2 7H5z"/><path fill="none" stroke="#111" stroke-width="2" d="M11 12V9a5 5 0 0 1 10 0v3"/></svg>',
    info: '<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="#c0c0c0" stroke="#111" d="M5 2h17l6 6v22H5z"/><path fill="#fff" stroke="#777" d="M21 2v7h7"/><path fill="#000080" d="M14 13h4v2h-1v6h1v2h-5v-2h1v-6h-1zM14 8h4v3h-4z"/></svg>',
    people: '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="11" cy="10" r="5" fill="#e1ba91" stroke="#111"/><circle cx="23" cy="12" r="4" fill="#e1ba91" stroke="#111"/><path fill="#000080" stroke="#111" d="M2 28v-4a9 9 0 0 1 18 0v4z"/><path fill="#800000" stroke="#111" d="M19 27v-3a7 7 0 0 1 12 0v3z"/></svg>',
    mail: '<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="#d4d0c8" stroke="#111" d="M3 7h26v19H3z"/><path fill="none" stroke="#000080" stroke-width="2" d="m4 8 12 10L28 8M4 25l9-8m15 8-9-8"/></svg>'
  };

  function emitOpen(programId) {
    document.dispatchEvent(new CustomEvent("miau:open-program", {
      detail: { id: programId }
    }));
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
    root.replaceChildren(desktop);
  }

  window.MiauDesktop = { init: init };
})();
