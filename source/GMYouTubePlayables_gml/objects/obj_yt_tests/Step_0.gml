frames++;
if (resumed != undefined && at_pause != undefined && global.gtest.pending > 0) {
    var _waits = false;
    for (var i = 0; i < array_length(global.gtest.calls); i++) if (global.gtest.calls[i].runs == 0) _waits = true;
    if (!_waits) global.gtest.pending = 0;
}
test_step();
