'use strict';
trek.register('echoes', () => {
  const $ = (id) => document.getElementById(id),
    c = $('board'),
    g = c.getContext('2d'),
    tabs = [...document.querySelectorAll('#tabs button')];
  const levels = [
    {
      title: '湖上的另一个我',
      path: [13, 23, 33, 43, 53, 52, 51],
      pads: [13],
      gates: { 53: [0] },
      end: 51,
      max: 1,
    },
    {
      title: '晚霞中的一拍',
      path: [1, 11, 12, 13, 23, 33, 43, 53, 52, 51, 41],
      pads: [12, 1],
      gates: { 52: [0], 51: [1] },
      end: 41,
      max: 1,
    },
    {
      title: '极光下的三重奏',
      path: [12, 13, 23, 33, 32, 31, 30, 43, 53, 52, 51, 61],
      pads: [12, 30],
      gates: { 31: [0], 51: [0, 1] },
      end: 61,
      max: 2,
    },
  ];
  const paint = ['#63f5fd', '#ff9ecc'],
    gold = '#ffe084',
    reduced = matchMedia('(prefers-reduced-motion:reduce)');
  let index,
    L,
    paths,
    path,
    won,
    moveTime = 0,
    lastPos = [],
    w,
    h,
    s,
    ready = false,
    hover = null,
    complete = new Set(trek.data.echo),
    lastTick = 0;
  const last = (a) => a[a.length - 1],
    xy = (id) => [Math.floor(id / 10), id % 10],
    adj = (a, b) => [1, 10].includes(Math.abs(a - b)),
    step = () => path.length - 1;
  const at = (p, i) => p[Math.min(i, p.length - 1)],
    occupied = (color, i) => paths.some((p) => at(p, i) === L.pads[color]);
  function allowed(id, i) {
    return !L.gates[id] || L.gates[id].every((v) => occupied(v, i));
  }
  function center(id) {
    let [x, y] = xy(id);
    const left = index === 1 ? 0 : 1,
      right = index === 2 ? 6 : 5,
      top = index === 2 ? 0 : 1;
    return [w * (0.1 + (0.8 * (x - left)) / (right - left)), h * (0.2 + (0.65 * (y - top)) / (3 - top))];
  }
  function resize() {
    const box = c.getBoundingClientRect(),
      d = Math.min(2, devicePixelRatio || 1);
    w = box.width;
    h = box.height;
    c.width = w * d;
    c.height = h * d;
    g.setTransform(d, 0, 0, d, 0, 0);
    s = Math.min(1.18, w / 620, h / 333);
    g.imageSmoothingEnabled = false;
  }
  let cue,
    rewind,
    guiding = true;
  // Each board is a tree. Follow its unique route, then check the replay clock at the next gate.
  function nextTile(target) {
    const from = last(path),
      queue = [from],
      parent = new Map([[from, null]]);
    for (const here of queue) {
      if (here === target) break;
      for (const id of L.path) {
        if (!parent.has(id) && adj(here, id)) {
          queue.push(id);
          parent.set(id, here);
        }
      }
    }
    let node = target;
    while (parent.get(node) !== from) node = parent.get(node);
    return node;
  }
  function lesson() {
    const here = last(path),
      tapes = paths.length,
      recorded = tapes === L.max;
    const throughBlue = index === 1 && path.includes(12);
    const target = recorded ? L.end : L.pads[throughBlue ? 1 : tapes];
    const total = [3, 5, 6][index];
    const stage =
      index === 0
        ? recorded
          ? 3
          : here === target
            ? 2
            : 1
        : index === 1
          ? recorded
            ? path.includes(52)
              ? 5
              : 4
            : here === target
              ? 3
              : throughBlue
                ? 2
                : 1
          : recorded
            ? path.includes(51)
              ? 6
              : 5
            : tapes * 2 + (here === target ? 2 : 1);
    const guide = (title, note, action = 'move', tile = null) => ({
      title,
      note,
      action,
      tile,
      stage,
      total,
    });
    if (won)
      return guide(
        '星星到手！',
        index === 2 ? '三只猫一起点亮了极光。' : '按「下一关」，试试新的机关。',
        'echo',
      );
    if (here === target)
      return guide(
        tapes ? '留下第二道回声' : '留下回声',
        tapes
          ? '两道回声会一起出发，分别踩住两个圆环。'
          : '按「留下回声」，分身会跟你回到起点。你走一步，它也走一步。',
        'echo',
      );
    const next = nextTile(target);
    if (!allowed(next, step() + 1)) {
      const later = paths.some((p) => p.slice(step() + 2).some((_, i) => allowed(next, step() + 2 + i)));
      if (!later)
        return guide('撤销到蓝门前', '回声已经走过蓝环。按「撤销」，回到能穿过蓝门的那一步。', 'undo');
      return guide(
        '等一步，让回声先走',
        `按「等一步」留在原地，等分身踩上${next === 51 ? '粉' : '蓝'}环。`,
        'wait',
      );
    }
    if (L.gates[next])
      return guide(
        L.gates[next].length === 2 ? '穿过双门' : '现在就能穿过门',
        '下一步分身会踩住圆环，和它一起行动。',
        'move',
        next,
      );
    const [title, note] = !recorded
      ? tapes
        ? ['去上方的粉环', '走中间的路。分身会替你踩蓝环，打开蓝门。']
        : throughBlue
          ? ['继续走到粉环', '把经过两个圆环的路线都记下来。']
          : [
              '先踩蓝环',
              index === 0
                ? '点击金色箭头指向的平台，每次移动一格。'
                : index === 1
                  ? '先经过蓝环，再去左上方的粉环。'
                  : '先走左路，给第一道回声记下路线。',
            ]
      : index === 2 && !path.includes(51)
        ? ['去右边的双门', '两只分身要同时踩住蓝环和粉环。']
        : index === 1 && !path.includes(52)
          ? ['走右路，跟上回声', '跟着金色箭头走，分身经过蓝环时门会打开。']
          : [
              '去摘星星',
              index === 0 && !path.includes(53)
                ? '向右走，让分身替你踩住蓝环。'
                : '沿着金色箭头走到星星所在的平台。',
            ];
    return guide(title, note, 'move', next);
  }
  function updateLesson(message) {
    cue = lesson();
    const dir = cue.tile - last(path);
    const symbol =
      { echo: won ? '★' : '✦', undo: '↶', wait: 'Ⅱ' }[cue.action] ||
      { '-10': '←', 10: '→', '-1': '↑', 1: '↓' }[dir];
    $('guideIcon').textContent = symbol;
    $('lessonStep').textContent = won ? '已通关' : `教学 ${cue.stage} / ${cue.total}`;
    $('lessonTitle').textContent = cue.title;
    $('tip').textContent = message || cue.note;
    $('lesson').dataset.action = cue.action;
    $('lesson').classList.toggle('warning', !!message);
    $('lesson').hidden = !guiding && !won && !message;
    for (const id of ['echo', 'undo', 'wait']) $(id).classList.toggle('prompt', guiding && cue.action === id);
  }
  $('guideSwitch').onclick = () => {
    guiding = !guiding;
    $('guideSwitch').textContent = guiding ? '隐藏教学' : '显示教学';
    $('guideSwitch').setAttribute('aria-pressed', String(guiding));
    sync();
    resize();
    c.focus({ preventScroll: true });
  };
  function sync(message = '') {
    $('tapes').textContent = paths.length + ' / ' + L.max;
    $('beat').textContent = step();
    updateLesson(message);
    $('undo').disabled = !paths.length && !step();
    $('wait').disabled = won;
    $('echo').disabled = !won && (paths.length === L.max || !step());
    $('echo').textContent = won
      ? index === 2
        ? '再玩一轮'
        : '下一关'
      : paths.length === L.max
        ? '回声已满'
        : '留下回声';
    tabs.forEach((tab, i) => {
      tab.className = (i === index ? 'active ' : '') + (complete.has(i) ? 'done' : '');
      tab.setAttribute('aria-pressed', i === index ? 'true' : 'false');
    });
  }
  function levelSky() {
    const scene = trek.levelScene(index);
    if (world.index === scene) return;
    world.change(scene);
    sound.scene(scene);
  }
  function start(n) {
    if (L) trek.reveal(c, n < index ? -1 : 1);
    document.querySelector('.toast').hidden = true;
    rewind = null;
    index = n;
    L = levels[index];
    path = [33];
    paths = [];
    won = false;
    lastPos = [];
    moveTime = 0;
    hover = null;
    $('echoTitle').textContent = L.title;
    levelSky();
    sync();
  }
  function choose(id) {
    if (!ready || won) return;
    const now = last(path);
    if (id !== now && (!adj(now, id) || !L.path.includes(id))) {
      sync('点亮起的相邻平台，一次走一步。');
      return;
    }
    if (id !== now && !allowed(id, step() + 1)) {
      const need = L.gates[id];
      if (!paths.length) sync('门锁住了。先去左边的圆环留下回声。');
      else if (need.some((k) => !paths.some((p) => p.includes(L.pads[k]))))
        sync('撤销到起点，再撤销一次就能改路线。');
      else if (need.some((k) => paths.some((p) => p.indexOf(L.pads[k]) > step() + 1)))
        sync('回声还没走到圆环。试试「等一步」。');
      else sync('回声已离开圆环，撤销几步再试。');
      sound.chime([56, 51]);
      return;
    }
    rewind = null;
    lastPos = [...paths, path].map((p) => at(p, step()));
    moveTime = performance.now();
    path.push(id);
    if (id === L.end) {
      won = true;
      complete.add(index);
      trek.data.echo = [...complete];
      trek.save();
      trek.earn('echo');
      if (complete.size === 3) trek.earn('trio');
      sound.chime([72, 76, 79, 83, 84, 91]);
    } else sound.chime([id === now ? 60 : L.pads.includes(id) ? 84 : 67 + (step() % 7)]);
    sync();
  }
  $('echo').onclick = () => {
    if (won) {
      start((index + 1) % 3);
      return;
    }
    if (!step() || paths.length >= L.max) return;
    const wanted = index === 1 ? [12, 1] : [L.pads[paths.length]];
    if (
      !wanted.every((id) => path.includes(id)) ||
      last(path) !== last(wanted) ||
      (index === 1 && path.indexOf(12) > path.indexOf(1))
    ) {
      sync(
        last(wanted) === 12 || last(wanted) === 13
          ? '走到蓝色圆环上，就能留下回声。'
          : '走到粉色圆环上，就能留下回声。',
      );
      return;
    }
    rewind = reduced.matches
      ? null
      : {
          route: path,
          tracks: [...paths, path].map((track) => track.filter((id, i) => id !== track[i - 1])),
          slot: paths.length,
          color: paint[paths.length],
          start: Math.max(performance.now(), moveTime + 205),
          previous: lastPos,
        };
    paths.push(path);
    path = [33];
    lastPos = [];
    moveTime = 0;
    sound.chime(paths.length === 1 ? [88, 84, 79, 76, 84] : [91, 88, 84, 79, 91]);
    sync();
  };
  $('undo').onclick = () => {
    rewind = null;
    if (step()) path.pop();
    else if (paths.length) path = paths.pop();
    lastPos = [];
    won = false;
    moveTime = 0;
    sync();
    sound.chime([63]);
  };
  $('wait').onclick = () => choose(last(path));
  $('reset').onclick = () => start(index);
  tabs.forEach((b, i) => (b.onclick = () => start(i)));
  const pick = (e) => {
    const r = c.getBoundingClientRect();
    let closest = null,
      dist = Math.max(26, 48 * s);
    for (const id of L.path) {
      const [x, y] = center(id);
      const d = Math.hypot(e.clientX - r.left - x, e.clientY - r.top - y + 8 * s);
      if (d < dist) {
        closest = id;
        dist = d;
      }
    }
    return closest;
  };
  c.addEventListener('pointermove', (e) => {
    hover = pick(e);
    c.style.cursor = hover === null ? 'default' : 'pointer';
  });
  c.addEventListener('pointerleave', () => (hover = null));
  c.addEventListener('click', (e) => {
    const id = pick(e);
    if (id !== null) choose(id);
  });
  addEventListener('keydown', (e) => {
    if (!ready || e.altKey || e.metaKey || e.ctrlKey || e.repeat) return;
    let delta = { ArrowLeft: -10, ArrowRight: 10, ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (delta) {
      e.preventDefault();
      choose(last(path) + delta);
      return;
    }
    const id = { Space: 'wait', KeyZ: 'undo', KeyR: 'reset', KeyE: 'echo' }[e.code];
    if (id) {
      e.preventDefault();
      $(id).click();
    }
  });
  addEventListener('keyup', (e) => {
    if (ready && e.code === 'Space') e.preventDefault();
  });
  function ray(a, b, col, width, dash = []) {
    let [x, y] = center(a),
      [u, v] = center(b);
    g.beginPath();
    g.strokeStyle = col;
    g.lineWidth = width;
    g.setLineDash(dash);
    g.moveTo(x, y);
    g.lineTo(u, v);
    g.stroke();
    g.setLineDash([]);
  }
  function sprite(rows, colors, unit) {
    const x = (-rows[0].length * unit) / 2,
      y = (-rows.length * unit) / 2;
    rows.forEach((row, j) =>
      [...row].forEach((v, i) => {
        if (colors[v]) {
          g.fillStyle = colors[v];
          g.fillRect(x + i * unit, y + j * unit, unit + 0.15, unit + 0.15);
        }
      }),
    );
  }
  function tile(id, t) {
    const [x, y] = center(id),
      pad = L.pads.indexOf(id),
      gate = L.gates[id],
      goal = id === L.end,
      near = adj(id, last(path)),
      open = allowed(id, step() + 1),
      lit = pad >= 0 && (occupied(pad, step()) || last(path) === id);
    const col = goal
      ? gold
      : pad >= 0
        ? paint[pad]
        : gate
          ? gate.length === 2
            ? '#f5c7ff'
            : paint[gate[0]]
          : near
            ? '#fff3c9'
            : '#c7bcf4';
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    if (lit || goal || near || hover === id)
      world.glow(g, 0, 0, hover === id ? 67 : 51, col, lit ? 0.85 : goal ? 0.68 : 0.43);
    sprite(
      [
        '..aaaaaaaaaaaaaa..',
        '.abbbbbbbbbbbbbba.',
        'abbbbbbbbbbbbbbbba',
        '.acccccccccccccca.',
        '..adddddddddddda..',
        '....dddddddddd....',
        '.......cddc.......',
        '........cc........',
      ],
      { a: '#171436', b: col, c: lit || near ? '#ac86de' : '#655b97', d: '#302957' },
      3.5,
    );
    if (pad >= 0) {
      g.strokeStyle = col;
      g.lineWidth = 4;
      g.beginPath();
      g.ellipse(0, -13, 22, 7, 0, 0, Math.PI * 2);
      g.stroke();
      if (!lit) {
        g.translate(0, -29 + 3 * Math.sin(t * 3));
        sprite(['10001', '01110', '00100'], { 1: col }, 3);
      }
    }
    if (gate && last(path) !== id) {
      gate.forEach((n, j) => {
        const color = paint[n];
        g.save();
        g.translate((j - (gate.length - 1) / 2) * 26, -29);
        if (!occupied(n, step() + 1)) {
          g.lineWidth = 3;
          g.strokeStyle = color;
          g.strokeRect(-13, -21, 26, 40);
          g.fillStyle = '#181737ee';
          g.fillRect(-12, -20, 24, 38);
          sprite(['.111.', '1...1', '1...1', '11111', '11011', '11011', '11111'], { 1: color }, 3.2);
        } else {
          world.glow(g, 0, 0, 24, color, 0.72);
          world.point(g, 0, 0, 10, color);
          world.point(g, 0, 0, 3, '#ffffff');
        }
        g.restore();
      });
    }
    if (goal && !won) {
      g.translate(0, -42 + Math.sin(3 * t) * 5);
      world.glow(g, 0, 0, 49, gold, 0.72);
      sprite(
        [
          '.....y.....',
          '....ywy....',
          '....ywy....',
          'yyyywwwyyyy',
          '.ywwwwwwwy.',
          '..ywwwwwy..',
          '..ywwwwwy..',
          '..ywwywwy..',
          '.ywy...ywy.',
          '.yy.....yy.',
        ],
        { y: '#ffbe48', w: '#fff4a5' },
        4.8,
      );
    }
    g.restore();
  }
  function drawGuide(t) {
    if (!guiding || cue?.tile == null || won) return;
    const [x, y] = center(cue.tile),
      scale = Math.max(0.54, s);
    const pulse = Math.cos(t * 4);
    g.save();
    g.translate(x, y);
    g.strokeStyle = '#ffdf7c';
    g.lineWidth = 2 * scale;
    g.beginPath();
    g.ellipse(0, 1, (39 + pulse * 2) * scale, 11 * scale, 0, 0, Math.PI * 2);
    g.stroke();
    const lift = L.gates[cue.tile] || cue.tile === L.end ? 73 : 50;
    g.translate(0, -Math.min(y - 12 * scale, (lift + 4 * pulse) * scale));
    world.glow(g, 0, 0, 32 * scale, '#ffbf4f', 0.58);
    sprite(
      [
        '...aaa...',
        '...awa...',
        '...awa...',
        'aaawwwaaa',
        '.aawwwaa.',
        '..aawaa..',
        '...aaa...',
        '....a....',
      ],
      { a: '#ffc751', w: '#fff8cb' },
      2.65 * scale,
    );
    g.restore();
  }
  // Keep the heart on the original cat throughout the split and the rewind.
  const ease = (v) => {
    const p = Math.min(1, Math.max(0, v));
    return p * p * (3 - 2 * p);
  };
  const side = (slot) => (slot ? 1 : -1) * 39 * s;
  // A hollow, floating spirit with a scalloped tail, distinct even without colour.
  const spirits = paint.map((color, slot) => {
    const rows = [
      '..ww........ww..',
      '..wbw......wbw..',
      '..wbbw....wbbw..',
      '..wbcwwwwwwcbw..',
      '.wbbbbbbbbbbbbw.',
      '.wbbbbbbbbbbbbw.',
      'wbbddbbbbbbddbbw',
      'wbbddbbbbbbddbbw',
      'wbbddbbddbbddbbw',
      'wbccbbbbbbbbccbw',
      '.wbbbbbbbbbbbbw.',
      '..wwbbbbbbbbww..',
      '..cawwwwwwwwaac.',
      '..caabbwwbbaac..',
      '..caabbbbbbaac..',
      '..caabbccbbbaac.',
      '.caabbccccbbaac.',
      '.cbbcccaacccbbc.',
      '.ccc..cbbc..ccc.',
      '.......cc.......',
    ];
    const sprite = document.createElement('canvas');
    sprite.width = 16;
    sprite.height = rows.length;
    trek.pixel(
      sprite.getContext('2d'),
      rows,
      {
        w: '#f4ffff',
        b: color,
        c: slot ? '#f657bb' : '#22afd9',
        a: slot ? '#ac3b9e' : '#366fc9',
        d: '#261846',
      },
      0,
      0,
    );
    return sprite;
  });
  function spirit(x, y, t, slot, opacity, trail = false) {
    const color = paint[slot];
    g.save();
    g.translate(x, y - (6 + 3 * Math.sin(4 * t + slot)) * s);
    g.scale(s, s);
    if (!trail) world.glow(g, 0, -25, 45, color, 0.5 * opacity);
    g.globalAlpha = opacity * 0.94;
    g.drawImage(spirits[slot], -19, -48, 38, 48);
    if (!trail) {
      for (let i = 0; i < 3; i++) {
        const f = (t * 0.6 + i * 0.34) % 1;
        world.point(
          g,
          (i % 2 ? -1 : 1) * (19 + 5 * Math.sin(i + 5 * f)),
          -45 * f,
          1,
          color,
          opacity * (1 - f),
        );
      }
      g.globalAlpha = opacity;
      g.translate(0, -63);
      sprite(
        ['..www..', '.wcccw.', 'wcccccw', 'wcccccw', 'wcccccw', '.wcccw.', '..www..'],
        { w: color, c: '#221b44' },
        2.9,
      );
      sprite(
        slot ? ['aaa', '..a', 'aaa', 'a..', 'aaa'] : ['.a.', 'aa.', '.a.', '.a.', 'aaa'],
        { a: color },
        2.1,
      );
    }
    g.restore();
  }
  function actor(x, y, t, slot, opacity = 1) {
    if (slot !== null) return spirit(x, y, t, slot, opacity);
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    world.cat(g, 0, 0, 1.05, t, true);
    g.translate(0, -88 + Math.sin(t * 3) * 2);
    sprite(['.aa.aa.', 'aaaaaaa', 'aaaaaaa', '.aaaaa.', '..aaa..', '...a...'], { a: '#ff748a' }, 2.4);
    g.restore();
  }
  function drawRewind(now, t) {
    const { route, tracks, start, color, slot } = rewind;
    const u = Math.max(0, (now - start) / 1340);
    if (u >= 1 || reduced.matches) {
      rewind = null;
      return false;
    }
    // One continuous curve per rewind. Repeated wait tiles must not stall the animation.
    const curves = tracks.map((track) => track.map(center));
    function pos(phase, points = curves[slot]) {
      const f = ease(phase / 0.91),
        r = (1 - f) * (points.length - 1),
        i = Math.floor(r),
        u = r - i;
      const a = points[Math.max(0, i - 1)],
        b = points[i],
        c = points[Math.min(points.length - 1, i + 1)],
        d = points[Math.min(points.length - 1, i + 2)];
      const value = (k) =>
        b[k] +
        0.5 *
          u *
          (c[k] - a[k] + u * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + u * (3 * (b[k] - c[k]) + d[k] - a[k])));
      return [value(0), value(1) - s * (9 + 21 * Math.sin(f * Math.PI))];
    }
    // Finish the current hop if the echo button was pressed before landing.
    if (now < start) {
      const f = Math.max(0, 1 - (start - now) / 205);
      paths.forEach((track, i) => {
        const [x, y] = center(at(track, route.length - 1)),
          [a, b] = center(rewind.previous[i] ?? last(track));
        actor(
          a + (x - a) * f,
          b + (y - b) * f - s * (9 + 26 * Math.sin(Math.PI * f)),
          t,
          i === slot ? null : i,
        );
      });
      return true;
    }
    // The new echo peels off the original silhouette before following it home.
    const ghost = (phase) => {
      const [x, y] = pos(phase - 0.075),
        split = ease(phase / 0.24);
      const arc = Math.sin(Math.PI * Math.max(0, phase));
      return [x + side(slot) * split * (1 + 0.28 * arc), y - split * s * (11 + 24 * arc)];
    };
    const ripple = (id, p) => {
      if (p < 0 || p > 1) return;
      const [x, y] = center(id),
        rad = s * (9 + 79 * (1 - (1 - p) ** 3));
      world.glow(g, x, y - 18 * s, 98 * s, color, 0.72 * (1 - p));
      g.save();
      g.lineWidth = 3 * s;
      g.strokeStyle = color;
      g.globalAlpha = 1 - p;
      for (const k of [0.72, 1]) {
        g.beginPath();
        g.ellipse(x, y - 7 * s, rad * k, rad * 0.31 * k, 0, 0, Math.PI * 2);
        g.stroke();
      }
      g.restore();
      for (let i = 0; i < 28; i++) {
        const a = i * 2.4,
          r = rad * (0.55 + 0.17 * (i % 5));
        world.point(
          g,
          x + r * Math.cos(a),
          y - 8 * s - Math.abs(Math.sin(a)) * r - 17 * s * p,
          Math.max(1, (3 - (i % 3)) * s),
          i % 3 ? color : '#fffade',
          1 - p,
        );
      }
    };
    ripple(last(route), u * 1.65);
    ripple(33, (u - 0.74) / 0.26);
    const [ox, oy] = pos(u),
      [gx, gy] = ghost(u);
    if (slot > 0) {
      const [x, y] = pos(u, curves[0]);
      const overlap = ease((u - 0.62) / 0.19);
      actor(x + side(0) * overlap, y - 11 * s * overlap, t, 0);
    }
    g.save();
    g.lineCap = 'round';
    const strength = ease(u / 0.19) * (1 - ease((u - 0.8) / 0.2));
    world.glow(g, ox, oy - 30 * s, 54 * s, gold, 0.6 * strength);
    world.glow(g, gx, gy - 30 * s, 56 * s, color, 0.78 * strength);
    for (let i = 0; i < 2; i++) {
      g.beginPath();
      g.moveTo(ox, oy - 32 * s);
      g.quadraticCurveTo(
        (ox + gx) / 2,
        (oy + gy) / 2 - (32 + (i ? 1 : -1) * Math.sin(12 * u) * 23) * s,
        gx,
        gy - 32 * s,
      );
      g.lineWidth = s * (i ? 2 : 3);
      g.strokeStyle = i ? color : gold;
      g.globalAlpha = 0.94 * strength;
      g.stroke();
    }
    g.globalAlpha = 1;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const [width, ink] of [
      [12, color + '44'],
      [4, color],
      [1.6, '#fffaf4'],
    ]) {
      g.strokeStyle = ink;
      g.lineWidth = width * s;
      g.beginPath();
      for (let k = 0; k <= 25; k++) {
        const [x, y] = pos(u - (0.21 * k) / 25);
        g.lineTo(x, y - 12 * s);
      }
      g.stroke();
    }
    for (let k = 0; k < 30; k++) {
      const [x, y] = pos(u - (0.32 * k) / 30);
      world.point(
        g,
        x + Math.sin(k * 8) * s * 9,
        y - 18 * s + Math.cos(8 * k + u * 9) * s * 19,
        2 * s,
        k % 4 ? color : '#fff9ef',
        1 - k / 30,
      );
    }
    for (let k = 3; k > 0; k--) {
      const [x, y] = ghost(u - k * 0.029);
      spirit(x, y, t, slot, (0.36 - k * 0.08) * strength, true);
    }
    g.restore();
    actor(gx, gy, t, slot, ease(u / 0.16));
    actor(ox, oy, t, null);
    return true;
  }
  function draw(now) {
    if (!ready) return;
    frame = requestAnimationFrame(draw);
    if (!rewind && now - moveTime > 230 && now - lastTick < 26) return;
    lastTick = now;
    g.clearRect(0, 0, w, h);
    const t = reduced.matches ? 0 : now / 1000;
    const f = moveTime && !reduced.matches ? Math.min(1, (now - moveTime) / 205) : 1;
    for (const id of L.path)
      for (const n of [id + 1, id + 10])
        if (L.path.includes(n)) {
          ray(id, n, '#251b4aca', 4 * s);
          ray(id, n, '#e6d6fcce', 2.8 * s, [5, 6]);
        }
    paths.forEach((p, j) => {
      for (let k = 1; k < p.length; k++) ray(p[k - 1], p[k], paint[j] + 'cc', 3, [4, 5]);
    });
    for (let k = 1; k < path.length; k++) ray(path[k - 1], path[k], gold, 3.2 * s);
    for (const id of L.path) tile(id, t);
    if (rewind && drawRewind(now, t)) return;
    drawGuide(t);
    [...paths, path].forEach((p, i) => {
      const echo = p !== path,
        end = at(p, step()),
        from = lastPos[i] ?? end;
      const [x, y] = center(end),
        [a, b] = center(from);
      const stack = echo ? (end === last(path) ? f : 0) + (from === (last(lastPos) ?? end) ? 1 - f : 0) : 0;
      actor(
        a + (x - a) * f + side(i) * stack,
        b + (y - b) * f - (9 + 11 * stack + Math.sin(f * Math.PI) * 26) * s,
        t,
        echo ? i : null,
      );
    });
    if (won) {
      const [x, y] = center(L.end);
      for (let i = 0; i < 23; i++) {
        let ph = (t * 0.56 + i * 0.17) % 1;
        world.point(
          g,
          x + Math.cos(i * 7) * ph * 125 * s,
          y - 37 * s + Math.sin(i * 7) * ph * 130 * s,
          2 * s,
          i % 2 ? gold : '#ff96cb',
          1 - ph,
        );
      }
    }
  }
  if (matchMedia('(pointer:coarse)').matches) $('keys').textContent = '轻点相邻平台移动，点脚下的平台等一步';
  new ResizeObserver(() => {
    if (ready) resize();
  }).observe(c);
  let frame;
  return {
    enter() {
      resize();
      ready = true;
      if (!L) start([0, 1, 2].find((i) => !complete.has(i)) ?? 0);
      else levelSky();
      frame = requestAnimationFrame(draw);
    },
    leave() {
      ready = false;
      rewind = null;
      cancelAnimationFrame(frame);
    },
    resize,
  };
});
