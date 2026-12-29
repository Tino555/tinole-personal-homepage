'use strict';
(() => {
  const $ = (id) => document.getElementById(id);
  const page = document.querySelector('.interface');
  const dialog = $('panel');
  const read = (name, fallback) => {
    try {
      return Number(localStorage.getItem('tinole.' + name)) || fallback;
    } catch {
      return fallback;
    }
  };
  const write = (name, value) => {
    try {
      localStorage.setItem('tinole.' + name, String(value));
    } catch {
      /* private browsing */
    }
  };
  let visited = read('seen', 1) | 1,
    best = read('best', 0),
    mode = '',
    toastID;
  const pad = (n) => String(n).padStart(2, '0');
  // Each value is a 5-bit scanline of the clock face.
  const digits = [
    [14, 17, 17, 17, 17, 17, 14],
    [4, 12, 4, 4, 4, 4, 14],
    [14, 17, 1, 2, 4, 8, 31],
    [30, 1, 1, 14, 1, 1, 30],
    [2, 6, 10, 18, 31, 2, 2],
    [31, 16, 16, 30, 1, 1, 30],
    [14, 16, 16, 30, 17, 17, 14],
    [31, 1, 2, 4, 8, 8, 8],
    [14, 17, 17, 14, 17, 17, 14],
    [14, 17, 17, 15, 1, 1, 14],
  ];
  function tellTime() {
    const now = new Date();
    const time = [now.getHours(), now.getMinutes(), now.getSeconds()].map(pad).join(':');
    let x = 0,
      d = '';
    for (const digit of time) {
      if (digit === ':') {
        d += `M${x + 1} 2h1v1h-1zM${x + 1} 5h1v1h-1z`;
        x += 4;
        continue;
      }
      digits[digit].forEach((row, y) => {
        for (let i = 0; i < 5; i++) if (row & (16 >> i)) d += `M${x + i} ${y}h1v1h-1z`;
      });
      x += 6;
    }
    $('time').dateTime = time;
    $('time').setAttribute('aria-label', '当地时间 ' + time);
    $('time').innerHTML = `<svg aria-hidden="true" viewBox="0 0 43 7"><path d="${d}"/></svg>`;
  }
  tellTime();
  setInterval(tellTime, 1000);
  function toast(text) {
    const el = document.querySelector('.toast');
    el.textContent = text;
    el.hidden = false;
    clearTimeout(toastID);
    toastID = setTimeout(() => (el.hidden = true), 2600);
  }
  function feedback(text) {
    $('feedback').textContent = text;
    $('feedback').hidden = !text;
  }
  function icon(id, symbol, label) {
    $(id)
      .querySelector('use')
      .setAttribute('href', '#' + symbol);
    $(id).dataset.tip = label;
    $(id).setAttribute('aria-label', label);
  }
  function initTilt() {
    const button = $('tilt'),
      sensor = window.DeviceOrientationEvent;
    if (!isSecureContext || !sensor || !navigator.maxTouchPoints) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const coarse = matchMedia('(pointer: coarse)');
    const permission = typeof sensor.requestPermission === 'function';
    const preference = read('tilt', 0);
    let wanted = coarse.matches || preference > 0,
      permissionGranted = !permission,
      listening = false,
      origin = null,
      timeout,
      manual = false,
      settleUntil = 0;
    const rad = Math.PI / 180;
    // Map gravity, not compass heading, onto screen axes. Avoid Euler jumps at ±90°.
    function response(value) {
      const t = Math.min(1, Math.max(0, (Math.abs(value) - 0.012) / 0.215));
      return Math.sign(value) * t * (1.6 - 0.6 * t);
    }
    function reflect(active) {
      button.setAttribute('aria-pressed', String(active));
      icon('tilt', 'tilt-phone', active ? '关闭倾斜视差' : '开启倾斜视差');
    }
    function motion({ beta, gamma }) {
      if (!Number.isFinite(beta) || !Number.isFinite(gamma) || performance.now() < settleUntil) return;
      const b = beta * rad,
        g = gamma * rad;
      const a = (screen.orientation?.angle ?? window.orientation ?? 0) * rad;
      const right = Math.cos(b) * Math.sin(g),
        up = Math.sin(b);
      const x = right * Math.cos(a) + up * Math.sin(a),
        y = up * Math.cos(a) - right * Math.sin(a),
        z = Math.cos(b) * Math.cos(g);
      if (!origin || origin.a !== a) {
        origin = { x, y, z, a };
        clearTimeout(timeout);
        reflect(true);
        if (manual) {
          write('tilt', 1);
          toast('轻轻倾斜手机，看看湖畔');
          manual = false;
        }
      }
      world.tilt(response(x - origin.x), response(y * origin.z - z * origin.y));
    }
    function syncTilt() {
      button.hidden = reduced.matches || coarse.matches;
      const run = wanted && !reduced.matches && !document.hidden && !page.hidden && !dialog.open && (!permission || permissionGranted);
      if (run === listening) return;
      listening = run;
      origin = null;
      clearTimeout(timeout);
      if (!run) {
        window.removeEventListener('deviceorientation', motion);
        world.tilt(null);
        reflect(false);
        return;
      }
      window.addEventListener('deviceorientation', motion);
      if (!permission || permissionGranted) {
        timeout = setTimeout(() => {
          wanted = false;
          syncTilt();
          if (manual) toast('未检测到倾斜，请检查运动权限后重试');
          manual = false;
        }, 3000);
      }
    }
    function rotate() {
      if (!listening) return;
      origin = null;
      settleUntil = performance.now() + 240;
      if (button.getAttribute('aria-pressed') === 'true') world.tilt(0, 0);
    }
    async function requestMotionPermission() {
      if (!permission || permissionGranted || !coarse.matches) return;
      try {
        permissionGranted = (await sensor.requestPermission()) === 'granted';
        if (permissionGranted) syncTilt();
      } catch {
        permissionGranted = false;
      }
    }
    if (permission && !preference && !coarse.matches) {
      button.classList.add('guide');
      button.onanimationend = () => button.classList.remove('guide');
    }
    document.addEventListener('pointerdown', requestMotionPermission, { passive: true });
    button.onclick = async () => {
      button.classList.remove('guide');
      if (button.getAttribute('aria-pressed') === 'true') {
        wanted = false;
        write('tilt', -1);
        syncTilt();
        return;
      }
      button.disabled = true;
      wanted = false;
      syncTilt();
      try {
        if (permission && (await sensor.requestPermission()) !== 'granted') {
          toast('允许访问运动与方向后，即可开启视差');
          return;
        }
        wanted = manual = true;
        syncTilt();
      } catch {
        toast('无法开启视差，请检查运动权限');
      } finally {
        button.disabled = false;
      }
    };
    const changes = new MutationObserver(syncTilt);
    changes.observe(page, { attributes: true, attributeFilter: ['hidden'] });
    changes.observe(dialog, { attributes: true, attributeFilter: ['open'] });
    reduced.addEventListener('change', syncTilt);
    document.addEventListener('visibilitychange', syncTilt);
    if (screen.orientation?.addEventListener) screen.orientation.addEventListener('change', rotate);
    else window.addEventListener('orientationchange', rotate);
    syncTilt();
  }
  function show(id, title, focus = 'close') {
    if (id === 'menu') {
      const g = $('mascot').getContext('2d');
      g.clearRect(0, 0, g.canvas.width, g.canvas.height);
      g.imageSmoothingEnabled = false;
      world.cat(g, 36, 76, 1, world.time, true);
    }
    mode = id;
    feedback('');
    $('heading').textContent = title;
    for (const item of document.querySelectorAll('#panel .content')) item.hidden = item.id !== id;
    dialog.showModal();
    dialog.scrollTop = 0;
    $(focus).focus({ preventScroll: true });
  }
  function close() {
    dialog.close();
    if (mode === 'menu') {
      const playing = page.hidden;
      game.leave();
      page.hidden = false;
      if (playing) trek.reveal(page, -1);
      $('play').focus({ preventScroll: true });
    }
    mode = '';
  }
  $('close').onclick = close;
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    close();
  });
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (
      event.clientX < r.left ||
      event.clientX > r.right ||
      event.clientY < r.top ||
      event.clientY > r.bottom
    )
      close();
  });
  trek.markVisited = (i) => {
    visited |= read('seen', 1) | (1 << i);
    write('seen', visited);
  };
  function switchScene(direction) {
    const n = trek.unlocked() ? world.names.length : 3;
    const next = (world.index + direction + n) % n;
    trek.sky(next);
    sound.chime([69, 76]);
  }
  $('next').onclick = () => switchScene(1);
  $('prev').onclick = () => switchScene(-1);
  $('sound').onclick = async () => {
    try {
      $('sound').disabled = true;
      const on = await sound.toggle();
      icon('sound', on ? 'audio' : 'mute', on ? '关闭音乐' : '开启音乐');
      $('sound').setAttribute('aria-pressed', String(on));
    } catch (err) {
      console.warn('Audio unavailable', err);
      toast('音乐暂时无法播放，请稍后再试。');
    } finally {
      $('sound').disabled = false;
    }
  };
  const hasFullscreen = !!document.fullscreenEnabled;
  function reflectFullscreen() {
    const active = document.fullscreenElement;
    icon('full', active ? 'shrink' : 'expand', active ? '退出全屏' : '全屏');
  }
  document.addEventListener('fullscreenchange', reflectFullscreen);
  if (!hasFullscreen) icon('full', 'expand', '看风景');
  $('full').onclick = async () => {
    if (!hasFullscreen) {
      const immersive = page.classList.toggle('immersive');
      icon('full', immersive ? 'shrink' : 'expand', immersive ? '返回主页' : '看风景');
      return;
    }
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch (err) {
      console.warn('Fullscreen unavailable', err);
      toast('当前窗口无法全屏。');
    }
  };

  const recordTabs = [...document.querySelectorAll('.recordTabs button')];
  function chooseRecord(tab) {
    const previous = recordTabs.findIndex((item) => item.getAttribute('aria-selected') === 'true');
    for (const item of recordTabs) {
      const chosen = item === tab;
      item.setAttribute('aria-selected', String(chosen));
      item.tabIndex = chosen ? 0 : -1;
      $(item.getAttribute('aria-controls')).hidden = !chosen;
    }
    const direction = Math.sign(recordTabs.indexOf(tab) - previous);
    if (dialog.open && direction) trek.reveal($(tab.getAttribute('aria-controls')), direction);
  }
  recordTabs.forEach((tab, i) => {
    tab.onclick = () => chooseRecord(tab);
    tab.onkeydown = (e) => {
      const n = recordTabs.length;
      const next = { ArrowLeft: (i + n - 1) % n, ArrowRight: (i + 1) % n, Home: 0, End: n - 1 }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      chooseRecord(recordTabs[next]);
      recordTabs[next].focus();
    };
  });
  function openRecord(name) {
    close();
    if (name === 'classic') $('classic').click();
    else trek.go(name);
  }
  $('profileJournal').onclick = () => openRecord('journal');
  $('profileTank').onclick = () => openRecord('tank');
  for (const b of document.querySelectorAll('#gameStats button'))
    b.onclick = () => openRecord(b.dataset.game);
  function meter(id, value, total) {
    const label = $(id);
    label.textContent = `${value} / ${total}`;
    const strip = label.nextElementSibling;
    strip.replaceChildren();
    for (let i = 0; i < total; i++) {
      const block = document.createElement('span');
      block.classList.toggle('filled', i < value);
      strip.append(block);
    }
  }
  function renderGameCards(pictures) {
    const container = $('gameStats');
    container.replaceChildren();
    for (const game of trek.getGames()) {
      const card = document.createElement('button');
      card.type = 'button';
      card.dataset.game = game.id;
      card.onclick = () => openRecord(game.route);
      const canvas = document.createElement('canvas');
      canvas.width = 202;
      canvas.height = 122;
      canvas.setAttribute('aria-hidden', 'true');
      const info = document.createElement('span');
      info.append(document.createTextNode(game.title));
      if (game.id === 'echoes') {
        const stars = document.createElement('i');
        stars.id = 'levelStars';
        stars.setAttribute('role', 'img');
        info.append(stars);
      }
      for (const stat of trek.gameStats(game.id)) {
        const small = document.createElement('small');
        if (typeof stat === 'string') small.textContent = stat;
        else if (stat && typeof stat === 'object') {
          small.textContent = stat.text ?? [stat.label, stat.value].filter((value) => value != null && value !== '').join(' ');
        }
        if (small.textContent) info.append(small);
      }
      card.append(canvas, info);
      container.append(card);
      trek.drawCover(canvas, game.id, pictures);
    }
  }
  function profileStats() {
    const { data, species } = trek;
    const { shards, marks, secrets } = trek.getProgress();
    const places = trek.unlocked() ? world.names : world.names.slice(0, 3);
    const seen = (i) => Boolean(visited & (1 << i));
    meter('visited', places.filter((_, i) => seen(i)).length, places.length);
    meter('profileShards', ...shards);
    meter('profileBadges', ...marks);
    const pictures = world.names.map((_, i) => world.snapshot(i));
    const backdrop = $('profileSky').getContext('2d');
    backdrop.imageSmoothingEnabled = false;
    backdrop.drawImage(pictures[world.index], 0, 43, 640, 112, 0, 0, 640, 112);
    renderGameCards(pictures);
    const levels = [...document.querySelectorAll('#tabs button')].map((_, i) => data.echo.includes(i));
    const stars = $('levelStars');
    stars.replaceChildren();
    const summary = levels
      .map((passed, i) => {
        const mark = document.createElement('i');
        mark.classList.toggle('passed', passed);
        stars.append(mark);
        return `第 ${i + 1} 关${passed ? '已通过' : '未通过'}`;
      })
      .join('，');
    stars.setAttribute('aria-label', summary);
    stars.title = summary;
    const fish = species.map((_, i) => data.catch[i] || 0);
    $('viewStrip').replaceChildren();
    world.names.forEach((name, i) => {
      const tile = document.createElement('button'),
        caption = document.createElement('span');
      const locked = i >= places.length;
      tile.disabled = locked;
      tile.classList.toggle('locked', locked);
      if (!locked) {
        tile.title = `前往${name}`;
        tile.onclick = () => {
          close();
          switchScene(i - world.index);
        };
        tile.append(pictures[i]);
        pictures[i].setAttribute('aria-hidden', 'true');
      }
      caption.textContent = locked ? '未解锁' : name;
      const state = document.createElement('small');
      state.textContent = locked ? '集齐星图' : seen(i) ? '已到访' : '未到访';
      tile.classList.toggle('visited', !locked && seen(i));
      tile.append(caption, state);
      $('viewStrip').append(tile);
    });
    $('secretsTotal').textContent = `${secrets.filter((s) => s.earned).length} / ${secrets.length}`;
    $('postcardState').textContent = trek.has('photo') ? '已保存过明信片' : '尚未保存明信片';
    $('secretList').replaceChildren();
    for (const { title, earned } of secrets) {
      const el = document.createElement('span');
      el.textContent = title;
      el.classList.toggle('earned', earned);
      el.setAttribute('aria-label', `${title}，${earned ? '已发现' : '未发现'}`);
      $('secretList').append(el);
    }
    $('fishingTotal').textContent = `累计钓获 ${fish.reduce((sum, n) => sum + n, 0)} 条`;
    $('catchTypes').replaceChildren();
    ['常见', '特别', '稀有'].forEach((name, k) => {
      const group = fish.filter((_, i) => i % 3 === k),
        n = group.reduce((sum, v) => sum + v, 0);
      const item = document.createElement('div');
      const icon = document.createElement('canvas');
      icon.width = 44;
      icon.height = 32;
      icon.setAttribute('aria-hidden', 'true');
      const caught = fish.findIndex((amount, i) => amount > 0 && i % 3 === k);
      trek.drawFish(icon.getContext('2d'), caught < 0 ? k : caught, 22, 16, 2, true);
      const label = document.createElement('span');
      label.textContent = `${name} ${n} 条`;
      const progress = document.createElement('small');
      progress.textContent = `${group.filter(Boolean).length} / ${group.length} 种`;
      item.append(icon, label, progress);
      $('catchTypes').append(item);
    });
    $('profileGear').textContent = `鱼竿 ${data.gear + 1} 级`;
    $('profileScales').textContent = `鱼鳞 ${data.coins} 枚`;
    $('profileBuddy').textContent =
      data.buddy !== null ? `湖畔伙伴 · ${species[data.buddy][0]}` : '未选湖畔伙伴';
    chooseRecord(recordTabs[0]);
  }
  document.addEventListener('trek:catalog-changed', () => {
    if (!$('profile').hidden) profileStats();
  });
  $('about').onclick = async () => {
    await world.ready;
    const g = $('portrait').getContext('2d');
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, 56, 56);
    world.point(g, 6, 13, 2, '#ffef9c');
    world.point(g, 49, 5, 1, '#fff9ba');
    world.cat(g, 28, 71, 1, 0, true);
    visited = read('seen', 1) | visited;
    profileStats();
    show('profile', '关于我');
  };
  $('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText('https://tinole.site/');
      feedback('主页地址已复制');
    } catch {
      feedback('长按或选中地址复制 https://tinole.site/');
    }
  };

  let picture;
  function postcard() {
    const g = $('card').getContext('2d');
    g.imageSmoothingEnabled = false;
    const now = new Date();
    const date = [now.getFullYear(), pad(now.getMonth() + 1), pad(now.getDate())].join('.');
    g.fillStyle = '#fff9e9';
    g.fillRect(0, 0, 1600, 1120);
    g.drawImage(picture, 40, 40, 1520, 855);
    const caption = $('caption').value;
    $('count').textContent = caption.length + '/28';
    g.fillStyle = '#282042';
    g.font = '600 44px "PingFang SC", sans-serif';
    g.fillText(caption.trim() || $('caption').placeholder, 60, 990, 1260);
    g.fillStyle = '#766680';
    g.font = '500 29px "PingFang SC", sans-serif';
    g.fillText(`${world.names[world.index]}    /    ${date}`, 61, 1063);
    g.textAlign = 'right';
    g.font = 'bold 34px monospace';
    g.fillStyle = '#4d426f';
    g.fillText('tinole.site', 1540, 1062);
    g.textAlign = 'left';
    trek.stamp(g);
    const signature = $('signatureInk');
    if (signature.complete && signature.naturalWidth) g.drawImage(signature, 1300, 925, 240, 84);
  }
  $('photo').onclick = async () => {
    await Promise.all([
      world.ready,
      $('signatureInk')
        .decode()
        .catch(() => {}),
    ]);
    picture = world.snapshot();
    trek.stamps(postcard);
    postcard();
    show('postcard', '制作明信片');
    sound.chime([81, 88]);
  };
  $('caption').addEventListener('input', () => {
    postcard();
    feedback('');
  });
  $('download').onclick = () => {
    try {
      $('card').toBlob((blob) => {
        if (!blob) {
          feedback('保存未完成，请再试一次。');
          return;
        }
        const url = URL.createObjectURL(blob),
          link = document.createElement('a');
        link.href = url;
        link.download = `tinole-${world.names[world.index]}.png`;
        link.click();
        trek.earn('photo');
        setTimeout(() => URL.revokeObjectURL(url), 30000);
        feedback('明信片已生成，请查看下载记录。');
      }, 'image/png');
    } catch (err) {
      console.warn('Export blocked', err);
      feedback('请从本地预览页打开，再保存明信片。');
    }
  };

  function updateClassicRecord() {
    $('classicProgress').textContent = `最高 ${best} 分`;
    $('record').textContent = best;
  }
  updateClassicRecord();
  let resume = false;
  const game = catchStars((ended, total) => {
    resume = !ended;
    if (ended) {
      trek.earn('classic');
      const high = total > best;
      if (high) {
        best = total;
        write('best', best);
      }
      $('gameTitle').textContent = `本局得分 ${total}`;
      $('intro').textContent = high ? '刷新纪录！今晚的星光都被你收下了。' : '小猫把星星都装进了口袋。';
      $('start').textContent = '再玩一次';
      sound.chime([72, 76, 79, 84]);
    } else {
      $('gameTitle').textContent = '已暂停';
      $('intro').textContent = `得分 ${total}　剩余 ${$('remaining').textContent} 秒`;
      $('start').textContent = '继续游戏';
    }
    updateClassicRecord();
    show('menu', '接星星', 'start');
  });
  $('meteor').onclick = $('classic').onclick = async () => {
    await world.ready;
    resume = false;
    $('gameTitle').textContent = '和小猫一起接星星';
    $('intro').textContent =
      '左右移动小猫，在 30 秒内接住星星。\n金色 1 分，粉色 3 分。\n' +
      (matchMedia('(pointer:coarse)').matches ? '按住屏幕左右滑动。' : '移动鼠标或按 ← → 控制方向。');
    $('start').textContent = '开始游戏';
    $('record').textContent = best;
    sound.chime([72, 76, 79]);
    trek.go('home', () => show('menu', '接星星', 'start'));
  };
  $('start').onclick = () => {
    dialog.close();
    page.hidden = true;
    game.start(resume);
    if (!resume) trek.reveal($('game'));
    sound.chime([76, 79, 84]);
  };
  $('leave').onclick = close;
  document.addEventListener('keydown', (event) => {
    if (
      document.documentElement.hasAttribute('data-boot') ||
      event.defaultPrevented ||
      dialog.open ||
      game.running ||
      trek.active ||
      event.repeat ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey
    )
      return;
    if (event.key === 'ArrowLeft') switchScene(-1);
    if (event.key === 'ArrowRight') switchScene(1);
    if (event.key.toLowerCase() === 'm') $('sound').click();
    if (event.key.toLowerCase() === 'f' || (event.key === 'Escape' && page.classList.contains('immersive')))
      $('full').click();
  });
  trek.init();
  // These one-shot animations are attached only to the first arrival. Using
  // translate leaves the title's interactive spring transforms independent.
  function revealLake() {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    if (reduced.matches || !page.animate) return;
    const playing = [];
    function reveal(selector, start, stagger = 0, lift = 12, bounce = false) {
      page.querySelectorAll(selector).forEach((el, i) => {
        const frames = [
          { opacity: 0, translate: `0 ${lift}px`, visibility: 'hidden' },
          { opacity: 1, translate: '0 0', visibility: 'visible' },
        ];
        if (bounce) frames.splice(1, 0, { offset: .68, opacity: 1, translate: '0 -4px', visibility: 'visible' });
        const animation = el.animate(frames, {
          duration: bounce ? 410 : 340, delay: start + stagger * i,
          easing: bounce ? 'cubic-bezier(.24,.5,.39,1)' : 'cubic-bezier(.18,.75,.3,1)', fill: 'backwards',
        });
        playing.push(animation);
      });
    }
    reveal('#constellation', 300, 0, 9);
    reveal('#letters button', 410, 88, 24, true);
    reveal('h1 .glint', 830, 80, 8);
    reveal('main p', 805);
    reveal('.actions button', 950, 110, 15, true);
    reveal('.brand', 460, 0, -14);
    reveal('header nav button:not([hidden])', 570, 70, -12);
    reveal('footer > *', 1110, 95, 13);
    const finish = () => playing.forEach((animation) => animation.finish());
    reduced.addEventListener('change', finish);
    Promise.allSettled(playing.map((a) => a.finished)).then(() => reduced.removeEventListener('change', finish));
  }
  async function arrive() {
    const root = document.documentElement;
    try {
      // The logo and sliced title are separate from the scenery canvases.
      const artwork = Array.from(page.querySelectorAll('img'), (img) => img.decode());
      await Promise.all([world.ready, ...artwork]);
      initTilt();
      world.refresh({ arriving: true });
      delete root.dataset.boot;
      revealLake();
      requestAnimationFrame(world.warmup);
    } catch (err) {
      console.error('Scene loading failed', err);
      root.dataset.boot = 'failed';
      $('arrival').querySelector('span').textContent = '湖畔暂时无法打开';
    }
  }
  arrive();
})();
