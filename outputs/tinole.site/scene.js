'use strict';
// A low-resolution stage keeps all of the scenery on the same pixel grid.
const world = (() => {
  const canvas = document.querySelector('#scene');
  const catTarget = document.querySelector('#cat');
  const ctx = canvas.getContext('2d', { alpha: false });
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const { round, sin, cos, min, max, PI } = Math;
  const sprites = {};
  const names = ['星落湖畔', '橘色晚霞', '极光雪境', '流灯幻境'];
  const layerNames = ['sky', 'moon', 'clouds', 'ridge', 'land', 'trees', 'front', 'grass'];
  const loading = new Map(),
    available = new Set();
  async function loadImage(name, priority) {
    if (sprites[name]) return;
    const img = new Image();
    img.fetchPriority = priority;
    img.src = `assets/${name}.png`;
    await img.decode();
    sprites[name] = img;
  }
  function prepare(index, priority = 'low') {
    if (!loading.has(index)) {
      const task = Promise.all(layerNames.map((layer) => loadImage(layer + index, priority)))
        .then(() => available.add(index))
        .catch((error) => {
          loading.delete(index);
          throw error;
        });
      loading.set(index, task);
    }
    return loading.get(index);
  }
  let seed = 111;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296;
  }
  const scatter = (count) => Array.from({ length: count }, () => [random(), random(), random(), random()]);
  const stars = scatter(335),
    ripples = scatter(200),
    fireflies = scatter(66),
    snow = scatter(132);
  const sparks = [
    [0.07, 0.24],
    [0.135, 0.168],
    [0.212, 0.28],
    [0.275, 0.092],
    [0.318, 0.192],
    [0.418, 0.219],
    [0.448, 0.057],
    [0.39, 0.315],
    [0.516, 0.139],
    [0.612, 0.27],
    [0.627, 0.087],
    [0.855, 0.21],
    [0.941, 0.159],
    [0.9, 0.294],
    [0.537, 0.385],
    [0.79, 0.13],
    [0.086, 0.383],
  ];
  let scene = 0,
    requested = 0,
    stage,
    last = 0,
    clock = 0,
    enabled = false,
    gaming = false,
    petTime = -5,
    arrivalAt = null,
    burst = null;
  // Keep sprite artwork on its pixel grid. The compositor moves whole planes in CSS pixels.
  const home = document.querySelector('.interface');
  const panel = document.getElementById('panel');
  const pointer = matchMedia('(any-pointer: fine)');
  const mouseRange = [0.044, 0.038],
    tiltRange = [0.068, 0.044];
  const camera = { x: 0, y: 0 };
  let planes,
    tilting = false,
    heldPointer = null,
    lastFrame = 0,
    transition = null;
  function plane(name, depth, rate, selector, rise = depth) {
    const el = document.createElement('canvas');
    el.className = 'scenery-plane';
    el.dataset.layer = name;
    el.setAttribute('aria-hidden', 'true');
    home.before(el);
    const g = el.getContext('2d');
    return {
      g,
      el,
      depth,
      rise,
      rate,
      selector,
      targets: [],
      dx: 0,
      dy: 0,
      x: { position: 0, speed: 0 },
      y: { position: 0, speed: 0 },
    };
  }
  function setupPlanes() {
    const enabled = (pointer.matches || tilting) && !reduced.matches;
    if (enabled && !planes) {
      planes = {
        sky: plane('sky', 0.1, 13, '#moon, #meteor, .spark'),
        // The high ridge is the focal plane. Clouds slide behind it as the camera pans.
        clouds: plane('clouds', 0.5, 10, null, 0.24),
        ridge: plane('ridge', 0.025, 12),
        lake: plane('lake', 0.32, 15, '#water'),
        trees: plane('trees', 0.61, 17),
        bank: plane('bank', 1, 19, '#cat'),
        grass: plane('grass', 1.76, 24, null, 1.22),
      };
    }
    if (!planes) return;
    const { w, h } = stage;
    for (const layer of Object.values(planes)) {
      const { g, el, depth, selector } = layer;
      if (!enabled) {
        el.remove();
        for (const button of layer.targets) button.style.removeProperty('translate');
        continue;
      }
      const range = tilting ? tiltRange : mouseRange;
      const padX = Math.ceil(w * range[0] * Math.abs(depth)) + 2,
        padY = Math.ceil(h * range[1] * Math.abs(layer.rise)) + 2;
      el.width = w + 2 * padX;
      el.height = h + 2 * padY;
      Object.assign(el.style, {
        left: `${(-100 * padX) / w}%`,
        top: `${(-100 * padY) / h}%`,
        width: `${(100 * el.width) / w}%`,
        height: `${(100 * el.height) / h}%`,
      });
      g.setTransform(1, 0, 0, 1, padX, padY);
      g.imageSmoothingEnabled = false;
      Object.assign(layer, {
        padX,
        padY,
        targets: selector ? [...home.querySelectorAll(selector)] : [],
        cache: null,
      });
    }
    if (!enabled) planes = null;
    resetCamera();
  }
  function resetCamera() {
    centerCamera();
    if (!planes) return;
    for (const layer of Object.values(planes)) {
      layer.x.position = layer.x.speed = layer.y.position = layer.y.speed = 0;
    }
    positionPlanes(0);
  }
  function centerCamera() {
    camera.x = camera.y = 0;
  }
  function tilt(x, y) {
    const active = x != null && !reduced.matches && !gaming && !home.hidden && !panel.open;
    if (active !== tilting) {
      tilting = active;
      setupPlanes();
      if (enabled) paint();
    }
    if (!active || heldPointer !== null) return;
    camera.x = -x * min(46, innerWidth * tiltRange[0]);
    camera.y = -y * min(29, innerHeight * tiltRange[1]);
  }
  // Analytic critically damped spring: stable over dropped frames and high refresh rates.
  function follow(axis, target, rate, dt) {
    const dx = axis.position - target;
    if (Math.abs(dx) < 0.005 && Math.abs(axis.speed) < 0.06) {
      axis.speed = 0;
      return (axis.position = target);
    }
    const decay = Math.exp(-rate * dt),
      dv = axis.speed + rate * dx;
    axis.position = target + (dx + dv * dt) * decay;
    axis.speed = (axis.speed - rate * dv * dt) * decay;
    return axis.position;
  }
  function positionPlanes(dt) {
    for (const layer of Object.values(planes)) {
      // Mouse parallax follows the pointer. Keep the counter-pan for device tilt.
      const direction = layer === planes.clouds && tilting ? -1 : 1;
      const dx = follow(layer.x, direction * camera.x * layer.depth, layer.rate, dt),
        dy = follow(layer.y, direction * camera.y * layer.rise, layer.rate, dt);
      if (layer.dx === dx && layer.dy === dy) continue;
      layer.dx = dx;
      layer.dy = dy;
      layer.el.style.transform = `translate3d(${dx}px,${dy}px,0)`;
      for (const button of layer.targets) button.style.translate = `${dx}px ${dy}px`;
    }
  }
  // Mirror the artwork beyond the frame once per scene, keeping the centre crop unchanged.
  function terrain(layer, sprite, x, y, w, h) {
    const { g, el, padX, padY } = layer;
    const fixed = layer !== planes.lake && layer !== planes.bank;
    if (fixed && layer.cache?.sprite === sprite) return;
    if (layer.cache?.sprite !== sprite) {
      const cache = document.createElement('canvas');
      cache.width = el.width;
      cache.height = el.height;
      const cg = cache.getContext('2d');
      cg.imageSmoothingEnabled = false;
      cg.translate(padX, padY);
      for (const sign of [-1, 0, 1]) {
        cg.save();
        if (sign) {
          cg.translate(sign < 0 ? 2 * x : 2 * (x + w), 0);
          cg.scale(-1, 1);
        }
        cg.drawImage(sprite, x, y, w, h);
        cg.translate(0, 2 * (y + h));
        cg.scale(1, -1);
        cg.drawImage(sprite, x, y, w, h);
        cg.restore();
      }
      layer.cache = { sprite, cache };
    }
    g.clearRect(-padX, -padY, el.width, el.height);
    g.drawImage(layer.cache.cache, -padX, -padY);
  }

  function glow(g, x, y, r, color, alpha) {
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, color);
    grad.addColorStop(0.36, color + '89');
    grad.addColorStop(1, color + '00');
    g.globalAlpha = alpha;
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
    g.globalAlpha = 1;
  }
  function point(g, x, y, scale, color, alpha = 1) {
    x = round(x);
    y = round(y);
    scale = round(scale);
    g.globalAlpha = alpha;
    g.fillStyle = color;
    g.fillRect(x - scale, y, 2 * scale + 1, 1);
    g.fillRect(x, y - scale, 1, scale * 2 + 1);
    if (scale > 2) g.fillRect(x - 1, y - 1, 3, 3);
    g.globalAlpha = 1;
  }
  function shooting(g, x, y, length, angle, alpha) {
    // Quantized fading tail, plus a short bloom at the head.
    g.fillStyle = '#dbc6ff';
    for (let k = 0; k < length; k++) {
      g.globalAlpha = alpha * (1 - k / length) ** 1.6;
      g.fillRect(round(x + k), round(y - k * angle), 1, k < length * 0.18 ? 2 : 1);
    }
    g.globalAlpha = 1;
    glow(g, x, y, 8, '#eacbff', alpha * 0.48);
    point(g, x, y, 1, '#ffffff', alpha);
  }
  function layout(w, h, portrait) {
    const width = portrait ? max(round(h * 0.84), round(w * 1.16)) : w;
    const x = portrait ? round(min(0, max(w - width, w * 0.668 - width * 0.72))) : 0;
    const height = portrait ? round(h * 0.794) : h;
    const y = h - height;
    const scale = portrait ? min(h / 609, w / 266) : min(h / 360, w / 492);
    const mx = round(x + 0.72 * width),
      my = round(h * (portrait ? 0.543 : 0.292));
    const catScale = portrait ? min(h / 524, w / 254) : min(h / 360, w / 510);
    const cx = round(x + (width * 501) / 640),
      cy = round(y + (height * 291) / 360);
    const horizon = round(y + (height * 249) / 360);
    const meteor = {
      x: w * (portrait ? 0.71 : 0.533),
      y: h * (portrait ? 0.17 : 0.248),
      len: min(w * 0.25, h * 0.155),
    };
    return { w, h, portrait, width, x, height, y, scale, mx, my, cx, cy, catScale, horizon, meteor };
  }
  // Insets traced on the 640 × 360 landscape, from the distant headlands to the grass.
  // Each row is a single uninterrupted stretch of water in lake-canvas coordinates.
  const nearBank = [
    [265, 65, 473],
    [273, 84, 454],
    [281, 130, 417],
    [285, 157, 406],
    [295, 178, 396],
    [301, 203, 387],
    [306, 245, 374],
    [311, 262, 362],
    [316, 294, 321],
  ];
  function waterArea(l) {
    const layers = l === stage ? planes : null;
    const x = ((layers?.lake.dx || 0) * l.w) / innerWidth,
      y = ((layers?.lake.dy || 0) * l.h) / innerHeight;
    const edge = 7 * l.scale,
      rows = [];
    const catLeft = l.cx - 29 * l.catScale + ((layers?.bank.dx || 0) * l.w) / innerWidth - x;
    for (let line = 254; line <= 316; line++) {
      const level = round(l.y + (l.height * line) / 360);
      const cape = line < 264 ? 268 : line < 280 ? 191 : 84;
      let left = max(-x + 4 * l.scale, l.x + (l.width * cape) / 640),
        right = min(l.w - x - 4 * l.scale, catLeft, l.x + (l.width * 505) / 640);
      // The bank and the flowers have different parallax speeds and a padded crop.
      for (const layer of [layers?.bank, layers?.grass]) {
        const row = ((level + y - ((layer?.dy || 0) * l.h) / innerHeight - l.y + 3) * 360) / (l.height + 6);
        const dx = l.x - 5 + ((layer?.dx || 0) * l.w) / innerWidth - x;
        const j = nearBank.findIndex(([at]) => at >= row);
        if (j < 0) {
          right = left;
          break;
        }
        const [a, lo, hi] = nearBank[max(0, j - 1)],
          [b, lo2, hi2] = nearBank[j];
        const u = j ? (row - a) / (b - a) : 0;
        left = max(left, dx + ((lo + (lo2 - lo) * u) * (l.width + 10)) / 640);
        right = min(right, dx + ((hi + (hi2 - hi) * u) * (l.width + 10)) / 640);
      }
      if (right - left > 2 * edge) rows.push({ left: left + edge, right: right - edge, level });
    }
    return { rows, x, y };
  }
  function resize() {
    const ratio = innerWidth / innerHeight;
    const portrait = ratio <= 1.1;
    let h = portrait ? max(518, round(236 / ratio)) : max(360, round(478 / ratio));
    let w = round(h * ratio);
    canvas.width = w;
    canvas.height = h;
    stage = layout(w, h, portrait);
    setupPlanes();
    const { cx, cy, catScale } = stage;
    Object.assign(catTarget.style, {
      left: (100 * (cx - 23 * catScale)) / w + '%',
      top: (100 * (cy - 68 * catScale)) / h + '%',
      width: (100 * 46 * catScale) / w + '%',
      height: (100 * 70 * catScale) / h + '%',
    });
    const { mx, my, scale, horizon, meteor } = stage;
    // Cover the head and bright part of the tail, including the small parallax movement.
    Object.assign(document.getElementById('meteor').style, {
      left: `calc(${(100 * meteor.x) / w}% - 23px)`,
      top: `calc(${(100 * (meteor.y - meteor.len * 0.34)) / h}% - 22px)`,
      width: `calc(${(100 * meteor.len * 0.73) / w}% + 46px)`,
      height: `calc(${(100 * meteor.len * 0.34) / h}% + 44px)`,
    });
    const r = 35 * scale;
    Object.assign(document.getElementById('moon').style, {
      left: (100 * (mx - r)) / w + '%',
      top: (100 * (my - r)) / h + '%',
      width: (200 * r) / w + '%',
      height: (200 * r) / h + '%',
    });
    Object.assign(document.getElementById('water').style, {
      top: (100 * horizon) / h + '%',
      height: portrait ? '9%' : '13%',
    });
    if (enabled) paint();
  }
  const clamp = (x) => max(0, min(1, x));
  const smooth = (x) => {
    const u = clamp(x);
    return u * u * (3 - 2 * u);
  };
  let moon = null,
    eclipseStart = null,
    leap = -10,
    splashes = [];
  // Drag in stage pixels. As the tether stretches, its incremental compliance decreases.
  function pullMoon(dx, dy) {
    const d = Math.hypot(dx, dy),
      reach = min(stage.w, stage.h) * 0.46;
    const ratio = 1 / (1 + d / reach);
    // Only a new gesture outside an eclipse can start one, even if held through totality.
    const trigger = moon?.start === null ? moon.trigger : eclipseStart === null;
    moon = { x: dx * ratio, y: dy * ratio, tension: 1 - ratio, start: null, trigger };
    if (enabled) paint();
  }
  function springFrame(now) {
    if (!moon || moon.start === null) return moon;
    // Start on a painted frame, even when the entire gesture fit between two frames.
    if (moon.start === 'released') moon.start = now;
    const dt = (now - moon.start) / 1000;
    const duration = reduced.matches ? 0 : 0.94 - 0.31 * moon.tension;
    if (dt < duration) {
      const u = dt / duration;
      const f =
        Math.exp(-5.3 * u) * (cos(14 * u) + (5.3 / 14) * sin(14 * u)) * (1 - smooth((u - 0.78) / 0.22));
      return { x: moon.x * f, y: moon.y * f, tension: moon.tension * Math.abs(f) };
    }
    if (moon.trigger) eclipseStart = moon.start + duration * 1000;
    moon = null;
    return null;
  }
  function moonFrame(still) {
    if (still || (!moon && eclipseStart === null)) return null;
    const now = performance.now();
    const pose = springFrame(now);
    if (eclipseStart === null) return pose;
    const age = (now - eclipseStart) / 1000;
    if (age >= 3) {
      eclipseStart = null;
      return pose;
    }
    const phase = smooth(age / 0.78) * smooth((3 - age) / 0.76);
    return { x: 0, y: 0, tension: 0, ...pose, phase, side: age < 1.5 ? -1 : 1, age };
  }
  // Keep the stars fixed. Only the two curtains move on the source artwork's pixel grid.
  let ribbon;
  function northernLights(g, l, t) {
    if (!ribbon) {
      const ray = document.createElement('canvas');
      ray.width = 1;
      ray.height = 128;
      const pen = ray.getContext('2d');
      const ramp = pen.createLinearGradient(0, 0, 0, 128);
      ramp.addColorStop(0, '#4533b000');
      ramp.addColorStop(0.4, '#8043a964');
      ramp.addColorStop(0.62, '#228bcc65');
      ramp.addColorStop(0.78, '#11e7b698');
      ramp.addColorStop(0.82, '#5bffcfdf');
      ramp.addColorStop(0.86, '#28f8b75a');
      ramp.addColorStop(1, '#1ce7ce00');
      pen.fillStyle = ramp;
      pen.fillRect(0, 0, 1, 128);
      ribbon = ray;
    }
    const height = l.horizon / 249;
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (let band = 0; band < 2; band++) {
      const phase = band * 2,
        drift = t * (band ? -0.245 : 0.31);
      for (let x = 0; x < l.w; x++) {
        const u = ((x - l.x) / l.width) * 640;
        const wave = u * 0.018 + phase + drift;
        const fold = u * 0.038 + phase - drift * 1.3 + sin(wave) * 0.58;
        const base = 112 + 101 * band - 0.244 * u + 21 * sin(wave) + 10 * sin(fold) + 2 * sin(fold * 2.6);
        const length = round(height * (119 + 32 * sin(fold + 1.6)));
        const pulse = 0.5 + 0.5 * sin(u * 0.022 + phase + drift * 1.85);
        const rays = 0.83 + 0.1 * cos(u * 0.63 + drift * 4) + 0.07 * sin(u * 1.93 + drift * 5);
        g.globalAlpha = (0.035 + 0.49 * pulse) * rays * (1 - 0.32 * band);
        g.drawImage(ribbon, x, round(height * base - length * 0.82), 1, length);
      }
    }
    g.restore();
  }

  // Composite in the moon sprite's own alpha, including the open sky between the tips.
  let crescent;
  function eclipsedCrescent(g, x, y, size, m) {
    const sprite = sprites.moon2;
    if (!crescent) {
      const disc = document.createElement('canvas');
      disc.width = sprite.width;
      disc.height = sprite.height;
      crescent = disc.getContext('2d');
    }
    const c = crescent,
      phase = m.phase;
    c.clearRect(0, 0, 96, 96);
    c.drawImage(sprite, 0, 0);
    c.save();
    c.globalCompositeOperation = 'source-atop';
    const shade = c.createLinearGradient(18, 14, 55, 82);
    shade.addColorStop(0, '#846abf');
    shade.addColorStop(0.45, '#1b1a4d');
    shade.addColorStop(1, '#52428b');
    // The shadow enters at the left tip and leaves at the opposite end.
    for (let j = -34; j <= 34; j++) {
      const reach = round(phase * 84 - 13 - (j * j) / 94);
      const start = m.side < 0 ? 10 : 86 - reach;
      if (reach <= 0) continue;
      c.fillStyle = shade;
      c.fillRect(start, 48 + j, reach, 1);
      c.fillStyle = '#9dfff2';
      c.fillRect(m.side < 0 ? start + reach - 2 : start, 48 + j, 2, 1);
    }
    c.restore();
    // Light catches on both edges of the crescent, never on the missing part of the disc.
    c.save();
    c.globalCompositeOperation = 'source-atop';
    c.globalAlpha = phase * 0.88;
    c.fillStyle = '#8df9ff';
    c.beginPath();
    c.arc(48, 48, 32.6, 0, 2 * PI);
    c.rect(0, 0, 96, 96);
    c.fill('evenodd');
    c.beginPath();
    c.arc(63, 38, 33, 0, 2 * PI);
    c.fill();
    c.restore();
    g.drawImage(c.canvas, x - size, y - size, 2 * size, 2 * size);
  }
  function drawMoon(g, l, s, t, m) {
    const ox = l.mx,
      oy = l.my,
      size = round(48 * l.scale),
      r = size * 0.696;
    const x = ox + round(m?.x || 0),
      y = oy + round(m?.y || 0),
      p = m?.phase || 0;
    if (m?.tension > 0.015) {
      const k = m.tension,
        len = Math.hypot(x - ox, y - oy),
        a = Math.atan2(y - oy, x - ox);
      g.save();
      g.translate(ox, oy);
      g.rotate(a);
      for (const side of [-1, 1]) {
        for (let i = 0; i < len; i++) {
          const f = i / len;
          g.fillStyle = side < 0 ? '#ffe997' : '#e3bcff';
          g.globalAlpha = (0.35 + k * 0.6) * (0.7 + 0.3 * cos(f * 45 - t * 9));
          g.fillRect(i, round(side * sin(PI * f) * (3 + 6 * (1 - k) + 2 * sin(t * 5 + f * 9))), 1, 1);
        }
      }
      g.restore();
      for (let i = 0; i < 36; i++) {
        const b = (i * PI) / 18 + t * 0.45;
        point(g, ox + r * cos(b), oy + r * sin(b), i % 9 === 0 ? 2 : 0, '#ffedc0', 0.3 + k * 0.7);
      }
      glow(g, ox, oy, r, '#ffac64', k * 0.45);
    }
    g.globalCompositeOperation = 'lighter';
    glow(g, x, y, size * 2.3, s === 2 ? '#56bffc' : '#ff945e', (s === 2 ? 0.22 : 0.29) * (1 - p));
    glow(g, x, y, size * 1.17, s === 2 ? '#c9fffd' : '#ffd193', (s === 2 ? 0.19 : 0.53) * (1 - p));
    if (p > 0 && s === 2) {
      glow(g, x - r * 0.62, y + r * 0.42, r * 1.6, '#755ddf', p * 0.46);
      g.globalCompositeOperation = 'source-over';
      eclipsedCrescent(g, x, y, size, m);
      return;
    }
    if (p > 0) {
      glow(g, x, y, r * 2.75, '#ff5864', p * 0.6);
      for (let i = 0; i < 96; i++) {
        const a = (i * 2 * PI) / 96 + t * 0.09,
          b = 1.04 + 0.08 * sin(a * 11 + t * 4) + 0.09 * cos(a * 7 - t * 3);
        glow(g, x + r * b * cos(a), y + r * b * sin(a), r * 0.31, '#ff8a46', p * 0.21);
      }
    }
    g.globalCompositeOperation = 'source-over';
    g.drawImage(sprites['moon' + s], x - size, y - size, size * 2, size * 2);
    if (!p) return;
    // Two overlapping discs, clipped one scanline at a time to retain the pixel edges.
    const shift = m.side * (1 - p) * r * 2,
      radius = r * 0.973;
    const umbra = g.createRadialGradient(x + shift, y - r * 0.16, 0, x + shift, y - r * 0.16, r * 1.19);
    umbra.addColorStop(0, '#0d0925');
    umbra.addColorStop(0.7, '#21112f');
    umbra.addColorStop(1, '#75223a');
    for (let j = -Math.floor(radius); j <= radius; j++) {
      const rim = Math.sqrt(r * r - j * j),
        chord = Math.sqrt(radius * radius - j * j);
      const from = round(max(-rim, shift - chord)),
        to = round(min(rim, shift + chord));
      if (to < from) continue;
      g.fillStyle = umbra;
      g.fillRect(x + from, y + j, to - from + 1, 1);
      g.fillStyle = '#f37557';
      g.fillRect(x + (m.side === -1 ? to : from), y + j, 1, 1);
    }
    for (let i = 0; i < 65; i++) {
      const a = i * 2.4 + t * 0.14,
        dist = r * (1.04 + (i % 11) * 0.081 + sin(t + i) * 0.06);
      point(
        g,
        x + dist * cos(a),
        y + dist * sin(a),
        i % 12 === 0 ? 1 : 0,
        i % 3 ? '#ffb363' : '#fffada',
        p * (0.62 + 0.34 * sin(t * 4 + i)),
      );
    }
    const a = -0.74 + 1.25 * m.age;
    glow(g, x + r * cos(a), y + r * sin(a), 16, '#ffb935', p);
    point(g, x + r * cos(a), y + r * sin(a), 4, '#fffcd9', p);
  }
  function sky(g, l, t, s, m) {
    const { w, h, portrait, mx, my } = l;
    const bound = portrait ? 0.62 : 0.49;
    for (let [u, v, r, q] of stars) {
      const xx = round(u * w),
        yy = round(v * h * bound);
      const a = 0.57 + 0.32 * sin(t * (q * 1.7 + 0.55) + r * 171);
      g.fillStyle = q < 0.17 ? '#ffdc94' : q < 0.67 ? '#e1e7ff' : '#caa3ff';
      g.globalAlpha = (0.35 + 0.6 * r) * a;
      g.fillRect(xx, yy, 1, 1);
    }
    g.globalAlpha = 1;
    for (const [u, v] of sparks) {
      const xx = round(u * w),
        yy = round(v * h * (portrait ? 1.4 : 1));
      const pulse = 0.7 + 0.28 * cos(u * 39 + t * 1.35),
        r = portrait ? 1 : v < 0.18 ? 1 : 2;
      glow(g, xx, yy, 6, '#c9b4ff', 0.29 * pulse);
      point(g, xx, yy, r, v > 0.25 ? '#ffedb2' : '#f3e9ff', pulse);
    }
    // Two persistent distant streaks, and nearby passing meteors.
    const starX = l.meteor.x - h * 0.008 * sin(t * 0.18),
      starY = l.meteor.y + h * 0.003 * sin(t * 0.18);
    shooting(g, starX, starY, round(l.meteor.len), 0.46, 0.9);
    const pulse = 0.5 + 0.5 * sin(t * 2.5);
    glow(g, starX, starY, 13 + 4 * pulse, '#ffbd52', 0.56 + 0.25 * pulse);
    point(g, starX, starY, 4 + pulse, '#ffdb63');
    point(g, starX, starY, 2, '#fffceb');
    shooting(g, w * 0.221, h * 0.158, round(h * 0.082), 0.5, 0.54);
    if (!reduced.matches) {
      const phase = (t + 3.1) % 7.8;
      if (phase < 1.4)
        shooting(
          g,
          w * 0.914 - h * phase * 0.41,
          h * (0.045 + 0.2 * phase),
          round(0.18 * h),
          0.49,
          sin((phase / 1.4) * PI) * 0.9,
        );
    }
    if (!m?.floating) drawMoon(g, l, s, t, m);
    if (s === 3) {
      for (const [u, v, a, b] of stars.slice(0, 37)) {
        const xx = round(w * u + sin(t * 0.45 + b * 8) * 3),
          yy = round(h * (0.71 - ((v + t * (0.008 + 0.013 * a)) % 0.73))),
          r = round(1 + a * 1.7);
        glow(g, xx, yy, 5 * r, '#ff8a37', 0.48);
        g.fillStyle = '#ff7b53';
        g.fillRect(xx - r, yy - r, r * 2, r * 2 + 1);
        g.fillStyle = '#ffe490';
        g.fillRect(xx - r + 1, yy - r, 2 * r - 1, 2 * r);
        g.fillStyle = '#fffaca';
        g.fillRect(xx, yy + r, 1, 1);
      }
    }
    if (s === 1) {
      for (let i = 0; i < 7; i++) {
        let bx = round(mx - w * 0.13 + sin(t * 0.16 + i * 0.24) * w * 0.075 + i * 6),
          by = round(my + h * 0.089 + Math.abs(i - 3) * 3 + sin(t * 1.5 + i) * 2);
        g.fillStyle = '#5e2855';
        g.fillRect(bx, by, 2, 1);
        const yy = by + (sin(t * 4 + i) > 0.12 ? 1 : -1);
        g.fillRect(bx - 2, yy, 2, 1);
        g.fillRect(bx + 2, yy, 2, 1);
      }
    }
  }
  function lake(g, l, t, s) {
    const { x, width, height, horizon, mx } = l;
    for (const [u, v, r, q] of ripples) {
      const xx = round(mx + (u - 0.5) * width * 0.77 + sin(t * r * 1.5 + q * 99) * 2);
      const yy = horizon + round(v * height * 0.156);
      const a = 0.5 + 0.5 * sin(q * 96 + t * (0.51 + r * 1.95));
      const shine = Math.abs(xx - mx) < width * (0.04 + 0.042 * v);
      g.globalAlpha = a * (shine ? 0.89 : 0.33) * (1 - 0.75 * v);
      g.fillStyle = shine ? (s === 2 ? '#c9ffe5' : '#fff1b1') : s === 2 ? '#56e7ff' : '#ffb4e0';
      g.fillRect(xx, yy, 1 + round((1 + v) * r * 5), 1);
    }
    g.globalAlpha = 1;
    for (const u of [0.409, 0.457, 0.485, 0.591, 0.623, 0.824]) {
      glow(
        g,
        round(x + u * width),
        round(horizon - height * 0.016),
        5,
        '#ff963b',
        0.28 + 0.12 * sin(u * 127 + t * 2),
      );
    }
  }
  function cat(g, cx, cy, scale, t, turned) {
    const frame = Math.floor(t * 6) % 12;
    g.drawImage(
      sprites.cat,
      frame * 110,
      turned ? 80 : 0,
      110,
      80,
      round(cx - 32 * scale),
      round(cy - 70 * scale),
      round(110 * scale),
      round(80 * scale),
    );
  }
  function heart(g, x, y, alpha) {
    g.globalAlpha = alpha;
    g.fillStyle = '#ff657f';
    ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'].forEach((row, j) => {
      for (let i = 0; i < 7; i++) if (row[i] === '1') g.fillRect(round(x) + i - 3, round(y) + j, 1, 1);
    });
    g.globalAlpha = 1;
  }
  function splash(g, x, y, u, size = 1, drift = 0) {
    if (u < 0 || u > 1) return;
    const fade = 1 - u;
    glow(g, x, y, 26 * size, '#80ebff', 0.6 * fade);
    for (let i = 0; i < 3; i++) {
      const v = u - i * 0.105;
      if (v < 0) continue;
      const r = (5 + 49 * (1 - (1 - v) ** 2)) * size;
      for (let k = 0; k < 100; k++) {
        if ((k + i * 7) % 21 < 3) continue;
        const a = (k * PI) / 50;
        g.globalAlpha = fade * (i === 0 ? 1 : 0.64);
        g.fillStyle = i === 1 ? '#79ddff' : '#fffbd7';
        g.fillRect(round(x + cos(a) * r), round(y + sin(a) * r * 0.173), 2, 1);
      }
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 34; i++) {
      const v = u * (1.24 + (i % 5) * 0.24);
      if (v > 1) continue;
      const dx = (sin(i * 8.73) * (11 + 38 * v) + 42 * drift * v) * size,
        dy = 4 * v * (1 - v) * (9 + (i % 8) * 3) * size;
      point(g, x + dx, y - dy, i % 6 === 0 ? 1 : 0, i % 3 ? '#91edff' : '#fff7ad', 1 - v * v);
    }
  }
  function leapPose(l, age) {
    const { cx, cy, w, h, horizon, height, portrait } = l;
    const hitX = w * (portrait ? 0.39 : 0.53),
      hitY = horizon + height * 0.083;
    const out = age < 1,
      u = out ? clamp((age - 0.18) / 0.82) : clamp((age - 1) / 1.07);
    const q = out ? u : 1 - u;
    const x = cx + (hitX - cx) * q,
      y = cy + (hitY - cy) * q - 4 * u * (1 - u) * min(h * (out ? 0.205 : 0.285), w * 0.39);
    const squash =
      age < 0.18 ? sin((age / 0.18) * PI) : age > 2.07 ? sin(clamp((age - 2.07) / 0.24) * PI) : 0;
    const a = out ? -0.36 * sin(PI * u) : 2 * PI * smooth((u - 0.08) / 0.81);
    return { x, y, a, squash, scale: l.catScale * (1 - 0.35 * q) };
  }
  function leapShow(g, l, t, age) {
    const pose = leapPose(l, age),
      hit = leapPose(l, 1),
      size = l.catScale;
    const trail = ['#f097ff', '#7eeaff', '#ffed94'];
    const drawCat = (p, alpha) => {
      g.save();
      g.translate(round(p.x), round(p.y));
      g.scale(1 + p.squash * 0.24, 1 - p.squash * 0.38);
      g.translate(0, -32 * p.scale);
      g.rotate(p.a);
      g.globalAlpha = alpha;
      cat(g, 0, 32 * p.scale, p.scale, t, true);
      g.restore();
    };
    // Tapered three-colour comet, with a trail of little stars and echo silhouettes.
    for (let i = 70; i > 0; i--) {
      const f = i / 71,
        time = age - 0.54 * f;
      if (time < 0.18 || time > 2.07) continue;
      const p = leapPose(l, time),
        y = p.y - 24 * p.scale;
      for (let k = 0; k < 3; k++) {
        const b = (k - 1) * size * (4 + 5 * f) + sin(f * 9 + age * 11 + k) * f * 3;
        g.fillStyle = trail[k];
        g.globalAlpha = (1 - f) ** 0.7 * 0.86;
        g.fillRect(round(p.x), round(y + b), 3, round(1 + size * 2 * (1 - f)));
      }
      g.globalAlpha = 1;
      if (i % 7 === 1) glow(g, p.x, y, 15 * size, '#ff8cc9', 0.35 * (1 - f));
      if (i % 3 === 0)
        point(
          g,
          p.x + sin(i) * 7,
          y + cos(i * 9) * (7 + f * 27) * size,
          i % 5 === 0 ? 2 : 1,
          trail[(i / 3) % 3],
          1 - f,
        );
    }
    // Sparks hang briefly in the air after the cat has moved on.
    for (let k = 0; k < 29; k++) {
      const birth = 0.23 + k * 0.064,
        v = (age - birth) / 0.74;
      if (v <= 0 || v >= 1) continue;
      const p = leapPose(l, birth),
        a = p.x + sin(k * 43) * v * 26 * size,
        b = p.y - 16 * p.scale + (cos(k * 4.7) * 28 + v * 23) * v * size;
      glow(g, a, b, 7 * size, trail[k % 3], 0.64 * (1 - v));
      point(g, a, b, (k % 4 === 0 ? 3 : 1) * size * (1 - v * v), '#fffbe6', 1 - v);
    }
    for (let k = 3; k > 0; k--) {
      const a = age - k * 0.072;
      if (a > 0.19 && age < 2.1) drawCat(leapPose(l, a), 0.29 - k * 0.066);
    }
    splash(g, hit.x, hit.y, age - 1, 1.15 * size);
    if (age > 0.78 && age < 1.52) {
      const v = (age - 0.78) / 0.74,
        power = sin(v * PI);
      glow(g, hit.x, hit.y, 48 * size, '#67ecff', power * 0.81);
      point(g, hit.x, hit.y - 3, 8 * size * power, '#fff9b9', power);
    }
    for (const start of [0.11, 2.05]) {
      const u = (age - start) / 0.76;
      if (u > 0 && u < 1)
        for (let i = 0; i < 32; i++) {
          const a = i * 2.4,
            r = (9 + (i % 8) * 6) * size * (1 - (1 - u) ** 3);
          const x = l.cx + cos(a) * r,
            y = l.cy - Math.abs(sin(a)) * r - 18 * u;
          if (i % 7 === 1) heart(g, x, y, 1 - u);
          else point(g, x, y, i % 4 ? 1 : 2, trail[i % 3], 1 - u);
        }
    }
    drawCat(pose, 1);
  }
  function foreground(g, l, t, s, still) {
    const { w, h, cx, cy, catScale } = l;
    const elapsed = clock - petTime;
    if (!gaming || still) {
      const petted = !still && elapsed < 2.6;
      const age = clock - leap;
      if (!still && !reduced.matches && age < 2.81) leapShow(g, l, t, age);
      else {
        // Rise from behind the near bank, using the same pixel coordinates
        // with or without the separate parallax planes. Never affect a postcard.
        if (arrivalAt !== null && !still) {
          const age = performance.now() - arrivalAt;
          if (age >= 940 || reduced.matches || petted) arrivalAt = null;
          else {
            const rise = smooth((age - 380) / 410), settle = smooth((age - 790) / 150);
            g.save();
            g.beginPath();
            g.rect(0, 0, w, round(cy + 10 * catScale));
            g.clip();
            cat(g, cx, cy + (81 - 84 * rise + 3 * settle) * catScale, catScale, t, false);
            g.restore();
          }
        }
        if (arrivalAt === null || still) cat(g, cx, cy, catScale, t, petted);
        if (petted)
          for (let i = 0; i < 3; i++) {
            const p = (elapsed - i * 0.22) / 1.8;
            if (p > 0 && p < 1)
              heart(
                g,
                cx + (i - 1) * 9 + sin(p * 5 + i * 2) * 3,
                cy - catScale * (72 + p * 25),
                min(1, p * 8, 2 - 2 * p),
              );
          }
      }
    }
    if (s === 2) {
      for (const [x, y, r, v] of snow) {
        g.fillStyle = '#f8fdff';
        g.globalAlpha = 0.15 + r * 0.75;
        g.fillRect(
          round(x * w + sin(t * v + x * 53) * 6),
          round((y * h + t * (v * 13 + 4)) % h),
          r > 0.85 ? 2 : 1,
          1,
        );
      }
      g.globalAlpha = 1;
    } else
      for (const [u, v, r, q] of fireflies) {
        let xx = round(u * w + sin(t * 0.45 + q * 56) * 6),
          yy = round(h * (0.819 + 0.26 * v - 0.14 * Math.abs(2 * u - 1)) + sin(t * 0.7 + r * 28) * 5);
        const b = (0.5 + 0.49 * cos(q * 43 + t * (0.78 + 0.52 * v))) * (yy > h * 0.935 ? 0.36 : 1);
        glow(g, xx, yy, 3 + r * 4, '#ffa63f', b * 0.45);
        point(g, xx, yy, r > 0.91 ? 1 : 0, '#ffed92', b);
      }
    if (burst && !still && clock - burst.t < 1) {
      const p = clock - burst.t;
      for (let i = 0; i < 9; i++) {
        const a = (i * 2 * PI) / 9 + burst.t,
          r = (1 - (1 - p) ** 3) * (13 + (i % 3) * 7);
        point(
          g,
          burst.x + cos(a) * r,
          burst.y + sin(a) * r + 8 * p,
          1 - p,
          i % 2 ? '#fff9e2' : '#ffe28e',
          1 - p,
        );
      }
    }
  }
  // The atlas holds three horizontally seamless strips. Scale once on the pixel grid,
  // then sample a moving window with fractional x so even slow clouds move smoothly.
  const cloudCache = new WeakMap();
  function prepareClouds(l, sprite) {
    const { width, height, x, y, w, mx, my, scale } = l;
    const pad = Math.ceil(w * tiltRange[0] * 0.5) + 2;
    const span = w + pad * 2;
    const unit = height / 360;
    function strip(top, rows, baseline, speed, verticalScale = unit) {
      const tile = document.createElement('canvas');
      tile.width = span + width + 2;
      tile.height = round(rows * verticalScale);
      const g = tile.getContext('2d');
      g.imageSmoothingEnabled = false;
      for (let left = x + pad + 1 - width; left < tile.width; left += width)
        g.drawImage(sprite, 0, top, 640, rows, left, 0, width, tile.height);
      return { tile, top: round(baseline), speed };
    }
    const bands = [
      strip(0, 152, y + 72 * unit, 1.8),
      strip(152, 112, y + 112 * unit, 4.6),
      strip(264, 88, my - 49 * scale, 8.8, scale),
    ];
    const buffer = document.createElement('canvas');
    const top = min(...bands.map((b) => b.top));
    buffer.width = span;
    buffer.height = max(...bands.map((b) => b.top + b.tile.height)) - top;
    const g = buffer.getContext('2d');
    // Leave a break in the dense clouds around the moon, even as a bank crosses it.
    const breakInClouds = g.createRadialGradient(
      mx + pad,
      my - top,
      28 * scale,
      mx + pad,
      my - top,
      92 * scale,
    );
    breakInClouds.addColorStop(0, 'rgba(0,0,0,0.94)');
    breakInClouds.addColorStop(1, 'rgba(0,0,0,0)');
    const haze = g.createLinearGradient(pad + x, 0, pad + x + width, 0);
    haze.addColorStop(0, 'rgba(0,0,0,0.15)');
    haze.addColorStop(0.27, 'rgba(0,0,0,0.74)');
    haze.addColorStop(0.58, 'rgba(0,0,0,0)');
    const cache = { sprite, g, bands, top, pad, breakInClouds, haze };
    cloudCache.set(l, cache);
    return cache;
  }
  function clouds(target, l, t, s) {
    const sprite = sprites['clouds' + s];
    let cache = cloudCache.get(l);
    if (cache?.sprite !== sprite) cache = prepareClouds(l, sprite);
    const { g, bands, top, pad, breakInClouds, haze } = cache;
    const { width, height } = g.canvas;
    g.clearRect(0, 0, width, height);
    function drawBand({ tile, top: y, speed }) {
      const offset = (((speed * t) % 640) * l.width) / 640;
      g.drawImage(tile, l.width + 1 - offset, 0, width, tile.height, 0, y - top, width, tile.height);
    }
    drawBand(bands[0]);
    drawBand(bands[1]);
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = breakInClouds;
    g.fillRect(0, 0, width, height);
    g.globalCompositeOperation = 'source-over';
    drawBand(bands[2]);
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = haze;
    g.fillRect(0, 0, width, height);
    g.globalCompositeOperation = 'source-over';
    target.drawImage(g.canvas, -pad, top);
  }

  function render(g, l, t, s, still = false) {
    const layers = !still && planes;
    const m = moonFrame(still),
      { x, y, width, height, horizon } = l;
    if (m) m.floating = m.tension > 0.012;
    g.imageSmoothingEnabled = false;
    g.drawImage(sprites['sky' + s], x, 0, width, round((horizon * 360) / 249));
    if (s === 2) northernLights(g, l, t);
    if (layers) {
      const far = layers.sky;
      far.g.clearRect(-far.padX, -far.padY, far.el.width, far.el.height);
      sky(far.g, l, t, s, m);
      const vapor = layers.clouds;
      vapor.g.clearRect(-vapor.padX, -vapor.padY, vapor.el.width, vapor.el.height);
      clouds(vapor.g, l, t, s);
      terrain(layers.ridge, sprites['ridge' + s], x, y, width, height);
      terrain(layers.lake, sprites['land' + s], x, y, width, height);
      lake(layers.lake.g, l, t, s);
      terrain(layers.trees, sprites['trees' + s], x - 5, y - 3, width + 10, height + 6);
      terrain(layers.bank, sprites['front' + s], x - 5, y - 3, width + 10, height + 6);
      g = layers.bank.g;
    } else {
      sky(g, l, t, s, m);
      clouds(g, l, t, s);
      g.drawImage(sprites['ridge' + s], x, y, width, height);
      g.drawImage(sprites['land' + s], x, y, width, height);
      lake(g, l, t, s);
      g.drawImage(sprites['trees' + s], x - 5, y - 3, width + 10, height + 6);
      g.drawImage(sprites['front' + s], x - 5, y - 3, width + 10, height + 6);
    }
    // Position the tether, moving disc and eclipse glow in the same coordinate system.
    const skyX = layers ? ((layers.sky.dx - layers.bank.dx) * l.w) / innerWidth : 0;
    const skyY = layers ? ((layers.sky.dy - layers.bank.dy) * l.h) / innerHeight : 0;
    if (m?.floating) {
      g.save();
      g.translate(skyX, skyY);
      drawMoon(g, l, s, t, m);
      g.restore();
    }
    if (m?.phase) {
      const mx = l.mx + round(m.x) + skyX,
        my = l.my + round(m.y) + skyY;
      const shade = g.createRadialGradient(mx, my, 34 * l.scale, mx, my, l.h * 0.65);
      shade.addColorStop(0, '#10072e00');
      shade.addColorStop(0.35, '#18093e7e');
      shade.addColorStop(1, '#070424c0');
      g.globalAlpha = m.phase;
      g.fillStyle = shade;
      g.fillRect(-l.w * 0.05, -l.h * 0.05, l.w * 1.1, l.h * 1.1);
      g.globalAlpha = 1;
      for (const [x, y, a, b] of stars.slice(0, 53)) {
        point(
          g,
          l.w * x,
          l.h * y * 0.5,
          a > 0.82 ? 1 : 0,
          '#ffdfbc',
          m.phase * (0.56 + 0.4 * sin(b * 47 + t * 4)),
        );
      }
    }
    const water = layers ? layers.lake.g : g;
    if ((!gaming || still) && typeof trek !== 'undefined') trek.decorate?.(water, l, t, still);
    if (!still && !gaming && splashes.length) {
      splashes = splashes.filter((v) => clock - v.start <= 1);
      for (const v of splashes) splash(water, v.x * l.w, v.y * l.h, clock - v.start, l.scale * v.size, v.drift);
    }
    foreground(g, l, t, s, still);
    // Flowers pass in front of the paws. The shelf itself stays anchored to the cat.
    if (layers) terrain(layers.grass, sprites['grass' + s], x - 5, y - 3, width + 10, height + 6);
    else g.drawImage(sprites['grass' + s], x - 5, y - 3, width + 10, height + 6);
  }
  function paint() {
    const t = reduced.matches ? 0 : clock;
    render(ctx, stage, t, scene);
    if (transition) {
      const p = (clock - transition.t) / 0.56;
      if (p >= 1) endTransition();
      else transition.old.style.opacity = 1 - smooth(p);
    }
  }
  function endTransition() {
    transition?.old.remove();
    transition = null;
  }
  function tick(now) {
    requestAnimationFrame(tick);
    if (!enabled || document.hidden) return;
    if (planes) {
      const delta = min(0.05, (now - lastFrame) / 1000);
      lastFrame = now;
      positionPlanes(heldPointer === null ? delta : 0);
    }
    const moonActive = moon || eclipseStart !== null;
    if (now - last < 1000 / (moonActive || clock - leap < 2.8 || splashes.length ? 60 : 30) - 1) return;
    const dt = min(0.08, (now - last) / 1000);
    last = now;
    clock += dt;
    if (reduced.matches && !moonActive && clock - petTime > 2.7 && !transition) return;
    paint();
  }
  function change(i, instant = false) {
    requested = i;
    // Keep the last complete landscape on screen while the requested one loads.
    if (!available.has(i)) {
      prepare(i, 'high')
        .then(() => {
          if (requested === i && scene !== i) change(i, instant);
        })
        .catch((error) => {
          if (requested !== i) return;
          requested = scene;
          if (!trek.active) trek.sky(scene, true);
          trek.notify('这处风景暂时无法打开，请稍后再试。');
          console.error('Scene change failed', error);
        });
      return;
    }
    if (!instant && !reduced.matches) {
      const old = document.createElement('canvas');
      old.width = canvas.width;
      old.height = canvas.height;
      const g = old.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.drawImage(canvas, 0, 0);
      if (planes)
        for (const layer of Object.values(planes)) {
          g.drawImage(
            layer.el,
            round((layer.dx * stage.w) / innerWidth) - layer.padX,
            round((layer.dy * stage.h) / innerHeight) - layer.padY,
          );
        }
      if (transition) {
        g.globalAlpha = Number(transition.old.style.opacity);
        g.drawImage(transition.old, 0, 0, stage.w, stage.h);
        endTransition();
      }
      old.className = 'scenery-plane';
      old.setAttribute('aria-hidden', 'true');
      home.before(old);
      transition = { old, t: clock };
    }
    scene = i;
    document.documentElement.dataset.scene = scene;
    document.documentElement.toggleAttribute('data-lanterns', scene === 3);
    if (enabled) paint();
  }
  function snapshot(view = scene) {
    const out = document.createElement('canvas');
    out.width = 640;
    out.height = 360;
    const draw = (index) =>
      render(out.getContext('2d'), layout(640, 360, false), reduced.matches ? 0 : clock, index, true);
    if (available.has(view)) draw(view);
    else {
      draw(scene);
      prepare(view)
        .then(() => {
          draw(view);
          out.dispatchEvent(new Event('load'));
        })
        .catch((error) => console.warn('Preview unavailable', error));
    }
    return out;
  }
  window.addEventListener('resize', resize);
  window.addEventListener(
    'pointermove',
    (event) => {
      if (
        !planes ||
        tilting ||
        event.pointerType !== 'mouse' ||
        gaming ||
        home.hidden ||
        panel.open ||
        event.buttons
      )
        return;
      camera.x = (2 * clamp(event.clientX / innerWidth) - 1) * min(76, innerWidth * mouseRange[0]);
      camera.y = (2 * clamp(event.clientY / innerHeight) - 1) * min(44, innerHeight * mouseRange[1]);
    },
    { passive: true },
  );
  // Hold the scene under the finger, including the spring's residual velocity.
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (!e.isPrimary || home.hidden || panel.open) return;
      heldPointer = e.pointerId;
    },
    true,
  );
  function unhold(e) {
    if (e.pointerId !== heldPointer) return;
    heldPointer = null;
    if (
      e.pointerType === 'mouse' &&
      (e.clientX < 0 || e.clientY < 0 || e.clientX > innerWidth || e.clientY > innerHeight)
    )
      centerCamera();
  }
  window.addEventListener('pointerup', unhold, true);
  window.addEventListener('pointercancel', unhold, true);
  document.addEventListener('pointerleave', () => {
    if (!tilting && heldPointer === null) centerCamera();
  });
  window.addEventListener('blur', () => {
    heldPointer = null;
    centerCamera();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) resetCamera();
  });
  canvas.addEventListener('pointerdown', (event) => {
    if (!reduced.matches)
      burst = {
        x: ((event.clientX - (planes?.bank.dx || 0)) / innerWidth) * stage.w,
        y: ((event.clientY - (planes?.bank.dy || 0)) / innerHeight) * stage.h,
        t: clock,
      };
  });
  reduced.addEventListener('change', () => {
    endTransition();
    setupPlanes();
    if (enabled) paint();
  });
  pointer.addEventListener('change', resize);
  resize();
  let ready;
  function start(initial) {
    ready = Promise.all([loadImage('cat', 'high'), prepare(initial, 'high')]).then(() => {
      enabled = true;
      change(initial, true);
      requestAnimationFrame(tick);
    });
    // The application attaches its UI error handler after the remaining deferred scripts run.
    ready.catch(() => {});
  }
  function warmup() {
    for (const i of names.keys()) {
      if (!available.has(i)) prepare(i).catch((error) => console.warn('Scenery preload failed', error));
    }
  }
  return {
    names,
    tilt,
    get layout() {
      return stage;
    },
    sparks,
    waterArea,
    pullMoon,
    releaseMoon() {
      if (moon && moon.start === null) moon.start = 'released';
    },
    resetEffects() {
      moon = eclipseStart = null;
      leap = petTime = -10;
      splashes = [];
      if (enabled) paint();
    },
    scatterAt(x, y) {
      if (!reduced.matches) burst = { x: x * stage.w, y: y * stage.h, t: clock };
    },
    splashAt(x, y, size = 1, drift = 0) {
      splashes.push({
        size,
        drift: max(-.8, min(.8, drift)),
        x: x - (planes?.lake.dx || 0) / innerWidth,
        y: y - (planes?.lake.dy || 0) / innerHeight,
        start: clock,
      });
    },
    leap() {
      leap = clock;
      petTime = clock;
    },
    refresh({ arriving = false } = {}) {
      if (arriving && !reduced.matches) arrivalAt = performance.now();
      if (planes) planes.sky.targets = [...home.querySelectorAll(planes.sky.selector)];
      if (enabled) paint();
    },
    start,
    warmup,
    get ready() {
      return ready;
    },
    change,
    snapshot,
    cat,
    point,
    glow,
    get index() {
      return requested;
    },
    get time() {
      return clock;
    },
    pet() {
      petTime = clock;
      if (enabled) paint();
    },
    setGame(on) {
      gaming = on;
      resetCamera();
      if (enabled) paint();
    },
  };
})();
