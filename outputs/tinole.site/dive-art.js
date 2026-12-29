'use strict';
const DiveArt = (() => {
  const { sin, cos, floor, ceil, round, min, max, PI } = Math;
  const { glow, point } = world;
  const palette = {
    k: '#110e2b',
    v: '#30224e',
    m: '#695791',
    r: '#cb3356',
    p: '#ff6684',
    o: '#e6833d',
    y: '#ffcb56',
    w: '#fff5c6',
    a: '#5dffef',
    b: '#27b9d8',
    c: '#2e638c',
    f: '#769dcb',
    l: '#cbfcff',
    s: '#b57757',
    d: '#654052',
    g: '#9580ef',
  };
  const sprites = {
    cat: [
      '.......kkkkkkkk......',
      '.....kkywwwwwyykk....',
      '....kyyaaaaaaaayyk...',
      '...kyalllbbbbbaayyk..',
      '..kyalbbbbbbaaaabyok.',
      '..kylbkbbbbbbbkbbbyk.',
      '.kyabkkkbbbbkkkkbbyok',
      '.kyabkvkkkkkkkkkbbwwk',
      '.kybbkkkkkkkkkkkkbyyk',
      '.kobckkkkkkkkkkkkbook',
      '.kocckkkyykkkkyykkbok',
      '..kockkkyykkkkyykkok.',
      '..kockkkkkkpkkkkkkok.',
      '.kkkokkkkvmvmvkkkok..',
      'kbfkkoookkkkkkoook...',
      'klbkkrrrrpppprrrkk...',
      'kbbkkkrrrrrrrrkkk....',
      'kcckkmyyyoyyokkkk....',
      '.kkkmkoyyoyyokywk....',
      '...kkkkoookkkkko.....',
      '.....kkkk.kkkk.......',
      '.....kbbk.kbbk.......',
      '.....kaak.kaak.......',
    ],
    wood: [
      '..........kkk',
      '.......kkkwwk',
      '....kkkyyssok',
      '.kkkyyssosodk',
      'kyyssosoddkk.',
      'ksosoddkkk...',
      'koddkkk......',
      '.kkk.........',
    ],
    beam: [
      'kkkkkkkkkkkkk',
      'kllfffffffffk',
      'kccckccccccck',
      'kkkffkkkffkkk',
      '..kcckkkcck..',
      'kkkffkkkffkkk',
      'kllfffffffffk',
      'kccccccccccck',
      'kkkkkkkkkkkkk',
    ],
    cell: [
      '...kkk...',
      '..klllk..',
      '.kkkkkkk.',
      'klfffffck',
      'kacckywck',
      'kbcoyycck',
      'kbcyyyyck',
      'kbccyycck',
      'kfcyyccck',
      'kccccccck',
      '.kkkkkkk.',
    ],
    filter: [
      '..kkkkk..',
      '.klfffck.',
      'kllllllfk',
      'kccbbccck',
      'kalaaaabk',
      'kccbbccck',
      'kalaaaabk',
      'kccbbccck',
      'kllllllfk',
      '.kkccckk.',
    ],
    puffer: [
      '......k..k....',
      '...k.kykkyk...',
      '..kykyyyyyyk..',
      '...kyywwyoyyk.',
      'kkkyywyoyykok.',
      'kykyyyooyykkyk',
      'koyoooooyypyk.',
      'kkkywwwwwwwk..',
      '...kkwywwkk...',
      '....kykkkyk...',
      '.....k...k....',
    ],
    watch: [
      '....kkk....',
      '...kykyk...',
      '....kyk....',
      '..kkyyykk..',
      '.kywwwwwwk.',
      'kywwkwwwwyk',
      'kywwkwkkwyk',
      'kywwwkkwwok',
      'koywwwwwwok',
      '.koywwwwok.',
      '..kkooook..',
      '....kkkk...',
    ],
    pearl: [
      '......k......',
      '.....kyk.....',
      '.....kwk.....',
      '....kywyk....',
      '..kkywwwykk..',
      'kkywwwwwwwykk',
      '.kkywwwwwykk.',
      '...koywyok...',
      '....kowyk....',
      '.....kyk.....',
      '.....kok.....',
      '......k......',
    ],
    depth: [
      '....kkk....',
      '...klalk...',
      '...klalk...',
      '....kbk....',
      '..kkkakkk..',
      '..kbbaabk..',
      '....kak....',
      'kk..kak..kk',
      'klkkkakkkak',
      'kbacbaabbck',
      '.kkbaaaakk.',
      '...kkakk...',
      '.....k.....',
    ],
    shark: [
      '..................kk..........',
      '.................kfk..........',
      '................kffck.........',
      'kk..........kkkkfccckkkk......',
      'kfkk....kkkkffffffffffffkk....',
      'kcffkkkkffffffffffcccfpfffkk..',
      '.kccfffffcccccccccccwkkllffkk.',
      '..kcccffffccckcccclllllllllllk',
      '.kcfkkkkffffccclllllkkkkkkk...',
      'kckk....kkkklllklllklklklk....',
      'kk..........kkkfkllkkkkkk.....',
      '...............kfkk...........',
      '................kk............',
    ],
    eel: [
      '......y..y......',
      '..kkkk.ky...kkk.',
      '.kgmmkkk..kkgwyk',
      'kmgkgmmkkkgmmkkk',
      'kgk.kgggmmgkk...',
      '.k...kkgggk.....',
      '.......kkk......',
    ],
    coin: ['..oooo..', '.oyyyyo.', 'oywwyyyo', 'oywyyoyo', 'oywyyoyo', 'oyyyyoyo', '.oyyyyo.', '..oooo..'],
    air: [
      '..kkk..',
      '..kck..',
      '.klllk.',
      'klabbbk',
      'klabbck',
      'klabbck',
      'klabbck',
      'klllllk',
      'kccbcck',
      '.kkkkk.',
    ],
    weight: [
      '...kkk...',
      '..kykyk..',
      '..kkkkk..',
      '.kfllffk.',
      '.kffccck.',
      'kffcyccck',
      'kfccyccck',
      'kccccccck',
      'kkkkkkkkk',
    ],
    lamp: [
      '.......w.',
      '......w..',
      '....kk..w',
      '...kywk..',
      '..koywk..',
      '.kcbkok..',
      'kccckk...',
      'kcck.....',
      '.kk......',
    ],
    cutter: [
      'k.......k',
      'klk...klk',
      '.klk.klk.',
      '..klklk..',
      '...kyk...',
      '..krkrk..',
      '.krk.krk.',
      '.krk.krk.',
      '..k...k..',
    ],
    balloon: [
      '..kkkk..',
      '.kpprrk.',
      'kpwppprk',
      'kpwppprk',
      'kpppprrk',
      '.kprrrk.',
      '..krrk..',
      '...kk...',
      '...yy...',
      '...ll...',
    ],
  };
  const icons = {};
  for (const [key, rows] of Object.entries(sprites)) {
    const c = document.createElement('canvas');
    c.width = Math.max(...rows.map((row) => row.length));
    c.height = rows.length;
    trek.pixel(c.getContext('2d'), rows, palette, 0, 0);
    icons[key] = c;
  }
  function stamp(g, key, x, y, size = 1, dir = 1) {
    const img = icons[key],
      w = round(img.width * size),
      h = round(img.height * size);
    g.save();
    g.imageSmoothingEnabled = false;
    g.translate(round(x), round(y));
    g.scale(dir, 1);
    g.drawImage(img, -floor(w / 2), -floor(h / 2), w, h);
    g.restore();
  }
  function rect(g, c, x, y, w, h) {
    g.fillStyle = c;
    g.fillRect(round(x), round(y), round(w), round(h));
  }
  function line(g, c, x, y, X, Y) {
    const n = max(1, ceil(max(Math.abs(X - x), Math.abs(Y - y))));
    g.fillStyle = c;
    for (let i = 0; i <= n; i++)
      g.fillRect(round(x + (i * (X - x)) / n), round(y + (i * (Y - y)) / n), 1, 1);
  }
  const frac = (x) => x - floor(x),
    noise = (i) => frac(sin(i * 41.57 + 1.55) * 4232.8);
  const sea = [
    ['#3ddccf', '#166b97', '#193d80', '#231e58', '#110f33'],
    ['#ffb277', '#ba5274', '#713478', '#322154', '#190e36'],
    ['#8afcdf', '#189eab', '#095978', '#183962', '#081534'],
    ['#ff98d9', '#ac4699', '#51308c', '#342062', '#180f36'],
  ];
  function water(g, t, scene, top, bottom) {
    const { width: w, height: h } = g.canvas;
    const palette = sea[scene];
    const grad = g.createLinearGradient(0, top, 0, bottom);
    palette.forEach((c, i) => grad.addColorStop([0, 0.12, 0.36, 0.68, 1][i], c));
    rect(g, grad, 0, 0, w, h);
    // Refracted shafts, moving motes and distant shoals.
    for (let i = 0; i < 16; i++) {
      const x = (noise(i) * 1.45 - 0.14) * w + sin(t * 0.32 + i) * 5;
      const length = bottom - top;
      g.fillStyle = i % 3 ? '#cefff70f' : '#c3fffc19';
      g.beginPath();
      g.moveTo(x, top);
      g.lineTo(x + w * (0.01 + noise(21 + i) * 0.06), top);
      g.lineTo(x - length * 0.21 + w * 0.11, top + length * 0.72);
      g.lineTo(x - length * 0.21, top + length * 0.72);
      g.fill();
    }
    for (let i = 1; i < 125; i++) {
      const x = w * noise(i) + 2 * sin(i + t),
        y = frac(noise(312 + i) - t * 0.018 + (top / h) * 0.45) * h;
      if (y > top) rect(g, i % 9 ? '#b6edff69' : '#ffedaccc', x, y, i % 11 ? 1 : 2, 1);
    }
    for (let i = 0; i < 26; i++) {
      const x = frac(noise(i) * 0.23 + 0.23 * floor(i / 7) + t * 0.012) * w,
        y = ((i % 4) * 0.21 + noise(i + 31) * 0.13) * h + top * 0.15;
      if (y < top + 6) continue;
      rect(g, '#07093652', x, y, 5, 2);
      rect(g, '#07093652', x - 2, y - 1, 2, 4);
    }
  }
  function weeds(g, x, y, h, t, color, lit) {
    for (let j = 0; j < 3; j++) {
      const n = floor(h * (0.55 + noise(x + j) * 0.5));
      let xx;
      for (let i = 0; i < n; i += 2) {
        xx = x + (j - 1) * i * 0.23 + sin(t * 1.1 + j + i * 0.23) * i * 0.1;
        rect(g, color, xx, y - i, 2, 3);
        if (i % 8 === 2) rect(g, color, xx + (i % 16 === 2 ? 1 : -2), y - i - 1, 3, 2);
      }
      if (lit) {
        glow(g, xx, y - n, 7, lit, 0.41);
        rect(g, lit, xx, y - n, 2, 2);
      }
    }
  }
  function cat(g, x, y, size, dir, t) {
    g.save();
    g.translate(round(x), round(y));
    g.scale(dir * size, size);
    for (let i = 0; i < 10; i++)
      rect(g, i < 8 ? '#ed3e5a' : '#ff9062', -i - 6, 4 + sin(i * 0.65 + t * 4) * 1.45, 2, 3);
    const fin = round(sin(t * 6) * 2);
    rect(g, '#191433', -8, 10 + fin, 7, 3);
    rect(g, '#48dfdf', -8, 11 + fin, 6, 1);
    stamp(g, 'cat', 0, 0);
    glow(g, 10, -4, 9, '#ffdc72', 0.52);
    point(g, 10, -4, 1, '#fffed8');
    g.restore();
  }
  function bubbles(g, x, y, t, n = 10, span = 34) {
    for (let i = 0; i < n; i++) {
      const f = frac(noise(i) + t * 0.5),
        xx = x + sin(i * 3 + t * 2 + f) * 5,
        yy = y - f * span;
      if (i % 3) rect(g, '#b9ffffaa', xx, yy, 1, 1);
      else {
        g.strokeStyle = '#aef9fe94';
        g.strokeRect(round(xx) + 0.5, round(yy) + 0.5, 2, 2);
        rect(g, '#fffce9', xx, yy, 1, 1);
      }
    }
  }
  function chest(g, x, y) {
    rect(g, '#17102f', x - 12, y - 13, 25, 15);
    rect(g, '#17102f', x - 10, y - 16, 21, 5);
    rect(g, '#af4750', x - 10, y - 12, 21, 12);
    rect(g, '#ffb949', x - 10, y - 14, 21, 3);
    for (const j of [-9, 8]) rect(g, '#ffbc4b', x + j, y - 11, 2, 11);
    rect(g, '#4c1d38', x - 11, y - 9, 23, 2);
    rect(g, '#ffe27e', x - 11, y - 7, 23, 1);
    rect(g, '#ffd660', x - 2, y - 9, 5, 5);
    rect(g, '#482045', x, y - 8, 1, 3);
    glow(g, x, y - 16, 17, '#ffdc7c', 0.6);
    point(g, x, y - 16, 4, '#ffffad');
  }
  function cover(g, icon, scene = 0) {
    const { width: w, height: h } = g.canvas;
    const deep = ['watch', 'pearl', 'depth'].includes(icon);
    water(g, 2, scene, deep ? -h * 0.8 : 0, h * 1.36);
    if (icon === 'watch') wreck(g, w * 0.7, h, 5.5);
    if (icon === 'pearl' || icon === 'depth') ruins(g, w * 0.5, h, 5);
    for (let x = 0; x < w; x += 3) {
      const y = h - 14 + 5 * sin(x / 21) + noise(x) * 4 - 22 * (Math.abs(x / w - 0.5) * 2) ** 5;
      rect(g, '#121335', x, y, 3, h - y);
      rect(g, '#376291', x, y, 3, 2);
    }
    for (let i = 0; i < 17; i++)
      weeds(
        g,
        (i % 2 ? w : 0) + (i % 2 ? -1 : 1) * noise(i) * 48,
        h - 5,
        19 + noise(i + 2) * 32,
        0,
        '#0c2140',
        i % 3 ? null : '#4bffe0',
      );
    if (icon) {
      glow(g, w / 2, h * 0.51, 44, '#c6efff', 0.42);
      stamp(g, icon, w / 2, h * 0.51, 3);
      for (const i of [-1, 1]) {
        point(g, w / 2 + i * 34, h * 0.5 - i * 12, 4, '#ffef96');
        bubbles(g, w / 2 + i * 25, h * 0.77, 1, 8, h * 0.6);
      }
    } else {
      bubbles(g, 69, 60, 2, 16, 56);
      cat(g, 82, 60, 2.15, 1, 0.33);
      chest(g, 140, h - 19);
      point(g, 127, 39, 3, '#fff2ab');
      point(g, 155, 60, 2, '#e9feff');
    }
  }
  function pier(g, x, y) {
    for (let j = 0; j < 4; j++) {
      rect(g, '#21102b', x - 64 + j * 39, y - 10, 5, 24);
      rect(g, '#603249', x - 63 + j * 39, y - 10, 2, 23);
      rect(g, '#ffc471', x - 64 + j * 39, y - 10, 5, 2);
    }
    rect(g, '#180f26', x - 70, y - 6, 160, 7);
    for (let i = 0; i < 17; i++) {
      rect(g, '#a36354', x - 70 + i * 10, y - 6, 9, 3);
      rect(g, '#efb16a', x - 70 + i * 10, y - 6, 9, 1);
    }
    rect(g, '#241235', x + 15, y - 34, 44, 28);
    rect(g, '#60314a', x + 18, y - 31, 38, 25);
    for (let i = 0; i < 10; i++) rect(g, '#41233f', x + 18 + 4 * i, y - 30, 1, 23);
    for (let i = 0; i < 11; i++) {
      rect(g, '#201539', x + 10 + 2 * i, y - 32 - i * 2, 54 - i * 4, 3);
      rect(g, '#92527b', x + 10 + 2 * i, y - 33 - i * 2, 3, 2);
    }
    rect(g, '#432444', x + 48, y - 55, 5, 18);
    rect(g, '#ec9962', x + 48, y - 55, 5, 2);
    for (const i of [23, 44]) {
      rect(g, '#201432', x + i - 2, y - 26, 12, 15);
      rect(g, '#ffad53', x + i, y - 24, 8, 11);
      rect(g, '#fff395', x + i, y - 24, 8, 5);
      rect(g, '#9e4a40', x + i + 3, y - 24, 1, 11);
      glow(g, x + i + 4, y - 20, 17, '#ffb13d', 0.58);
    }
    rect(g, '#160f2b', x - 56, y - 47, 3, 42);
    rect(g, '#201231', x - 58, y - 47, 19, 3);
    rect(g, '#1d1335', x - 42, y - 46, 1, 9);
    rect(g, '#321538', x - 46, y - 38, 9, 12);
    rect(g, '#ffac38', x - 45, y - 36, 7, 8);
    glow(g, x - 42, y - 32, 21, '#ffc73a', 0.8);
    point(g, x - 42, y - 32, 3, '#fff8a4');
  }
  function dock(g, sky) {
    const { width: w, height: h } = g.canvas;
    g.imageSmoothingEnabled = false;
    g.drawImage(sky, 0, 10, 640, 296, 0, 0, w, h);
    const x = round(w * 0.77),
      y = h - 19;
    for (let i = 0; i < 32; i++)
      rect(g, '#ffc46691', x + 25 + noise(i) * 30, y + 1 + noise(i + 3) * 18, 2 + noise(i + 34) * 6, 1);
    pier(g, x, y);
    cat(g, x - 13, y - 30, 2, -1, 0);
    point(g, x - 29, y - 55, 3, '#fff4b4');
  }
  function ruins(g, x, y, z) {
    for (const off of [-1, 1]) {
      const a = x + off * 4 * z;
      rect(g, '#14143d', a - z, y - 10 * z, 2 * z, 11 * z);
      rect(g, '#28265b', a - z, y - 9 * z, 0.38 * z, 9 * z);
      for (let i = 0; i < 4; i++)
        rect(g, '#292952', a - z * 1.28, y - z * (2.5 * i + 1), z * 2.6, z * 0.46);
    }
    for (let j = 0; j < 5; j++)
      rect(
        g,
        j === 4 ? '#423367' : '#17153e',
        x - (6 - j) * z,
        y - (10 + j * 0.5) * z,
        (12 - 2 * j) * z,
        z * 0.6,
      );
    point(g, x, y - 10 * z, round(z * 0.45), '#80ffed');
    glow(g, x, y - 10 * z, 2 * z, '#59efff', 0.48);
  }
  function wreck(g, x, y, z) {
    g.save();
    g.translate(round(x), round(y));
    g.rotate(-0.18);
    g.scale(z / 10, z / 10);
    const hull = '#171335',
      edge = '#503558';
    for (let i = 0; i < 11; i++) rect(g, hull, -70 + i * 3, -36 + i * 3, 140 - i * 6, 5);
    rect(g, edge, -68, -36, 137, 3);
    rect(g, hull, -38, -56, 49, 21);
    rect(g, edge, -42, -58, 58, 3);
    for (let j = 0; j < 3; j++) rect(g, '#555080', -33 + j * 14, -52, 9, 7);
    rect(g, hull, 17, -107, 4, 79);
    rect(g, hull, -22, -94, 78, 3);
    for (let i = 0; i < 10; i++) rect(g, '#32204b', -18 + i * 7, -91, 7, 26 + noise(i) * 13);
    for (const i of [-1, 1]) line(g, edge, 19, -104, 19 + i * 50, -36);
    for (let i = 0; i < 6; i++) {
      rect(g, edge, -50 + i * 18, -29, 8, 8);
      rect(g, '#201638', -48 + i * 18, -27, 5, 5);
    }
    g.restore();
  }
  function banks(g, w, h, top, z, t) {
    const bottom = top + 60.9 * z;
    if (bottom < h + 12 * z) {
      ruins(g, 10 * z, bottom, z);
      wreck(g, 28 * z, bottom, z);
      for (let i = 0; i < w; i += 4) {
        const y = bottom + sin(i / 23) * 2 + noise(i) * 3;
        rect(g, '#0d0c2a', i, y, 4, h - y + 1);
        rect(g, '#58427a', i, y, 4, 2);
      }
      for (let i = 0; i < 23; i++)
        weeds(
          g,
          w * noise(i),
          bottom + 3,
          z * (1 + noise(i + 21) * 3),
          t,
          '#422261',
          i % 3 ? '' : '#ff9ae2',
        );
    }
    for (const side of [1, -1]) {
      g.save();
      if (side < 0) {
        g.translate(w, 0);
        g.scale(-1, 1);
      }
      for (let i = 0; i < 64; i++) {
        const y = top + i * z;
        if (y < -z * 2 || y > h + z * 5) continue;
        const x = z * (0.6 + noise(i * side) * 0.88 + (1 + sin(i * 0.46 + side)) * 0.6);
        rect(g, '#111838a3', 0, y, x + z, z * 1.4);
        rect(g, '#121230', 0, y, x, z * 1.3);
        rect(g, '#342957', x - 3, y, 3, z);
        if (i % 4 === 1) {
          rect(g, '#555794', 0, y, x, 2);
          weeds(g, x * 0.65, y, 1.8 * z, t, i > 33 ? '#6d4183' : '#184562', i > 2 ? '#62ffe3' : null);
        }
      }
      g.restore();
    }
  }
  function surface(g, sky, t, w, top, z) {
    if (top < -2 * z) return;
    g.save();
    g.translate(0, round(top));
    g.drawImage(sky, 0, 48, 640, 185, 0, -round(z * 8), w, round(z * 8));
    g.save();
    g.translate(round(w * 0.5), 0);
    g.scale(z / 11, z / 11);
    pier(g, 0, 0);
    g.restore();
    rect(g, '#ecffff', 0, 0, w, 1);
    for (let i = 0; i < 100; i++)
      rect(
        g,
        i % 5 ? '#c9fff978' : '#fff2b694',
        w * noise(i) + 6 * sin(i + t),
        noise(i + 21) * z * 1.8,
        3 + noise(i + 8) * 10,
        1,
      );
    g.restore();
  }
  function mesh(g, x, y, r, active) {
    const c = active ? '#ff8296' : '#f9a492';
    for (let i = -2; i <= 2; i++) {
      const d = (r * i) / 3,
        l = r - Math.abs(d);
      for (const side of [1, -1]) line(g, c, x + d - l, y + (d + l) * side, x + d + l, y + (d - l) * side);
    }
    for (const i of [-1, 1]) {
      line(g, c, x - r, y, x, y + r * i);
      line(g, c, x + r, y, x, y + r * i);
      rect(g, '#ff6d5d', x + i * r - 2, y - 2, 5, 5);
      rect(g, '#ffe8ad', x + i * r - 2, y - 1, 5, 2);
    }
  }
  function paint(g, r, cam, sky, scene, t) {
    const { width: w, height: h } = g.canvas,
      z = w / 40,
      top = round(-cam * z),
      sy = (y) => round(y * z + top);
    const p = r.p,
      px = round(p.x * z),
      py = sy(p.y),
      m = max(0.88, z / 9.5),
      s = r.shark;
    g.imageSmoothingEnabled = false;
    water(g, t, scene, top, sy(62));
    banks(g, w, h, top, z, t);
    surface(g, sky, t, w, top, z);
    for (const [start, end, speed] of r.currents) {
      if (sy(end) < 0 || sy(start) > h) continue;
      rect(g, '#46ccec21', 0, sy(start), w, (end - start) * z);
      const dir = Math.sign(speed);
      for (let i = 0; i < 28; i++) {
        const x = frac(noise(i) + (t * speed) / 32) * w,
          y = sy(start + noise(i + 71) * (end - start));
        rect(g, '#6cd9ff6b', x, y, z * 1.3, 1);
        if (i % 2) continue;
        const tip = x + (dir > 0 ? 1.3 * z : 0);
        for (const dy of [-3, 3]) line(g, '#83eaff99', tip, y, tip - dir * 3, y + dy);
      }
    }
    // Marks on the cliff give a sense of speed when the camera follows the diver.
    for (let i = 5; i <= 60; i += 5) {
      const y = sy(i);
      if (y < -5 || y > h + 5) continue;
      rect(g, '#96dbffb5', 0, y, 5, 1);
      if (i % 10 === 0) {
        g.fillStyle = '#badcff';
        g.font = 'bold 8px monospace';
        g.fillText(i, 6, y + 3);
      }
    }
    for (const n of r.nodes) {
      if (n.gone || sy(n.y) < -25 || sy(n.y) > h + 25) continue;
      const x = round(n.x * z),
        y = sy(n.y) + round(1.4 * sin(t * 2 + n.phase)),
        selected = r.target === n;
      const goal = Dive.items[n.key].kind === r.order.kind;
      glow(g, x, y, m * 18, goal ? '#ffdf6c' : '#9afcff', selected ? 0.91 : 0.46);
      stamp(g, n.key, x, y, m * 1.32, n.key === 'puffer' && cos(r.t + n.phase) < 0 ? -1 : 1);
      if (goal) point(g, x, y - round(13 * m) + sin(t * 4), 3, '#fff28b');
      if (selected)
        for (const dx of [-1, 1])
          for (const dy of [-1, 1]) {
            const a = round(13 * m + sin(t * 5));
            rect(g, '#ffffd5', x + dx * a, y + dy * a, -dx * 4, 1);
            rect(g, '#ffffd5', x + dx * a, y + dy * a, 1, -dy * 4);
          }
    }
    for (const b of r.decoys) {
      stamp(g, b.key, b.x * z, sy(b.y), m);
      bubbles(g, b.x * z, sy(b.y), t, 5, 17);
    }
    for (const net of r.nets)
      if (!net.gone && sy(net.y) > -z * 2 && sy(net.y) < h + z * 2)
        mesh(g, net.x * z, sy(net.y), z * 1.7, net === r.snag);
    for (const e of r.eels) {
      const x = e.x * z,
        y = sy(e.y);
      if (y < -z * 3 || y > h + z * 3) continue;
      if (!e.cool) {
        glow(g, x, y, z * 3, '#c793ff', 0.52);
        for (let i = 0; i < 32; i++) {
          const a = (i * PI) / 16 + t,
            rad = z * 2.25;
          rect(g, i % 4 ? '#d996fc' : '#fff7ad', x + rad * cos(a), y + rad * sin(a), 1, 1);
        }
        for (let i = 0; i < 2; i++) {
          const a = t * 3 + i * PI;
          line(
            g,
            '#fff782',
            x + cos(a) * z,
            y + sin(a) * z,
            x + cos(a + 0.2) * 2 * z,
            y + sin(a + 0.2) * 2 * z,
          );
        }
      }
      stamp(g, 'eel', x, y + sin(t * 3), m * 1.5);
    }
    if (sy(s.y) > -30 && sy(s.y) < h + 30) {
      const x = s.x * z,
        y = sy(s.y);
      if (s.mode === 'chase') {
        glow(g, x, y, z * 3, '#ff495b', 0.59);
        rect(g, '#ff755d', x - 1, y - 21, 3, 7);
        rect(g, '#ffdf92', x - 1, y - 12, 3, 2);
      }
      stamp(g, 'shark', x, y + sin(t * 4) * 1.4, m * 1.7, s.face);
    }
    const darkness = min(0.82, max(0, (p.y - 9) / 42));
    if (darkness) {
      const shade = g.createRadialGradient(px, py, z * 2, px, py, r.light * z * 1.45);
      shade.addColorStop(0, '#06042600');
      shade.addColorStop(0.65, '#09062242');
      shade.addColorStop(1, '#030217e8');
      g.globalAlpha = darkness;
      rect(g, shade, 0, 0, w, h);
      g.globalAlpha = 1;
    }
    if (r.boost) {
      stamp(g, 'balloon', px, py - 20 * m, m * 2);
      bubbles(g, px, py + 44, t * 3, 26, 36);
    }
    if (r.progress && r.target) {
      const tx = r.target.x * z,
        ty = sy(r.target.y),
        f = frac(t * 3);
      line(g, '#ffda79', px, py, tx, ty);
      point(g, tx + (px - tx) * f, ty + (py - ty) * f, 2, '#fffad5');
    }
    glow(g, px, py, z * 3.7, '#97f9ff', 0.32);
    bubbles(g, px - p.face * m * 9, py, t, 12, 4 * z);
    if (!r.immune || floor(t * 12) % 3) cat(g, px, py + sin(t * 3) * 0.9, m * 1.14, p.face, t);
    if (r.pickup && r.t - r.pickup.at < 0.52) {
      const a = r.pickup,
        f = (r.t - a.at) / 0.52,
        lift = sin(PI * f);
      const x = a.x * z * (1 - f) + (px - p.face * 8 * m) * f,
        y = sy(a.y) * (1 - f) + py * f - lift * 2.4 * z;
      glow(g, x, y, 12 * m, '#ffbe4e', 0.72 * lift);
      stamp(g, a.key, x, y, m * 1.32 * (1 - f ** 3));
    }
    if (r.progress) {
      const y = py - 21 * m;
      rect(g, '#170b34', px - 17, y, 34, 6);
      rect(g, '#64ffe5', px - 16, y + 1, r.progress * 32, 4);
    }
    if (r.until > r.t && r.t > 0) {
      const f = 1 - (r.until - r.t) / 1.65;
      if (f < 0.55)
        for (let i = 0; i < 10; i++) {
          const a = i * 0.628,
            d = z * (1.2 + 5 * f);
          point(
            g,
            px + d * cos(a),
            py + d * sin(a) - 12 * f,
            2,
            r.tone === 'hit' ? '#ff697d' : '#ffe475',
            1 - f * 1.8,
          );
        }
    }
  }
  return { paint, stamp, cover, dock };
})();
