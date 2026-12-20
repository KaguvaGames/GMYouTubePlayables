if (ui_has_switch("autotest")) {
    room_goto(rm_tests);
    exit;
}
coins = 0;
best = 0;
loaded = false;
language = "...";
tune = ui_make_tune();
music = -1;
ball = { px: 0.5, py: 0.5, vx: 0.31, vy: 0.23 };

save = function() {
    ytgame_save(json_stringify({ coins: coins, best: best }), function(_r) {
        ui_log(_r.success ? "Saved" : "Save failed: " + _r.error);
    });
};

playing = ytgame_init(function(_event) {
    // "pause" comes just before the whole game stops: the place for a last save
    if (_event.type == "pause" && loaded) save();
    ui_log("YouTube: " + _event.type + (_event.type == "audio" ? (_event.enabled ? " on" : " off") : ""));
});
ui_log(playing ? "Running in YouTube Playables" + (ytgame_is_mock() ? " (pretend mode)" : "") : "Not in YouTube Playables. Add ?ytgame_mock=1 to the address.");
ytgame_first_frame_ready();

ytgame_get_language(function(_r) { language = _r.success ? _r.language : "not known"; });

// Load first. Only then may the player start: a save before that would overwrite the old progress.
ytgame_load(function(_r) {
    if (_r.success) {
        if (_r.data != "") {
            try {
                var _save = json_parse(_r.data);
                coins = _save.coins;
                best = _save.best;
            } catch (_e) {
                ui_log("The save is damaged: starting a new one");
            }
        }
        ui_log(_r.data == "" ? "A new player" : "Loaded " + string(coins) + " coins");
    } else {
        ui_log("Load failed: " + _r.error);
    }
    loaded = _r.success;
    ytgame_game_ready();
});
