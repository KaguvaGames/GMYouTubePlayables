"""Writes plans/*.json for run.mjs.   python tools/web/make_plans.py"""
import json, os
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "plans"); os.makedirs(D, exist_ok=True)
# the rules YouTube publishes for a Playable's page (developers.google.com/youtube/gaming/playables)
CSP = "default-src 'none'; script-src 'report-sample' 'self' 'unsafe-eval' 'unsafe-inline' blob: https://www.youtube.com/game_api/v0 https://www.youtube.com/game_api/v0/ https://www.youtube.com/game_api/v1 https://www.youtube.com/game_api/v1/; object-src 'none'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' blob: data:; media-src 'self' blob:; font-src 'self' data: https://fonts.googleapis.com https://fonts.gstatic.com; connect-src 'self' blob: data:; sandbox allow-pointer-lock allow-same-origin allow-scripts; base-uri 'self'; manifest-src 'self'; worker-src 'self' blob:"
YT = {"https://www.youtube.com/game_api/v1": "../fake_ytgame.js"}
IN = dict(origin="https://abc.usercontent.goog", csp=CSP, fake=YT)      # as inside YouTube, with the strict stand-in
OUT = dict(origin="https://game.example.com")                           # an ordinary page; YouTube's script can't be reached
END = [{"until": "RESULT=", "timeout": 120000}, {"wait": 300}, {"shot": "end"}]
P = {
    "tests_mock": dict(OUT, url="/index.html?autotest=1&ytgame_mock=1", steps=END),
    "tests_sdk": dict(IN, url="/index.html?autotest=1", steps=[{"until": "TEST please pause", "timeout": 120000}, {"eval": "__yt.pause()"}, {"wait": 300}, {"eval": "__yt.resume();__yt.pause()"}, {"wait": 2000}, {"eval": "__yt.resume()"}] + END),
    "tests_sdk_fail": dict(IN, url="/index.html?autotest=1&yt_fail=load,ad,score,lang&yt_undefined_error=1", steps=END),
    "tests_sdk_fail_reason": dict(IN, url="/index.html?autotest=1&yt_fail=load,ad,score,lang", steps=END),
    "tests_mock_fail": dict(OUT, url="/index.html?autotest=1&ytgame_mock=1&ytgame_mock_fail=load,interstitial,rewarded,score,language", steps=END),
    "tests_outside": dict(OUT, url="/index.html?autotest=1", steps=END),
    "demo_phone": dict(OUT, url="/index.html?ytgame_mock=1", size=[412, 780, 1, True], steps=[{"until": "game ready", "timeout": 180000}, {"wait": 1500}, {"shot": "phone"}]),
    "demo_desktop": dict(IN, size=[1280, 720], steps=[{"until": "gameReady", "timeout": 180000}, {"wait": 1500}, {"shot": "desktop"}]),
}
for n, p in P.items():
    # browsers allow sound only after a press
    if n.startswith("tests"): p["steps"] = [{"until": "TEST inside", "timeout": 180000}, {"click": [640, 300]}] + p["steps"]
    p.update(timeout=600000, stopOnTimeout=True); p.setdefault("fake", {})
    json.dump(p, open(os.path.join(D, n + ".json"), "w", newline="\n"), indent=1)
