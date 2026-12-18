(function () {
  "use strict";

  const projectUrl = "https://vhrbdsjgdizxfebgsydr.supabase.co";
  const publicKey = "sb_publishable_-In_tbVbHCe4F7OuO97MEg_9GJnQPYc";
  const authStorageKey = "miau_supabase_session";
  const namePool = [
    "Mammutti", "Kissa", "Tiikeri", "Haikala", "Panda", "Susi", "Karhu", "Kettu",
    "Kotka", "Ninja", "Haamu", "Mursu", "Pöllö", "Mäyrä", "Siili", "Hirvi",
    "Orava", "Kala", "Lisko", "Haukka", "Poro", "Masi", "Roope", "Pate", "Make",
    "Köpi", "Bugi", "Serveri", "Koodari", "Peluri"
  ];

  let session = null;
  let userId = null;
  let username = null;
  let userColor = null;
  let socket = null;
  let heartbeat = 0;
  let reconnectTimer = 0;
  let activeRoot = null;
  let destroyed = false;
  let messageRef = 0;

  function getColorForName(name) {
    let hash = 0;
    for (let index = 0; index < name.length; index += 1) {
      hash = name.charCodeAt(index) + ((hash << 5) - hash);
    }
    return "hsl(" + Math.abs(hash) % 360 + ", 85%, 65%)";
  }

  function readStoredValue(key) {
    try {
      return sessionStorage.getItem(key);
    } catch (error) {
      return null;
    }
  }

  function storeValue(key, value) {
    try {
      sessionStorage.setItem(key, value);
    } catch (error) {
      return;
    }
  }

  function readStoredSession() {
    try {
      return JSON.parse(sessionStorage.getItem(authStorageKey) || "null");
    } catch (error) {
      return null;
    }
  }

  function storeSession(value) {
    session = value;
    try {
      sessionStorage.setItem(authStorageKey, JSON.stringify(value));
    } catch (error) {
      return;
    }
  }

  async function responseError(response) {
    const body = await response.text();
    let message = body;
    try {
      const parsed = JSON.parse(body);
      message = parsed.msg || parsed.message || parsed.error_description || parsed.error || body;
    } catch (error) {
      message = body || response.statusText;
    }
    return new Error("HTTP " + response.status + ": " + message);
  }

  async function createAnonymousSession() {
    const response = await fetch(projectUrl + "/auth/v1/signup", {
      method: "POST",
      headers: {
        apikey: publicKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ data: {} })
    });
    if (!response.ok) throw await responseError(response);
    const result = await response.json();
    if (!result.access_token || !result.user || !result.user.id) {
      throw new Error("Anonyymi kirjautuminen ei palauttanut istuntoa.");
    }
    result.expires_at = Date.now() + Number(result.expires_in || 3600) * 1000;
    storeSession(result);
    return result;
  }

  async function refreshSession(stored) {
    if (!stored || !stored.refresh_token) return createAnonymousSession();
    const response = await fetch(projectUrl + "/auth/v1/token?grant_type=refresh_token", {
      method: "POST",
      headers: {
        apikey: publicKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ refresh_token: stored.refresh_token })
    });
    if (!response.ok) return createAnonymousSession();
    const refreshed = await response.json();
    if (!refreshed.access_token || !refreshed.user || !refreshed.user.id) {
      throw new Error("Istunnon uusiminen epäonnistui.");
    }
    refreshed.expires_at = Date.now() + Number(refreshed.expires_in || 3600) * 1000;
    storeSession(refreshed);
    return refreshed;
  }

  async function ensureSession() {
    if (session && session.expires_at > Date.now() + 30000) return session;
    const stored = session || readStoredSession();
    if (stored && stored.access_token && stored.expires_at > Date.now() + 30000) {
      session = stored;
      return stored;
    }
    return refreshSession(stored);
  }

  async function requestMessages(options) {
    let activeSession = await ensureSession();
    const requestUrl = projectUrl + "/rest/v1/messages" + (options.url || "");
    const requestOptions = Object.assign({}, options);
    delete requestOptions.url;
    requestOptions.headers = Object.assign({}, options.headers, {
        apikey: publicKey,
        Authorization: "Bearer " + activeSession.access_token
    });
    let response = await fetch(requestUrl, requestOptions);
    if (response.status === 401 && activeSession.refresh_token) {
      activeSession = await refreshSession(activeSession);
      requestOptions.headers.Authorization = "Bearer " + activeSession.access_token;
      response = await fetch(requestUrl, requestOptions);
    }
    if (!response.ok) throw await responseError(response);
    return response;
  }

  function setStatus(message, isError) {
    if (!activeRoot) return;
    const status = activeRoot.querySelector("#chatStatus");
    if (!status) return;
    status.textContent = message;
    status.classList.toggle("is-error", Boolean(isError));
  }

  function formatTimeAgo(timestamp) {
    if (!timestamp) return "Juuri äsken";
    const seconds = Math.floor((Date.now() - new Date(timestamp).getTime()) / 1000);
    if (!Number.isFinite(seconds) || seconds < 60) return "Juuri äsken";
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return minutes + " min sitten";
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return hours + " t sitten";
    return Math.floor(hours / 24) + " pv sitten";
  }

  function createMessageCard(message) {
    const card = document.createElement("article");
    card.className = "chat-card";
    card.dataset.id = String(message.id);

    const meta = document.createElement("div");
    meta.className = "chat-meta";
    const user = document.createElement("span");
    user.className = "chat-user";
    user.style.color = message.color || getColorForName(message.user_name);
    user.textContent = message.user_name;

    const actions = document.createElement("div");
    actions.className = "chat-actions";
    if (message.user_id && userId && message.user_id === userId) {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "delete-btn";
      remove.textContent = "✕ POISTA";
      actions.appendChild(remove);
    }
    const time = document.createElement("span");
    time.className = "chat-time";
    time.textContent = formatTimeAgo(message.created_at);
    actions.appendChild(time);
    meta.append(user, actions);

    const text = document.createElement("p");
    text.className = "chat-text";
    text.textContent = message.content;
    card.append(meta, text);
    return card;
  }

  function findMessage(id) {
    if (!activeRoot) return null;
    return Array.from(activeRoot.querySelectorAll(".chat-card")).find(function (card) {
      return card.dataset.id === String(id);
    }) || null;
  }

  function renderMessages(messages) {
    const board = activeRoot && activeRoot.querySelector("#chatBoard");
    if (!board) return;
    board.replaceChildren();
    if (!messages || messages.length === 0) {
      const empty = document.createElement("p");
      empty.className = "empty-chat";
      empty.textContent = "Ei viestejä vielä. Kirjoita ensimmäinen viesti!";
      board.appendChild(empty);
      return;
    }
    messages.forEach(function (message) {
      board.appendChild(createMessageCard(message));
    });
  }

  async function loadMessages() {
    const board = activeRoot.querySelector("#chatBoard");
    const query = new URLSearchParams({
      select: "*",
      order: "created_at.desc",
      limit: "50"
    });
    try {
      const response = await requestMessages({ method: "GET", headers: {}, url: "?" + query.toString() });
      renderMessages(await response.json());
    } catch (error) {
      board.replaceChildren();
      const message = document.createElement("p");
      message.className = "empty-chat";
      message.textContent = "Virhe ladattaessa viestejä: " + error.message;
      board.appendChild(message);
      setStatus("Viestien lataus epäonnistui.", true);
    }
  }

  function handleRealtime(message) {
    if (destroyed) return;
    if (message.event === "phx_reply" && message.payload) {
      if (message.payload.status === "error") {
        setStatus("Reaaliaikainen yhteys epäonnistui.", true);
      } else if (message.payload.status === "ok") {
        setStatus("Yhdistetty chattiin.", false);
      }
      return;
    }
    if (message.event !== "postgres_changes" || !message.payload) return;
    const data = message.payload.data || {};
    const kind = data.type || data.eventType;
    const record = data.record || data.new || message.payload.new;
    const previous = data.old_record || data.old || message.payload.old;
    const board = activeRoot && activeRoot.querySelector("#chatBoard");
    if (!board) return;
    if (kind === "INSERT" && record && record.id !== undefined) {
      const empty = board.querySelector(".empty-chat");
      if (empty) empty.remove();
      if (!findMessage(record.id)) board.prepend(createMessageCard(record));
    } else if (kind === "DELETE" && previous && previous.id !== undefined) {
      const card = findMessage(previous.id);
      if (card) card.remove();
      if (board.children.length === 0) {
        const empty = document.createElement("p");
        empty.className = "empty-chat";
        empty.textContent = "Ei viestejä vielä. Kirjoita ensimmäinen viesti!";
        board.appendChild(empty);
      }
    }
  }

  async function connectRealtime() {
    const activeSession = await ensureSession();
    if (destroyed) return;
    const endpoint = new URL(projectUrl);
    endpoint.protocol = endpoint.protocol === "https:" ? "wss:" : "ws:";
    endpoint.pathname = "/realtime/v1/websocket";
    endpoint.search = new URLSearchParams({ apikey: publicKey, vsn: "1.0.0" }).toString();
    const channel = new WebSocket(endpoint.toString());
    socket = channel;
    channel.addEventListener("open", function () {
      if (destroyed || socket !== channel) return;
      const reference = String(++messageRef);
      channel.send(JSON.stringify({
        topic: "realtime:public:messages",
        event: "phx_join",
        payload: {
          config: {
            broadcast: { ack: false, self: false },
            presence: { key: "" },
            postgres_changes: [{ event: "*", schema: "public", table: "messages" }],
            private: false
          },
          access_token: activeSession.access_token
        },
        ref: reference,
        join_ref: reference
      }));
      heartbeat = window.setInterval(function () {
        if (channel.readyState !== WebSocket.OPEN) return;
        channel.send(JSON.stringify({
          topic: "phoenix",
          event: "heartbeat",
          payload: {},
          ref: String(++messageRef)
        }));
      }, 25000);
    });
    channel.addEventListener("message", function (event) {
      try {
        handleRealtime(JSON.parse(event.data));
      } catch (error) {
        console.error("Virheellinen realtime-viesti:", error);
      }
    });
    channel.addEventListener("error", function () {
      if (!destroyed && socket === channel) setStatus("Reaaliaikainen yhteys ei ole käytettävissä.", true);
    });
    channel.addEventListener("close", function () {
      if (socket !== channel) return;
      socket = null;
      if (heartbeat) window.clearInterval(heartbeat);
      heartbeat = 0;
      if (!destroyed) {
        setStatus("Yhteys chattiin katkesi. Yritetään uudelleen...", true);
        scheduleReconnect();
      }
    });
  }

  function scheduleReconnect() {
    if (destroyed || reconnectTimer) return;
    reconnectTimer = window.setTimeout(function () {
      reconnectTimer = 0;
      connectRealtime().catch(function (error) {
        console.error("Chatin realtime-yhteys epäonnistui:", error);
        setStatus("Reaaliaikainen yhteys epäonnistui. Yritetään uudelleen...", true);
        scheduleReconnect();
      });
    }, 3000);
  }

  async function init(root) {
    destroy();
    destroyed = false;
    activeRoot = root;
    const form = root.querySelector("#chatForm");
    const input = root.querySelector("#chatInput");
    const board = root.querySelector("#chatBoard");
    const submit = root.querySelector("#submitBtn");
    if (!form || !input || !board || !submit) throw new Error("Chatin tarvittavia osia ei löytynyt.");

    username = readStoredValue("miau_username");
    userColor = readStoredValue("miau_usercolor");
    submit.disabled = true;
    submit.textContent = "Ladataan...";
    setStatus("Yhdistetään chattiin...", false);

    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      const content = input.value.trim();
      if (!content || !userId) return;
      submit.disabled = true;
      try {
        await requestMessages({
          method: "POST",
          headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
          body: JSON.stringify({
            user_id: userId,
            user_name: username,
            content: content,
            color: userColor
          })
        });
        input.value = "";
      } catch (error) {
        window.alert("Lähetys epäonnistui: " + error.message);
      } finally {
        submit.disabled = false;
      }
    });

    board.addEventListener("click", async function (event) {
      const button = event.target.closest(".delete-btn");
      if (!button) return;
      const card = button.closest(".chat-card");
      if (!card || !window.confirm("Haluatko varmasti poistaa tämän viestin?")) return;
      const query = new URLSearchParams({ id: "eq." + card.dataset.id });
      try {
        await requestMessages({ method: "DELETE", headers: {}, url: "?" + query.toString() });
      } catch (error) {
        window.alert("Poisto epäonnistui: " + error.message);
      }
    });

    try {
      const activeSession = await ensureSession();
      userId = activeSession.user.id;
      if (!username || !userColor) {
        const base = namePool[Math.floor(Math.random() * namePool.length)];
        username = base + Math.floor(10 + Math.random() * 90);
        userColor = getColorForName(username);
        storeValue("miau_username", username);
        storeValue("miau_usercolor", userColor);
      }
      submit.disabled = false;
      submit.textContent = "Lähetä viesti";
      await loadMessages();
      connectRealtime().catch(function (error) {
        console.error("Chatin realtime-yhteys epäonnistui:", error);
        setStatus("Reaaliaikainen yhteys epäonnistui.", true);
      });
    } catch (error) {
      board.replaceChildren();
      const message = document.createElement("p");
      message.className = "empty-chat";
      message.textContent = "Kirjautuminen epäonnistui: " + error.message;
      board.appendChild(message);
      setStatus("Kirjautuminen epäonnistui.", true);
    }
  }

  function destroy() {
    destroyed = true;
    if (heartbeat) window.clearInterval(heartbeat);
    heartbeat = 0;
    if (reconnectTimer) window.clearTimeout(reconnectTimer);
    reconnectTimer = 0;
    if (socket) {
      const currentSocket = socket;
      socket = null;
      currentSocket.close();
    }
  }

  window.MiauChat = { init: init, destroy: destroy };
})();
