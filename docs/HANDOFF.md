# Hand-over notes

- `extensions/GMYouTubePlayables/GMYouTubePlayables.js` holds everything; `scripts/GMYouTubePlayables_API` is the public GML side. Project files are written by `tools/gen_project.py`, never by hand. `tools/html_head.html` goes into `index.html`.
- **Stopping the game:** the runner keeps `requestAnimationFrame` under a short name on `window` that changes with every build. `hook()` finds it by value and puts its own function there. GMTelegram uses the same code; both can be in one game.
- **Stopping the sound:** `g_WebAudioContext.suspend()`. The runner calls `resume()` at the first touch, so `resume` is replaced and does nothing during a pause. Waking up takes a moment: a second pause in that time must still count the sound as on (`S.waking`), or two ads in a row leave the game silent. The runner also drops every sound that starts before its audio is awake, so `thaw()` holds the game until then (300 ms at most).
- **The page:** `html_head.html` also keeps the page from scrolling: the gap that browsers leave under a canvas brought scrollbars.
- **Muting** is the master volume, not the audio context: sounds started in a suspended context would all burst out later.

## Traps

- YouTube's SDK checks that its script is the first one in the page, without `async` or `defer`. `GM_HTML5_PreHead` does that.
- Off YouTube the SDK loads fine but answers nothing. Inside any frame it believes it is on YouTube: hence the 15 s limit.
- YouTube's requests can fail with `undefined` instead of an error.
- GML counts two numbers less than 0.00001 apart as equal, also in `<`.
- Browsers allow sound only after a press. A test without one measures silence: the plans click first.

- With "keep aspect ratio" in the HTML5 options, a window of another shape squashes what Draw GUI draws after `display_set_gui_size`. The demo uses "full scale".

## Open

- A run on YouTube and in its test suite, by someone with access.
- A new version of YouTube's SDK: compare with `fake_ytgame.js`.
