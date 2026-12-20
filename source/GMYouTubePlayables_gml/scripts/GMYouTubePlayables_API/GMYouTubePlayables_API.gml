// GMYouTubePlayables 1.0.0 - YouTube Playables for GameMaker HTML5 games. Guide: docs/GUIDE.md.
//
// Every callback gets one struct with success (bool), error ("" or a code) and message, and runs once, at the start
// of a frame. Outside YouTube, and on other targets, every request answers with error "NOT_AVAILABLE".

#macro YTGAME_VERSION "1.0.0"

#macro YTGAME_ERROR_NOT_AVAILABLE "NOT_AVAILABLE"
#macro YTGAME_ERROR_NOT_LOADED "NOT_LOADED"
#macro YTGAME_ERROR_BUSY "BUSY"
#macro YTGAME_ERROR_TIMEOUT "TIMEOUT"
#macro YTGAME_ERROR_INVALID_PARAMS "INVALID_PARAMS"
#macro YTGAME_ERROR_SIZE_LIMIT "SIZE_LIMIT_EXCEEDED"
#macro YTGAME_ERROR_API_UNAVAILABLE "API_UNAVAILABLE"
#macro YTGAME_ERROR_RATE_LIMIT "RATE_LIMIT_EXCEEDED"
#macro YTGAME_ERROR_UNKNOWN "UNKNOWN"

#macro YTGAME_VIDEO "video"
#macro YTGAME_PLAYABLE "playable"

function __ytgame_on_web() {
    return os_browser != browser_not_a_browser && os_type != os_operagx;
}

function __ytgame_wrap(_cb) {
    if (_cb == undefined) return undefined;
    return method({ user_cb: _cb }, function(_json) {
        var _data = json_parse(_json);
        user_cb(_data);
    });
}

/// Answers "not available" in the next frame.
function __ytgame_no(_cb, _data = {}) {
    if (_cb == undefined) return false;
    _data.success = false;
    _data.error = YTGAME_ERROR_NOT_AVAILABLE;
    _data.message = "YouTube Playables needs an HTML5 build";
    call_later(1, time_source_units_frames, method({ user_cb: _cb, data: _data }, function() { user_cb(data); }));
    return false;
}

/// @desc Starts the extension; call it first. Returns true inside YouTube Playables (or in pretend mode).
/// @param {Function} [event_callback]  gets { type: "pause" }, { type: "resume" } and { type: "audio", enabled }
function ytgame_init(_event_cb = undefined) {
    if (!__ytgame_on_web()) return false;
    __ytgame_event_callback(_event_cb, true);
    var _ok = __ytgame_init(method(undefined, function(_json) {
        var _event = json_parse(_json);
        if (_event.type == "audio") __ytgame_sound(_event.enabled);
        var _f = __ytgame_event_callback();
        if (_f != undefined) _f(_event);
    })) > 0;
    if (_ok && !ytgame_is_audio_enabled()) __ytgame_sound(false);
    return _ok;
}

/// @desc True when the game runs in YouTube Playables, or in pretend mode.
function ytgame_is_available() { return __ytgame_on_web() && __ytgame_state("available") > 0; }

/// @desc True in pretend mode (?ytgame_mock=1 in the page's address).
function ytgame_is_mock() { return __ytgame_on_web() && __ytgame_state("mock") > 0; }

/// @desc The version text of YouTube's SDK, "" without it.
function ytgame_sdk_version() { return __ytgame_on_web() ? string(__ytgame_state("version")) : ""; }

/// @desc The last error as text, for your log.
function ytgame_last_error() { return __ytgame_on_web() ? string(__ytgame_state("error")) : YTGAME_ERROR_NOT_AVAILABLE; }

/// @desc Tell YouTube that the first picture (also a loading screen) is visible.
function ytgame_first_frame_ready() { return __ytgame_on_web() && __ytgame_first_frame() > 0; }

/// @desc Tell YouTube that the player can play now. Sends the first frame message too if you didn't.
function ytgame_game_ready() { return __ytgame_on_web() && __ytgame_game_ready() > 0; }

/// @desc True while YouTube lets the game make sound.
function ytgame_is_audio_enabled() { return !__ytgame_on_web() || __ytgame_state("audio") > 0; }

/// @desc True between YouTube's pause and resume.
function ytgame_is_paused() { return __ytgame_on_web() && __ytgame_state("paused") > 0; }

/// @desc On (default): YouTube's pause stops the whole game and its sound. Off: you only get the event.
function ytgame_set_auto_pause(_on) { if (__ytgame_on_web()) __ytgame_auto_pause(_on ? 1 : 0); }

/// @desc Reads the player's save. The answer has data: your text, "" for a new player.
function ytgame_load(_cb) {
    if (!__ytgame_on_web()) return __ytgame_no(_cb, { data: "" });
    return __ytgame_load(__ytgame_wrap(_cb)) > 0;
}

/// @desc Saves a text (at most 3 MiB). Works only after a ytgame_load that succeeded.
function ytgame_save(_text, _cb = undefined) {
    if (!__ytgame_on_web()) return __ytgame_no(_cb);
    return __ytgame_save(string(_text), __ytgame_wrap(_cb)) > 0;
}

/// @desc True while a save is on its way.
function ytgame_save_is_pending() { return __ytgame_on_web() && __ytgame_save_pending() > 0; }

/// @desc Asks for the player's language. The answer has language, such as "en-US" or "pt-BR".
function ytgame_get_language(_cb) {
    if (!__ytgame_on_web()) return __ytgame_no(_cb, { language: "en" });
    return __ytgame_language(__ytgame_wrap(_cb)) > 0;
}

/// @desc Picks the best of your languages: "pt-BR" takes "pt-BR", then "pt", then any "pt-...", then the first one.
/// @param {String} language  from ytgame_get_language
/// @param {Array<String>} yours  such as ["en", "es", "pt-BR"]
function ytgame_pick_language(_language, _yours) {
    var _want = string_lower(string_replace_all(string(_language), "_", "-"));
    var _base = string_split(_want, "-")[0];
    var _n = array_length(_yours);
    for (var i = 0; i < _n; i++) if (string_lower(_yours[i]) == _want) return _yours[i];
    for (var i = 0; i < _n; i++) if (string_lower(_yours[i]) == _base) return _yours[i];
    for (var i = 0; i < _n; i++) if (string_split(string_lower(_yours[i]), "-")[0] == _base) return _yours[i];
    return _n > 0 ? _yours[0] : "en";
}

/// @desc Sends a score (a whole number). YouTube keeps the best one.
function ytgame_send_score(_value, _cb = undefined) {
    if (!__ytgame_on_web()) return __ytgame_no(_cb);
    return __ytgame_score(_value, __ytgame_wrap(_cb)) > 0;
}

/// @desc Asks for an ad between two parts of the game. success only says that YouTube took the request.
function ytgame_show_interstitial(_cb = undefined) {
    if (!__ytgame_on_web()) return __ytgame_no(_cb);
    return __ytgame_interstitial(__ytgame_wrap(_cb)) > 0;
}

/// @desc Asks for an ad with a reward. Give the reward only when rewarded is true.
/// @param {String} reward_id  your own name of the reward, such as "extra-life"
function ytgame_show_rewarded(_reward_id, _cb) {
    if (!__ytgame_on_web()) return __ytgame_no(_cb, { rewarded: false });
    return __ytgame_rewarded(string(_reward_id), __ytgame_wrap(_cb)) > 0;
}

/// @desc Opens a YouTube video or another playable.
/// @param {String} id  the video's or playable's id
/// @param {String} type  YTGAME_VIDEO or YTGAME_PLAYABLE
function ytgame_open_content(_id, _type = YTGAME_VIDEO, _cb = undefined) {
    if (!__ytgame_on_web()) return __ytgame_no(_cb);
    return __ytgame_open(string(_id), _type, __ytgame_wrap(_cb)) > 0;
}

/// @desc Reports one of YouTube's own events (a preview feature of YouTube's).
function ytgame_log_event(_name, _params = {}, _cb = undefined) {
    if (!__ytgame_on_web()) return __ytgame_no(_cb);
    return __ytgame_log_event(string(_name), json_stringify(_params), __ytgame_wrap(_cb)) > 0;
}

/// @desc Tells YouTube that something went wrong in the game (it counts them, no text is sent).
function ytgame_log_error() { return __ytgame_on_web() && __ytgame_health(0) > 0; }

/// @desc The same for a lighter problem.
function ytgame_log_warning() { return __ytgame_on_web() && __ytgame_health(1) > 0; }

/// @desc Pretend mode only: play YouTube's part. See the guide for the commands.
function ytgame_mock_command(_command, _value = 0) { return __ytgame_on_web() && __ytgame_mock(_command, _value) > 0; }

function __ytgame_event_callback(_cb = undefined, _set = false) {
    static _kept = undefined;
    if (_set) _kept = _cb;
    return _kept;
}

/// YouTube's sound switch: the master volume stays at 0, also when the game sets it, and comes back as the game wants it.
function __ytgame_sound(_on) {
    static _watch = undefined;
    static _kept = { gain: 1 };
    if (!_on) {
        if (_watch != undefined) return;
        _kept.gain = audio_get_master_gain(0);
        audio_master_gain(0);
        _watch = call_later(1, time_source_units_frames, method(_kept, function() {
            var _gain = audio_get_master_gain(0);
            if (_gain > 0) {
                gain = _gain;
                audio_master_gain(0);
            }
        }), true);
    } else if (_watch != undefined) {
        call_cancel(_watch);
        _watch = undefined;
        audio_master_gain(_kept.gain);
    }
}
