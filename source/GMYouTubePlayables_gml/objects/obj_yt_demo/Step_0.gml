var _dt = min(delta_time / 1000000, 0.1);
ball.px += ball.vx * _dt;
ball.py += ball.vy * _dt;
if (ball.px < 0 || ball.px > 1) { ball.vx = ball.px < 0 ? abs(ball.vx) : -abs(ball.vx); ball.px = clamp(ball.px, 0, 1); }
if (ball.py < 0 || ball.py > 1) { ball.vy = ball.py < 0 ? abs(ball.vy) : -abs(ball.vy); ball.py = clamp(ball.py, 0, 1); }
