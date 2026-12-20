# Testing GMYouTubePlayables

You need GameMaker with runtime 2024.14.4.268, Python, Node 22 or newer, and Edge.

```powershell
powershell -ExecutionPolicy Bypass -File tools\web\build.ps1 -Out C:\work\ytgame
```
```powershell
node tools/web/run_all.mjs C:/work/ytgame/site C:/work/ytgame/results
```

`run.mjs` starts a hidden Edge and answers every request itself, so nothing reaches the internet. `fake_ytgame.js` is a strict stand-in for YouTube's SDK: it writes `[yt-rule]` when the game breaks one of YouTube's rules. `make_plans.py` writes the plans and holds YouTube's published security rules for the page.

| Plan | What it runs |
|---|---|
| `tests_mock` | The self-test in pretend mode |
| `tests_mock_fail` | The same, every request fails |
| `tests_sdk` | The self-test with the strict stand-in, under YouTube's page rules, with two pauses from outside, one right after the other |
| `tests_sdk_fail`, `tests_sdk_fail_reason` | The same, requests fail: without a reason, as YouTube's can, and with one |
| `tests_outside` | An ordinary page; YouTube's script can't be loaded |
| `demo_phone`, `demo_desktop` | Pictures of the demo |

The self-test alone: open the game with `?autotest=1`. The browser's console ends with `RESULT=PASS` or `RESULT=FAIL`.

## On YouTube (needs your account)

- [ ] The SDK Test Suite accepts every call: first frame, ready, load, save, pause, resume, sound.
- [ ] A save is there on another device.
- [ ] Pause: leave YouTube's app and come back. The game and the music stop and go on.
- [ ] YouTube's sound switch, before the start and while playing.
- [ ] Turn the phone, also in the middle of the game.
- [ ] Ads in the phone app, also closing a rewarded ad early.
