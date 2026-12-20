/*
 * GMYouTubePlayables 1.0.0 - YouTube Playables for GameMaker HTML5 games.
 * The functions in scripts/GMYouTubePlayables_API (ytgame_*) are for games; the ones at the end here (__ytgame_*) are not.
 *
 * - The SDK comes from a <script> tag that the extension puts first in index.html (HTML5CodeInjection).
 * - Answers and events wait in a queue and reach the game at the start of the next frame.
 * - YouTube's pause stops the runner's frame loop and its audio: no step, no drawing, no sound until YouTube says go on.
 */
var GMYouTubePlayables_state = (function () {
  "use strict";
  var VERSION = "1.0.0", MAX_SAVE = 3145727, WAIT = 15000;
  var S = {
    inited: false, mock: false, sdk: null, lastError: "", eventCb: null, queue: [], errors: 0,
    autoPause: true, paused: false, frozen: false, audio: true, first: false, ready: false, unset: [],
    loaded: false, loading: [], saving: null, waiting: null, lastSave: 0, saveGap: 1000, saveTimer: 0, ad: false,
    held: null, tickCb: null, hooked: false, media: [], resumeAsked: false, waking: 0, thawing: 0, thaws: 0, frames: 0
  };

  function text(e) { return e === undefined || e === null ? "the SDK gave no reason" : String(e.message || e); }
  function code(e) {
    var T = S.sdk && S.sdk.SdkErrorType, t = e && e.errorType;
    if (T && t !== undefined) for (var k in T) if (T[k] === t && isNaN(k)) return k;
    return "UNKNOWN";
  }
  function bad(error, message, extra) { S.lastError = error + ": " + message; return Object.assign({ success: false, error: error, message: message }, extra || {}); }
  function good(extra) { return Object.assign({ success: true, error: "", message: "" }, extra || {}); }

  // ---- answers: every callback runs once --------------------------------------------------------------------------
  function post(cb, r) { if (cb) S.queue.push([cb, r]); }
  function event(r) { if (S.eventCb) S.queue.push([S.eventCb, r]); }
  function flush() {
    var q = S.queue; S.queue = [];
    for (var i = 0; i < q.length; i++) {
      try { q[i][0](undefined, undefined, JSON.stringify(q[i][1])); }
      catch (e) { S.errors++; console.error("GMYouTubePlayables: a callback failed: " + (e && e.stack || e)); }
    }
  }
  // ask(function returning a promise, done(result)): done is called once. ms = 0: no time limit.
  function ask(run, ms, extra, done, map) {
    var over = false, timer = 0;
    function end(r) { if (over) return; over = true; clearTimeout(timer); done(r); }
    if (ms) timer = setTimeout(function () { end(bad("TIMEOUT", "no answer after " + ms / 1000 + " s", extra)); }, ms);
    var p;
    try { p = Promise.resolve(run()); } catch (e) { p = Promise.reject(e); }
    p.then(function (v) { end(good(map ? map(v) : extra)); }, function (e) { end(bad(code(e), text(e), extra)); });
  }
  function usable(cb, extra) {
    if (S.sdk) return true;
    post(cb, bad("NOT_AVAILABLE", S.inited ? "the game isn't running in YouTube Playables" : "call ytgame_init first", extra));
    return false;
  }

  // ---- the frame loop ---------------------------------------------------------------------------------------------
  // The runner keeps requestAnimationFrame under a short name that changes with every build. Every window property that
  // holds it gets this function, so the loop can be held.
  function hook() {
    if (S.hooked) return;
    S.hooked = true;
    var native = window.requestAnimationFrame, keys = [], prev = null;
    for (var k in window) {
      if (k === "requestAnimationFrame") continue;
      var v; try { v = window[k]; } catch (e) { continue; }
      if (typeof v === "function" && (v === native || v.gm_loop)) { keys.push(k); prev = v; }
    }
    function tick(t) {
      S.frames++;
      guard();
      flush();
      if (S.frozen) { S.held = S.tickCb; return; }
      var cb = S.tickCb; if (cb) cb(t);
    }
    if (!prev) {
      console.warn("GMYouTubePlayables: the frame loop was not found; stop the game yourself on the \"pause\" event");
      (function own() { flush(); native.call(window, own); })();
      return;
    }
    function loop(cb) { S.tickCb = cb; return prev.call(window, tick); }
    loop.gm_loop = true;
    keys.forEach(function (k) { window[k] = loop; });
    S.go = function () { if (S.held) { var cb = S.held; S.held = null; loop(cb); } };
    var play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { if (S.media.indexOf(this) < 0) S.media.push(this); return play.apply(this, arguments); };
  }
  function context() { try { return typeof g_WebAudioContext !== "undefined" ? g_WebAudioContext : null; } catch (e) { return null; } }
  // Waking up takes a moment, and the state says "suspended" until then: S.waking counts the calls that aren't done yet.
  function wake(c) {
    S.waking++;
    var p = c.gm_resume.call(c), done = function () { S.waking--; };
    if (p && p.then) p.then(done, done); else done();
    return p;
  }
  function guard() {                   // the runner also wakes its audio at the first touch: not during a pause
    var c = context();
    if (c && !c.gm_resume) {
      c.gm_resume = c.resume;
      c.resume = function () { if (S.frozen) { S.resumeAsked = true; return Promise.resolve(); } return wake(c); };
    }
    return c;
  }
  // The runner drops sounds that start before its audio is awake, so the game waits for it: some milliseconds, 300 at most.
  function thaw() {
    if (!S.frozen) return;
    var n = S.thawing = ++S.thaws;
    function go() { if (S.thawing !== n) return; S.thawing = 0; S.frozen = false; if (S.go) S.go(); }
    silence(false);
    var c = context();
    if (!S.waking || !c || c.state === "closed") return go();
    c.gm_resume.call(c).then(go, go);
    setTimeout(go, 300);
  }
  function silence(on) {
    var c = guard();
    if (on) {
      if (S.frozen && !S.thawing) return;            // already silent
      S.thawing = 0;
      S.resumeAsked = !!c && (c.state === "running" || S.waking > 0);
      if (c) c.suspend();
      S.media = S.media.filter(function (m) { if (m.paused) return false; m.pause(); return true; });
    } else {
      if (c && S.resumeAsked) wake(c);
      var m = S.media; S.media = [];
      m.forEach(function (x) { try { var p = x.play(); if (p && p.catch) p.catch(function () { }); } catch (e) { } });
    }
  }
  function onPause() {
    if (S.paused) return;
    S.paused = true;
    event({ type: "pause" });
    flush();                           // the last chance to save: the game's handler runs now, before everything stops
    pushSave(true);
    if (S.autoPause) { silence(true); S.frozen = true; }
  }
  function onResume() {
    if (!S.paused) return;
    S.paused = false;
    event({ type: "resume" });
    thaw();
  }

  // ---- saves ------------------------------------------------------------------------------------------------------
  // One save at a time, at most one a second; newer data replaces data that still waits, and both callbacks get the answer.
  function pushSave(now) {
    if (!S.waiting || S.saving) return;
    var rest = S.saveGap - (Date.now() - S.lastSave);
    if (!now && rest > 0) { if (!S.saveTimer) S.saveTimer = setTimeout(function () { S.saveTimer = 0; pushSave(true); }, rest); return; }
    clearTimeout(S.saveTimer); S.saveTimer = 0;
    var w = S.saving = S.waiting; S.waiting = null; S.lastSave = Date.now();
    ask(function () { return S.sdk.game.saveData(w.data); }, WAIT, null, function (r) {
      S.saving = null;
      w.cbs.forEach(function (cb) { post(cb, r); });
      pushSave(S.paused);
    });
  }

  // ---- pretend mode -----------------------------------------------------------------------------------------------
  function makeMock() {
    var q = new URLSearchParams(location.search), fail = {}, KEY = "ytgame_mock_save", on = {}, M = { audio: q.get("ytgame_mock_audio") !== "0", reward: true, calls: [], loaded: false };
    var T = { UNKNOWN: 0, API_UNAVAILABLE: 1, INVALID_PARAMS: 2, SIZE_LIMIT_EXCEEDED: 3, RATE_LIMIT_EXCEEDED: 4 };
    (q.get("ytgame_mock_fail") || "").split(",").forEach(function (k) { if (k) fail[k] = true; });
    function err(t, m) { var e = new Error(m); e.errorType = t; return e; }
    function answer(name, v, ms) {
      return new Promise(function (ok, no) { setTimeout(function () { fail[name] ? no(err(T.API_UNAVAILABLE, "pretend failure of " + name)) : ok(typeof v === "function" ? v() : v); }, ms || 60); });
    }
    function note(s) { M.calls.push(s); if (M.calls.length > 200) M.calls.shift(); console.log("[ytgame mock] " + s); draw(s); }
    function listen(n) { return function (f) { on[n] = f; return function () { on[n] = null; }; }; }
    M.host = function (cmd, v) {
      if (cmd === "pause") { note("YouTube pauses the game"); on.pause && on.pause(); if (v > 0) setTimeout(function () { M.host("resume"); }, v); }
      else if (cmd === "resume") { note("YouTube resumes the game"); on.resume && on.resume(); }
      else if (cmd === "audio") { M.audio = !!v; note("YouTube turns the sound " + (v ? "on" : "off")); on.audio && on.audio(M.audio); }
      else if (cmd === "fail") fail[v] = true;
      else if (cmd === "work") delete fail[v];
      else if (cmd === "reward") M.reward = !!v;
      else if (cmd === "language") M.language = String(v);
      else if (cmd === "clear_save") localStorage.removeItem(KEY);
      else return false;
      return true;
    };
    var line = null;
    function draw(s) { if (line) line.textContent = s; }
    function panel() {                 // small buttons that play YouTube's part
      if (q.get("ytgame_mock_panel") === "0" || !document.body) return;
      var d = document.createElement("div");
      d.style.cssText = "position:fixed;left:0;right:0;bottom:0;z-index:9999;display:flex;gap:6px;align-items:center;padding:4px 6px;background:rgba(0,0,0,.75);color:#fff;font:12px sans-serif";
      [["Pause", function () { M.host("pause"); }], ["Resume", function () { M.host("resume"); }], ["Sound", function () { M.host("audio", !M.audio); }]].forEach(function (b) {
        var e = document.createElement("button"); e.textContent = b[0]; e.style.cssText = "font:12px sans-serif;padding:4px 8px";
        ["pointerdown", "mousedown", "touchstart"].forEach(function (n) { e.addEventListener(n, function (ev) { ev.stopPropagation(); }); });
        e.onclick = b[1]; d.appendChild(e);
      });
      line = document.createElement("span"); line.style.cssText = "overflow:hidden;white-space:nowrap;text-overflow:ellipsis"; d.appendChild(line);
      document.body.appendChild(d);
    }
    panel();
    M.sdk = {
      IN_PLAYABLES_ENV: true, SDK_VERSION: "mock", SdkErrorType: T,
      game: {
        firstFrameReady: function () { note("first frame ready"); },
        gameReady: function () { note("game ready"); },
        loadData: function () { note("load"); return answer("load", function () { M.loaded = true; return localStorage.getItem(KEY) || ""; }); },
        saveData: function (d) { note("save " + d.length + " characters"); if (!M.loaded) return Promise.reject(err(T.API_UNAVAILABLE, "load first")); return answer("save", function () { localStorage.setItem(KEY, d); }); }
      },
      system: {
        getLanguage: function () { return answer("language", function () { return M.language || q.get("ytgame_mock_lang") || "en-US"; }); },
        isAudioEnabled: function () { return M.audio; },
        onAudioEnabledChange: listen("audio"), onPause: listen("pause"), onResume: listen("resume")
      },
      engagement: {
        ContentType: { VIDEO: 0, PLAYABLE: 1 },
        sendScore: function (o) { note("score " + o.value); return answer("score"); },
        openYTContent: function (o) { note("open " + (o.contentType ? "playable " : "video ") + o.id); return answer("open"); }
      },
      ads: {
        requestInterstitialAd: function () { note("interstitial ad"); return ad("interstitial"); },
        requestRewardedAd: function (id) { note("rewarded ad " + id); return ad("rewarded").then(function () { return M.reward; }); }
      },
      events: { logCoreEvent: function (n, p) { note("event " + n + " " + JSON.stringify(p)); return answer("event"); } },
      health: { logError: function () { note("error logged"); }, logWarning: function () { note("warning logged"); } }
    };
    function ad(n) {                   // an ad pauses the game, as on YouTube
      if (fail[n]) return answer(n);
      on.pause && on.pause();
      return answer(n, undefined, 800).then(function () { on.resume && on.resume(); });
    }
    return M;
  }

  // ---- calls from GML ---------------------------------------------------------------------------------------------
  var A = {};
  A.init = function (cb) {
    S.eventCb = cb || null;
    if (S.inited) return S.sdk ? 1 : 0;
    S.inited = true;
    var want = /[?&]ytgame_mock=1/.test(location.search), real = window.ytgame;
    if (want) { S.mockObj = makeMock(); S.mock = true; S.sdk = S.mockObj.sdk; }
    else if (real && real.IN_PLAYABLES_ENV && real.game && real.system) S.sdk = real;
    hook();
    if (!S.sdk) { S.lastError = real ? "NOT_AVAILABLE: the page isn't running inside YouTube Playables" : "NOT_AVAILABLE: the YouTube SDK isn't in the page"; return 0; }
    var y = S.sdk.system;
    function off(f) { if (typeof f === "function") S.unset.push(f); }
    try {
      S.audio = !!y.isAudioEnabled();
      off(y.onAudioEnabledChange(function (on) { on = !!on; if (on === S.audio) return; S.audio = on; event({ type: "audio", enabled: on }); }));
      off(y.onPause(onPause));
      off(y.onResume(onResume));
    } catch (e) { S.lastError = code(e) + ": " + text(e); }
    return 1;
  };
  A.firstFrame = function () { if (!S.sdk || S.first) return 0; S.first = true; try { S.sdk.game.firstFrameReady(); } catch (e) { S.lastError = text(e); return 0; } return 1; };
  A.gameReady = function () { if (!S.sdk || S.ready) return 0; A.firstFrame(); S.ready = true; try { S.sdk.game.gameReady(); } catch (e) { S.lastError = text(e); return 0; } return 1; };
  A.load = function (cb) {
    if (!usable(cb, { data: "" })) return 0;
    S.loading.push(cb);
    if (S.loading.length > 1) return 1;         // one request answers all who wait
    ask(function () { return S.sdk.game.loadData(); }, WAIT, { data: "" }, function (r) {
      if (r.success) S.loaded = true;
      var l = S.loading; S.loading = [];
      l.forEach(function (c) { post(c, r); });
    }, function (v) { return { data: typeof v === "string" ? v : "" }; });
    return 1;
  };
  A.save = function (data, cb) {
    if (!usable(cb)) return 0;
    if (!S.loaded) { post(cb, bad("NOT_LOADED", "load the save first, or the player's old progress would be lost")); return 0; }
    data = String(data);
    try { encodeURIComponent(data); } catch (e) { post(cb, bad("INVALID_PARAMS", "the text has half an emoji in it")); return 0; }
    var n = new Blob([data]).size;
    if (n > MAX_SAVE) { post(cb, bad("SIZE_LIMIT_EXCEEDED", n + " bytes; the limit is 3 MiB")); return 0; }
    if (S.waiting) { S.waiting.data = data; S.waiting.cbs.push(cb); } else S.waiting = { data: data, cbs: [cb] };
    pushSave(S.paused);
    return 1;
  };
  A.savePending = function () { return S.waiting || S.saving ? 1 : 0; };
  A.language = function (cb) { if (!usable(cb, { language: "en" })) return 0; ask(function () { return S.sdk.system.getLanguage(); }, WAIT, { language: "en" }, function (r) { post(cb, r); }, function (v) { return { language: String(v || "en") }; }); return 1; };
  A.score = function (v, cb) {
    if (!usable(cb)) return 0;
    v = Number(v);
    if (!Number.isSafeInteger(v)) { post(cb, bad("INVALID_PARAMS", "a score is a whole number")); return 0; }
    ask(function () { return S.sdk.engagement.sendScore({ value: v }); }, WAIT, null, function (r) { post(cb, r); });
    return 1;
  };
  A.ad = function (id, cb) {
    var rewarded = id !== undefined, extra = rewarded ? { rewarded: false } : null;
    if (!usable(cb, extra)) return 0;
    if (rewarded && !String(id)) { post(cb, bad("INVALID_PARAMS", "a rewarded ad needs an id", extra)); return 0; }
    if (S.ad) { post(cb, bad("BUSY", "another ad is open", extra)); return 0; }
    S.ad = true;
    ask(function () { return rewarded ? S.sdk.ads.requestRewardedAd(String(id)) : S.sdk.ads.requestInterstitialAd(); }, 0, extra,
      function (r) { S.ad = false; post(cb, r); }, function (v) { return rewarded ? { rewarded: v === true } : null; });
    return 1;
  };
  A.open = function (id, type, cb) {
    if (!usable(cb)) return 0;
    if (!id) { post(cb, bad("INVALID_PARAMS", "no video or playable id")); return 0; }
    var C = S.sdk.engagement.ContentType || { VIDEO: 0, PLAYABLE: 1 };
    ask(function () { return S.sdk.engagement.openYTContent({ id: String(id), contentType: type === "playable" ? C.PLAYABLE : C.VIDEO }); }, WAIT, null, function (r) { post(cb, r); });
    return 1;
  };
  A.log = function (name, json, cb) {
    if (!usable(cb)) return 0;
    if (!S.sdk.events || !S.sdk.events.logCoreEvent) { post(cb, bad("API_UNAVAILABLE", "this SDK has no events")); return 0; }
    ask(function () { return S.sdk.events.logCoreEvent(String(name), JSON.parse(json)); }, WAIT, null, function (r) { post(cb, r); });
    return 1;
  };
  A.health = function (warning) { if (!S.sdk || !S.sdk.health) return 0; try { warning ? S.sdk.health.logWarning() : S.sdk.health.logError(); } catch (e) { return 0; } return 1; };
  A.S = S;
  return A;
})();

function __ytgame_init(cb) { return GMYouTubePlayables_state.init(cb); }
function __ytgame_first_frame() { return GMYouTubePlayables_state.firstFrame(); }
function __ytgame_game_ready() { return GMYouTubePlayables_state.gameReady(); }
function __ytgame_load(cb) { return GMYouTubePlayables_state.load(cb); }
function __ytgame_save(data, cb) { return GMYouTubePlayables_state.save(data, cb); }
function __ytgame_save_pending() { return GMYouTubePlayables_state.savePending(); }
function __ytgame_language(cb) { return GMYouTubePlayables_state.language(cb); }
function __ytgame_score(value, cb) { return GMYouTubePlayables_state.score(value, cb); }
function __ytgame_interstitial(cb) { return GMYouTubePlayables_state.ad(undefined, cb); }
function __ytgame_rewarded(id, cb) { return GMYouTubePlayables_state.ad(id || "", cb); }
function __ytgame_open(id, type, cb) { return GMYouTubePlayables_state.open(id, type, cb); }
function __ytgame_log_event(name, json, cb) { return GMYouTubePlayables_state.log(name, json, cb); }
function __ytgame_health(warning) { return GMYouTubePlayables_state.health(warning); }
function __ytgame_auto_pause(on) { GMYouTubePlayables_state.S.autoPause = !!on; return 1; }
function __ytgame_state(what) {
  var S = GMYouTubePlayables_state.S;
  if (what === "available") return S.sdk ? 1 : 0;
  if (what === "mock") return S.mock ? 1 : 0;
  if (what === "audio") return S.audio ? 1 : 0;
  if (what === "paused") return S.paused ? 1 : 0;
  if (what === "version") return S.sdk ? String(S.sdk.SDK_VERSION || "") : "";
  if (what === "error") return S.lastError;
  if (what === "callback_errors") return S.errors;
  return 0;
}
function __ytgame_mock(cmd, value) { var M = GMYouTubePlayables_state.S.mockObj; return M && M.host(cmd, value) ? 1 : 0; }
