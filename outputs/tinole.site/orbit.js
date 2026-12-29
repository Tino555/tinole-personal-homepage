'use strict';
trek.register('orbit', () => {
  const { $, data } = trek,
    c = $('space'),
    g = c.getContext('2d'),
    W = 360,
    H = 386,
    pi = Math.PI,
    rand = (n) => Math.random() * n,
    start = { x: 180, y: 353 };
  c.width = W;
  c.height = H;
  const upgrades = {
    split: ['双子星', '同时发射两颗星弹'],
    freeze: ['时间结晶', '飞行中轻点星空，停住星弹重新瞄准，每发一次'],
    nova: ['超新星', '命中时额外引爆周围的星兽'],
    pierce: ['彗星核心', '每次命中造成双倍伤害'],
  };
  const critter = [
    '.a..........a.',
    '.ba..aaaa..ab.',
    '.abaaaaaaaaba.',
    '..abbbbbbbba..',
    '.abbbccccbbba.',
    'abbddddddddbba',
    'abcddeeddedcba',
    'abcddeeddedcba',
    '.abcddddddcba.',
    '..abccccccba..',
    '.baabbbbbbaab.',
    '.a..aa..aa..a.',
  ];
  function enemy(ctx, x, y, boss, flash = false, s = boss ? 4 : 2) {
    const ink = boss ? '#ffe591' : '#ff99be';
    world.glow(ctx, x, y, 22 * s, ink, 0.31);
    trek.pixel(
      ctx,
      critter,
      {
        a: '#1c0e32',
        b: flash ? '#ffffff' : boss ? '#ec553e' : '#bd458b',
        c: ink,
        d: '#231639',
        e: '#fff9ad',
      },
      x - 7 * s,
      y - 6 * s,
      s,
    );
    if (boss) trek.pixel(ctx, ['y...y...y', 'yy.yyy.yy', 'yyyyyyyyy'], { y: '#ffd277' }, x - 9, y - 8 * s, 2);
  }
  function planet(ctx, p) {
    const { x, y, r, hue } = p,
      colors = hue
        ? ['#ffe8ab', '#feb67a', '#d45d83', '#772e68', '#502055']
        : ['#cbffff', '#66d4ec', '#5a85dd', '#4d4ba8', '#352763'];
    world.glow(ctx, x, y, r * 2.15, colors[1], 0.43);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.31);
    ctx.strokeStyle = colors[0];
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.53, r * 0.33, 0, pi, 2 * pi);
    ctx.stroke();
    for (let i = -r; i <= r; i += 2)
      for (let j = -r; j <= r; j += 2) {
        if (i * i + j * j > r * r) continue;
        const v = (j + i * 0.5) / r + Math.sin(j * 0.61 + Math.cos(i * 0.2)) * 0.19;
        ctx.fillStyle = colors[v < -0.79 ? 0 : v < -0.4 ? 1 : v < 0.14 ? 2 : v < 0.58 ? 3 : 4];
        ctx.fillRect(i, j, 2.25, 2.25);
      }
    ctx.strokeStyle = colors[0];
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.53, r * 0.33, 0, 0, pi);
    ctx.stroke();
    ctx.restore();
  }
  trek.covers.orbit = (ctx) => {
    ctx.fillStyle = '#120e48a8';
    ctx.fillRect(0, 0, 202, 122);
    planet(ctx, { x: 65, y: 58, r: 33 });
    enemy(ctx, 147, 45, true, false, 3);
    for (let i = 0; i < 33; i++)
      world.point(ctx, 15 + i * 4, 112 - Math.pow(i / 32, 3) * 47, 1, '#fff296', 0.25 + (0.75 * i) / 33);
    world.point(ctx, 143, 65, 6, '#fff5ba');
  };
  let level = 0,
    score,
    shots,
    combo,
    angle,
    balls,
    planets,
    mobs,
    dust,
    pops,
    powers,
    mode = 'new',
    lastMode,
    used,
    frame,
    last,
    acc,
    ptr = null,
    age,
    background,
    lanternSky;
  function backdrop() {
    lanternSky = world.index === 3;
    background = document.createElement('canvas');
    background.width = W;
    background.height = H;
    const ctx = background.getContext('2d');
    // Let the live lanterns rise behind the board, including after resuming a run.
    if (!lanternSky) {
      const sky = world.snapshot([0, 2, 3][level]);
      sky.addEventListener(
        'load',
        () => {
          if (background === ctx.canvas) backdrop();
        },
        { once: true },
      );
      ctx.drawImage(sky, 152, 0, 186, 199, 0, 0, W, H);
    }
    ctx.fillStyle = lanternSky ? '#210c3085' : '#090625ac';
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 130; i++)
      world.point(
        ctx,
        rand(W),
        rand(H),
        i % 13 === 0 ? 1 : 0,
        i % 4 === 0 ? '#ffedb4' : '#bdb9ff',
        rand(0.7) + 0.3,
      );
    for (let i = 0; i < 6; i++) {
      world.glow(ctx, rand(W), rand(H), 110, i % 2 ? '#7b48ea' : '#3b5cb8', 0.23);
    }
  }
  function setup() {
    backdrop();
    const flip = Math.random() < 0.5,
      x = (n) => (flip ? W - n : n) + rand(27) - 13;
    planets = [
      { x: x(100), y: 209 + rand(33), r: 26, hue: 0 },
      { x: x(264), y: 146 + rand(31), r: 21, hue: 1 },
    ];
    if (level === 2) planets.push({ x: x(267), y: 272, r: 20, hue: 0 });
    mobs = [
      [
        [68, 91],
        [234, 246],
        [189, 57],
      ],
      [
        [45, 140],
        [140, 78],
        [303, 73],
        [207, 216],
        [65, 299],
      ],
      [
        [180, 71, 5],
        [54, 128],
        [310, 210],
        [147, 161],
      ],
    ][level].map(([a, b, hp = 1]) => ({
      x: x(a),
      y: b + rand(14) - 7,
      hp,
      r: hp > 1 ? 29 : 16,
      boss: hp > 1,
      flash: 0,
    }));
    shots = [6, 7, 9][level];
    angle = -pi / 2;
    mode = 'aim';
    balls = [];
    combo = 0;
    dust = [];
    pops = [];
    used = false;
    acc = 0;
    if (!$('orbCover').hidden) trek.reveal($('space'));
    $('orbCover').hidden = true;
    sync();
  }
  function restart() {
    level = score = 0;
    powers = [];
    setup();
  }
  function canFreeze() {
    return mode === 'fly' && powers.includes('freeze') && !used && balls.length > 0;
  }
  function sync() {
    $('zone').textContent = ['01 · 星云浅滩', '02 · 极光漩涡', '03 · 星兽之王'][level];
    $('orbScore').textContent = `${score} 分`;
    $('launches').textContent = `剩 ${shots} 发`;
    const freeze = canFreeze();
    let hint = powers.map((k) => upgrades[k][0]).join(' · ') || '拖动瞄准粉色星兽，松开发射';
    if (mode === 'frozen') hint = '星弹已冻结，拖动瞄准，松开继续飞行';
    if (mode === 'fly') {
      const action = freeze ? '轻点星空冻结，拖动改向' : '';
      hint = [combo ? `连击 × ${combo}` : '', action].filter(Boolean).join('　') || '星弹飞行中';
    }
    $('orbitHint').textContent = hint;
    $('stopTime').hidden = !powers.includes('freeze') || (used && mode === 'fly');
    $('stopTime').disabled = !freeze;
    $('recall').hidden = mode !== 'fly' || freeze;
  }
  function overlay(title, msg, choices) {
    ptr = null;
    $('orbCover').hidden = false;
    $('orbHeading').textContent = title;
    $('orbMessage').textContent = msg;
    $('powers').replaceChildren();
    for (const [name, sub, fn] of choices) {
      const b = document.createElement('button');
      b.innerHTML = `<b>${name}</b>${sub ? `<small>${sub}</small>` : ''}`;
      b.onclick = fn;
      $('powers').append(b);
    }
    $('powers').firstChild.focus({ preventScroll: true });
  }
  function finish(win) {
    mode = 'over';
    if (win) score += shots * 20;
    if (score > data.record) {
      data.record = score;
      trek.save();
    }
    sync();
    sound.chime(win ? [72, 76, 79, 84, 91] : [67, 62, 55]);
    if (win && level < 2) {
      if (!level) trek.earn('orbit');
      const available = Object.keys(upgrades).filter((k) => !powers.includes(k));
      if (available.length > 3) available.splice(Math.floor(rand(available.length)), 1);
      overlay(
        '星域已清空',
        `${score} 分 · 选择一个能力带入下一片星域`,
        available.map((k) => [
          ...upgrades[k],
          () => {
            powers.push(k);
            level++;
            setup();
          },
        ]),
      );
    } else {
      if (win) trek.earn('boss');
      overlay(win ? '星兽已退散' : '星弹用完了', `本局 ${score} 分　最高 ${data.record} 分`, [
        ['再来一局', '', restart],
        ['返回地图', '', () => trek.go('atlas')],
      ]);
    }
  }
  function pause(reset = false) {
    if (mode !== 'fly' && mode !== 'aim' && mode !== 'frozen') return;
    lastMode = mode;
    mode = 'paused';
    const resume = () => {
      $('orbCover').hidden = true;
      trek.reveal($('space'), -1);
      mode = lastMode;
      sync();
    };
    const opts = [
      ['继续游戏', '', resume],
      ['重新开始', '', restart],
    ];
    overlay(
      reset ? '重新开始？' : '已暂停',
      reset ? '本局将从第一片星域重新开始。' : '方向键调整角度，空格发射。',
      reset ? opts.reverse() : opts,
    );
  }
  $('orbPause').onclick = () => pause();
  $('orbReset').onclick = () => pause(true);
  function freezeFlight() {
    if (!canFreeze()) return false;
    used = true;
    mode = 'frozen';
    angle = Math.atan2(balls[0].vy, balls[0].vx);
    sync();
    sound.chime([91, 79, 67]);
    return true;
  }
  $('stopTime').onclick = freezeFlight;
  $('recall').onclick = () => {
    if (mode === 'fly') settle();
  };
  function scatter(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = rand(2 * pi),
        v = 25 + rand(82);
      dust.push({ x, y, vx: Math.sin(a) * v, vy: Math.cos(a) * v, color, life: 0.17 + rand(0.4) });
    }
  }
  function hit(m, explosion = false) {
    if (m.hp <= 0) return;
    m.hp -= powers.includes('pierce') ? 2 : 1;
    m.flash = 0.17;
    combo++;
    score += combo * 50;
    scatter(m.x, m.y, m.boss ? '#ffcd69' : '#ff85af', 22);
    pops.push({ x: m.x, y: m.y - 12, n: combo * 50, life: 0.76 });
    if (!explosion && powers.includes('nova')) {
      pops.push({ x: m.x, y: m.y, life: 0.42 });
      for (const other of mobs)
        if (other !== m && Math.hypot(m.x - other.x, m.y - other.y) < 150) hit(other, true);
    }
    sound.chime([69 + Math.min(21, combo * 3)]);
    sync();
  }
  // Aim and flight share a fixed time step, including gravity, bumpers and wall bounces.
  const step = 1 / 120;
  function advance(b, preview = false) {
    b.life += step;
    for (const p of planets) {
      let dx = p.x - b.x,
        dy = p.y - b.y,
        d = Math.hypot(dx, dy) || 1;
      if (d < p.r + 5) {
        const dot = (b.vx * dx + b.vy * dy) / d;
        if (dot > 0) {
          b.vx -= (2 * dot * dx) / d;
          b.vy -= (2 * dot * dy) / d;
          if (!preview) {
            scatter(b.x, b.y, '#8dfcff', 9);
            sound.chime([67]);
          }
        }
        b.x = p.x - (dx / d) * (p.r + 5);
        b.y = p.y - (dy / d) * (p.r + 5);
      }
      const a = (step * 1100000) / Math.max(38, d) ** 3;
      b.vx += a * dx;
      b.vy += a * dy;
    }
    const speed = Math.hypot(b.vx, b.vy);
    b.vx *= 320 / speed;
    b.vy *= 320 / speed;
    b.x += b.vx * step;
    b.y += b.vy * step;
    if (b.x < 5 || b.x > W - 5) {
      b.x = b.x < 5 ? 5 : W - 5;
      b.vx *= -1;
    }
    if (b.y < 5) {
      b.y = 5;
      b.vy *= -1;
    }
    if (!preview) {
      for (const m of mobs) {
        if (m.hp <= 0) continue;
        const d = Math.hypot(m.x - b.x, m.y - b.y);
        if (d < m.r + 6 && !b.touch.has(m)) {
          b.touch.add(m);
          hit(m);
        } else if (d > m.r + 8) b.touch.delete(m);
      }
      b.trail.push([b.x, b.y]);
      if (b.trail.length > 13) b.trail.shift();
    }
    return b.y < H + 5 && b.life < 5;
  }
  function redirect(b, i) {
    const a = angle + (i ? 0.23 : 0);
    b.vx = Math.cos(a) * 320;
    b.vy = Math.sin(a) * 320;
  }
  function origins() {
    return mode === 'frozen' ? balls : powers.includes('split') ? [start, start] : [start];
  }
  function spawn() {
    return origins().map(({ x, y, life = 0 }, i) => {
      const b = { x, y, life, trail: [], touch: new Set() };
      redirect(b, i);
      return b;
    });
  }
  function settle() {
    balls = [];
    if (!shots) finish(false);
    else {
      mode = 'aim';
      used = false;
      angle = -pi / 2;
      sync();
    }
  }
  function shoot() {
    if (mode === 'frozen') {
      // Keep each surviving projectile's trail, remaining lifetime and contact history.
      balls.forEach(redirect);
    } else if (mode === 'aim') {
      balls = spawn();
      shots--;
      combo = 0;
      used = false;
    } else return;
    mode = 'fly';
    sync();
    sound.chime([72, 79]);
  }
  function point(e) {
    let rect = c.getBoundingClientRect(),
      x = ((e.clientX - rect.left) * W) / rect.width,
      y = ((e.clientY - rect.top) * H) / rect.height;
    const from = origins()[0];
    angle = Math.atan2(mode === 'frozen' ? y - from.y : Math.min(-16, y - from.y), x - from.x);
  }
  c.onpointerdown = (e) => {
    if (ptr !== null || e.button !== 0) return;
    const freezing = mode === 'fly';
    if (freezing && !freezeFlight()) return;
    if (!['aim', 'frozen'].includes(mode)) return;
    ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, freezing };
    c.setPointerCapture(ptr.id);
    point(e);
  };
  c.onpointermove = (e) => {
    if (ptr?.id === e.pointerId) {
      if (Math.hypot(e.clientX - ptr.x, e.clientY - ptr.y) > 6) ptr.freezing = false;
      point(e);
    } else if (!ptr && mode === 'frozen' && e.pointerType === 'mouse') point(e);
  };
  c.onpointerup = (e) => {
    if (ptr?.id !== e.pointerId) return;
    // A tap enters aiming mode. Dragging during the same press also confirms the new course.
    const tap = ptr.freezing && Math.hypot(e.clientX - ptr.x, e.clientY - ptr.y) <= 6;
    ptr = null;
    point(e);
    if (!tap) shoot();
  };
  c.onpointercancel = c.onlostpointercapture = (e) => {
    if (ptr?.id === e.pointerId) ptr = null;
  };
  addEventListener('keydown', (e) => {
    if (trek.active !== 'orbit' || !$('orbCover').hidden || e.metaKey || e.ctrlKey) return;
    if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      angle += (e.key === 'ArrowLeft' ? -1 : 1) * 0.038;
      if (mode === 'aim') angle = Math.max(-pi + 0.09, Math.min(-0.09, angle));
      e.preventDefault();
    }
    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat && !ptr) shoot();
    }
    if (e.code === 'KeyF' && !e.repeat) freezeFlight();
    if (e.code === 'KeyP') pause();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && trek.active === 'orbit' && mode === 'fly') pause();
  });
  function draw(now) {
    frame = requestAnimationFrame(draw);
    const dt = Math.min(0.06, (now - last) / 1000);
    last = now;
    age = now / 1000;
    if (mode === 'fly') {
      acc += dt;
      while (acc >= step && mode === 'fly') {
        acc -= step;
        balls = balls.filter((b) => advance(b));
        if (mobs.every((m) => m.hp <= 0)) finish(true);
        else if (!balls.length) settle();
      }
    }
    if (lanternSky !== (world.index === 3)) backdrop();
    if (lanternSky) g.clearRect(0, 0, W, H);
    g.drawImage(background, 0, 0);
    for (const p of planets) planet(g, p);
    for (const m of mobs) {
      if (m.hp <= 0) continue;
      m.flash = Math.max(0, m.flash - dt);
      enemy(g, m.x, m.y + 2 * Math.sin(age * 3 + m.x), m.boss, m.flash > 0);
      if (m.boss) {
        for (let i = 0; i < 5; i++) {
          g.fillStyle = i < m.hp ? '#ffb473' : '#522447';
          g.fillRect(m.x - 29 + i * 12, m.y - 41, 10, 4);
        }
      }
    }
    for (const d of dust) {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.life -= dt;
      world.point(g, d.x, d.y, 1, d.color, Math.min(1, d.life * 3));
    }
    dust = dust.filter((d) => d.life > 0);
    for (const p of pops) {
      p.life -= dt;
      if (p.n) {
        g.textAlign = 'center';
        g.font = 'bold 14px monospace';
        g.fillStyle = '#fff1a9';
        g.fillText('+' + p.n, p.x, (p.y -= dt * 32));
      } else {
        g.strokeStyle = '#ffa965a8';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(p.x, p.y, 150 * (1 - p.life / 0.42), 0, 2 * pi);
        g.stroke();
      }
    }
    pops = pops.filter((p) => p.life > 0);
    g.fillStyle = '#ec92bd';
    for (let x = 6; x < W; x += 9) g.fillRect(x, H - 4, 5, 1);
    planetBase();
    if (mode === 'aim' || mode === 'frozen') {
      if (mode === 'frozen') {
        g.fillStyle = '#3197dc44';
        g.fillRect(0, 0, W, H);
      }
      for (const b of spawn()) {
        for (let i = 0; i < 210 && advance(b, true); i++) {
          if (i % 5 === 0) world.point(g, b.x, b.y, 1, '#ffefac', 1 - i / 250);
        }
      }
    }
    for (const b of balls) {
      b.trail.forEach(([x, y], i) => world.point(g, x, y, 1 + i / 5, '#ffaf54', i / 14));
      orb(b);
    }
  }
  function orb(b) {
    world.glow(g, b.x, b.y, 21, '#ffc043', 0.86);
    world.point(g, b.x, b.y, 7, '#ffde64');
    world.point(g, b.x, b.y, 3, '#fffdea');
  }
  function planetBase() {
    trek.pixel(
      g,
      ['a.........a', 'ba.......ab', 'abaaaaaaaba', '.abbbbbbba.', '...accca...', '..aaabaaa..'],
      { a: '#853d98', b: '#ffa363', c: '#ffe7a4' },
      start.x - 16,
      start.y + 3,
      3,
    );
    if (mode === 'aim') orb(start);
  }
  return {
    enter() {
      if (mode === 'new') restart();
      last = performance.now();
      frame = requestAnimationFrame(draw);
    },
    leave() {
      cancelAnimationFrame(frame);
      ptr = null;
      if (mode === 'fly') pause();
    },
  };
});
