'use strict';
(() => {
  const { $, data } = trek,
    sky = ['晴夜', '细雨', '流星雨'],
    hours = ['黄昏', '深夜'];
  // Each habitat has one resident, one weather specialist and one night visitor.
  const species = (trek.species = [
    ['蓝莓鳍', '#64dafa', '#4b64bd'],
    ['雨伞水母', '#ff9bd3', '#9e5ae4', 1],
    ['星尾鲤', '#ffe385', '#e26d69', 2],
    ['橘子鲷', '#ffac66', '#e05357'],
    ['彗星鳐', '#8bf8ea', '#388fca', 2],
    ['胭脂灯鱼', '#fc86a3', '#cb4e9d', 1],
    ['冰晶鱼', '#cdedff', '#65bafa'],
    ['极光海兔', '#8affde', '#7763d9', 2],
    ['雪夜鲸', '#91b9ff', '#7363ec', 1],
    ['纸灯鲤', '#ffdd6d', '#f46e46'],
    ['桃花水母', '#ffbab2', '#ee5a8c', 1],
    ['月神鳐', '#ffeaae', '#d988eb', 2],
  ]);
  const shapes = [
    [
      '......cc.........',
      '.....cbcc........',
      '...ccbbbbccc....c',
      '..cbwwbbbaabc..bc',
      '.cbdbbbbbaabbbbcc',
      '.cbbbbbaaabbbbaac',
      '..cawwwaaaacc..bc',
      '...caaaaacc.....c',
      '....ccbcc........',
      '......cc.........',
    ],
    [
      '......bbbb......',
      '....bbwwwwbb....',
      '...bwwbbbbbbb...',
      '..bwbbbbbbbbbb..',
      '.bwwbbbbbbabbab.',
      '.bbbbbbbbbaabab.',
      'aaadaabbbbaadaaa',
      'abbbbbbbbbbbbbba',
      '..aa..aa..aa.aa.',
      '..b....a...b..a.',
      '.ba...ba..ba..b.',
      '.b....b...b...b.',
    ],
    [
      '......bb..........',
      '....bbabb.........',
      '...bwwabbb........',
      '..bwwbbbbbb.......',
      '.bdbbbbaaaabbb....',
      'bbbbbbbaaaabbbbbbb',
      '.bbbbbaaaab.......',
      '..bbbaaabb........',
      '...baaaab.........',
      '....baab..........',
      '.....bb...........',
    ],
    [
      '.....b..b..........',
      '.....bb.bb.........',
      '....bbbbbb.........',
      '....bwwbbbb...bb.b.',
      '...bdbbbaaabbbbbbb.',
      '..bbbbbbbaaabbbbb..',
      '.bwwwwwwwwaaaaaab..',
      '..aaaaaaabaaaaab...',
      '....aba.....aba....',
    ],
    [
      '......aaaaa.......',
      '....aabbbbbaa....b',
      '...abwwbbbbbba.bbb',
      '..abbbbbbbbbbbbbb.',
      '.abdbbbbaabbbbbaa.',
      '.abbbbbaaaabbaa...',
      '..awwwwwwwwaa.....',
      '...aaaaabbaa......',
      '.......aaa........',
    ],
  ];
  function fish(g, id, x, y, s = 1, flip = false, shadow = false) {
    const [, b, a] = species[id],
      rows = shapes[{ 1: 1, 4: 2, 7: 3, 8: 4, 10: 1, 11: 2 }[id] || 0];
    g.save();
    g.translate(Math.round(x), Math.round(y));
    g.scale((flip ? -1 : 1) * s, s);
    const colors = shadow
      ? { a: '#5d5488', b: '#5d5488', c: '#5d5488', w: '#5d5488', d: '#241d48' }
      : { b, a, c: '#241a41', w: '#fff8da', d: '#190f30' };
    trek.pixel(g, rows, colors, -Math.floor(rows[0].length / 2), -Math.floor(rows.length / 2));
    if (id % 3 === 2 && !shadow) world.point(g, -9, -5, 2, '#fff9b3');
    g.restore();
  }
  trek.drawFish = fish;
  // Discard a stale selection in memory if a previous save no longer matches the collection.
  if (!species[data.buddy] || !data.catch[data.buddy]) data.buddy = null;
  // A miniature of the selected fish follows the player out of the aquarium.
  function tankIcon() {
    const id =
      data.buddy ??
      Math.max(
        0,
        species.findIndex((_, i) => data.catch[i]),
      );
    for (const icon of document.querySelectorAll('.tankIcon')) {
      const ctx = icon.getContext('2d');
      ctx.clearRect(0, 0, 32, 24);
      ctx.fillStyle = '#a8f2ff';
      ctx.fillRect(23, 3, 2, 2);
      ctx.fillRect(27, 7, 2, 2);
      ctx.strokeStyle = '#a8f2ff';
      ctx.strokeRect(17.5, 1.5, 3, 3);
      fish(ctx, id, 15, 14, 1.45, true);
    }
  }
  tankIcon();
  trek.covers.fishing = (ctx) => {
    const grad = ctx.createLinearGradient(0, 45, 0, 125);
    grad.addColorStop(0, '#7631a3');
    grad.addColorStop(1, '#100e3b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 49, 202, 80);
    for (let i = 0; i < 27; i++) {
      ctx.fillStyle = '#fbb3e355';
      ctx.fillRect((i * 43) % 202, 49 + ((i * 11) % 62), 8 + (i % 14), 1);
    }
    ctx.fillStyle = '#fff5bf';
    ctx.fillRect(145, 0, 1, 54);
    ctx.fillStyle = '#fb626d';
    ctx.fillRect(141, 42, 9, 11);
    ctx.fillStyle = '#fff1ca';
    ctx.fillRect(141, 46, 9, 4);
    world.glow(ctx, 70, 68, 55, '#ffb653', 0.65);
    fish(ctx, 2, 70, 72, 4, true);
    fish(ctx, 0, 151, 91, 2);
    fish(ctx, 1, 28, 105, 2);
  };
  // A jump crosses the waterline twice. Use its tangent for the heading and
  // clip the body at the surface so the head and tail break through in turn.
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const buddy = document.createElement('canvas');
  buddy.width = 26;
  buddy.height = 18;
  let drawnBuddy;
  // Rotate through steep, low and intermediate launches in a different order each visit.
  // Sample once per jump so skipped frames and postcard rendering never change the course.
  const jumpSeed = Math.random() * 10000;
  function jumpSample(cycle, channel) {
    const n = Math.sin(jumpSeed + cycle * 79.23 + channel * 37.91) * 41273.23;
    return n - Math.floor(n);
  }
  const launchOffset = Math.floor(jumpSeed) % 3;
  function launch(cycle) {
    const style = (cycle + launchOffset) % 3;
    const steepness = [0.86, 0, 0.38][style] + jumpSample(cycle, 0) * [0.14, 0.16, 0.27][style];
    return {
      // Keep jumps within 30–80% of the available travel, with shorter spans for higher arcs.
      span: 0.8 - steepness * 0.5,
      rise: 15 + 32 * steepness + jumpSample(cycle, 1) * 8,
      offset: jumpSample(cycle, 2),
      depth: jumpSample(cycle, 3),
    };
  }
  let jump, lastCycle;
  function spray(g, x, y, elapsed, scale, direction, landing) {
    if (elapsed < 0 || elapsed > 1) return;
    g.save();
    g.translate(Math.round(x), Math.round(y));
    g.scale(direction * scale, scale);
    for (let i = 0; i < 2; i++) {
      const u = elapsed - i * 0.13;
      if (u < 0) continue;
      const r = (landing ? 29 : 21) * (1 - (1 - u) ** 2) + 2;
      g.fillStyle = i ? '#88eafa' : '#fff1bf';
      g.globalAlpha = 0.88 * (1 - u);
      for (let j = 0; j < 54; j++) {
        if (j % 13 < 2) continue;
        const a = (j * Math.PI) / 27;
        g.fillRect(Math.round(r * Math.cos(a)), Math.round(r * 0.18 * Math.sin(a)), 2, 1);
      }
    }
    for (let i = 0; i < (landing ? 16 : 10); i++) {
      const u = elapsed / (0.29 + (i % 6) * 0.056);
      if (u > 1) continue;
      const dx = (Math.sin(i * 9.1) * 16 + (landing ? 5 : -6)) * u;
      const dy = -4 * u * (1 - u) * (6 + ((i * 7) % 13)) * (landing ? 1 : 0.72);
      g.globalAlpha = 1 - u * u;
      g.fillStyle = i % 3 ? '#b0ecff' : '#ffefcb';
      g.fillRect(Math.round(dx), Math.round(dy), 1, i % 4 ? 1 : 2);
    }
    g.restore();
  }
  trek.decorate = (g, l, t, still) => {
    if ((trek.active && !still) || data.buddy === null || !data.catch[data.buddy]) return;
    const cycle = Math.floor(t / 5.2);
    if (cycle !== lastCycle) {
      jump = launch(cycle);
      lastCycle = cycle;
    }
    const direction = cycle % 2 ? -1 : 1,
      scale = Math.max(0.8, l.scale),
      travelLimit = l.w * (l.portrait ? 0.42 : 0.32),
      distance = Math.min(travelLimit * 0.88, 170 * scale) * jump.span,
      height = jump.rise * scale,
      duration = Math.sqrt((8 * height) / (190 * scale)),
      elapsed = still || reduced.matches ? duration / 2 : t - cycle * 5.2 - 0.48;
    if (elapsed < -0.28 || elapsed > duration + 1) return;
    // A jump keeps its original span. Both splashes must fit on the same open row.
    if (jump.layout !== l) {
      const { rows } = world.waterArea(l);
      const open = rows.filter((row) => row.right - row.left >= distance);
      const row =
        open[Math.floor(jump.depth * open.length)] ||
        rows.reduce((a, b) => (a.right - a.left > b.right - b.left ? a : b));
      const span = Math.min(distance, row.right - row.left);
      const left = row.left + jump.offset * (row.right - row.left - span);
      Object.assign(jump, { layout: l, left, spanPx: span, surface: row.level });
    }
    const { surface, spanPx } = jump,
      start = jump.left + (direction < 0 ? spanPx : 0),
      end = start + direction * spanPx,
      u = elapsed / duration;
    if (drawnBuddy !== data.buddy) {
      const ctx = buddy.getContext('2d');
      ctx.clearRect(0, 0, buddy.width, buddy.height);
      fish(ctx, data.buddy, 13, 9);
      drawnBuddy = data.buddy;
    }
    if (u > -0.18 && u < 1.18) {
      const x = start + direction * u * spanPx,
        lift = 4 * height * u * (1 - u),
        pitch = direction * Math.atan2(4 * height * (2 * u - 1), spanPx),
        size = scale * 1.32;
      g.save();
      // A foreshortened reflection stays below the ripples.
      if (lift > 0) {
        g.save();
        g.translate(Math.round(x), surface + Math.round(lift * 0.31));
        g.scale(1, -0.34);
        g.rotate(pitch);
        g.scale(-direction * size, size);
        g.globalAlpha = 0.32 - 0.17 * (lift / height);
        g.drawImage(buddy, -13, -9);
        g.restore();
      }
      g.beginPath();
      g.rect(x - 22 * scale, surface - height - 20 * scale, 44 * scale, height + 20 * scale);
      g.clip();
      g.translate(Math.round(x), Math.round(surface - lift));
      g.rotate(pitch);
      g.scale(-direction * size, size);
      // The tail follows the turn with a short flick at takeoff and re-entry.
      const tail = [0, 2, 3, 5, 6, 8, 9].includes(data.buddy);
      if (tail) {
        g.drawImage(buddy, 0, 0, 17, 18, -13, -9, 17, 18);
        g.translate(4, 0);
        g.rotate(0.34 * Math.sin(18 * u) * (0.3 + 0.7 * Math.abs(2 * u - 1)));
        g.drawImage(buddy, 17, 0, 9, 18, 0, -9, 9, 18);
      } else g.drawImage(buddy, -13, -9);
      g.restore();
    }
    spray(g, start, surface, elapsed + 0.055, scale, direction, false);
    spray(g, end, surface, elapsed - duration + 0.055, scale, direction, true);
  };
  const entries = () => Object.keys(data.catch).map(Number);
  const habitat = (id) =>
    [world.names[Math.floor(id / 3)], species[id][3] ? sky[species[id][3]] : '', id % 3 === 2 ? '深夜' : '']
      .filter(Boolean)
      .join(' · ');
  trek.register('tank', () => {
    const g = $('glass').getContext('2d');
    let frame, ids;
    function refresh() {
      ids = entries();
      $('tankCount').textContent = `${ids.length} / ${species.length}`;
      $('tankHint').textContent = ids.length
        ? '选择已收集的生物，让它在主页湖面跳跃。'
        : '点图鉴查看出没条件，去湖边抛一竿吧。';
      $('species').replaceChildren();
      species.forEach(([name], id) => {
        const el = document.createElement('button'),
          seen = !!data.catch[id];
        el.innerHTML = `<canvas width="44" height="28"></canvas><span><b>${seen ? name : '未发现'}</b><small>${seen ? (data.buddy === id ? '已在主页' : `已钓到 ${data.catch[id]} 次`) : habitat(id)}</small></span>`;
        fish(el.firstChild.getContext('2d'), id, 22, 14, 2, false, !seen);
        el.classList.toggle('selected', data.buddy === id);
        el.onclick = () => {
          if (!seen) {
            $('tankHint').textContent =
              habitat(id) + (id >= 9 && !trek.unlocked() ? '，先集齐四片星图。' : '');
            return;
          }
          data.buddy = data.buddy === id ? null : id;
          tankIcon();
          trek.save();
          refresh();
          $('tankHint').textContent = data.buddy === null ? '已返回水族馆。' : `${name}回到了主页的湖里。`;
        };
        $('species').append(el);
      });
    }
    function swim(time) {
      frame = requestAnimationFrame(swim);
      const t = time / 1000;
      const grad = g.createLinearGradient(0, 0, 0, 105);
      grad.addColorStop(0, world.index === 3 ? '#aa506a' : '#326ca0');
      grad.addColorStop(0.6, world.index === 3 ? '#542661' : '#2b327e');
      grad.addColorStop(1, '#131544');
      g.fillStyle = grad;
      g.fillRect(0, 0, 410, 105);
      for (let i = 0; i < 32; i++) {
        g.fillStyle = '#7cdde0aa';
        g.fillRect(
          (i * 49 + Math.sin(t + i) * 4) % 410,
          105 - ((i * 19 + t * 10) % 106),
          1 + (i % 2),
          1 + (i % 2),
        );
        g.fillStyle = i % 2 ? '#524d98' : '#285281';
        for (let j = 0; j < 8 + (i % 5) * 4; j++)
          g.fillRect(Math.round(((41 * i) % 423) + Math.sin(t + i + j * 0.21) * 3), 105 - j, 2, 1);
      }
      ids.forEach((id, i) => {
        const x = 205 + (165 - 4 * (i % 3)) * Math.sin(t * (0.29 + i * 0.013) + 4 * i);
        fish(
          g,
          id,
          x,
          22 + (i % 3) * 29 + Math.sin(t + i) * 6,
          ids.length > 6 ? 1.45 : 2,
          Math.cos(t * (0.29 + i * 0.013) + 4 * i) > 0,
        );
      });
      if (!ids.length) {
        g.fillStyle = '#d0ecff';
        g.font = '13px sans-serif';
        g.textAlign = 'center';
        g.fillText('等待第一位住客', 205, 55);
      }
    }
    return {
      enter() {
        refresh();
        frame = requestAnimationFrame(swim);
      },
      leave() {
        cancelAnimationFrame(frame);
      },
    };
  });
  trek.register('fishing', () => {
    const c = $('line'),
      g = c.getContext('2d'),
      costs = [4, 9, 16];
    let weather = 0,
      night = Number(new Date().getHours() >= 22 || new Date().getHours() < 5),
      phase = 'idle',
      elapsed,
      delay,
      progress,
      tension,
      hold = false,
      id,
      frame,
      last,
      fishAt,
      remember = null,
      fromTank = false;
    function resize() {
      c.width = world.layout.w;
      c.height = world.layout.h;
      g.imageSmoothingEnabled = false;
    }
    function info(text) {
      $('bite').textContent = text;
    }
    function update() {
      $('place').textContent = world.names[world.index] + ' ›';
      $('weather').textContent = sky[weather] + ' ›';
      $('night').textContent = hours[night] + ' ›';
      $('gear').textContent =
        data.gear === costs.length
          ? '满级鱼竿'
          : data.coins >= costs[data.gear]
            ? `升级鱼竿`
            : `升级 ${data.coins}/${costs[data.gear]}`;
      $('gear').title = `鱼竿 Lv.${data.gear + 1} · 升级可减轻张力`;
      for (const key of ['place', 'weather', 'night', 'gear'])
        $(key).disabled = !['idle', 'landed'].includes(phase);
      $('cast').textContent = {
        idle: '抛竿',
        landed: '再抛一竿',
        wait: '收回',
        bite: '提竿！',
        fight: '按住收线',
      }[phase];
      $('fight').hidden = phase !== 'fight';
      $('landed').hidden = phase !== 'landed';
    }
    function idle(msg = '切换钓点、天气和时段，寻找不同的鱼。') {
      phase = 'idle';
      hold = false;
      elapsed = 0;
      update();
      info(msg);
    }
    $('place').onclick = () => {
      const i = (world.index + 1) % (trek.unlocked() ? 4 : 3);
      world.change(i);
      sound.scene(i);
      idle();
    };
    $('weather').onclick = () => {
      weather = (weather + 1) % sky.length;
      idle();
    };
    $('night').onclick = () => {
      night = 1 - night;
      idle();
    };
    $('gear').onclick = () => {
      const fee = costs[data.gear];
      if (!fee) {
        info('鱼竿已升到最高级。');
        return;
      }
      if (data.coins < fee) {
        info(`再收集 ${fee - data.coins} 枚鱼鳞就能升级，收线更轻松。`);
        return;
      }
      data.coins -= fee;
      data.gear++;
      trek.save();
      update();
      info(`鱼竿升至 ${data.gear + 1} 级，鱼线更结实了。`);
      sound.chime([76, 83, 88]);
    };
    function cast() {
      if (phase === 'wait') {
        idle('已收回鱼线。');
        return;
      }
      if (phase === 'bite') {
        phase = 'fight';
        hold = true;
        elapsed = 0;
        progress = 6;
        tension = 12;
        update();
        meter();
        info('按住收线，快到红区时松手。');
        sound.chime([79, 86]);
        return;
      }
      if (phase === 'fight') {
        hold = true;
        return;
      }
      const first = world.index * 3,
        rare = night && species[first + 2][3] === weather,
        other = species[first + 1][3] === weather;
      id =
        first + (rare && Math.random() < 0.52 + 0.08 * data.gear ? 2 : other && Math.random() < 0.72 ? 1 : 0);
      elapsed = 0;
      phase = 'wait';
      fishAt = 0.33 + Math.random() * 0.19;
      delay = 1.6 + Math.random() * 2.15;
      update();
      info('等浮漂下沉，再点提竿。');
      sound.chime([76, 69, 60]);
    }
    function land() {
      const fresh = !data.catch[id],
        gain = 2 + (id % 3) * 2;
      data.catch[id] = (data.catch[id] || 0) + 1;
      data.coins += gain;
      if (entries().length === 1 && fresh) data.buddy = id;
      tankIcon();
      phase = 'landed';
      hold = false;
      trek.save();
      trek.earn('fish');
      if (id % 3 === 2) trek.earn('rare');
      if (entries().length === species.length) trek.earn('all');
      $('fishName').textContent = (fresh ? '新发现 · ' : '') + species[id][0];
      $('fishDesc').textContent = ['常见', '特别', '稀有'][id % 3] + ` · 鱼鳞 +${gain}`;
      const ctx = $('specimen').getContext('2d');
      ctx.clearRect(0, 0, 100, 64);
      fish(ctx, id, 50, 32, 5);
      update();
      info('');
      sound.chime([72, 76, 79, 84, 88]);
    }
    function meter() {
      $('strain').style.left = tension + '%';
      $('reel').textContent = Math.round(progress) + '%';
    }
    function advance(dt) {
      elapsed += dt;
      if (phase === 'wait' && elapsed > delay) {
        phase = 'bite';
        elapsed = 0;
        info('有鱼咬钩，快提竿！');
        sound.chime([91, 91, 96]);
        update();
      }
      if (phase === 'bite' && elapsed > 2.3) idle('鱼溜走了，浮漂下沉时记得提竿。');
      if (phase === 'fight') {
        const tug = 8 * Math.sin(elapsed * 5) + (id % 3) * 6;
        tension = Math.max(0, tension + dt * (hold ? 53 + tug - data.gear * 6 : -54 + tug));
        progress += dt * (hold ? 34 + data.gear * 2 : -6 - (id % 3));
        if (tension >= 100) idle('鱼线断了，下次在红区前松手。');
        else if (progress <= 0) idle('鱼游走了，试着更早收线。');
        else if (progress >= 100) land();
        else meter();
      }
    }
    function draw(now) {
      frame = requestAnimationFrame(draw);
      const dt = Math.min(0.06, (now - last) / 1000);
      last = now;
      advance(dt);
      const t = now / 1000,
        { w, h, cx, cy, catScale: s, horizon, height } = world.layout;
      g.clearRect(0, 0, w, h);
      if (night) {
        g.fillStyle = '#03032452';
        g.fillRect(0, 0, w, h);
      } else {
        const tint = g.createLinearGradient(0, h * 0.35, 0, h * 0.88);
        tint.addColorStop(0, '#ec674300');
        tint.addColorStop(0.64, '#ff86463b');
        tint.addColorStop(1, '#e4543500');
        g.fillStyle = tint;
        g.fillRect(0, 0, w, h);
      }
      if (weather === 1) {
        g.strokeStyle = '#9adeff80';
        g.lineWidth = 0.7;
        g.beginPath();
        for (let i = 0; i < 175; i++) {
          const x = (w + ((i * 74.27 - t * 28) % w)) % w,
            y = (i * 87.38 + t * 166) % h;
          g.moveTo(x, y);
          g.lineTo(x - 1, y + 6);
        }
        g.stroke();
      }
      if (weather === 2)
        for (let i = 0; i < 10; i++) {
          let x = w - ((i * 117 + t * 117) % (w + 40)),
            y = (i * 71 + (w - x) * 0.38) % (h * 0.56);
          for (let j = 0; j < 28; j++) world.point(g, x + j, y - j * 0.38, j ? 0 : 1, '#ffdba1', 1 - j / 28);
        }
      const ax = cx - 13 * s,
        ay = cy - 15 * s,
        bx = ax - 57 * s,
        by = ay - 62 * s;
      g.beginPath();
      g.moveTo(ax, ay);
      g.lineTo(bx, by);
      g.strokeStyle = '#281431';
      g.lineWidth = 3.7 * s;
      g.stroke();
      g.strokeStyle = ['#feb378', '#a2feea', '#e6afff', '#ffde74'][data.gear];
      g.lineWidth = 1.55 * s;
      g.stroke();
      const inWater = ['wait', 'bite', 'fight'].includes(phase),
        f = inWater ? (phase === 'wait' ? Math.min(1, elapsed * 2.2) : 1) : 0;
      const x =
          bx +
          ((fishAt || 0.45) * w - bx) * f +
          (phase === 'fight' ? ((cx - 38 * s - fishAt * w) * progress) / 110 + Math.sin(t * 6) * 6 : 0),
        y =
          by +
          24 * s +
          f * (horizon + 0.066 * height - by - 24 * s) -
          Math.sin(f * Math.PI) * 33 * s +
          Math.sin(t * 3) * 2 +
          (phase === 'bite' ? 5 : 0);
      g.lineWidth = 0.8;
      g.strokeStyle = '#fff5dcb3';
      g.beginPath();
      g.moveTo(bx, by);
      g.quadraticCurveTo((x + bx) / 2, (y + by) / 2 + (phase === 'fight' ? 3 : 9) * s, x, y);
      g.stroke();
      world.glow(g, x, y, 12, '#ffb965', 0.8);
      g.fillStyle = '#ff5259';
      g.fillRect(x - 2, y - 5, 5, 9);
      g.fillStyle = '#fff0ba';
      g.fillRect(x - 2, y - 2, 5, 3);
      if (f === 1) {
        g.strokeStyle = '#fff2be';
        g.beginPath();
        g.ellipse(x, y + 3, 9 + Math.sin(t * 6) * 4, 2, 0, 0, Math.PI * 2);
        g.stroke();
      }
      if (phase === 'bite') {
        g.fillStyle = '#fff197';
        g.fillRect(x - 2, y - 32, 5, 14);
        g.fillRect(x - 2, y - 16, 5, 5);
      }
      if (phase === 'fight') fish(g, id, x - 12, y + 7, 1.3, true);
    }
    const button = $('cast');
    button.onpointerdown = (e) => {
      if (e.button !== 0) return;
      button.setPointerCapture(e.pointerId);
      cast();
    };
    button.onpointerup = button.onpointercancel = button.onlostpointercapture = () => (hold = false);
    button.onclick = (e) => {
      if (e.detail === 0 && e.pointerType !== 'touch' && e.pointerType !== 'mouse') {
        cast();
        hold = false;
      }
    };
    addEventListener('keydown', (e) => {
      if (trek.active !== 'fishing' || e.code !== 'Space' || e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      if (!e.repeat) cast();
    });
    addEventListener('keyup', (e) => {
      if (e.code === 'Space') hold = false;
    });
    addEventListener('blur', () => (hold = false));
    return {
      enter() {
        resize();
        if (remember !== null && fromTank && trek.lastPage === 'tank' && remember !== world.index) {
          world.change(remember);
          sound.scene(remember);
        }
        idle();
        last = performance.now();
        frame = requestAnimationFrame(draw);
      },
      leave(next) {
        remember = world.index;
        fromTank = next === 'tank';
        hold = false;
        cancelAnimationFrame(frame);
      },
      resize,
    };
  });
})();
