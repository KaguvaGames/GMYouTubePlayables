# GMYouTubePlayables: guide

YouTube Playables are games that run inside YouTube. This extension gives a GameMaker HTML5 game YouTube's official SDK.

## Set up

1. Copy the extension `GMYouTubePlayables` and the script `GMYouTubePlayables_API` into your project (GameMaker: *Tools > Import Local Package*, or *Add Existing*).
2. Game Options > HTML5: set WebGL to *Required*. If you fit the game to the window yourself, also set the scaling to *Full Scale*: with *Keep aspect ratio* a phone shows it squashed. The extension keeps the page from scrolling.
3. Call `ytgame_init` in the first room, and follow the order below.

The extension puts `<script src="https://www.youtube.com/game_api/v1">` first in `index.html`. Use it only in the build for YouTube: give that build its own configuration and switch the extension off in the others. In a frame on any other site, the SDK also believes that it is on YouTube, and every request would end with `TIMEOUT`.

## The order

```gml
// Create event of the first object
loaded = false;
playing = ytgame_init(function(_event) {
    if (_event.type == "pause" && loaded) save_game();     // the last chance to save: then everything stops
});
ytgame_first_frame_ready();                                // a picture is visible, also a loading picture

ytgame_load(function(_r) {
    if (_r.success) {
        loaded = true;
        if (_r.data != "") progress = json_parse(_r.data);
    }
    ytgame_game_ready();                                   // now the player can play
});

save_game = function() {
    ytgame_save(json_stringify(progress), function(_r) {
        if (!_r.success) show_debug_message("Save failed: " + _r.error);
    });
};
```

- **Load before you save.** The extension refuses a save until a load has succeeded. After a failed load, try again: saving then would replace the player's old progress.
- **The game stops by itself on YouTube's pause**: no Step, no Draw, no sound, until YouTube resumes it. The `"pause"` event runs just before. Saves you start in it are sent at once.
- **The first `delta_time` after a pause is long.** Limit it, for example `min(delta_time / 1000000, 0.1)`.
- **Sound:** when YouTube's sound is off, the master volume stays at 0, also when your game sets it. Afterwards it is what your game wanted.

## Functions

Every callback gets one struct: `success`, `error` ("" or a code), `message`, and the fields named here. It runs exactly once, at the start of a frame. A request returns `true` when it was sent, `false` when it was refused; the callback comes in both cases. Callbacks are optional except where you need the answer.

| Function | What it does |
|---|---|
| `ytgame_init([event_callback])` | Starts everything. Returns `true` inside YouTube. Events: `{type: "pause"}`, `{type: "resume"}`, `{type: "audio", enabled}` |
| `ytgame_is_available()` | Inside YouTube, or pretend mode |
| `ytgame_first_frame_ready()` | The first picture is visible. Only the first call counts |
| `ytgame_game_ready()` | The player can play now. Only the first call counts |
| `ytgame_load(callback)` | Reads the save. Answer: `data`, "" for a new player |
| `ytgame_save(text, [callback])` | Saves a text. One save at a time, 1 second apart; newer data replaces data that still waits, and both callbacks get the answer |
| `ytgame_save_is_pending()` | A save is on its way |
| `ytgame_get_language(callback)` | Answer: `language`, such as "pt-BR" |
| `ytgame_pick_language(language, yours)` | Picks the best of your languages |
| `ytgame_is_audio_enabled()` | YouTube allows sound |
| `ytgame_is_paused()` | Between pause and resume |
| `ytgame_set_auto_pause(on)` | Off: you only get the events and must stop the whole game yourself |
| `ytgame_send_score(value, [callback])` | Sends a whole number. YouTube shows the best one |
| `ytgame_show_interstitial([callback])` | An ad between two parts of the game. `success` doesn't say that an ad was shown: YouTube doesn't tell |
| `ytgame_show_rewarded(reward_id, callback)` | An ad with a reward. Answer: `rewarded`. Give the reward only when it is `true` |
| `ytgame_open_content(id, [type], [callback])` | Opens a video (`YTGAME_VIDEO`) or another playable (`YTGAME_PLAYABLE`) |
| `ytgame_log_event(name, [params], [callback])` | One of YouTube's own events; a preview of YouTube's |
| `ytgame_log_error()`, `ytgame_log_warning()` | Counts a problem in YouTube's reports |
| `ytgame_sdk_version()`, `ytgame_last_error()` | For your log |
| `ytgame_is_mock()`, `ytgame_mock_command(command, [value])` | Pretend mode, below |

Errors, also as macros such as `YTGAME_ERROR_BUSY`: `NOT_AVAILABLE` (not on YouTube, or not HTML5), `NOT_LOADED` (save before load), `BUSY` (an ad is open), `TIMEOUT` (no answer after 15 s), `INVALID_PARAMS`, `SIZE_LIMIT_EXCEEDED` (a save over 3 MiB), `API_UNAVAILABLE`, `RATE_LIMIT_EXCEEDED`, `UNKNOWN`.

Outside YouTube and on other platforms nothing happens: every request answers `NOT_AVAILABLE`, so the same game code runs everywhere. Keep another way to save there.

## Pretend mode

Open the game with `?ytgame_mock=1` in the address (from your own web server). Small buttons at the bottom pause, resume and mute the game. Saves go to the browser's own storage.

| In the address | |
|---|---|
| `ytgame_mock_lang=pt-BR` | The language |
| `ytgame_mock_audio=0` | Starts with the sound off |
| `ytgame_mock_fail=load,save,interstitial,rewarded,score,language,open,event` | These requests fail |
| `ytgame_mock_panel=0` | No buttons |

From GML, `ytgame_mock_command`: `"pause"` (value: milliseconds until it resumes, 0 = never), `"resume"`, `"audio"` (0 or 1), `"reward"` (0: the player closes the ad early), `"fail"` and `"work"` (a name from the list), `"language"`, `"clear_save"`.

## YouTube's rules

From [YouTube's documentation](https://developers.google.com/youtube/gaming/playables), read on 2026-12-19. Read the current version before you send a game in.

**Size and speed**
- First download under 30 MiB, better 15. Everything together under 250 MiB, at most 8000 files, each under 30 MiB.
- A save under 3 MiB, better 500 KiB. Playable within 5 seconds. At most 512 MB of memory.
- File names: only letters, digits, `_`, `-` and `.`. Relative addresses only.

**What the game must do**
- Call `ytgame_first_frame_ready`, then `ytgame_game_ready` only when the player can really play.
- Stop everything on pause, and follow YouTube's sound switch. Better no mute button for the whole game; separate sliders for music and effects are fine.
- Save only with `ytgame_save`. GameMaker's `ini_open`, `file_text_open_write`, `game_save` and the like write to the browser's storage, which is not allowed.
- Support English, use `ytgame_get_language`, and play with touch and with the mouse.
- Fit every shape from 9:32 to 32:9, and go on when the shape changes. No orientation lock.

**What the game must not do**
- Load anything from outside: no servers, analytics, web fonts, ad networks or `http_get`.
- Have links to other sites, share buttons, an exit button, a login, purchases, or ads that aren't YouTube's.
- Hide its code. Making it smaller is fine. So don't use a script scrambler, or a page lock that stops the game on YouTube's own hosts.

**Ads:** rewarded ads only when the player chooses them, the others only at natural breaks. Ads show only in YouTube's phone apps.

## Send a game in

YouTube takes developers by application (2026-12-19):

1. Ask for access with the Playables interest form on YouTube's developer site. You need a YouTube channel that you manage.
2. After YouTube invites you, upload the zip in the Playables developer portal, with pictures, texts and an age rating (IARC).
3. Try it with YouTube's [SDK Test Suite](https://developers.google.com/youtube/gaming/playables/certification/sdktestsuite), which also takes a game from localhost, before you send it.
4. YouTube reviews the game.

In the zip, `index.html` must be at the top. `favicon.ico` and `html5game/splash.png` aren't used by the game and can be left out.
