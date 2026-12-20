// A strict stand-in for YouTube's Playables SDK (https://www.youtube.com/game_api/v1). Not YouTube's code: written from the
// public reference. It logs every call as "[yt] ..." and complains about broken rules as "[yt-rule] ...".
(function () {
  var q = new URLSearchParams(location.search), L = function () { console.log("[yt] " + Array.prototype.join.call(arguments, " ")); };
  var rule = function (s) { console.log("[yt-rule] " + s); };
  var E = { UNKNOWN: 0, API_UNAVAILABLE: 1, INVALID_PARAMS: 2, SIZE_LIMIT_EXCEEDED: 3, RATE_LIMIT_EXCEEDED: 4 };
  class SdkError extends Error { constructor(t, m) { super(m); this.name = "SdkError"; this.errorType = t; } }
  var fail = (q.get("yt_fail") || "").split(","), bad = function (n) { return fail.indexOf(n) >= 0; };
  var late = function (v, ms) { return new Promise(function (r) { setTimeout(function () { r(v); }, ms || 60); }); };
  var no = function (t, m) { return late(0).then(function () { throw q.get("yt_undefined_error") ? undefined : new SdkError(t, m); }); };
  var S = { first: false, ready: false, loaded: false, audio: q.get("yt_audio") !== "0", paused: false, on: { audio: null, pause: null, resume: null } };
  var get = function () { try { return sessionStorage.getItem("__yt_save") || q.get("yt_save") || ""; } catch (e) { return ""; } };
  // rules the game must follow: no Page Visibility API, no other saves, no navigator.language
  var add = document.addEventListener; document.addEventListener = function (t) { if (t === "visibilitychange") rule("visibilitychange listener: " + (new Error().stack.split("\n")[2] || "").trim()); return add.apply(this, arguments); };
  var set = Storage.prototype.setItem; Storage.prototype.setItem = function (k) { if (k !== "__yt_save") rule((this === window.localStorage ? "local" : "session") + "Storage write: " + k); return set.apply(this, arguments); };
  window.ytgame = {
    IN_PLAYABLES_ENV: q.get("yt_env") !== "0", SDK_VERSION: "fake", SdkErrorType: E, SdkError: SdkError,
    game: {
      firstFrameReady: function () { L("firstFrameReady"); if (S.first) rule("firstFrameReady twice"); S.first = true; },
      gameReady: function () { L("gameReady"); if (!S.first) rule("gameReady before firstFrameReady"); if (S.ready) rule("gameReady twice"); S.ready = true; },
      loadData: function () { L("loadData"); if (bad("load")) return no(E.API_UNAVAILABLE, "load failed"); return late(get(), 120).then(function (d) { S.loaded = true; return d; }); },
      saveData: function (d) {
        L("saveData", typeof d, String(d).length, String(d).slice(0, 200));
        if (!S.loaded) { rule("saveData before loadData finished"); return no(E.API_UNAVAILABLE, "load first"); }
        if (typeof d !== "string" || (d.isWellFormed && !d.isWellFormed())) return no(E.INVALID_PARAMS, "not a well-formed string");
        if (d.length * 2 > 3 * 1048576) return no(E.SIZE_LIMIT_EXCEEDED, "over 3 MiB");
        if (bad("save")) return no(E.API_UNAVAILABLE, "save failed");
        return late().then(function () { set.call(sessionStorage, "__yt_save", d); });
      }
    },
    system: {
      getLanguage: function () { L("getLanguage"); return bad("lang") ? no(E.UNKNOWN, "no language") : late(q.get("yt_lang") || "pt-BR"); },
      isAudioEnabled: function () { return S.audio; },
      onAudioEnabledChange: function (f) { L("onAudioEnabledChange set"); S.on.audio = f; return function () { S.on.audio = null; }; },
      onPause: function (f) { L("onPause set"); S.on.pause = f; return function () { S.on.pause = null; }; },
      onResume: function (f) { L("onResume set"); S.on.resume = f; return function () { S.on.resume = null; }; }
    },
    engagement: {
      ContentType: { VIDEO: 0, PLAYABLE: 1 },
      sendScore: function (s) { L("sendScore", JSON.stringify(s)); return !s || !Number.isSafeInteger(s.value) ? no(E.INVALID_PARAMS, "score") : bad("score") ? no(E.API_UNAVAILABLE, "score failed") : late(); },
      openYTContent: function (c) { L("openYTContent", JSON.stringify(c)); return c && c.id ? late() : no(E.INVALID_PARAMS, "id"); }
    },
    ads: {
      requestInterstitialAd: function () { L("requestInterstitialAd"); return bad("ad") ? no(E.API_UNAVAILABLE, "no ad") : late(0, 400); },
      requestRewardedAd: function (id) { L("requestRewardedAd", JSON.stringify(id)); if (typeof id !== "string" || !id) return no(E.INVALID_PARAMS, "reward id"); return bad("ad") ? no(E.API_UNAVAILABLE, "no ad") : late(q.get("yt_reward") !== "0", 400); }
    },
    events: { logCoreEvent: function (n, p) { L("logCoreEvent", n, JSON.stringify(p)); return /^[A-Z_]+$/.test(n) ? late() : no(E.INVALID_PARAMS, "event name"); } },
    health: { logError: function () { L("logError"); }, logWarning: function () { L("logWarning"); } }
  };
  window.__yt = { state: S,
    pause: function () { console.log("[yt-host] pause"); S.paused = true; S.on.pause && S.on.pause(); }, resume: function () { console.log("[yt-host] resume"); S.paused = false; S.on.resume && S.on.resume(); },
    audio: function (b) { console.log("[yt-host] audio " + b); S.audio = b; S.on.audio && S.on.audio(b); } };
})();
