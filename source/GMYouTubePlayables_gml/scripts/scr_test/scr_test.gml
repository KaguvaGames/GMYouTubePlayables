// The self-test's frame: steps run one after the other; each waits for its callbacks, and every callback must run once.

function test_begin(_steps) {
    global.gtest = { steps: _steps, at: -1, pending: 0, hold: 0, passed: 0, failed: 0, waited: 0, calls: [], over: false, ready: undefined, ready_waited: 0 };
}

function test_check(_ok, _what) {
    if (_ok) {
        global.gtest.passed++;
        show_debug_message("TEST ok    " + _what);
    } else {
        global.gtest.failed++;
        show_debug_message("TEST FAIL  " + _what);
    }
    return _ok;
}

function test_equal(_is, _want, _what) {
    return test_check(is_string(_is) == is_string(_want) && _is == _want, _what + " (" + string(_is) + ")" + (_is == _want ? "" : ", wanted " + string(_want)));
}

/// A callback that must run exactly once.
function test_cb(_what, _fn) {
    var _c = { what: _what, runs: 0, fn: _fn };
    array_push(global.gtest.calls, _c);
    global.gtest.pending++;
    return method(_c, function(_r) {
        runs++;
        if (runs > 1) return;
        global.gtest.pending--;
        fn(_r);
    });
}

/// Keeps the step going for some frames.
function test_hold(_frames) { global.gtest.hold = max(global.gtest.hold, _frames); }

/// Keeps the step going until _fn returns true (25 seconds at most; the next step checks the result).
function test_wait(_fn) { global.gtest.ready = _fn; global.gtest.ready_waited = 0; }

function test_step() {
    var _t = global.gtest;
    if (_t.over) return;
    if (_t.hold > 0) { _t.hold--; return; }
    if (_t.ready != undefined) {
        var _fn = _t.ready;
        _t.ready_waited++;
        if (!_fn() && _t.ready_waited < 60 * 25) return;
        _t.ready = undefined;
    }
    if (_t.pending > 0) {
        _t.waited++;
        if (_t.waited < 60 * 25) return;
        for (var i = 0; i < array_length(_t.calls); i++) if (_t.calls[i].runs == 0) test_check(false, "no answer: " + _t.calls[i].what);
        _t.pending = 0;
    }
    _t.waited = 0;
    _t.at++;
    if (_t.at < array_length(_t.steps)) {
        _t.steps[_t.at]();
        return;
    }
    var _wrong = 0;
    for (var i = 0; i < array_length(_t.calls); i++) if (_t.calls[i].runs != 1) _wrong++;
    test_check(_wrong == 0, "every callback ran once (" + string(array_length(_t.calls)) + " callbacks, " + string(_wrong) + " wrong)");
    _t.over = true;
    show_debug_message("RESULT=" + (_t.failed == 0 ? "PASS" : "FAIL") + " passed " + string(_t.passed) + " failed " + string(_t.failed));
}
