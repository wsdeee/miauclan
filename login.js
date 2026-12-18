(function () {
  "use strict";

  const salt = "4400fdf0a432e70199c101229151fecc";
  const expectedDigest = "16b5cb5015edb0d239a8acfd61c94921ec568d5b5738bd7ed0e4d815867d6e7a";
  const storageKey = "miau_desktop_unlocked";
  const app = document.getElementById("app");

  function make(element, className, text) {
    const node = document.createElement(element);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function showDesktop() {
    document.body.classList.remove("login-active");
    document.body.classList.add("desktop-session");
    window.MiauDesktop.init();
    const program = window.MiauDesktop.routeForPath(window.location.pathname) || "home";
    window.MiauDesktop.openProgram(program);
  }

  function lockDesktop() {
    if (window.MiauChat && typeof window.MiauChat.destroy === "function") {
      window.MiauChat.destroy();
    }
    try {
      sessionStorage.removeItem(storageKey);
    } catch (error) {
      // The login remains available when session storage is disabled.
    }
    document.body.classList.remove("desktop-session");
    document.body.classList.add("login-active");
    app.replaceChildren();
    renderLogin();
  }

  function renderLogin() {
    const screen = make("main", "login-screen");
    screen.setAttribute("aria-label", "LOGIN.EXE kirjautuminen");
    const windowFrame = make("section", "login-window");
    windowFrame.setAttribute("aria-labelledby", "loginTitle");

    const titlebar = make("div", "login-titlebar");
    const titleIcon = make("img");
    titleIcon.src = "/miauclanlogowhite.png";
    titleIcon.alt = "";
    titlebar.append(titleIcon, make("span", "", "LOGIN.EXE"));

    const body = make("div", "login-body");
    const brand = make("div", "login-brand");
    const logo = make("img");
    logo.src = "/miauclanlogowhite.png";
    logo.alt = "";
    brand.append(logo, make("h1", "", "miau clan."));

    const copy = make("p", "login-copy");
    copy.append(make("strong", "", "TYÖASEMA LUKITTU"), document.createTextNode("Anna avain avataksesi istunnon."));

    const form = make("form", "login-form");
    const label = make("label", "", "Avain");
    label.htmlFor = "loginKey";
    const input = make("input", "login-input");
    input.id = "loginKey";
    input.name = "key";
    input.type = "password";
    input.autocomplete = "current-password";
    input.required = true;
    input.setAttribute("aria-describedby", "loginError");
    const submit = make("button", "login-submit", "Avaa");
    submit.type = "submit";
    const error = make("p", "login-error");
    error.id = "loginError";
    error.setAttribute("role", "status");
    error.setAttribute("aria-live", "polite");

    form.append(label, input, submit);
    body.append(brand, copy, form, error);
    windowFrame.append(titlebar, body);
    screen.appendChild(windowFrame);
    app.replaceChildren(screen);
    document.body.classList.add("login-active");
    input.focus();

    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      submit.disabled = true;
      error.textContent = "";
      try {
        if (!window.crypto || !window.crypto.subtle) {
          throw new Error("Web Crypto ei ole käytettävissä tässä yhteydessä.");
        }
        const bytes = new TextEncoder().encode(salt + ":" + input.value);
        const digest = await window.crypto.subtle.digest("SHA-256", bytes);
        const actualDigest = Array.from(new Uint8Array(digest), function (byte) {
          return byte.toString(16).padStart(2, "0");
        }).join("");
        if (actualDigest !== expectedDigest) {
          windowFrame.classList.remove("is-shaking");
          void windowFrame.offsetWidth;
          windowFrame.classList.add("is-shaking");
          error.textContent = "Avain ei kelpaa.";
          input.value = "";
          input.focus();
          return;
        }
        try {
          sessionStorage.setItem(storageKey, "1");
        } catch (storageError) {
          // The current page can still open without persistent session storage.
        }
        showDesktop();
      } catch (cryptoError) {
        error.textContent = cryptoError.message;
      } finally {
        submit.disabled = false;
      }
    });
  }

  document.addEventListener("miau:lock", lockDesktop);
  let unlocked = false;
  try {
    unlocked = sessionStorage.getItem(storageKey) === "1";
  } catch (error) {
    unlocked = false;
  }
  if (unlocked) showDesktop();
  else renderLogin();
})();
