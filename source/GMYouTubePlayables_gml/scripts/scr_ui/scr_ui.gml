// Small helpers for the demo: text in one font at any size, and buttons, on phones and desktops.

/// Call first in Draw GUI: fits the picture to the browser's window and clears it.
function ui_begin(_back) {
    var _w = window_get_width(), _h = window_get_height();
    if (os_browser != browser_not_a_browser) {
        _w = max(160, browser_width);
        _h = max(160, browser_height);
        if (window_get_width() != _w || window_get_height() != _h) window_set_size(_w, _h);
    }
    display_set_gui_size(_w, _h);
    global.ui = { w: _w, h: _h, u: clamp(min(_w / 26, _h / 24), 12, 26) };
    draw_set_alpha(1);
    draw_set_color(_back);
    draw_rectangle(0, 0, _w, _h, false);
    draw_set_font(fnt_ui);
    return global.ui;
}

/// Text _size pixels high. With _width it breaks into lines (_lines at most). Returns its height.
function ui_text(_x, _y, _text, _size, _color, _width = -1, _align = fa_left, _lines = 99) {
    var _s = _size / 40;
    draw_set_halign(_align);
    draw_set_valign(fa_top);
    draw_set_color(_color);
    if (_width < 0) {
        draw_text_transformed(_x, _y, _text, _s, _s, 0);
        return _size * 1.35;
    }
    var _words = string_split(_text, " "), _line = "", _n = 0;
    for (var i = 0; i <= array_length(_words); i++) {
        var _next = i < array_length(_words) ? (_line == "" ? _words[i] : _line + " " + _words[i]) : "";
        if (i == array_length(_words) || (string_width(_next) * _s > _width && _line != "")) {
            if (_n < _lines) draw_text_transformed(_x, _y + _n * _size * 1.35, _line, _s, _s, 0);
            _n++;
            _line = i < array_length(_words) ? _words[i] : "";
        } else {
            _line = _next;
        }
    }
    return min(_n, _lines) * _size * 1.35;
}

/// A button. True on the frame it is pressed.
function ui_button(_x, _y, _w, _h, _text, _fill, _ink = c_white) {
    var _mx = device_mouse_x_to_gui(0), _my = device_mouse_y_to_gui(0);
    var _over = _mx >= _x && _mx < _x + _w && _my >= _y && _my < _y + _h;
    var _down = _over && mouse_check_button(mb_left);
    draw_set_color(_down ? merge_color(_fill, c_black, 0.35) : _fill);
    draw_roundrect_ext(_x, _y, _x + _w - 1, _y + _h - 1, 12, 12, false);
    var _size = _h * 0.42;
    _size = min(_size, _size * (_w - 12) / max(1, string_width(_text) * _size / 40));
    ui_text(_x + _w / 2, _y + (_h - _size * 1.35) / 2, _text, _size, _ink, -1, fa_center);
    return _over && mouse_check_button_pressed(mb_left);
}

/// The last lines of what happened, newest at the bottom.
function ui_log(_text) {
    if (!variable_global_exists("ui_lines")) global.ui_lines = [];
    array_push(global.ui_lines, _text);
    if (array_length(global.ui_lines) > 12) array_delete(global.ui_lines, 0, 1);
    show_debug_message("DEMO " + _text);
}
function ui_draw_log(_x, _y, _w, _h, _size, _new = #FFFFFF, _old = #9AA4B2) {
    if (!variable_global_exists("ui_lines")) return;
    var _room = floor(_h / (_size * 1.35)), _n = array_length(global.ui_lines);
    for (var i = max(0, _n - _room); i < _n; i++) {
        ui_text(_x, _y, global.ui_lines[i], _size, i == _n - 1 ? _new : _old, _w, fa_left, 1);
        _y += _size * 1.35;
    }
}

/// A short looped tune, made here so that the demo needs no sound file.
function ui_make_tune() {
    var _rate = 22050, _notes = [392, 494, 587, 494, 440, 523, 659, 523], _len = _rate div 4, _n = _len * 8;
    // 8-bit samples: GameMaker's HTML5 runner (2024.14) plays 16-bit ones moved down and cut off
    var _b = buffer_create(_n, buffer_fixed, 1);
    for (var i = 0; i < _n; i++) {
        var _t = i mod _len;
        var _v = sin(i / _rate * 2 * pi * _notes[i div _len]) * 127 * exp(-_t / 2500) * min(1, _t / 60);
        buffer_write(_b, buffer_u8, 128 + round(_v));
    }
    var _snd = audio_create_buffer_sound(_b, buffer_u8, _rate, 0, _n, audio_mono);
    audio_sound_gain(_snd, 0.18, 0);
    return _snd;
}

/// True when the page's address (or the command line) has name=1 or -name.
function ui_has_switch(_name) {
    for (var i = 0; i <= parameter_count(); i++) {
        var _p = string(parameter_string(i));
        if (_p == _name + "=1" || _p == "?" + _name + "=1" || _p == "-" + _name) return true;
    }
    return false;
}
