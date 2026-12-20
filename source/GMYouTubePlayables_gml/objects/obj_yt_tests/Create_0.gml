// ?autotest=1, with one of: ?ytgame_mock=1 (pretend mode), a strict stand-in for YouTube's SDK (tools/web), or nothing.
// "fail" in the address (ytgame_mock_fail= or yt_fail=) makes requests fail.
frames = 0;
events = [];
tune = ui_make_tune();
voice = -1;
at_pause = undefined;
big = undefined;
saved = "";

failing = false;
no_reason = false;
for (var i = 0; i <= parameter_count(); i++) {
    if (string_pos("_fail=", string(parameter_string(i))) > 0) failing = true;
    if (string_pos("yt_undefined_error", string(parameter_string(i))) > 0) no_reason = true;    // YouTube's SDK can fail without an error
}

inside = ytgame_init(function(_event) {
    array_push(events, _event.type);
    if (_event.type == "pause") {
        at_pause = { time: get_timer(), frames: frames, position: voice < 0 ? 0 : audio_sound_get_track_position(voice) };
        if (saved != "") ytgame_save("from the pause", function(_r) { test_equal(_r.error, "", "a save in the pause event"); saved = "from the pause"; });
    }
    if (_event.type == "resume" && at_pause != undefined) {
        resumed = { gap: (get_timer() - at_pause.time) / 1000, frames: frames - at_pause.frames,
            position: voice < 0 ? 0 : audio_sound_get_track_position(voice) - at_pause.position };
    }
});
resumed = undefined;
mock = ytgame_is_mock();
show_debug_message("TEST inside " + string(inside) + " mock " + string(mock) + " failing " + string(failing) + " sdk " + ytgame_sdk_version());
// waits for YouTube's pause and resume; tools/web/run.mjs presses them when it reads this line
ask_pause = function() {
    resumed = undefined;
    if (mock) ytgame_mock_command("pause", 1500); else show_debug_message("TEST please pause");
};

var _steps = [
    function() {
        test_equal(ytgame_pick_language("pt-BR", ["en", "pt", "pt-BR"]), "pt-BR", "pick the same");
        test_equal(ytgame_pick_language("pt-BR", ["en", "pt"]), "pt", "pick the language");
        test_equal(ytgame_pick_language("es-419", ["en", "es-ES"]), "es-ES", "pick a neighbour");
        test_equal(ytgame_pick_language("ja", ["en", "es"]), "en", "pick the first");
        test_equal(ytgame_pick_language("", []), "en", "pick from nothing");
        test_check(ytgame_is_available() == inside, "is_available");
        test_check(!ytgame_is_paused(), "not paused at the start");
    }
];

if (!inside) {
    array_push(_steps, function() {
        // outside: nothing happens, every request answers once
        test_check(!ytgame_first_frame_ready() && !ytgame_game_ready() && !ytgame_log_error() && !ytgame_mock_command("pause"), "harmless outside");
        test_check(ytgame_is_audio_enabled(), "sound is allowed outside");
        test_check(!ytgame_load(test_cb("load", function(_r) { test_equal(_r.error, "NOT_AVAILABLE", "load outside"); test_equal(_r.data, "", "no data"); })), "load returns false");
        ytgame_save("x", test_cb("save", function(_r) { test_equal(_r.error, "NOT_AVAILABLE", "save outside"); }));
        ytgame_get_language(test_cb("language", function(_r) { test_equal(_r.language, "en", "language outside"); }));
        ytgame_send_score(5, test_cb("score", function(_r) { test_check(!_r.success, "score outside"); }));
        ytgame_show_interstitial(test_cb("ad", function(_r) { test_check(!_r.success, "ad outside"); }));
        ytgame_show_rewarded("a", test_cb("rewarded", function(_r) { test_check(!_r.success && !_r.rewarded, "no reward outside"); }));
        ytgame_open_content("a", YTGAME_VIDEO, test_cb("open", function(_r) { test_check(!_r.success, "open outside"); }));
        ytgame_log_event("A", {}, test_cb("event", function(_r) { test_check(!_r.success, "event outside"); }));
        ytgame_save("no callback");
    });
} else if (failing) {
    array_push(_steps, function() {
        ytgame_game_ready();
        ytgame_load(test_cb("load", function(_r) { test_equal(_r.error, no_reason ? "UNKNOWN" : "API_UNAVAILABLE", "failed load"); test_check(string_length(_r.message) > 0, "a message"); }));
    }, function() {
        ytgame_save("x", test_cb("save", function(_r) { test_equal(_r.error, "NOT_LOADED", "a save after a failed load is refused"); }));
        ytgame_send_score(1, test_cb("score", function(_r) { test_check(!_r.success, "failed score"); }));
        ytgame_get_language(test_cb("language", function(_r) { test_check(!_r.success, "failed language"); test_equal(_r.language, "en", "English instead"); }));
        ytgame_show_interstitial(test_cb("ad", function(_r) { test_check(!_r.success, "failed ad"); }));
    }, function() {
        ytgame_show_rewarded("a", test_cb("rewarded", function(_r) { test_check(!_r.success && !_r.rewarded, "failed ad gives no reward"); }));
    });
} else {
    array_push(_steps, function() {
        ytgame_save("too early", test_cb("early save", function(_r) { test_equal(_r.error, "NOT_LOADED", "a save before loading is refused"); }));
        test_check(ytgame_first_frame_ready(), "first frame");
        test_check(!ytgame_first_frame_ready(), "first frame only once");
        ytgame_load(test_cb("load 1", function(_r) { test_check(_r.success, "load"); test_equal(_r.data, "", "a new player has no data"); }));
        ytgame_load(test_cb("load 2", function(_r) { test_check(_r.success, "two loads at once"); }));
    }, function() {
        test_check(ytgame_game_ready(), "game ready");
        test_check(!ytgame_game_ready(), "game ready only once");
        ytgame_get_language(test_cb("language", function(_r) { test_check(_r.success && string_length(_r.language) >= 2, "language " + _r.language); }));
        saved = "{\"name\":\"Ana 😀 漢字 \\\" \\\\ ñ\",\"coins\":12}";
        ytgame_save("old", test_cb("save 1", function(_r) { test_check(_r.success, "save 1"); }));
        ytgame_save("replaced", test_cb("save 2", function(_r) { test_check(_r.success, "save 2 (replaced)"); }));
        ytgame_save(saved, test_cb("save 3", function(_r) { test_check(_r.success, "save 3"); }));
        test_check(ytgame_save_is_pending(), "a save is pending");
    }, function() {
        test_check(!ytgame_save_is_pending(), "no save is pending");
        ytgame_load(test_cb("load 3", function(_r) { test_equal(_r.data, saved, "the same text comes back"); }));
    }, function() {
        big = string_repeat("0123456789", 320000);
        ytgame_save(big, test_cb("big save", function(_r) { test_equal(_r.error, "SIZE_LIMIT_EXCEEDED", "a save over 3 MiB"); }));
        big = string_repeat("ñ", 1600000);
        ytgame_save(big, test_cb("big save 2", function(_r) { test_equal(_r.error, "SIZE_LIMIT_EXCEEDED", "bytes count, not letters"); }));
        big = string_repeat("0123456789", 100000);
        ytgame_save(big, test_cb("1 MB save", function(_r) { test_check(_r.success, "a save of 1 MB"); }));
    }, function() {
        ytgame_load(test_cb("load 1 MB", function(_r) { test_check(_r.data == big, "1 MB comes back"); }));
        ytgame_send_score(1234, test_cb("score", function(_r) { test_check(_r.success, "score"); }));
        ytgame_send_score(int64(99), test_cb("score int64", function(_r) { test_check(_r.success, "int64 score"); }));
        ytgame_send_score(1.5, test_cb("score 1.5", function(_r) { test_equal(_r.error, "INVALID_PARAMS", "half a point"); }));
        ytgame_send_score(power(2, 60), test_cb("score 2^60", function(_r) { test_equal(_r.error, "INVALID_PARAMS", "a score over 2^53"); }));
        ytgame_open_content("abc", YTGAME_VIDEO, test_cb("open", function(_r) { test_check(_r.success, "open a video"); }));
        ytgame_open_content("abc", YTGAME_PLAYABLE, test_cb("open 2", function(_r) { test_check(_r.success, "open a playable"); }));
        ytgame_open_content("", YTGAME_VIDEO, test_cb("open 3", function(_r) { test_equal(_r.error, "INVALID_PARAMS", "open nothing"); }));
        ytgame_log_event("LEVEL_END", { level: 3, won: true }, test_cb("event", function(_r) { test_check(_r.success, "event"); }));
        test_check(ytgame_log_error() && ytgame_log_warning(), "health");
        ytgame_save("no callback");
    }, function() {
        ytgame_show_interstitial(test_cb("interstitial", function(_r) { test_check(_r.success, "interstitial"); }));
        ytgame_show_interstitial(test_cb("second ad", function(_r) { test_equal(_r.error, "BUSY", "two ads at once"); }));
    }, function() {
        ytgame_show_rewarded("", test_cb("no id", function(_r) { test_equal(_r.error, "INVALID_PARAMS", "an ad without an id"); }));
        ytgame_show_rewarded("ten-coins", test_cb("rewarded", function(_r) { test_check(_r.success && _r.rewarded, "a reward"); }));
    }, function() {
        voice = audio_play_sound(tune, 1, true);
        test_wait(function() { return audio_sound_get_track_position(voice) > 0.05; });
    }, function() {
        test_check(audio_sound_get_track_position(voice) > 0.05, "the sound plays (" + string(audio_sound_get_track_position(voice)) + " s)");
        global.gtest.pending++;             // waits for the resume event
        ask_pause();
    }, function() {
        test_check(resumed.gap > 1200, "the pause lasted " + string(resumed.gap) + " ms");
        test_check(resumed.frames <= 2, "no frames in the pause (" + string(resumed.frames) + ")");
        test_check(abs(resumed.position) < 0.4, "the sound stood still (" + string(resumed.position) + " s)");
        test_check(!ytgame_is_paused(), "playing again");
        saved = "from the pause";
        mark = audio_sound_get_track_position(voice);
        test_wait(function() { return abs(audio_sound_get_track_position(voice) - mark) > 0.05; });
    }, function() {
        test_check(abs(audio_sound_get_track_position(voice) - mark) > 0.05, "the sound goes on");
        ytgame_load(test_cb("load after the pause", function(_r) { test_equal(_r.data, "from the pause", "the save made in the pause event"); }));
    }, function() {
        if (mock) {
            audio_master_gain(0.5);
            ytgame_mock_command("audio", 0);
            test_hold(10);
        }
    }, function() {
        if (!mock) return;
        test_check(!ytgame_is_audio_enabled(), "YouTube's sound off");
        test_equal(audio_get_master_gain(0), 0, "the game is silent");
        audio_master_gain(0.25);            // a volume slider in the game while YouTube is muted
        test_hold(5);
    }, function() {
        if (!mock) return;
        test_equal(audio_get_master_gain(0), 0, "the game can't turn the sound on");
        ytgame_mock_command("audio", 1);
        ytgame_mock_command("reward", 0);
        test_hold(10);
        ytgame_show_rewarded("ten-coins", test_cb("closed ad", function(_r) { test_check(_r.success && !_r.rewarded, "an ad closed early"); }));
    }, function() {
        if (!mock) return;
        test_check(ytgame_is_audio_enabled(), "YouTube's sound on");
        test_equal(audio_get_master_gain(0), 0.25, "the volume that the game wants is back");
        ytgame_set_auto_pause(false);
        ytgame_mock_command("pause");
        mark = frames;
        test_hold(8);
    }, function() {
        if (!mock) return;
        test_check(ytgame_is_paused() && frames > mark + 5, "without auto pause the frames go on");
        ytgame_mock_command("resume");
        test_hold(3);
    }, function() {
        ytgame_set_auto_pause(true);
        test_check(!ytgame_is_paused(), "resumed");
        test_check(array_length(events) >= 2, string(array_length(events)) + " events");
    });
}
test_begin(_steps);
