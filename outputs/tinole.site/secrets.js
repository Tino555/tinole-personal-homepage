'use strict';
(() => {
  const { $, go, earn } = trek,
    home = document.querySelector('.interface'),
    reduced = matchMedia('(prefers-reduced-motion:reduce)');
  const atHome = () => !home.hidden && !$('panel').open && !home.classList.contains('immersive');
  let pets = 0,
    wait,
    drag = null,
    skipClick = false;
  $('cat').onclick = (e) => {
    clearTimeout(wait);
    world.pet();
    sound.chime([72 + pets * 3]);
    if (e.detail === 0) {
      go('echoes');
      return;
    }
    pets++;
    if (pets >= 5) {
      pets = 0;
      world.leap();
      earn('leap');
      sound.chime([76, 79, 84, 88]);
      return;
    }
    wait = setTimeout(() => {
      const single = pets === 1;
      pets = 0;
      if (single && atHome()) go('echoes');
    }, 430);
  };
  const moon = $('moon');
  const flights = new Set();
  moon.onpointerdown = (e) => {
    if (e.button || !e.isPrimary) return;
    skipClick = false;
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
    moon.setPointerCapture(e.pointerId);
  };
  function updatePull(e) {
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y,
      l = world.layout;
    if (Math.hypot(dx, dy) > 9) skipClick = true;
    if (skipClick) world.pullMoon((dx * l.w) / innerWidth, (dy * l.h) / innerHeight);
  }
  moon.onpointermove = updatePull;
  function finishPull(e) {
    if (drag?.id !== e.pointerId) return;
    // A quick flick can end before the browser delivers a single move event.
    if (e.type === 'pointerup') updatePull(e);
    drag = null;
    if (skipClick) {
      world.releaseMoon();
      if (e.type === 'pointercancel') return;
      earn('eclipse');
      sound.chime([62, 69, 76, 81, 79, 76]);
    }
  }
  moon.onpointerup = moon.onpointercancel = moon.onlostpointercapture = finishPull;
  moon.onclick = (e) => {
    if (!skipClick || e.detail === 0) go('orbit');
    skipClick = false;
  };
  $('water').onclick = () => go('fishing');
  // A tap lights the nearest point first, then runs along the constellation.
  const twinkles = new WeakMap();
  function twinkle(star, delay = 0) {
    twinkles.get(star)?.cancel();
    const flash = reduced.matches
      ? [{ filter: 'brightness(1.7)' }, { filter: 'brightness(1)' }]
      : [
          { scale: 1, filter: 'brightness(1)' },
          { offset: 0.25, scale: 1.65, filter: 'brightness(2) drop-shadow(0 0 5px var(--title-ink, #ffce63))' },
          { offset: 0.58, scale: 0.86, filter: 'brightness(1.15)' },
          { offset: 0.76, scale: 1.18, filter: 'brightness(1.5) drop-shadow(0 0 3px var(--tail-light, #fff1bd))' },
          { scale: 1, filter: 'brightness(1)' },
        ];
    const animation = star.animate(flash, {
      id: 'twinkle',
      duration: reduced.matches ? 300 : 620,
      delay: reduced.matches ? 0 : delay,
    });
    twinkles.set(star, animation);
  }
  const constellationStars = $('constellation').querySelectorAll('svg > use');
  $('constellation').onclick = (event) => {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const fraction = event.detail ? (event.clientX - left) / width : 0;
    const stars = constellationStars;
    const first = Math.max(0, Math.min(stars.length - 1, Math.floor(fraction * stars.length)));
    stars.forEach((star, i) => twinkle(star, Math.abs(i - first) * 85));
  };
  $('secretStar').onclick = () => {
    document.querySelectorAll('h1 .glint').forEach((star, i) => twinkle(star, i * 90));
  };
  for (const [u, v] of world.sparks) {
    const b = document.createElement('button');
    b.className = 'spark';
    b.tabIndex = -1;
    b.setAttribute('aria-label', '让星星闪烁');
    b.style.left = `${u * 100}%`;
    b.style.setProperty('--y', v * 100 + '%');
    b.innerHTML = '<svg aria-hidden="true"><use href="#star" /></svg>';
    const star = b.firstChild;
    b.onclick = () => {
      twinkle(star);
      star
        .getAnimations()
        .find((a) => a.id === 'shine')
        ?.cancel();
      star.animate([{ opacity: 0 }, { opacity: 1, offset: 0.22 }, { opacity: 0 }], {
        id: 'shine',
        duration: reduced.matches ? 300 : 620,
      });
    };
    home.prepend(b);
  }
  const holder = $('letters'),
    title = holder.parentElement.querySelector('img'),
    glyphs = Array.from(title.alt),
    presses = new Map();

  function cancelPress(el) {
    const press = presses.get(el);
    if (!press) return;
    presses.delete(el);
    cancelAnimationFrame(press.frame);
    if (press.id != null && el.hasPointerCapture(press.id)) el.releasePointerCapture(press.id);
    delete el.dataset.pressing;
    el.style.removeProperty('transform');
    el.style.removeProperty('filter');
  }
  function cancelPresses() {
    for (const el of presses.keys()) cancelPress(el);
  }
  function stopLetters() {
    cancelPresses();
    for (const animation of flights) animation.cancel();
  }
  window.addEventListener('blur', cancelPresses);
  window.addEventListener('resize', stopLetters);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelPresses();
  });
  trek.stopSecrets = () => {
    clearTimeout(wait);
    pets = 0;
    drag = null;
    stopLetters();
    world.resetEffects();
    stopVisitor();
  };

  const chargeTime = 680,
    tapTime = 70,
    tapSqueeze = 0.16,
    maxSqueeze = 0.44;
  function lakeTarget(i, power) {
    const r = holder.getBoundingClientRect(),
      l = world.layout,
      fromX = r.left + (r.width * (i + 0.5)) / glyphs.length,
      water = world.waterArea(l),
      { rows } = water,
      start = (fromX * l.w) / innerWidth - water.x;
    const fit = (x, row) => Math.max(row.left, Math.min(row.right, x));
    // Choose a direction with enough runway, then keep it for the whole charge range.
    const farIndex = Math.floor(Math.random() * rows.length * 0.17),
      far = rows[farIndex];
    const left = start - far.left,
      right = far.right - start;
    let direction = right >= left ? 1 : -1;
    if (Math.min(left, right) > Math.max(left, right) * 0.75 && Math.random() < 0.35) direction *= -1;
    const edge = direction > 0 ? far.right : far.left;
    const farX = fit(start + (edge - start) * (0.72 + 0.28 * Math.random()), far);
    // A tap lands by the nearest bank. Do not push it past the tip of a headland.
    const clearance = .37 * r.width / (glyphs.length * innerWidth);
    const aim = start + direction * (clearance + .02 * Math.random()) * l.w;
    let nearIndex = farIndex,
      best = Infinity;
    for (let j = farIndex; j < rows.length; j++) {
      const row = rows[j],
        score = Math.abs(fit(aim, row) - aim) / l.width - (0.5 * row.level) / l.height;
      if (score <= best) {
        nearIndex = j;
        best = score;
      }
    }
    const nearX = fit(aim, rows[nearIndex]);
    const landing = nearX + (farX - nearX) * power;
    const ideal = Math.round(nearIndex + (farIndex - nearIndex) * power);
    // Move along the inlet until the desired column is over water.
    let row = rows[ideal];
    for (let k = 1; k <= nearIndex - farIndex && fit(landing, row) !== landing; k++) {
      const above = rows[ideal - k],
        below = rows[ideal + k];
      if (above && fit(landing, above) === landing) row = above;
      else if (below && fit(landing, below) === landing) row = below;
    }
    const targetX = ((fit(landing, row) + water.x) * innerWidth) / l.w,
      targetY = ((row.level + water.y) * innerHeight) / l.h,
      half = r.height / 2;
    return { targetX, targetY, fromX, half, top: r.top,
      endScale: .285 + 2.1 * (row.level - l.horizon) / l.height };
  }

  function lakeArc(i, power, amount) {
    const { targetX, targetY, fromX, half, top, endScale } = lakeTarget(i, power);
    const compression = Math.max(tapSqueeze, amount);
    // All four upright glyphs end at row 28 plus the 2.1-unit shadow in the 31-unit artwork.
    const baseline = 2 * half * (28 + 2.1) / 31;
    const dx = targetX - fromX, dy = targetY - top - half - (baseline - half) * endScale;
    const gravity = 4600, depth = 1 / endScale - 1;
    // Calibrate a full throw to the space below the header. Spring energy is k*x²/2.
    const room = top - document.querySelector('header').getBoundingClientRect().bottom - half * .35;
    const peak = Math.min(Math.max(top * .2, room), innerHeight * .235) * (.94 + Math.random() * .06);
    const fullTime = Math.sqrt(2 * peak / gravity) + Math.sqrt(2 * (dy + peak) / (gravity * endScale));
    const speed = (Math.sqrt(2 * gravity * peak) + peak * depth / fullTime) * compression / maxSqueeze;
    const flight = (speed + Math.sqrt(speed ** 2 + 2 * gravity * dy / endScale)) / gravity;
    // During the last quarter-period of the spring the glyph already moves towards the lake.
    const tau = half * compression / speed;
    const push = dx * tau / (flight * endScale + tau);
    const vx = (dx - push) / (flight * endScale);

    const windup = 55 * (1 - amount / compression);
    const lift = windup + 1000 * Math.PI * tau / 2;
    const impact = lift + flight * 1000, duration = impact + 500;
    const frames = [];
    if (windup > 0) frames.push({ offset: 0, transform: squeeze(amount, half), easing: 'ease-out' });
    // A cosine release starts at rest and meets the airborne velocity at zero compression.
    frames.push({ offset: windup / duration, transform: squeeze(compression, half),
      easing: 'cubic-bezier(.3333,0,.6667,.4764)' });
    for (let k = 0; k <= 60; k++) {
      const u = k / 60, time = flight * u;
      // Uniform forward motion and gravity in world space. Project all axes with the same depth.
      const size = 1 / (1 + depth * u);
      const x = push + vx * time * size, y = (.5 * gravity * time - speed) * time * size;
      const stretch = 1 + (.07 + .08 * power) * Math.exp(-14 * time) * Math.sin(33 * time);
      frames.push({
        offset: (lift + time * 1000) / duration,
        transform: `translate(${x}px,${y}px) scale(${size / stretch},${size * stretch})`,
        opacity: 1,
      });
    }
    // Water drag slows both velocity components together. Keep the waterline level as the glyph sinks.
    const hitX = vx * endScale ** 2;
    const hitY = (gravity * flight - speed - dy * depth / flight) * endScale;
    const dragTime = 2.8 * half * endScale / hitY;
    const sink = Math.min(200, 1000 * dragTime * Math.expm1(1));
    function waterline(distance) {
      const line = baseline - distance / endScale;
      return `polygon(0 -100%,100% -100%,100% ${line}px,0 ${line}px)`;
    }
    frames.at(-1).clipPath = waterline(0);
    for (let k = 1; k <= 6; k++) {
      const elapsed = sink * k / 6, travel = dragTime * Math.log1p(elapsed / (1000 * dragTime));
      frames.push({
        offset: (impact + elapsed) / duration,
        transform: `translate(${dx + hitX * travel}px,${dy + hitY * travel}px) scale(${endScale})`,
        clipPath: waterline(hitY * travel), opacity: k === 6 ? 0 : 1,
      });
    }
    frames.push(
      { offset: (impact + 208) / duration, transform: `translateY(${half * .86}px) scale(.78,.14)`,
        clipPath: 'none', opacity: 0, easing: 'ease-out' },
      { offset: (impact + 346) / duration, transform: squeeze(-.1, half), opacity: 1, easing: 'ease-in-out' },
      { offset: (impact + 430) / duration, transform: squeeze(.038, half), easing: 'ease-in-out' },
      { offset: 1, transform: 'none' },
    );
    const splashSize = Math.min(1.1, endScale * (1.1 + .35 * hitY / innerHeight + .42 * power));
    return { frames, duration, impact, targetX, targetY, splashSize, drift: hitX / hitY };
  }

  function squeeze(amount, half = 0) {
    return `translateY(${amount * half}px) scale(${1 + amount * 0.33},${1 - amount})`;
  }
  function launch(el, i, power, amount) {
    if (el.dataset.busy || !atHome()) return;
    el.dataset.busy = 'true';
    earn('fall');
    sound.chime([84 - i, 74 - i, 64 - i]);
    let animation, splashFrame;
    if (reduced.matches) {
      animation = el.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 290 });
    } else {
      const { frames, duration, impact, targetX, targetY, splashSize, drift } = lakeArc(i, power, amount);
      animation = el.animate(frames, { id: 'letter-flight', duration });
      // Use the displayed animation's clock so the splash follows the actual impact frame.
      function watchImpact() {
        if (animation.playState === 'idle') return;
        if (animation.currentTime < impact) splashFrame = requestAnimationFrame(watchImpact);
        else if (atHome()) {
          world.splashAt(targetX / innerWidth, targetY / innerHeight, splashSize, drift);
          sound.chime([76, 84]);
        }
      }
      splashFrame = requestAnimationFrame(watchImpact);
    }
    flights.add(animation);
    animation.onfinish = animation.oncancel = () => {
      flights.delete(animation);
      cancelAnimationFrame(splashFrame);
      delete el.dataset.busy;
    };
  }

  // Each glyph has an equal-width cell in the title artwork.
  for (const [i, glyph] of glyphs.entries()) {
    const el = document.createElement('button');
    el.setAttribute('aria-label', '按住「' + glyph + '」蓄力，松开弹出');
    el.style.left = (i / glyphs.length) * 100 + '%';
    el.style.width = 100 / glyphs.length + '%';
    const tile = title.cloneNode();
    tile.style.width = glyphs.length * 100 + '%';
    tile.style.left = -i * 100 + '%';
    // Crop only the white artwork. The meteors can cross the button boundary.
    const slice = 100 / glyphs.length;
    tile.style.clipPath = `inset(0 ${100 - (i + 1) * slice}% 0 ${i * slice}%)`;
    tile.alt = '';
    // Keep all three planes inside the same button during compression and flight.
    const accent = $('ink-' + i);
    if (i === 1) {
      el.append($('ribbon-trail'), tile, accent);
    } else if (i === 2) {
      el.append(accent, tile, $('meteor-flashes'));
    } else {
      el.append(tile);
      if (accent) el.append(accent);
    }
    holder.append(el);

    function compress(press) {
      const elapsed = performance.now() - press.start;
      const held = Math.min(1, Math.max(0, (elapsed - tapTime) / (chargeTime - tapTime)));
      // A quick initial give, then increasing resistance toward the bottom of the spring.
      press.power = Math.min(1, Math.max(held * (1.25 - .25 * held), press.pull));
      const initial = Math.sin(Math.min(1, elapsed / tapTime) * Math.PI / 2);
      press.amount = reduced.matches ? 0 : tapSqueeze * Math.max(initial, Math.min(1, press.pull * 3))
        + (maxSqueeze - tapSqueeze) * press.power;
      el.style.transform = squeeze(press.amount);
      el.style.filter = `brightness(${1 + 0.18 * press.power}) drop-shadow(0 0 ${5 + 12 * press.power}px var(--title-ink))`;
    }
    function begin(e) {
      if (el.dataset.busy || presses.has(el) || !atHome()) return;
      const press = {
        id: e.pointerId,
        key: e.key,
        y: e.clientY,
        start: performance.now(),
        pull: 0,
        range: holder.getBoundingClientRect().height * 0.5,
      };
      if (press.id != null) el.setPointerCapture(press.id);
      presses.set(el, press);
      el.dataset.pressing = 'true';
      function tick() {
        compress(press);
        if (performance.now() - press.start < chargeTime) press.frame = requestAnimationFrame(tick);
      }
      tick();
    }
    function release(press) {
      compress(press);
      cancelPress(el);
      launch(el, i, press.power, press.amount);
    }
    el.onpointerdown = (e) => {
      if (e.button === 0) begin(e);
    };
    el.onpointermove = el.onpointerup = (e) => {
      const press = presses.get(el);
      if (press?.id !== e.pointerId) return;
      press.pull = (e.clientY - press.y) / press.range;
      if (e.type === 'pointerup') release(press);
    };
    el.onpointercancel = el.onlostpointercapture = (e) => {
      if (presses.get(el)?.id === e.pointerId) cancelPress(el);
    };
    el.onkeydown = (e) => {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault();
      if (!e.repeat) begin(e);
    };
    el.onkeyup = (e) => {
      const press = presses.get(el);
      if (press?.key === e.key) {
        e.preventDefault();
        release(press);
      }
    };
    el.onblur = () => {
      if (presses.get(el)?.key) cancelPress(el);
    };
    el.onclick = (e) => {
      if (e.detail === 0 && !presses.has(el)) launch(el, i, 0, 0);
    };
  }

  // Match the four glints in reading order. The overlay never takes taps or shard progress.
  const pairedBursts = new Map();
  holder.querySelectorAll('.title-burst').forEach((burst, i) => {
    const star = constellationStars[i];
    const x = star.x.baseVal.value + star.width.baseVal.value / 2;
    const y = star.y.baseVal.value + star.height.baseVal.value / 2;
    const twin = burst.cloneNode(true);
    twin.setAttribute('transform', `translate(${x} ${y}) scale(.96)`);
    $('constellation-flashes').append(twin);
    pairedBursts.set(burst, twin);
  });

  // Reveal the fixed pixel steps down to the moving star without stretching the artwork.
  let layoutExits, stopWakes;
  function drawMeteors() {
    const cycle = 6200, flashPeak = 55;
    // Count back from each flash so every star lands on its beat at its own speed.
    const firstFlash = 700, beat = 350, sweep = 900;
    const ribbonDelay = firstFlash + beat - sweep, exitStart = cycle - 880;
    const height = $('ink-2').viewBox.baseVal.height;
    // A hot core strikes first. The ring overtakes the rays and leaves two speeds of debris.
    function flash(burst, delay) {
      const twin = pairedBursts.get(burst);
      const [core, pixels, rays, ring, shards] = Array.from(burst.children, (layer, i) => [layer, twin.children[i]]);
      function burstLayer(pair, frames) {
        const keys = [
          ...frames.map(([ms, opacity, transform]) => ({ offset: ms / cycle, opacity, transform })),
          { offset: 1, opacity: 0, transform: frames.at(-1)[2] },
        ];
        for (const layer of pair) {
          layer.animate(keys, { duration: cycle, delay, iterations: Infinity, fill: 'backwards' });
        }
      }
      burstLayer(core, [
        [0, 0, 'scale(.14)'], [30, .96, 'scale(.66)'], [flashPeak, 1, 'scale(1)'],
        [90, .95, 'scale(1.16,.72)'], [140, .68, 'scale(.84,.29)'], [195, 0, 'scale(.32,.05)'],
      ]);
      burstLayer(pixels, [
        [0, 0, 'scale(.1)'], [32, 0, 'scale(.22)'], [88, 1, 'scale(1.06)'],
        [150, .92, 'scale(1.48)'], [210, .48, 'scale(1.68)'], [250, 0, 'scale(1.76)'],
      ]);
      burstLayer(rays, [
        [0, 0, 'scale(.1)'], [35, .8, 'scale(.5)'], [65, 1, 'scale(1.08)'],
        [110, .66, 'scale(1.3)'], [165, 0, 'scale(1.46)'],
      ]);
      burstLayer(ring, [
        [0, 0, 'scale(.1)'], [32, .1, 'scale(.21)'], [61, .96, 'scale(.8)'],
        [99, .62, 'scale(1.32)'], [166, 0, 'scale(1.65)'],
      ]);
      burstLayer(shards, [
        [0, 0, 'scale(.2)'], [57, 0, 'scale(.54)'], [107, 1, 'scale(1.06)'],
        [155, .94, 'scale(1.22)'], [235, 0, 'scale(1.34)'],
      ]);
    }

    // The star in 星 leads each cycle in place. Keep its fade independent of the burst.
    const first = $('ink-0');
    first.querySelector(':scope > use').animate([
      { offset: 0, opacity: 0, easing: 'ease-in-out' },
      { offset: firstFlash / cycle, opacity: 1 },
      { offset: (exitStart - 220) / cycle, opacity: 1, easing: 'ease-in-out' },
      { offset: (exitStart + 200) / cycle, opacity: 0 },
      { offset: 1, opacity: 0 },
    ], { duration: cycle, iterations: Infinity });
    flash(first.querySelector('.title-burst'), firstFlash);

    // All four glints share one clock. Only the moving heads stretch at impact.
    function shoot(star, burst, heads, travel, delay) {
      const end = heads.at(-1);
      end.filter = 'none';
      const timing = { duration: cycle, delay, iterations: Infinity, fill: 'backwards' };
      flash(burst, delay + travel);
      star.animate([
        ...heads,
        { offset: (travel + flashPeak) / cycle, transform: `${end.transform} scale(1.2)`,
          filter: 'brightness(1.85) saturate(.45) drop-shadow(0 0 .8px #fff7c2)' },
        { ...end, offset: (travel + 205) / cycle },
        { ...end, offset: 1 },
      ], timing);
      return timing;
    }
    // Keep the ink in glyph coordinates. Only the head moves. Sample the same curve
    // behind it, including the part of the stroke that has not yet evaporated.
    const departures = [];
    let frame, lastTime;
    const progress = t => t * t * (1.75 - .75 * t);
    const half = x => Math.round(x * 2) / 2;
    function position(flight, distance, time) {
      const { ribbon, x, y, run, bend, stroke } = flight;
      if (distance < 0) {
        if (!ribbon) return stroke[Math.round(-distance * 2)];
        const phase = distance / 26 + (time - ribbonDelay) / period;
        const wave = -.375 * Math.round(2 * Math.sin(2 * Math.PI * phase));
        return { x: x + distance, y: y + wave * Math.min(1, -distance / 3) };
      }
      const u = distance / run;
      if (!ribbon) return { x: x - distance, y: y + distance / (.9 + bend * u) };
      // Leave the crossbar horizontally, lift clear of the next glyph, then level out.
      const rise = .16 * distance * (2 - u) * (1 - Math.exp(-distance / 10));
      return { x: x + distance, y: y - rise - .45 * Math.sin(2 * Math.PI * distance / 26) };
    }
    // Each band shares both edges with its neighbours, including the vertical steps.
    function band(points) {
      let path = `M${points[0].x} ${points[0].y}`;
      for (let i = 1; i < points.length; i++) {
        if (points[i].y !== points[i - 1].y) path += `H${points[i].x}V${points[i].y}`;
      }
      path += `H${points.at(-1).x}v1`;
      for (let i = points.length - 1; i > 0; i--) {
        if (points[i].y !== points[i - 1].y) path += `H${points[i].x}V${points[i - 1].y + 1}`;
      }
      return path + `H${points[0].x}Z`;
    }
    function plume(points, inset) {
      let path = '';
      for (const side of [-1, 1]) {
        for (let j = 0; j < points.length; j++) {
          const p = points[side === -1 ? j : points.length - j - 1];
          const edge = side * Math.max(0, p.width - inset);
          const x = half(p.x + edge), y = half(p.y + edge);
          if (!path) path = `M${x} ${y}`;
          else path += side === -1 ? `H${x}V${y}` : `V${y}H${x}`;
        }
      }
      return path + 'Z';
    }
    function trace(flight, time) {
      const { begin, duration, run, length, ribbon, layers } = flight;
      const t = (time - begin) / duration, u = progress(t);
      const front = run * u;
      // Delayed travel lets the star pull away while the old stroke recedes behind it.
      const lag = (80 + 45 * t) / duration;
      const back = run * progress(Math.max(0, t - lag)) - length * (1 - .5 * u);
      const points = [];
      for (let d = half(back); d <= half(front); d += .5) {
        const { x, y } = position(flight, d, time);
        if (ribbon) points.push({ x, y: .375 * Math.round((y - flight.y) / .375) });
        else points.push({ x, y, width: .45 + 1.15 * (d - back) / (front - back) });
      }
      if (ribbon) {
        const path = band(points);
        for (const layer of layers) layer.setAttribute('d', path);
      } else {
        const insets = [0, .36, .84, 1.14];
        layers.forEach((layer, i) => layer.setAttribute('d', plume(points, insets[i])));
      }
    }
    function coast(tail, head, timing, index, x, y, route) {
      const ribbon = index === 0, begin = exitStart + index * 110, duration = 700 - index * 40;
      const start = timing.delay / cycle;
      const alpha = [
        { opacity: 0 }, ...(start ? [{ offset: start, opacity: 0 }] : []),
        { offset: start + .014, opacity: 1 },
        { offset: (begin + .28 * duration) / cycle, opacity: 1, easing: 'cubic-bezier(.333,0,.667,1)' },
        { offset: (begin + duration) / cycle, opacity: 0 }, { offset: 1, opacity: 0 },
      ];
      const clock = { duration: cycle, iterations: Infinity };
      tail.animate(alpha, clock);
      if (ribbon) head.animate(alpha, clock);
      head.style.transformOrigin = `${100 * x / 32}% ${100 * y / height}%`;
      const motion = head.animate([], clock);
      const pixels = tail.querySelector('.trail-art'), original = pixels.firstElementChild;
      const wake = document.createElementNS(pixels.namespaceURI, 'g');
      const layers = Array.from(original.querySelectorAll(ribbon ? '#ribbon-flow > use' : 'path'), ink => {
        const layer = document.createElementNS(pixels.namespaceURI, 'path');
        layer.setAttribute('fill', ink.getAttribute('fill'));
        if (ribbon) layer.setAttribute('transform', `translate(0 ${ink.getAttribute('y')})`);
        wake.append(layer);
        return layer;
      });
      const length = ribbon ? 26 : route.getTotalLength();
      const stroke = [];
      if (route) {
        for (let i = 0; i <= Math.ceil(length * 2); i++) {
          stroke.push(route.getPointAtLength(Math.max(0, length - i / 2)));
        }
      }
      departures.push({ motion, ribbon, x, y, bend: index === 1 ? 2 : .65, begin, duration,
        length, stroke, layers, pixels, original, wake });

      function dissolve(layer, from, to) {
        layer.animate([
          { offset: 0, opacity: from },
          { offset: begin / cycle, opacity: from, easing: 'ease-out' },
          { offset: (begin + 180) / cycle, opacity: to },
          { offset: (begin + duration) / cycle, opacity: to },
          { offset: 1, opacity: from },
        ], clock);
      }
      dissolve(tail.querySelector('.tail-cover'), 1, 0);
      dissolve(tail.querySelector('.tail-mist'), 0, 1);
    }
    // Measure in glyph units so resizing changes the destination without restarting the loop.
    layoutExits = () => {
      lastTime = undefined;
      const bounds = holder.getBoundingClientRect();
      if (!bounds.width) return;
      const unit = bounds.width / (32 * glyphs.length);
      for (const flight of departures) {
        const { motion, ribbon, x, y, bend, begin, duration } = flight;
        const origin = bounds.left + ((ribbon ? 32 : 64) + x) * unit;
        const altitude = bounds.top + y * unit;
        const horizontal = ribbon ? innerWidth - origin : origin;
        const vertical = ribbon ? altitude : innerHeight - altitude;
        const slope = ribbon ? .16 : 1 / (.9 + bend);
        flight.run = Math.max(1, .8 * Math.min(horizontal, vertical / slope) / unit);
        const frames = [{ offset: 0, transform: 'none' }];
        for (let j = 0; j <= 72; j++) {
          const t = j / 72, u = progress(t);
          const p = position(flight, flight.run * u);
          frames.push({
            offset: (begin + t * duration) / cycle,
            transform: `translate(${(p.x - x) / 32 * 100}%,${(p.y - y) / height * 100}%) scale(${1 - .20 * u})`,
          });
        }
        frames.push({ ...frames.at(-1), offset: 1 });
        motion.effect.setKeyframes(frames);
      }
    };
    function followHeads() {
      frame = requestAnimationFrame(followHeads);
      if (home.hidden || document.hidden) return;
      const time = departures[0].motion.currentTime % cycle;
      const start = departures[0].begin;
      if (lastTime === time || (time <= start && lastTime <= start)) return;
      lastTime = time;
      for (const flight of departures) {
        const { begin, duration, original, wake, pixels } = flight;
        if (flight.run && time > begin && time < begin + duration) {
          trace(flight, time);
          if (!wake.parentNode) {
            original.style.display = 'none';
            pixels.append(wake);
          }
        } else if (wake.parentNode) {
          wake.remove();
          original.style.display = '';
        }
      }
    }
    stopWakes = () => {
      cancelAnimationFrame(frame);
      for (const { original, wake } of departures) {
        wake.remove();
        original.style.display = '';
      }
    };

    // The crossbar moves one long wave under the runner. Clip it at the star, never scale it.
    const runner = [], reveal = [];
    for (let i = 0; i <= 48; i++) {
      const t = i / 48, u = 1 - (1 - t) ** 1.7;
      const x = 2 + 26 * u, y = 3.75 - .75 * Math.sin(2 * Math.PI * (u + t * .5));
      const offset = t * sweep / cycle;
      runner.push({ offset, transform: `translate(${x}px,${y}px) scale(${Math.min(1, .55 + 3 * t)})` });
      reveal.push({ offset, clipPath: `inset(0 ${32 - x}px 0 0) view-box` });
    }
    const ribbonTiming = shoot($('ribbon-head'), $('ink-1').querySelector('.title-burst'), runner, sweep, ribbonDelay);
    $('ribbon-reveal').animate([...reveal, { ...reveal.at(-1), offset: 1 }], ribbonTiming);
    // Wrap at matching copies of the wave. Reset its phase only when the next star enters.
    const flow = [], period = 2 * sweep;
    for (let start = 0; start < cycle; start += period) {
      const end = Math.min(start + period, cycle);
      const steps = Math.round(52 * (end - start) / period);
      flow.push(
        { offset: start / cycle, transform: 'translateX(0)', easing: `steps(${steps})` },
        { offset: end / cycle, transform: `translateX(${-steps / 2}px)` },
      );
    }
    $('ribbon-flow').animate(flow, ribbonTiming);
    coast($('ribbon-trail'), $('ink-1'), ribbonTiming, 0, 28, 3.75);

    $('ink-2').querySelectorAll('.meteor').forEach((meteor, index) => {
      const route = meteor.querySelector('path');
      const plume = meteor.querySelector('.meteor-plume');
      const star = meteor.querySelector('.meteor-head');
      const length = route.getTotalLength();
      const travel = index ? 1290 : 1060;
      const delay = firstFlash + beat * (index + 2) - travel;
      const heads = [], tails = [];
      for (let i = 0; i <= 32; i++) {
        const t = i / 32;
        const u = 1 - (1 - t) ** 2.35;
        const { x, y } = route.getPointAtLength(length * u);
        const offset = (t * travel) / cycle;
        const scale = Math.min(1, 0.42 + 2.8 * t);
        heads.push({ offset, transform: `translate(${x}px, ${y}px) scale(${scale})` });
        tails.push({ offset, clipPath: `inset(0 0 ${height - y}px 0) view-box` });
      }
      const timing = shoot(star, $('meteor-flashes').children[index], heads, travel, delay);
      plume.animate([...tails, { ...tails.at(-1), offset: 1 }], timing);
      const end = route.getPointAtLength(length);
      coast(meteor, meteor.querySelector('.flight-head'), timing, index + 1, end.x, end.y, route);
    });
    layoutExits();
    followHeads();
  }
  function syncMeteors() {
    stopWakes?.();
    stopWakes = null;
    layoutExits = null;
    for (const id of ['ink-0', 'ribbon-trail', 'ink-1', 'ink-2', 'meteor-flashes', 'constellation-flashes']) {
      $(id).getAnimations({ subtree: true }).forEach((animation) => animation.cancel());
    }
    if (!reduced.matches) drawMeteors();
  }
  world.ready.then(() => {
    syncMeteors();
    const resize = new ResizeObserver(() => layoutExits?.());
    resize.observe(holder);
    resize.observe(home);
    reduced.addEventListener('change', syncMeteors);
  }).catch(() => {});

  const visitor = $('visitor'),
    ctx = visitor.querySelector('canvas').getContext('2d');
  trek.pixel(
    ctx,
    [
      '.a.......a......',
      '.ab.....ba......',
      '.abb...bba......',
      '.abbaaabba......',
      '.abbbbbbbba...cc',
      'abbbbbbbbbba..cc',
      'abdbbbbbdbba.bbc',
      'acccbbbcccca.bb.',
      '.acccdcccca.bbb.',
      '..aaccccaabbbb..',
      '...abccbbabbb...',
      '...abccbbaba....',
      '...aacccaab.....',
      '...aa..aaa......',
    ],
    { a: '#40193f', b: '#ff8c42', c: '#ffeec2', d: '#15132c' },
    2,
    2,
    2,
  );
  const edges = ['bottom', 'left', 'top', 'right'];
  let remaining = [], visitTimer, peek;
  function placeVisitor() {
    if (!remaining.length) remaining = edges.slice();
    const choices = remaining.length > 1 ? remaining.filter(edge => edge !== visitor.dataset.edge) : remaining;
    const edge = choices[Math.floor(Math.random() * choices.length)];
    const side = edge === 'left' || edge === 'right';
    const w = home.clientWidth, h = home.clientHeight;
    const obstacles = [...home.querySelectorAll('.brand, nav, .chooser, .clock, main, #play, #about, #secretStar, .hot')]
      .map(el => el.getBoundingClientRect());
    // Look for an empty stretch of this edge, reducing the sprite on narrow screens.
    const size = Math.max(54, Math.min(108, 18 * Math.round(Math.min(w / 300, h / 120))));
    for (let width = size; width >= 27; width -= 9) {
      const height = width * ctx.canvas.height / ctx.canvas.width;
      const blocked = obstacles.filter(r => ({
        left: r.left, right: w - r.right, top: r.top, bottom: h - r.bottom,
      })[edge] < height + 2);
      const slots = [];
      for (let pos = width / 2 + 8; pos <= (side ? h : w) - width / 2 - 8; pos += 2) {
        const margin = width / 2 + 3;
        if (blocked.every(r => pos + margin <= (side ? r.top : r.left) || pos - margin >= (side ? r.bottom : r.right))) {
          slots.push(pos);
        }
      }
      if (!slots.length) continue;
      const pos = slots[Math.floor(Math.random() * slots.length)];
      const x = side ? (edge === 'left' ? 0 : w) : pos;
      const y = side ? pos : (edge === 'top' ? 0 : h);
      // Rotate around the edge so positive local Y always points off screen.
      Object.assign(visitor.style, {
        width: `${width}px`, height: `${height}px`, left: `${x - width / 2}px`, top: `${y - height}px`,
        rotate: `${edges.indexOf(edge) * 90}deg`,
      });
      visitor.dataset.edge = edge;
      remaining.splice(remaining.indexOf(edge), 1);
      return true;
    }
    // Skip a blocked edge for this round, e.g. on a very short landscape screen.
    remaining.splice(remaining.indexOf(edge), 1);
    return remaining.length > 0 && placeVisitor();
  }
  function stopVisitor() {
    clearTimeout(visitTimer);
    peek?.cancel();
    peek = null;
    visitor.hidden = true;
  }
  function scheduleVisitor() {
    stopVisitor();
    if (atHome() && !document.hidden && !document.documentElement.hasAttribute('data-boot')) {
      const delay = visitor.dataset.edge ? 12000 + Math.random() * 14000 : 5000 + Math.random() * 4000;
      visitTimer = setTimeout(peekVisitor, delay);
    }
  }
  function peekVisitor() {
    if (!atHome() || document.hidden || !placeVisitor()) return scheduleVisitor();
    visitor.hidden = false;
    const duration = 3800 + Math.random() * 1000;
    // At row 16 the eyes and white tail tip are visible together.
    const frames = reduced.matches ? [
      { opacity: 0 }, { offset: .05, opacity: 1 }, { offset: .95, opacity: 1 }, { opacity: 0 },
    ] : [
      { transform: 'translateY(100%)', easing: 'ease-out' },
      { offset: 300 / duration, transform: 'translateY(50%)' },
      { offset: 820 / duration, transform: 'translateY(50%)', easing: 'ease-in-out' },
      { offset: 1220 / duration, transform: 'translateY(0)' },
      { offset: 1 - 480 / duration, transform: 'translateY(0)', easing: 'ease-in' },
      { transform: 'translateY(100%)' },
    ];
    peek = visitor.animate(frames, { id: 'fox-peek', duration, fill: 'both' });
    peek.onfinish = scheduleVisitor;
  }
  visitor.onclick = () => {
    if (peek?.id !== 'fox-peek' || !atHome()) return;
    const box = visitor.getBoundingClientRect();
    const frames = reduced.matches ? [{ opacity: getComputedStyle(visitor).opacity }, { opacity: 0 }]
      : [{ transform: getComputedStyle(visitor).transform }, { transform: 'translateY(100%)' }];
    peek.cancel();
    peek = visitor.animate(frames, { duration: 220, easing: 'ease-in', fill: 'both' });
    peek.onfinish = scheduleVisitor;
    earn('visitor');
    sound.chime([67, 71, 76]);
    world.scatterAt((Math.max(0, box.left) + Math.min(innerWidth, box.right)) / (2 * innerWidth),
      (Math.max(0, box.top) + Math.min(innerHeight, box.bottom)) / (2 * innerHeight));
  };
  const visibility = new MutationObserver(scheduleVisitor);
  visibility.observe(document.documentElement, { attributeFilter: ['data-boot'] });
  visibility.observe(home, { attributeFilter: ['hidden', 'class'] });
  visibility.observe($('panel'), { attributeFilter: ['open'] });
  document.addEventListener('visibilitychange', scheduleVisitor);
  window.addEventListener('resize', scheduleVisitor);
  reduced.addEventListener('change', scheduleVisitor);
  scheduleVisitor();
})();
