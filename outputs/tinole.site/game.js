'use strict';
// Input and physics use normalized coordinates, even across orientation changes.
function catchStars(onStop) {
  const field = document.getElementById('field'),
    g = field.getContext('2d');
  const game = document.getElementById('game');
  const points = document.getElementById('points'),
    timer = document.getElementById('remaining');
  const progress = document.querySelector('.progress i');
  const directions = new Set();
  let running = false,
    player,
    target,
    drops,
    pops,
    total,
    elapsed,
    next,
    last,
    request,
    facing,
    jump;
  let w, h, k, ground;
  const duration = 30;
  function resize() {
    h = Math.max(320, Math.round((200 * innerHeight) / innerWidth));
    w = Math.round((h * innerWidth) / innerHeight);
    field.width = w;
    field.height = h;
    g.imageSmoothingEnabled = false;
    k = Math.min(1, w / 333, h / 356);
    ground = h * 0.928;
    if (!game.hidden) draw();
  }
  function spawn() {
    const special = Math.random() < 0.19;
    drops.push({
      x: total === 0 && elapsed < 0.2 ? 0.5 : 0.065 + 0.87 * Math.random(),
      y: 0.005,
      speed: (0.27 + 0.0046 * elapsed + 0.085 * Math.random()) * (special ? 1.14 : 1),
      special,
      seed: Math.random() * 28,
    });
    next += 0.68 - 0.009 * elapsed + Math.random() * 0.16;
  }
  function update(dt) {
    elapsed += dt;
    jump = Math.max(0, jump - dt);
    if (elapsed >= next && elapsed < duration - 1.7) spawn();
    const dir = Number(directions.has('ArrowRight')) - Number(directions.has('ArrowLeft'));
    const limit = (20 * k) / w;
    if (dir) target = player + dir * dt * 0.9;
    const before = player;
    player = Math.max(
      limit,
      Math.min(
        1 - limit,
        player + Math.sign(target - player) * Math.min(Math.abs(target - player), dt * 1.65),
      ),
    );
    if (Math.abs(before - player) > 0.0002) facing = before > player ? 1 : -1;
    for (const star of drops) {
      star.y += star.speed * dt;
      const y = star.y * h;
      if (
        !star.taken &&
        Math.abs(player - star.x) * w < 25 * k + 5 &&
        y > ground - 66 * k &&
        y < ground - 10 * k
      ) {
        star.taken = true;
        jump = 0.32;
        const value = star.special ? 3 : 1;
        total += value;
        points.textContent = total;
        pops.push({ x: star.x, y: star.y, started: elapsed, value });
        sound.chime(star.special ? [88, 91, 96] : [79 + (total % 5)]);
      }
    }
    drops = drops.filter((star) => !star.taken && star.y < 1.05);
    pops = pops.filter((p) => elapsed - p.started < 0.62);
    timer.textContent = Math.max(0, Math.ceil(duration - elapsed));
    progress.style.transform = `scaleX(${Math.max(0, 1 - elapsed / duration)})`;
  }
  function draw() {
    g.clearRect(0, 0, w, h);
    const y = ground - 10 * Math.sin((jump / 0.32) * Math.PI);
    const x = Math.round(player * w);
    g.fillStyle = '#0d0a29a8';
    g.beginPath();
    g.ellipse(x, ground + 1, 25 * k, 4 * k, 0, 0, Math.PI * 2);
    g.fill();
    g.save();
    g.translate(x, 0);
    g.scale(facing, 1);
    world.cat(g, 0, y, k, elapsed, true);
    g.restore();
    for (const s of drops) {
      const x = Math.round(s.x * w),
        y = Math.round(s.y * h);
      const color = s.special ? '#ff88c9' : '#ffdb57';
      world.glow(g, x, y, 19, color, 0.85);
      for (let i = 1; i < 6; i++)
        world.point(g, x + Math.sin(i * 6.9 + s.seed) * 4, y - i * 4, 0, color, 1 - i / 6);
      world.point(g, x, y, 7, '#30204b');
      world.point(g, x, y, 6, color);
      world.point(g, x, y, 4, color);
      g.fillRect(x - 2, y - 2, 5, 5);
      world.point(g, x, y, 2, '#fff9ed');
    }
    for (const p of pops) {
      const a = (elapsed - p.started) / 0.62;
      const x = p.x * w,
        y = p.y * h;
      for (let n = 0; n < 9; n++)
        world.point(
          g,
          x + Math.cos(n * 0.7) * a * 22,
          y + Math.sin(n * 0.7) * a * 22,
          1 - a,
          '#ffe797',
          1 - a,
        );
      g.font = 'bold 13px monospace';
      g.textAlign = 'center';
      g.globalAlpha = 1 - a * a;
      g.fillStyle = '#2b1e46';
      g.fillText('+' + p.value, x, y - 7 - a * 22);
      g.fillStyle = '#fff1b1';
      g.fillText('+' + p.value, x, y - 8 - a * 22);
      g.globalAlpha = 1;
    }
  }
  function frame(now) {
    if (!running) return;
    const dt = Math.min((now - last) / 1000, 0.14);
    last = now;
    update(dt);
    draw();
    if (elapsed >= duration) stop(true);
    else request = requestAnimationFrame(frame);
  }
  function start(resume = false) {
    if (!resume) {
      player = target = 0.5;
      drops = [];
      pops = [];
      total = elapsed = jump = next = 0;
      facing = 1;
      points.textContent = 0;
      timer.textContent = duration;
      game.hidden = false;
      world.setGame(true);
      resize();
    }
    running = true;
    last = performance.now();
    request = requestAnimationFrame(frame);
  }
  function stop(ended) {
    if (!running) return;
    running = false;
    directions.clear();
    cancelAnimationFrame(request);
    onStop(ended, total);
  }
  function leave() {
    running = false;
    directions.clear();
    cancelAnimationFrame(request);
    game.hidden = true;
    world.setGame(false);
  }
  function aim(e) {
    if (running) {
      target = e.clientX / innerWidth;
      directions.clear();
    }
  }
  field.addEventListener('pointerdown', (e) => {
    field.setPointerCapture(e.pointerId);
    aim(e);
  });
  field.addEventListener('pointermove', aim);
  window.addEventListener('resize', () => {
    if (!game.hidden) resize();
  });
  document.getElementById('pauseGame').addEventListener('click', () => stop(false));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop(false);
  });
  window.addEventListener('blur', () => stop(false));
  document.addEventListener('keydown', (e) => {
    if (!running) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      directions.add(e.key);
      e.preventDefault();
    }
    if (e.key === 'Escape' || e.code === 'Space') {
      e.preventDefault();
      stop(false);
    }
  });
  document.addEventListener('keyup', (e) => directions.delete(e.key));
  return {
    start,
    leave,
    get running() {
      return running;
    },
  };
}
