var _ui = ui_begin(#14181F), _u = _ui.u, _m = _u, _wide = _ui.w > _ui.h;
var _bottom = ytgame_is_mock() ? 34 : 0;    // the pretend mode's buttons
var _colw = _wide ? (_ui.w - _m * 3) * 0.5 : _ui.w - _m * 2;

// what YouTube tells us
var _y = _m;
_y += ui_text(_m, _y, "YouTube Playables", _u * 1.5, #FF5A4F) + _u * 0.2;
_y += ui_text(_m, _y, playing ? "SDK " + ytgame_sdk_version() + "   Language " + language + "   Sound " + (ytgame_is_audio_enabled() ? "on" : "off")
    : "Not in YouTube: add ?ytgame_mock=1 to the address", _u * 0.8, #C5CCD6, _colw);
_y += ui_text(_m, _y, "Coins " + string(coins) + "   Best score " + string(best), _u * 1.1, #FFD75E) + _u * 0.4;

// buttons
var _names = ["Take a coin", "Send my score", "Ad between levels", "Ad for 10 coins", "Open a video", "Music " + (music < 0 ? "on" : "off")];
var _bw = (_colw - _u * 0.5) / 2, _bh = min(_u * 2.6, (_ui.h - _bottom - _y - _u * (_wide ? 1 : 12)) / 3 - _u * 0.4), _pressed = -1;
for (var i = 0; i < 6; i++) {
    if (ui_button(_m + (i mod 2) * (_bw + _u * 0.5), _y + (i div 2) * (_bh + _u * 0.4), _bw, _bh, _names[i], #2F6FDB)) _pressed = i;
}
_y += 3 * (_bh + _u * 0.4);

switch (_pressed) {
    case 0:
        coins++;
        best = max(best, coins);
        if (loaded) save();
        break;
    case 1:
        ytgame_send_score(best, function(_r) { ui_log(_r.success ? "Score sent" : "Score not sent: " + _r.error); });
        break;
    case 2:
        ytgame_show_interstitial(function(_r) { ui_log(_r.success ? "Back from the ad request" : "No ad: " + _r.error); });
        break;
    case 3:
        ytgame_show_rewarded("ten-coins", function(_r) {
            if (_r.rewarded) {
                coins += 10;
                best = max(best, coins);
                if (loaded) save();
            }
            ui_log(_r.rewarded ? "10 coins for watching" : (_r.success ? "Closed early: no coins" : "No ad: " + _r.error));
        });
        break;
    case 4:
        ytgame_open_content("dQw4w9WgXcQ", YTGAME_VIDEO, function(_r) { ui_log(_r.success ? "Video opened" : "Not opened: " + _r.error); });
        break;
    case 5:
        if (music < 0) {
            music = audio_play_sound(tune, 1, true);
        } else {
            audio_stop_sound(music);
            music = -1;
        }
        break;
}

// the ball shows that a pause stops everything
var _px = _wide ? _m * 2 + _colw : _m, _py = _wide ? _m : _y + _u * 0.4;
var _pw = _colw, _ph = (_wide ? (_ui.h - _bottom) * 0.45 : _u * 5);
draw_set_color(#1F2631);
draw_roundrect_ext(_px, _py, _px + _pw, _py + _ph, 12, 12, false);
draw_set_color(#FF5A4F);
draw_circle(_px + _u + ball.px * (_pw - _u * 2), _py + _u + ball.py * (_ph - _u * 2), _u * 0.8, false);
_py += _ph + _u * 0.5;
ui_draw_log(_px, _py, _pw, _ui.h - _bottom - _py - _u * 0.3, _u * 0.8);
