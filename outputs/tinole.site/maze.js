'use strict';
trek.register('dungeon', () => {
  const { $, data, pixel } = trek,
    canvas = $('maze'),
    g = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const cols = 13,
    cell = 32,
    x = (i) => (i % cols) * cell + 16,
    y = (i) => Math.floor(i / cols) * cell + 16;
  const keys = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols };
  const levels = [
    [
      '星光回廊',
      '集齐三颗星，走进星门。',
      [
        '#############',
        '#S..#..*....#',
        '###.#.#####.#',
        '#*..#...#...#',
        '#.#####.#.#.#',
        '#.........#.#',
        '#.###.#####.#',
        '#..*#......E#',
        '#############',
      ],
    ],
    [
      '琥珀密室',
      '拿到金钥匙，打开琥珀门。',
      [
        '#############',
        '#S..#...#..*#',
        '#.#.#.#.#.#.#',
        '#.#...#.#.#.#',
        '#.#####.D.#E#',
        '#...#.*.#.###',
        '###.#.###...#',
        '#K....#*....#',
        '#############',
      ],
    ],
    [
      '镜中花园',
      '踏入紫色漩涡，穿越两座花园。',
      [
        '#############',
        '#*..#S#..*.O#',
        '###.#.#.###.#',
        '#...#.#...#.#',
        '#.###.###.#.#',
        '#...#.#...#.#',
        '#.#.#.#.###.#',
        '#O#..*#E....#',
        '#############',
      ],
    ],
    [
      '碎冰栈道',
      '冰面离开后会碎裂，走错可以撤销。',
      [
        '#############',
        '#S..~...#..*#',
        '#.###.#.#.#.#',
        '#...#.#.~.#.#',
        '###~#~###.#~#',
        '#*..#..*#.#.#',
        '#.#####.#.#.#',
        '#...~...~.#E#',
        '#############',
      ],
    ],
    [
      '星月之门',
      '穿过冰桥和漩涡，找齐星星与钥匙。',
      [
        '#############',
        '#S..#*.O#.*.#',
        '#.#~#.#.#.#.#',
        '#.#...#.#.#.#',
        '#~#####.#~#.#',
        '#..*#K..#.#.#',
        '#.#.#.###.#D#',
        '#O#...~...#E#',
        '#############',
      ],
    ],
  ];
  const scores = (data.mazeBest ||= []);
  const cleared = () => levels.filter((_, i) => scores[i] || (i === 0 && data.legacyEncounter)).length;
  trek.mazeProgress = () => `${cleared()} / ${levels.length} 关`;
  let level,
    plan,
    player,
    moves,
    motion,
    burst,
    frame,
    lastDraw = 0,
    hold,
    swipe;
  const tabs = levels.map(([title], i) => {
    const b = document.createElement('button');
    b.textContent = i + 1;
    b.setAttribute('aria-label', `第 ${i + 1} 关 ${title}`);
    b.onclick = () => start(i);
    $('mazeLevels').append(b);
    return b;
  });
  function status(message) {
    tabs.forEach((btn, i) => {
      btn.disabled = i > cleared();
      btn.setAttribute('aria-pressed', String(i === level));
      btn.classList.toggle('passed', i < cleared());
    });
    $('mazeStars').textContent = '★'.repeat(player.stars.size) + '☆'.repeat(3 - player.stars.size);
    $('mazeStars').setAttribute('aria-label', `已收集 ${player.stars.size} 颗星`);
    $('mazeSteps').textContent = `${moves.length} 步`;
    $('mazeBest').textContent = scores[level] ? `最佳 ${scores[level]} 步` : `第 ${level + 1} 关`;
    $('mazeText').textContent =
      message || (player.stars.size === 3 ? '星门已开启，前往绿色的门。' : levels[level][1]);
    $('mazeUndo').disabled = !moves.length || player.won;
    $('mazeWin').hidden = !player.won;
    for (const button of buttons) button.disabled = player.won;
  }
  function start(i) {
    if (level !== undefined) trek.reveal($('maze'), i < level ? -1 : 1);
    stopHold();
    level = i;
    plan = levels[i][2].join('');
    moves = [];
    player = { pos: plan.indexOf('S'), stars: new Set(), broken: new Set(), key: false, won: false };
    motion = burst = null;
    $('mazeTitle').textContent = levels[i][0];
    status();
    draw(performance.now());
  }
  function finish() {
    stopHold();
    player.won = true;
    const best = scores[level],
      count = moves.length;
    scores[level] = Math.min(best || Infinity, count);
    trek.save();
    const last = level === levels.length - 1;
    $('mazeWin').querySelector('strong').textContent = last ? '月下遗迹全通关' : '星门已穿越';
    $('mazeWin').querySelector('span').textContent =
      `本关 ${count} 步　${best && count < best ? '刷新纪录！' : '最佳 ' + scores[level] + ' 步'}`;
    $('mazeNext').textContent = last ? '再玩一轮' : '下一关';
    sound.chime([72, 76, 79, 84, 91]);
  }
  function move(d) {
    if (trek.active !== 'dungeon' || player.won) return;
    const from = player.pos,
      to = from + d,
      tile = plan[to];
    if (tile === '#') return;
    if (player.broken.has(to)) return status('冰面已碎，可以撤销或绕行。');
    if (tile === 'D' && !player.key) return status('先找到金钥匙。');
    if (tile === 'E' && player.stars.size < 3) return status(`还差 ${3 - player.stars.size} 颗星。`);
    moves.push(player);
    player = { ...player, pos: to };
    const now = performance.now();
    let msg, color;
    if (plan[from] === '~') player.broken = new Set(player.broken).add(from);
    if (tile === '*' && !player.stars.has(to)) {
      player.stars = new Set(player.stars).add(to);
      color = '#ffe581';
      sound.chime([72, 76, 79 + player.stars.size]);
    } else if (tile === 'K' && !player.key) {
      player.key = true;
      msg = '琥珀门已打开。';
      color = '#ffbe57';
      sound.chime([77, 81, 89]);
    } else if (tile === 'O') {
      player.pos = to === plan.indexOf('O') ? plan.lastIndexOf('O') : plan.indexOf('O');
      color = '#e691ff';
      sound.chime([65, 76, 84]);
    } else if (tile === 'E') finish();
    if (color) burst = { start: now, pos: player.pos, color };
    motion = { from, to, start: now };
    status(msg);
    if (reduced.matches) draw(now);
  }
  $('mazeUndo').onclick = () => {
    if (player.won || !moves.length) return;
    player = moves.pop();
    motion = burst = null;
    status();
    draw(performance.now());
  };
  $('mazeNext').onclick = () => start((level + 1) % levels.length);
  $('mazeNew').onclick = () => start(level);
  const buttons = [...document.querySelectorAll('#dungeon [data-d]')];
  function stopHold() {
    clearTimeout(hold);
    swipe = null;
    for (const b of buttons) b.classList.remove('pressed');
  }
  for (const b of buttons) {
    const d = Number(b.dataset.d);
    b.onpointerdown = (e) => {
      if (!e.isPrimary || e.button) return;
      stopHold();
      b.setPointerCapture(e.pointerId);
      b.classList.add('pressed');
      const repeat = () => {
        move(d);
        if (!player.won) hold = setTimeout(repeat, 145);
      };
      move(d);
      if (!player.won) hold = setTimeout(repeat, 335);
    };
    b.onpointerup = b.onpointercancel = b.onlostpointercapture = stopHold;
    b.onclick = (e) => {
      if (!e.detail) move(d);
    };
  }
  window.addEventListener('blur', stopHold);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopHold();
  });
  window.addEventListener('keydown', (e) => {
    if (trek.active !== 'dungeon' || e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.key.toLowerCase() === 'z') $('mazeUndo').click();
    const d = keys[e.key];
    if (!d || player.won) return;
    e.preventDefault();
    if (e.repeat && performance.now() - (motion?.start ?? 0) < 115) return;
    buttons.find((b) => Number(b.dataset.d) === d).classList.add('pressed');
    move(d);
  });
  window.addEventListener('keyup', (e) => {
    if (keys[e.key]) buttons.find((b) => Number(b.dataset.d) === keys[e.key]).classList.remove('pressed');
  });
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary || e.button) return;
    canvas.setPointerCapture(e.pointerId);
    swipe = { x: e.clientX, y: e.clientY };
  };
  canvas.onpointercancel = () => {
    swipe = null;
  };
  canvas.onpointerup = (e) => {
    if (!swipe || !e.isPrimary) return;
    const box = canvas.getBoundingClientRect();
    let dx = e.clientX - swipe.x,
      dy = e.clientY - swipe.y;
    swipe = null;
    if (Math.hypot(dx, dy) < 10) {
      dx = ((e.clientX - box.left) / box.width) * canvas.width - x(player.pos);
      dy = ((e.clientY - box.top) / box.height) * canvas.height - y(player.pos);
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 16) return;
    }
    move(Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : cols * Math.sign(dy));
  };
  // Shared stonework and light sources for the map illustration and playable board.
  function brick(ctx, a, b, w, h, seed) {
    ctx.fillStyle = '#20183e';
    ctx.fillRect(a, b, w, h);
    ctx.fillStyle = '#372c62';
    ctx.fillRect(a + 1, b + 1, w - 2, h - 2);
    ctx.fillStyle = seed % 3 ? '#645394' : '#584888';
    ctx.fillRect(a + 1, b + 1, w - 2, h - 7);
    ctx.fillStyle = '#9986c4';
    ctx.fillRect(a + 1, b + 1, w - 2, 2);
    ctx.fillStyle = '#7766a6';
    ctx.fillRect(a + 2, b + 3, 2, h - 10);
    ctx.fillStyle = '#4c3e75';
    ctx.fillRect(a + 6 + (seed % 7), b + h - 11, 6, 2);
    if (seed % 7 === 2) {
      ctx.fillStyle = '#58b5a0';
      ctx.fillRect(a + 4, b + 2, 12, 3);
      ctx.fillRect(a + 6, b + 4, 3, 6);
      ctx.fillRect(a + 13, b + 4, 2, 3);
    }
  }
  const star = [
    '....a....',
    '...aba...',
    '...aba...',
    'aaabbbaaa',
    'abbbbbbba',
    '.abbbbba.',
    '..abbba..',
    '..ab.ba..',
    '.aa...aa.',
  ];
  function gem(ctx, a, b, t) {
    world.glow(ctx, a, b, 24, '#ffb455', 0.63 + 0.14 * Math.sin(t));
    pixel(ctx, star, { a: '#ffad3b', b: '#fff5a3' }, a - 9, b - 9, 2);
    world.point(ctx, a - 2, b - 2, 2, '#fffdee');
  }
  function door(ctx, a, b, on) {
    ctx.save();
    ctx.translate(a, b);
    const tint = on ? '#6dffde' : '#baadf6';
    ctx.fillStyle = on ? '#136264' : '#372858';
    ctx.fillRect(-13, -12, 26, 26);
    ctx.fillStyle = tint;
    ctx.fillRect(-12, -11, 24, 25);
    ctx.fillRect(-8, -15, 16, 4);
    ctx.fillStyle = on ? '#0e535b' : '#1a173a';
    ctx.fillRect(-9, -8, 18, 22);
    ctx.fillRect(-6, -11, 12, 4);
    if (on) world.glow(ctx, 0, 0, 23, tint, 0.66);
    else {
      ctx.fillStyle = '#78699a';
      for (let i = -6; i <= 6; i += 6) ctx.fillRect(i, -8, 2, 22);
    }
    world.point(ctx, 0, 1, 4, on ? '#edffeb' : '#ffda84');
    ctx.restore();
  }
  trek.covers.dungeon = (ctx) => {
    ctx.fillStyle = '#160f3c99';
    ctx.fillRect(0, 0, 202, 122);
    for (let i = 0; i < 10; i++)
      for (let j = 0; j < 6; j++) {
        if (i < 2 || i >= 8 || j >= 5 || (j === 4 && (i < 4 || i > 6)))
          brick(ctx, i * 22 - 9, j * 21 - 3, 22, 21, i * 3 + j);
      }
    ctx.save();
    ctx.translate(111, 57);
    ctx.scale(2.8, 2.8);
    door(ctx, 0, 0, true);
    ctx.restore();
    for (const a of [31, 174]) gem(ctx, a, 46, 1);
    world.glow(ctx, 78, 93, 50, '#ffab69', 0.58);
    world.cat(ctx, 76, 116, 0.86, 0, true);
    for (let i = 0; i < 16; i++)
      world.point(ctx, 37 + ((i * 35) % 131), 12 + ((i * 23) % 92), i % 3 ? 0 : 1, '#ffffc1');
  };
  const floor = document.createElement('canvas');
  floor.width = canvas.width;
  floor.height = canvas.height;
  const bg = floor.getContext('2d');
  let painted;
  function stonework() {
    painted = plan;
    for (let i = 0; i < plan.length; i++) {
      const a = x(i) - 16,
        b = y(i) - 16;
      if (plan[i] === '#') brick(bg, a, b, 32, 32, i * 23);
      else {
        bg.fillStyle = '#15122e';
        bg.fillRect(a, b, 32, 32);
        bg.fillStyle = i % 2 ? '#282044' : '#241d40';
        bg.fillRect(a, b, 31, 31);
        if (plan[i - cols] === '#') {
          bg.fillStyle = '#120d3180';
          bg.fillRect(a, b, 32, 5);
        }
        bg.fillStyle = '#3a3057';
        bg.fillRect(a + 4 + (i % 15), b + 13 + (i % 7), 3, 2);
      }
    }
  }
  function draw(now) {
    const t = reduced.matches ? 0 : now * 0.001;
    g.imageSmoothingEnabled = false;
    if (painted !== plan) stonework();
    g.drawImage(floor, 0, 0);
    for (const { pos } of moves.slice(-36)) {
      g.fillStyle = '#b39bfa88';
      g.fillRect(x(pos) - 2, y(pos) - 2, 4, 4);
    }
    for (let i = 0; i < plan.length; i++) {
      const a = x(i),
        b = y(i),
        tile = plan[i];
      if (tile === '*' && !player.stars.has(i)) gem(g, a, b + Math.round(2 * Math.sin(t * 3 + i)), t * 3 + i);
      if (tile === 'E') door(g, a, b, player.stars.size === 3);
      if (tile === 'O') {
        world.glow(g, a, b, 20, '#b266ff', 0.73);
        for (let j = 1; j <= 25; j++) {
          const v = t * 3 + j * 0.44;
          world.point(g, a + Math.cos(v) * j * 0.52, b + Math.sin(v) * j * 0.48, j % 7 ? 0 : 1, '#f2b6ff');
        }
      }
      if (tile === '~') {
        g.fillStyle = player.broken.has(i) ? '#0c0823' : '#498eb5';
        g.fillRect(a - 15, b - 15, 29, 29);
        if (!player.broken.has(i))
          pixel(
            g,
            [
              '...a.....',
              '....a..a.',
              '....aaa..',
              '...a.....',
              '..a.a....',
              '.a...a...',
              '.....a...',
              '......a..',
              '......a..',
            ],
            { a: '#aff6ff' },
            a - 14,
            b - 14,
            3,
          );
      }
      if (tile === 'D' && !player.key) {
        g.fillStyle = '#85532d';
        g.fillRect(a - 14, b - 15, 28, 30);
        g.strokeStyle = '#ffbe5c';
        g.lineWidth = 2;
        g.strokeRect(a - 12, b - 13, 24, 26);
        g.fillStyle = '#ffdc70';
        g.fillRect(a - 4, b - 6, 8, 8);
        g.fillRect(a - 2, b, 4, 7);
      }
      if (tile === 'K' && !player.key) {
        world.glow(g, a, b, 21, '#ffb430', 0.75);
        pixel(
          g,
          ['.aaa.......', 'a...a......', 'a...aaaaaaa', 'a...a..a.a.', '.aaa...a.a.'],
          { a: '#ffdf69' },
          a - 11,
          b - 5,
          2,
        );
      }
    }
    if (burst && !reduced.matches) {
      const v = (now - burst.start) / 490;
      if (v > 1) burst = null;
      else
        for (let i = 0; i < 16; i++)
          world.point(
            g,
            x(burst.pos) + Math.cos(i * 2.4) * v * 33,
            y(burst.pos) + Math.sin(i * 2.4) * v * 33,
            1,
            burst.color,
            1 - v,
          );
    }
    const u = motion && !reduced.matches ? Math.min(1, Math.max(0, (now - motion.start) / 117)) : 1;
    const a = player.pos,
      prev = motion?.from ?? a,
      target = motion?.to ?? a;
    const cx = u === 1 ? x(a) : x(prev) * (1 - u) + x(target) * u,
      cy = u === 1 ? y(a) : y(prev) * (1 - u) + y(target) * u - 3 * Math.sin(Math.PI * u);
    world.glow(g, cx, cy, 23, '#b9cfff', 0.44);
    world.cat(g, cx, cy + 14, 0.416, t, true);
  }
  function tick(now) {
    frame = requestAnimationFrame(tick);
    if (!reduced.matches && now - lastDraw > 31) {
      lastDraw = now;
      draw(now);
    }
  }
  return {
    enter() {
      if (level === undefined || player.won) start(Math.min(cleared(), levels.length - 1));
      else draw(performance.now());
      frame = requestAnimationFrame(tick);
    },
    leave() {
      cancelAnimationFrame(frame);
      stopHold();
    },
  };
});
