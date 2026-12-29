'use strict';
trek.register('dive', () => {
  const { $, data } = trek,
    stats = (data.dive = Dive.load(data.dive));
  const view = $('dive'),
    dock = $('diveDock'),
    stage = $('diveRun'),
    canvas = $('diveCanvas'),
    g = canvas.getContext('2d');
  const keys = new Set(),
    touches = new Map(),
    pad = view.querySelector('.dive-pad'),
    arrows = [...pad.querySelectorAll('[data-swim]')],
    workButton = $('diveWork');
  const coarse = matchMedia('(pointer: coarse)');
  let sky, scene, r, paused, frame, last, clock, cam, floorPadding, drag, orders;
  trek.covers.dive = (ctx) => DiveArt.cover(ctx, null, world.index);
  DiveArt.stamp(view.querySelector('.purse canvas').getContext('2d'), 'coin', 5, 5);
  function text(id, s) {
    const el = $(id);
    if (el.textContent !== String(s)) el.textContent = s;
  }
  function icon(key) {
    const c = document.createElement('canvas');
    c.width = c.height = 18;
    c.setAttribute('aria-hidden', 'true');
    DiveArt.stamp(c.getContext('2d'), key, 9, 9, 1.2);
    return c;
  }
  function pier(page, title, label, caption, tip) {
    stage.hidden = true;
    dock.hidden = false;
    view.scrollTop = 0;
    for (const id of ['diveGear', 'diveOrders', 'diveResultPanel']) $(id).hidden = id !== page;
    text('pierTitle', title);
    text('pierCaption', caption);
    text('pierLabel', label);
    text('pierTip', tip);
    text('diveCoins', stats.coins);
    text('diveShop', page === 'diveGear' ? '返回委托' : '升级装备');
    trek.reveal(dock);
  }
  function jobs() {
    const records = `最深 ${stats.deepest} 米　完成 ${stats.completed} 单　单次最高 ${stats.best} 星币`;
    pier(
      'diveOrders',
      '星落码头',
      '挑一份委托',
      stats.runs ? records : '潜入星落湖，寻回遗失的宝物',
      '靠近目标长按打捞，在氧气耗尽前游回水面。超重会减慢上浮速度。',
    );
    $('diveOrders').replaceChildren();
    for (const order of orders) {
      const b = document.createElement('button');
      b.innerHTML = `<canvas width="154" height="66" aria-hidden="true"></canvas><strong>${order.title}</strong><span>${order.goal}</span><b>奖励 ${order.reward} 星币 <i>下潜 ›</i></b>`;
      b.onclick = () => begin(order);
      $('diveOrders').append(b);
    }
    drawOrders();
  }
  function drawOrders() {
    const compact = matchMedia('(max-height: 490px) and (min-aspect-ratio: 11/10)').matches;
    $('diveOrders')
      .querySelectorAll('canvas')
      .forEach((c, i) => {
        c.width = compact ? Math.max(154, Math.round((c.clientWidth / c.clientHeight) * 66)) : 154;
        DiveArt.cover(c.getContext('2d'), orders[i].icon, scene);
      });
  }
  function gear() {
    pier(
      'diveGear',
      '潜水工坊',
      '升级装备',
      '为下一次下潜做准备',
      '星币来自带回的货物和委托奖励。装备升级后永久生效。',
    );
    updateGear();
  }
  function updateGear() {
    text('diveCoins', stats.coins);
    $('diveGear').replaceChildren();
    for (const [key, item] of Object.entries(Dive.gear)) {
      const n = stats.levels[key],
        cost = item.cost[n],
        row = document.createElement('div');
      row.innerHTML = `<span><strong>${item.name}</strong> <small>Lv.${n}</small></span><span>${item.detail(n)}${cost ? ' → ' + item.detail(n + 1) : ''}</span><button class="tag">${cost ? cost + ' 星币' : '已满级'}</button>`;
      row.prepend(icon(key));
      const b = row.lastChild;
      b.disabled = !cost || cost > stats.coins;
      b.setAttribute('aria-label', `升级${item.name}，${b.textContent}`);
      b.onclick = () => {
        if (!Dive.buy(stats, key)) return;
        trek.save();
        sound.chime([72, 76, 84]);
        updateGear();
      };
      $('diveGear').append(row);
    }
  }
  $('diveShop').onclick = () => ($('diveGear').hidden ? gear() : jobs());
  $('diveAgain').onclick = jobs;
  function settle() {
    const { safe, lost, earned, bonus } = r.end;
    Dive.bank(stats, r);
    if (bonus && !trek.has('salvage')) trek.earn('salvage');
    else trek.save();
    sound.chime(safe ? [72, 76, 79, 84] : [65, 60, 53]);
    pier(
      'diveResultPanel',
      safe ? (bonus ? '委托完成' : '平安返航') : '紧急救援',
      '本次收获',
      `最深 ${Math.floor(r.depth)} 米　潜水 ${Math.ceil(r.t)} 秒`,
      safe
        ? bonus
          ? `「${r.order.title}」的奖励已到账。`
          : '委托未完成，带回的货物已换成星币。'
        : `氧气耗尽，救援时遗失了 ${lost} 件货物。`,
    );
    const loot = $('diveLoot');
    loot.replaceChildren();
    if (!r.bag.length) loot.textContent = '这次没有带回货物';
    for (const key of new Set(r.bag)) {
      const piece = document.createElement('span');
      piece.append(icon(key), `${Dive.items[key].name} × ${r.bag.filter((k) => k === key).length}`);
      loot.append(piece);
    }
    text('diveSubtotal', `货物 ${Dive.value(r)}`);
    text('diveBonus', `委托 +${bonus}`);
    text('diveTotal', `共 ${earned} 星币`);
    orders = Dive.offers();
    stop();
  }
  function hint() {
    const touch = coarse.matches;
    if (!r.started) return [touch ? '按住十字键滑动换向，靠近木板长按打捞' : '按 S 或 ↓ 下潜，靠近木板长按 E 打捞'];
    if (r.snag) return [touch ? '被渔网缠住，长按割网' : '被渔网缠住，长按 E 割网', 'hit'];
    if (r.air < Math.max(24, (1.6 * r.p.y) / Dive.ascent(r) + 8)) return ['氧气不足，快上浮！', 'hit'];
    if (r.until > r.t) return [r.notice, r.tone];
    if (r.shark.mode === 'chase')
      return [r.bag.length ? '鲨鱼追上来了！丢货引开它' : '鲨鱼追上来了！快游开', 'hit'];
    if (r.target) {
      const item = Dive.items[r.target.key];
      return [
        `${item.name} · ${item.value} 星币 · ${item.weight} 格　${r.progress ? '打捞中' : touch ? '长按打捞' : '长按 E 打捞'}`,
        'loot',
      ];
    }
    if (Dive.weight(r) > r.capacity) return ['超重，上浮变慢了。丢货可以减重', 'hit'];
    if (r.flow) return [r.flow > 0 ? '暗流向右，留意渔网 →' : '← 暗流向左，留意渔网'];
    if (Dive.progress(r) >= r.order.need) return ['目标达成，游回水面交付委托', 'up'];
    if (r.p.y < 10) return [r.bag.length ? '向上游回水面结算，或继续下潜' : '靠近发光的物品长按打捞'];
    if (r.p.y < 25) return ['避开红色渔网和电鳗的放电圈'];
    return [r.p.y < 40 ? '深水区氧气消耗更快' : '鲨鱼出没，丢下货物可以引开它'];
  }
  function hud() {
    const weight = Dive.weight(r),
      progress = Dive.progress(r),
      goal = r.order.need;
    text('diveAir', Math.ceil(r.air) + 's');
    text('diveDepth', Math.floor(r.p.y) + 'm');
    text('diveWeight', `${weight}/${r.capacity}`);
    text('diveValue', Dive.value(r));
    $('diveAirBar').style.transform = `scaleX(${r.air / r.cap})`;
    $('diveOxygen').classList.toggle('danger', r.air < 24);
    $('diveWeight').classList.toggle('danger', weight > r.capacity);
    text('diveCount', `${progress}/${goal}`);
    $('diveGoal').classList.toggle('done', progress >= goal);
    const [msg, tone = 'info'] = hint();
    text('diveHint', msg);
    if ($('diveHint').dataset.tone !== tone) $('diveHint').dataset.tone = tone;
    text('diveVerb', r.snag ? '长按割网' : '长按打捞');
    text('diveCharges', `×${r.charges}`);
    $('diveDrop').disabled = !r.bag.length;
    $('diveBoost').disabled = !r.charges || !r.started || !!(r.boost || r.stun || r.snag);
  }
  function camera() {
    const meters = (canvas.height * 40) / canvas.width;
    return Math.max(
      -Math.min(5.8, meters * 0.33),
      Math.min(60 + floorPadding - meters, r.p.y - meters * 0.42),
    );
  }
  function resize() {
    if (!r) {
      if (!$('diveOrders').hidden) drawOrders();
      return;
    }
    const width = canvas.clientWidth,
      height = canvas.clientHeight;
    if (!width || !height) return;
    // Keep the lake bed above the status strip, even on a narrow phone.
    floorPadding = Math.max(3, (40 * 60) / width);
    canvas.width = Math.round(Math.min(480, Math.max(288, width * 0.51)));
    canvas.height = Math.round((canvas.width * height) / width);
    cam = camera();
    DiveArt.paint(g, r, cam, sky, scene, clock);
  }
  function begin(order) {
    r = Dive.begin(stats, order);
    clock = 0;
    last = performance.now();
    paused = false;
    dock.hidden = true;
    stage.hidden = false;
    $('divePaused').hidden = true;
    view.scrollTop = 0;
    text('diveGoalText', order.goal);
    resize();
    hud();
    canvas.focus({ preventScroll: true });
    trek.reveal(stage);
    sound.chime([79, 74, 67]);
    frame = requestAnimationFrame(loop);
  }
  function loop(now) {
    const dt = Math.max(0, Math.min(0.065, (now - last) / 1000));
    last = now;
    clock += dt;
    const input = controls(),
      prev = r.event;
    for (let left = dt; left > 0; left -= 1 / 60) Dive.tick(r, input, Math.min(left, 1 / 60));
    if (r.end) {
      settle();
      return;
    }
    if (r.event !== prev)
      sound.chime(r.tone === 'hit' ? [50, 42] : r.tone === 'loot' ? [79, 86, 91] : [67, 74]);
    cam += (camera() - cam) * (1 - Math.exp(-dt * 8));
    DiveArt.paint(g, r, cam, sky, scene, clock);
    hud();
    frame = requestAnimationFrame(loop);
  }
  function clearControls() {
    keys.clear();
    touches.clear();
    drag = null;
    for (const arrow of arrows) arrow.classList.remove('held');
    workButton.classList.remove('held');
  }
  function stop() {
    cancelAnimationFrame(frame);
    clearControls();
    r = null;
    paused = false;
  }
  function back() {
    if (!stage.hidden) {
      stop();
      jobs();
      return true;
    }
    if (!$('diveResultPanel').hidden || !$('diveGear').hidden) {
      jobs();
      return true;
    }
    return false;
  }
  function backLabel() {
    return !stage.hidden || !$('diveResultPanel').hidden || !$('diveGear').hidden ? '返回委托' : '返回地图';
  }
  function pause() {
    if (!r || paused) return;
    paused = true;
    cancelAnimationFrame(frame);
    clearControls();
    $('divePaused').hidden = false;
    $('diveResume').focus({ preventScroll: true });
  }
  function resume() {
    if (!paused || !r) return;
    paused = false;
    $('divePaused').hidden = true;
    last = performance.now();
    canvas.focus({ preventScroll: true });
    frame = requestAnimationFrame(loop);
  }
  $('divePause').onclick = pause;
  $('diveResume').onclick = resume;
  $('diveQuit').onclick = () => {
    stop();
    jobs();
  };
  $('diveDrop').onclick = () => {
    if (r && !paused) Dive.drop(r);
  };
  $('diveBoost').onclick = () => {
    if (r && !paused) Dive.boost(r);
  };
  addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
  const mapping = {
    KeyW: 'up',
    ArrowUp: 'up',
    KeyA: 'left',
    ArrowLeft: 'left',
    KeyS: 'down',
    ArrowDown: 'down',
    KeyD: 'right',
    ArrowRight: 'right',
    Numpad7: 'up-left',
    Home: 'up-left',
    Numpad9: 'up-right',
    PageUp: 'up-right',
    Numpad1: 'down-left',
    End: 'down-left',
    Numpad3: 'down-right',
    PageDown: 'down-right',
    KeyE: 'work',
  };
  const vectors = {
    up: [0, -1],
    down: [0, 1],
    left: [-1, 0],
    right: [1, 0],
    'up-left': [-1, -1],
    'up-right': [1, -1],
    'down-left': [-1, 1],
    'down-right': [1, 1],
  };
  const sectors = ['right', 'down-right', 'down', 'down-left', 'left', 'up-left', 'up', 'up-right'];
  function steer(e) {
    // The pad stays fixed while its face rocks under the thumb. Keep tracking between arms.
    const box = pad.getBoundingClientRect();
    const x = e.clientX - box.left - box.width / 2,
      y = e.clientY - box.top - box.height / 2;
    const sector = Math.round(Math.atan2(y, x) * 4 / Math.PI);
    touches.set(e.pointerId, Math.hypot(x, y) < box.width * 0.1 ? null : sectors[(sector + 8) % 8]);
  }
  addEventListener('keydown', (e) => {
    if (!r || trek.active !== 'dive' || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code === 'KeyP') {
      e.preventDefault();
      if (!e.repeat) paused ? resume() : pause();
      return;
    }
    if (paused || (!mapping[e.code] && e.code !== 'KeyQ' && e.code !== 'Space')) return;
    e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'KeyQ') $('diveDrop').click();
    else if (e.code === 'Space') $('diveBoost').click();
    else keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  function controls() {
    const down = new Set([...touches.values(), ...Array.from(keys, (k) => mapping[k])]);
    let x = 0,
      y = 0,
      work = down.has('work');
    for (const direction of down) {
      const vector = vectors[direction];
      if (vector) {
        x += vector[0];
        y += vector[1];
      }
    }
    x = Math.sign(x);
    y = Math.sign(y);
    for (const arrow of arrows) {
      const [dx, dy] = vectors[arrow.dataset.swim];
      arrow.classList.toggle('held', x * dx + y * dy > 0);
    }
    workButton.classList.toggle('held', work);
    const length = Math.hypot(x, y);
    if (length > 1) {
      x /= length;
      y /= length;
    }
    if (drag) {
      const dx = drag.x - r.p.x,
        dy = drag.y + cam - r.p.y;
      const d = Math.hypot(dx, dy);
      x = dx / Math.max(d, 1);
      y = dy / Math.max(d, 1);
      if (d < 1.8 && r.target) work = true;
    }
    return { x, y, work };
  }
  function dragTo(e) {
    const box = canvas.getBoundingClientRect();
    drag = {
      id: e.pointerId,
      x: ((e.clientX - box.left) * 40) / box.width,
      y: ((e.clientY - box.top) * 40) / box.width,
    };
  }
  for (const b of [pad, workButton, canvas]) {
    b.onpointerdown = (e) => {
      if (!r || paused || e.button !== 0) return;
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      if (b === pad) steer(e);
      else if (b === canvas) dragTo(e);
      else touches.set(e.pointerId, 'work');
    };
    b.onpointerup =
      b.onpointercancel =
      b.onlostpointercapture =
        (e) => {
          touches.delete(e.pointerId);
          if (drag?.id === e.pointerId) drag = null;
        };
    b.oncontextmenu = (e) => e.preventDefault();
  }
  pad.onpointermove = (e) => {
    if (touches.has(e.pointerId)) steer(e);
  };
  canvas.onpointermove = (e) => {
    if (drag?.id === e.pointerId) dragTo(e);
  };
  return {
    enter() {
      scene = world.index;
      sky = world.snapshot(scene);
      DiveArt.dock($('pierArt').getContext('2d'), sky);
      orders = Dive.offers();
      jobs();
    },
    leave() {
      stop();
      sky = null;
    },
    back,
    backLabel,
    resize,
  };
});
