// noesis-bridge.js — Hardened real-time bus + floating draggable NOESIS AXON mini-orb widget
window.NOESISBridge = (() => {
  const CHANNEL_NAME = "noesis-axon-bus";
  const POS_KEY = "noesis-mini-orb-pos";
  const TOKEN_KEY = "noesis-bus-session-token";
  const AXON_FILE = "NOESIS_AXON.html";
  let bus = null;

  const ALLOWED_ACTIONS = Object.freeze({
    graph: new Set(["plot", "mode", "clear", "reset", "theme"]),
    compile: new Set(["newFile", "upsertFile", "appendCode", "renameFile", "download", "run", "theme"]),
    note: new Set(["upsert", "append", "rename", "export", "theme"]),
    physics: new Set(["openExp", "setParam", "info", "zoom", "play", "pause", "reset", "theme"]),
    pomodoro: new Set(["start", "setMinutes", "pause", "reset", "skip", "mode", "addTask", "theme"]),
    simulate: new Set(["addPart", "play", "pause", "reset", "truthTable", "clear", "theme"]),
  });

  const VALID_STATES = new Set(["idle", "listening", "thinking", "speaking"]);
  const VALID_THEMES = new Set(["light", "dark", "premium", "neon"]);
  const MAX_TEXT_LEN = 4000;

  function getBusToken() {
    try {
      let tok = sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY);
      if (!tok) {
        const bytes = new Uint8Array(16);
        crypto.getRandomValues(bytes);
        tok = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
        localStorage.setItem(TOKEN_KEY, tok);
      }
      sessionStorage.setItem(TOKEN_KEY, tok);
      return tok;
    } catch {
      return null;
    }
  }

  const BUS_TOKEN = getBusToken();
  try {
    if (BUS_TOKEN && "BroadcastChannel" in window) {
      bus = new BroadcastChannel(CHANNEL_NAME);
    }
  } catch {
    bus = null;
  }

  function sanitizeLinkUrl(rawUrl) {
    if (typeof rawUrl !== "string" || !rawUrl.trim()) return "";
    try {
      const parsed = new URL(rawUrl.trim(), window.location.href);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.href;
      }
    } catch {}
    return "";
  }

  function isPlainObject(v) {
    return v !== null && typeof v === "object" && !Array.isArray(v);
  }

  function postBus(payload) {
    bus?.postMessage({ ...payload, token: BUS_TOKEN });
  }

  let currentAppId = "app";
  let axonOnline = false;
  let widgetApi = null;
  let latestContext = null;

  function stripCacheBusterParam() {
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has("_cb")) {
        url.searchParams.delete("_cb");
        const clean = url.pathname + (url.searchParams.toString() ? `?${url.searchParams.toString()}` : "") + url.hash;
        history.replaceState(null, "", clean);
      }
    } catch {}
  }

  function reportContext(ctx) {
    if (!isPlainObject(ctx)) return;
    latestContext = ctx;
    if (currentAppId && currentAppId !== "app") {
      postBus({ type: "ACTIVE_CONTEXT", app: currentAppId, context: ctx });
    }
  }

  function register(appId, handlers) {
    const registeredAppId = appId === "pomo" ? "pomodoro" : appId;
    if (!Object.prototype.hasOwnProperty.call(ALLOWED_ACTIONS, registeredAppId)) {
      console.warn(`[NOESIS] Refused to register unknown appId: ${appId}`);
      return;
    }
    currentAppId = registeredAppId;
    stripCacheBusterParam();
    const allowedSet = ALLOWED_ACTIONS[registeredAppId];

    const run = (action, payload = {}) => {
      if (typeof action !== "string" || !allowedSet.has(action)) {
        console.warn(`[NOESIS:${registeredAppId}] Blocked disallowed action:`, action);
        return false;
      }
      if (!isPlainObject(payload)) return false;
      if (action === "theme" && !VALID_THEMES.has(payload.theme)) {
        console.warn(`[NOESIS:${registeredAppId}] Blocked invalid theme:`, payload.theme);
        return false;
      }
      try {
        if (typeof handlers[action] === "function") {
          return handlers[action](payload) !== false;
        }
      } catch (err) {
        console.error(`[NOESIS:${registeredAppId}] action "${action}" failed:`, err);
      }
      return false;
    };

    if (bus) {
      bus.addEventListener("message", (e) => {
        const msg = e.data;
        if (!isPlainObject(msg) || msg.token !== BUS_TOKEN) return;

        if (msg.type === "WHO_IS_OPEN") {
          postBus({ type: "ALIVE", app: registeredAppId });
          if (latestContext) {
            postBus({ type: "ACTIVE_CONTEXT", app: registeredAppId, context: latestContext });
          }
          return;
        }
        if (msg.type === "AXON_ALIVE") {
          axonOnline = true;
          widgetApi?.setOnline(true);
          return;
        }
        if (msg.type === "AXON_BYE") {
          axonOnline = false;
          widgetApi?.setOnline(false);
          return;
        }
        if (msg.type === "AXON_STATE" && VALID_STATES.has(msg.state)) {
          widgetApi?.setState(msg.state);
          return;
        }
        if (msg.type === "AXON_REPLY" && typeof msg.text === "string") {
          const safeUrl = sanitizeLinkUrl(msg.url || "");
          widgetApi?.showReply(msg.text.slice(0, MAX_TEXT_LEN), safeUrl);
          return;
        }
        if (
          msg.type === "CMD" &&
          typeof msg.action === "string" &&
          (msg.target === registeredAppId ||
            (registeredAppId === "pomodoro" && msg.target === "pomo") ||
            msg.target === "*")
        ) {
          const ok = run(msg.action, isPlainObject(msg.payload) ? msg.payload : {});
          postBus({
            type: "ACK",
            app: registeredAppId,
            action: msg.action,
            ok,
          });
        }
      });

      postBus({ type: "ALIVE", app: registeredAppId });
      postBus({ type: "WHO_IS_AXON" });
      window.addEventListener("beforeunload", () => {
        postBus({ type: "BYE", app: registeredAppId });
      });
    }

    // Consume cold-start command queue with schema validation
    const MAX_PENDING_AGE_MS = 30000;
    const queueKeys =
      registeredAppId === "pomodoro"
        ? ["noesis-pending-pomodoro", "noesis-pending-pomo"]
        : [`noesis-pending-${registeredAppId}`];
    try {
      for (const queueKey of queueKeys) {
        const raw = localStorage.getItem(queueKey);
        if (!raw) continue;
        localStorage.removeItem(queueKey);
        const queued = JSON.parse(raw);
        const age = queued && typeof queued.ts === "number" ? Date.now() - queued.ts : -1;
        if (
          isPlainObject(queued) &&
          typeof queued.action === "string" &&
          allowedSet.has(queued.action) &&
          isPlainObject(queued.payload) &&
          age >= 0 &&
          age <= MAX_PENDING_AGE_MS
        ) {
          const runQueuedCommand = () =>
            setTimeout(() => run(queued.action, queued.payload), 0);
          if (document.readyState === "complete") {
            runQueuedCommand();
          } else {
            window.addEventListener("load", runQueuedCommand, { once: true });
          }
          break;
        }
      }
    } catch (error) {
      console.warn(`[NOESIS:${registeredAppId}] Could not consume queued command.`, error);
    }

    mountMiniOrb();
  }

  function mountMiniOrb() {
    if (document.getElementById("noesis-axon-widget-host")) return;

    const host = document.createElement("div");
    host.id = "noesis-axon-widget-host";
    host.style.cssText =
      "position:fixed;inset:0;pointer-events:none;z-index:2147483640;";
    document.body.appendChild(host);

    const shadow = host.attachShadow({ mode: "open" });
    shadow.innerHTML = `
      <style>
        * { box-sizing: border-box; margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", Inter, sans-serif; }
        .wrap {
          position: fixed;
          right: 20px;
          bottom: 62px;
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 8px;
          pointer-events: none;
        }
        .bubble {
          max-width: 310px;
          padding: 9px 13px;
          border-radius: 14px;
          background: rgba(14, 3, 6, 0.88);
          border: 1px solid rgba(255, 68, 88, 0.36);
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          color: #fff2f4;
          font-size: 12.5px;
          line-height: 1.42;
          box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
          pointer-events: auto;
          opacity: 0;
          transform: translateY(6px) scale(0.97);
          transition: opacity 0.22s ease, transform 0.22s ease;
          display: none;
        }
        .bubble.show { display: block; opacity: 1; transform: translateY(0) scale(1); }
        .bubble-user { font-size: 11px; color: rgba(255, 165, 175, 0.65); margin-bottom: 3px; }
        .bubble-link {
          display: inline-block;
          margin-top: 6px;
          padding: 3px 10px;
          border-radius: 999px;
          background: #ff1e34;
          color: #fff;
          text-decoration: none;
          font-size: 11px;
          font-weight: 600;
        }
        .row {
          display: flex;
          align-items: center;
          gap: 8px;
          pointer-events: auto;
        }
        .bar {
          display: flex;
          align-items: center;
          gap: 6px;
          height: 44px;
          width: 0;
          padding: 0;
          overflow: hidden;
          opacity: 0;
          border-radius: 999px;
          background: rgba(14, 3, 6, 0.86);
          border: 1px solid rgba(255, 68, 88, 0.32);
          backdrop-filter: blur(18px);
          -webkit-backdrop-filter: blur(18px);
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.55);
          transition: width 0.28s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease, padding 0.25s ease;
        }
        .bar.open {
          width: min(310px, calc(100vw - 96px));
          padding: 0 6px 0 14px;
          opacity: 1;
        }
        .bar input {
          flex: 1;
          min-width: 0;
          background: transparent;
          border: none;
          outline: none;
          color: #fff2f4;
          font-size: 13px;
          caret-color: #ff4757;
          user-select: text;
          -webkit-user-select: text;
        }
        .bar input::placeholder { color: rgba(255, 165, 175, 0.52); }
        .btn {
          width: 32px;
          height: 32px;
          border-radius: 50%;
          border: 1px solid rgba(255, 75, 92, 0.26);
          background: rgba(255, 30, 50, 0.14);
          color: #ffe6e9;
          display: grid;
          place-items: center;
          cursor: pointer;
          flex-shrink: 0;
          transition: background 0.16s ease, border-color 0.16s ease, color 0.16s ease;
        }
        .btn:hover { background: rgba(255, 30, 50, 0.3); border-color: rgba(255, 120, 134, 0.65); }
        .btn.listening { background: rgba(94, 242, 184, 0.2); border-color: #5ef2b8; color: #5ef2b8; }
        .btn svg { width: 14px; height: 14px; stroke: currentColor; fill: none; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
        .orb-btn {
          position: relative;
          width: 50px;
          height: 50px;
          border-radius: 50%;
          border: 1px solid rgba(255, 68, 88, 0.42);
          background: radial-gradient(circle at 50% 45%, #230409 0%, #070102 75%);
          box-shadow: 0 8px 26px rgba(0, 0, 0, 0.62), 0 0 18px rgba(255, 30, 52, 0.26);
          cursor: grab;
          display: grid;
          place-items: center;
          padding: 0;
          flex-shrink: 0;
          transition: transform 0.18s ease, border-color 0.2s ease, box-shadow 0.2s ease;
        }
        .orb-btn:hover { transform: scale(1.06); border-color: rgba(255, 125, 138, 0.78); }
        .orb-btn:active { cursor: grabbing; }
        .orb-btn.listening { border-color: #5ef2b8; box-shadow: 0 8px 26px rgba(0, 0, 0, 0.6), 0 0 20px rgba(94, 242, 184, 0.45); }
        .orb-btn.thinking { border-color: #ff9f43; box-shadow: 0 8px 26px rgba(0, 0, 0, 0.6), 0 0 20px rgba(255, 159, 67, 0.45); }
        .orb-btn canvas { width: 46px; height: 46px; border-radius: 50%; pointer-events: none; }
        .status-dot {
          position: absolute;
          top: 2px;
          right: 2px;
          width: 9px;
          height: 9px;
          border-radius: 50%;
          background: #555;
          border: 1.5px solid #090203;
          transition: background 0.25s ease, box-shadow 0.25s ease;
        }
        .status-dot.online { background: #5ef2b8; box-shadow: 0 0 8px #5ef2b8; }
      </style>

      <div class="wrap" id="wrap">
        <div class="bubble" id="bubble">
          <div class="bubble-user" id="bUser"></div>
          <div id="bText"></div>
          <a class="bubble-link" id="bLink" href="#" target="_blank" rel="noopener noreferrer" style="display:none;">Open ↗</a>
        </div>
        <div class="row">
          <form class="bar" id="bar" autocomplete="off">
            <input id="input" type="text" placeholder="Ask NOESIS AXON…" />
            <button type="button" class="btn" id="micBtn" title="Speak to NOESIS AXON">
              <svg viewBox="0 0 24 24">
                <rect x="9" y="2" width="6" height="11" rx="3"></rect>
                <path d="M5 10a7 7 0 0 0 14 0"></path>
                <line x1="12" y1="17" x2="12" y2="21"></line>
              </svg>
            </button>
            <button type="submit" class="btn" title="Send">
              <svg viewBox="0 0 24 24">
                <line x1="22" y1="2" x2="11" y2="13"></line>
                <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
              </svg>
            </button>
          </form>
          <button type="button" class="orb-btn" id="orbBtn" title="Click: NOESIS AXON • Double-click: Voice • Drag: Move">
            <canvas id="orbCanvas" width="92" height="92"></canvas>
            <span class="status-dot" id="statusDot" title="AXON connection"></span>
          </button>
        </div>
      </div>
    `;

    const wrap = shadow.getElementById("wrap");
    const bar = shadow.getElementById("bar");
    const input = shadow.getElementById("input");
    const micBtn = shadow.getElementById("micBtn");
    const orbBtn = shadow.getElementById("orbBtn");
    const statusDot = shadow.getElementById("statusDot");
    const bubble = shadow.getElementById("bubble");
    const bUser = shadow.getElementById("bUser");
    const bText = shadow.getElementById("bText");
    const bLink = shadow.getElementById("bLink");
    const c = shadow.getElementById("orbCanvas");
    const ctx = c.getContext("2d");

    function clampOrbPosition() {
      const rect = wrap.getBoundingClientRect();
      const curRight = parseFloat(wrap.style.right);
      const curBottom = parseFloat(wrap.style.bottom);
      const r = Number.isFinite(curRight) ? curRight : window.innerWidth - rect.right;
      const b = Number.isFinite(curBottom) ? curBottom : window.innerHeight - rect.bottom;
      wrap.style.right = `${Math.max(8, Math.min(window.innerWidth - 62, r))}px`;
      wrap.style.bottom = `${Math.max(8, Math.min(window.innerHeight - 62, b))}px`;
    }

    // Restore saved screen position
    try {
      const saved = JSON.parse(localStorage.getItem(POS_KEY) || "null");
      if (
        saved &&
        Number.isFinite(saved.right) &&
        Number.isFinite(saved.bottom)
      ) {
        wrap.style.right = `${saved.right}px`;
        wrap.style.bottom = `${saved.bottom}px`;
        clampOrbPosition();
      }
    } catch {}
    window.addEventListener("resize", clampOrbPosition);

    // Mini 3D crimson dot-matrix orb animation
    let orbState = "idle";
    const dots = Array.from({ length: 84 }, (_, i) => {
      const y = 1 - (2 * (i + 0.5)) / 84;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const th = i * Math.PI * (3 - Math.sqrt(5));
      return { x: Math.cos(th) * r, y, z: Math.sin(th) * r };
    });

    let t = 0;
    function drawOrb() {
      requestAnimationFrame(drawOrb);
      if (document.hidden) return;
      t +=
        orbState === "thinking" ? 0.055 : orbState === "speaking" ? 0.04 : 0.02;
      ctx.clearRect(0, 0, 92, 92);
      const cos = Math.cos(t),
        sin = Math.sin(t);

      // Subtle core glow
      const grad = ctx.createRadialGradient(46, 46, 2, 46, 46, 36);
      grad.addColorStop(
        0,
        orbState === "listening"
          ? "rgba(94,242,184,0.45)"
          : orbState === "thinking"
            ? "rgba(255,159,67,0.45)"
            : "rgba(255,46,68,0.48)",
      );
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 92, 92);

      const pulse =
        orbState === "speaking"
          ? 1 + 0.1 * Math.sin(t * 7)
          : orbState === "listening"
            ? 1.06
            : 1;
      for (const d of dots) {
        const rx = d.x * cos - d.z * sin;
        const rz = d.x * sin + d.z * cos;
        const proj = 2.6 / (2.6 + rz);
        const sx = 46 + rx * 28 * pulse * proj;
        const sy = 46 + d.y * 28 * pulse * proj;
        const sz = 1.3 + proj * 0.9;
        ctx.fillStyle =
          orbState === "listening"
            ? `rgba(140, 255, 212, ${0.35 + proj * 0.55})`
            : orbState === "thinking"
              ? `rgba(255, 190, 110, ${0.35 + proj * 0.55})`
              : `rgba(255, ${Math.round(60 + proj * 110)}, ${Math.round(75 + proj * 115)}, ${0.32 + proj * 0.6})`;
        ctx.fillRect(sx - sz * 0.5, sy - sz * 0.5, sz, sz);
      }
    }
    requestAnimationFrame(drawOrb);

    let bubbleTimer = null;
    function showBubble(text, userPrompt = "", url = "", linkLabel = "Open ↗") {
      clearTimeout(bubbleTimer);
      bUser.textContent = userPrompt ? `"${userPrompt}"` : "";
      bUser.style.display = userPrompt ? "block" : "none";
      bText.textContent = text;
      const safeUrl = sanitizeLinkUrl(url);
      if (safeUrl) {
        bLink.href = safeUrl;
        bLink.textContent = linkLabel;
        bLink.style.display = "inline-block";
      } else {
        bLink.removeAttribute("href");
        bLink.style.display = "none";
      }
      bubble.classList.add("show");
      bubbleTimer = setTimeout(() => bubble.classList.remove("show"), 7000);
    }

    let promptTimeoutId = null;

    function showAxonLaunchFallback(clean) {
      try {
        localStorage.setItem(
          "noesis-pending-axon",
          JSON.stringify({ text: clean, ts: Date.now() }),
        );
      } catch {}
      const axonUrl = new URL(AXON_FILE, window.location.href).href;
      showBubble(
        "NOESIS AXON isn't responding. Click below to launch it:",
        clean,
        axonUrl,
        "Launch NOESIS AXON ↗",
      );
    }

    function sendPrompt(rawText) {
      const clean = (rawText || "").trim().slice(0, MAX_TEXT_LEN);
      if (!clean) return;
      clearTimeout(promptTimeoutId);
      showBubble(
        axonOnline ? "Thinking…" : "NOESIS AXON tab isn't open yet.",
        clean,
      );

      if (bus && axonOnline) {
        orbState = "thinking";
        orbBtn.classList.add("thinking");
        postBus({ type: "PROMPT", text: clean, from: currentAppId });
        promptTimeoutId = setTimeout(() => {
          axonOnline = false;
          orbState = "idle";
          orbBtn.classList.remove("thinking");
          widgetApi?.setOnline(false);
          showAxonLaunchFallback(clean);
        }, 10000);
      } else {
        showAxonLaunchFallback(clean);
      }
    }

    // Voice recognition right inside the active tab
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    let rec = null;
    let listening = false;
    if (SR) {
      rec = new SR();
      rec.lang = "en-US";
      rec.interimResults = true;
      rec.continuous = false;

      rec.onstart = () => {
        listening = true;
        orbState = "listening";
        micBtn.classList.add("listening");
        orbBtn.classList.add("listening");
        bar.classList.add("open");
        input.placeholder = "Listening…";
      };
      rec.onresult = (ev) => {
        let txt = "";
        let isFinal = false;
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          txt += ev.results[i][0].transcript;
          if (ev.results[i].isFinal) isFinal = true;
        }
        input.value = txt.trim();
        if (isFinal && txt.trim()) {
          const spoken = txt.trim();
          input.value = "";
          sendPrompt(spoken);
        }
      };
      rec.onend = () => {
        listening = false;
        if (orbState === "listening") orbState = "idle";
        micBtn.classList.remove("listening");
        orbBtn.classList.remove("listening");
        input.placeholder = "Ask NOESIS AXON…";
      };
      rec.onerror = () => {
        listening = false;
        orbState = "idle";
        micBtn.classList.remove("listening");
        orbBtn.classList.remove("listening");
        input.placeholder = "Ask NOESIS AXON…";
      };
    }

    function toggleVoice() {
      if (!rec) {
        bar.classList.add("open");
        input.focus();
        showBubble(
          "Voice input unavailable in this browser—type your command instead.",
        );
        return;
      }
      if (listening) {
        try {
          rec.stop();
        } catch {}
      } else {
        try {
          rec.start();
        } catch {}
      }
    }

    // Drag to reposition, click to expand, double-click for instant voice
    let dragging = false,
      moved = false,
      sx = 0,
      sy = 0,
      sr = 20,
      sb = 62;
    orbBtn.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      dragging = true;
      moved = false;
      sx = e.clientX;
      sy = e.clientY;
      const rect = wrap.getBoundingClientRect();
      sr = window.innerWidth - rect.right;
      sb = window.innerHeight - rect.bottom;
      orbBtn.setPointerCapture(e.pointerId);
    });
    orbBtn.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const dx = e.clientX - sx;
      const dy = e.clientY - sy;
      if (!moved && Math.hypot(dx, dy) > 5) moved = true;
      if (!moved) return;
      const nr = Math.max(8, Math.min(window.innerWidth - 62, sr - dx));
      const nb = Math.max(8, Math.min(window.innerHeight - 62, sb - dy));
      wrap.style.right = `${nr}px`;
      wrap.style.bottom = `${nb}px`;
    });
    orbBtn.addEventListener("pointerup", () => {
      if (!dragging) return;
      dragging = false;
      if (moved) {
        const rect = wrap.getBoundingClientRect();
        try {
          localStorage.setItem(
            POS_KEY,
            JSON.stringify({
              right: Math.round(window.innerWidth - rect.right),
              bottom: Math.round(window.innerHeight - rect.bottom),
            }),
          );
        } catch {}
      } else {
        const willOpen = !bar.classList.contains("open");
        bar.classList.toggle("open", willOpen);
        if (willOpen) setTimeout(() => input.focus(), 60);
      }
    });
    orbBtn.addEventListener("dblclick", (e) => {
      e.preventDefault();
      toggleVoice();
    });

    micBtn.addEventListener("click", toggleVoice);
    bar.addEventListener("submit", (e) => {
      e.preventDefault();
      const val = input.value;
      input.value = "";
      sendPrompt(val);
    });
    input.addEventListener("keydown", (e) => {
      e.stopPropagation(); // Prevent host app shortcuts while typing in AXON bar
      if (e.key === "Escape") bar.classList.remove("open");
    });

    widgetApi = {
      setOnline: (on) => statusDot.classList.toggle("online", on),
      setState: (st) => {
        clearTimeout(promptTimeoutId);
        if (listening) return;
        orbState = st || "idle";
        orbBtn.classList.toggle("thinking", orbState === "thinking");
      },
      showReply: (text, url) => {
        clearTimeout(promptTimeoutId);
        orbState = "idle";
        orbBtn.classList.remove("thinking");
        showBubble(text, "", url);
      },
    };
    widgetApi.setOnline(axonOnline);
  }

  return { register, reportContext };
})();
