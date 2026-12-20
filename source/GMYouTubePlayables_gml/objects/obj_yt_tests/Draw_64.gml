var _ui = ui_begin(#14181F), _t = global.gtest;
ui_text(_ui.u, _ui.u, "Self-test: " + string(_t.passed) + " passed, " + string(_t.failed) + " failed" + (_t.over ? (_t.failed == 0 ? "   PASS" : "   FAIL") : "..."), _ui.u * 1.4, _t.failed == 0 ? #7BE08A : #FF5A4F, _ui.w - _ui.u * 2);
