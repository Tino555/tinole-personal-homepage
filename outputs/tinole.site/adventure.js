'use strict';
const trek = (() => {
  const $ = (id) => document.getElementById(id),
    home = document.querySelector('.interface');
  const key = 'tinole.journey.v1';
  let stored = {};
  try {
    stored = JSON.parse(localStorage.getItem(key)) || {};
  } catch {
    /* 浏览器禁用存储时，本次游戏仍可继续。 */
  }
  const data = {
    echo: [],
    badges: [],
    catch: {},
    gameStats: {},
    gear: 0,
    coins: 0,
    record: 0,
    buddy: null,
    ...stored,
  };
  data.badges ||= [];
  data.catch ||= {};
  data.gameStats ||= {};
  // Keep earned progress when moving the former secret into the game list.
  if (data.badges.includes('maze')) {
    data.legacyEncounter = true;
    data.badges = data.badges.filter((id) => id !== 'maze');
  }
  const titles = {
    atlas: '冒险地图',
    echoes: '回声猫',
    orbit: '星空弹射',
    fishing: '深夜钓鱼',
    tank: '水族馆',
    journal: '冒险手册',
    dungeon: '月下遗迹',
    dive: '星湖打捞',
  };
  const badges = {};
  function registerAchievement(id, config = {}) {
    if (!id) return;
    badges[id] = [config.title || id, config.detail || '', config.category || 'game'];
    document.dispatchEvent(new CustomEvent('trek:catalog-changed'));
  }
  [
    ['echo', '时光旅伴', '解开任意一关回声谜题', 'game'],
    ['trio', '极光三重奏', '完成全部回声谜题', 'game'],
    ['orbit', '初次远航', '清空第一片星域', 'game'],
    ['boss', '星兽克星', '击败最后的星兽', 'game'],
    ['fish', '初次上钩', '钓到第一条鱼', 'game'],
    ['rare', '湖底寻宝', '钓到稀有生物', 'game'],
    ['all', '湖泊学者', '集齐所有湖底生物', 'game'],
    ['leap', '飞跃湖面', '连续快速摸猫五次', 'secret'],
    ['eclipse', '月影', '拖动主页上的月亮', 'secret'],
    ['fall', '落水的文字', '轻点主页标题中的任意一个字', 'secret'],
    ['visitor', '夜访者', '轻点从画面边缘探头的小狐狸', 'secret'],
    ['classic', '追星者', '玩完一局接星星', 'game'],
    ['salvage', '潜水达人', '完成一次湖底打捞委托', 'game'],
    ['photo', '湖畔来信', '保存一张明信片', 'game'],
  ].forEach(([id, title, detail, category]) => registerAchievement(id, { title, detail, category }));
  const games = new Map();
  function registerGame(id, config = {}) {
    if (!id) return;
    games.set(id, {
      id,
      title: config.title || id,
      route: config.route || id,
      stats: config.stats || (() => []),
      cover: config.cover,
    });
    document.dispatchEvent(new CustomEvent('trek:catalog-changed'));
  }
  function gameStats(id) {
    const game = games.get(id);
    if (!game) return [];
    try {
      const result = typeof game.stats === 'function' ? game.stats({ data, trek: api }) : game.stats;
      return Array.isArray(result) ? result : result == null ? [] : [result];
    } catch {
      return [];
    }
  }
  registerGame('echoes', { title: '回声猫', stats: () => [`通关 ${data.echo.length} / 3 关`] });
  registerGame('orbit', { title: '星空弹射', stats: () => [`最高 ${data.record} 分`] });
  registerGame('fishing', {
    title: '深夜钓鱼',
    stats: () => [`收集 ${Object.keys(data.catch).length} / ${api.species?.length || 0} 种`],
  });
  registerGame('classic', {
    title: '接星星',
    stats: () => {
      let best = 0;
      try {
        best = Number(localStorage.getItem('tinole.best')) || 0;
      } catch {}
      return [`最高 ${best} 分`];
    },
  });
  registerGame('dungeon', { title: '月下遗迹', stats: () => [`通关 ${api.mazeProgress?.() || '0 / 0'}`] });
  registerGame('dive', { title: '星湖打捞', stats: () => [`最深 ${data.dive?.deepest || 0} 米`] });
  const shards = [
    ['回声', 'echo'],
    ['星火', 'orbit'],
    ['涟漪', 'fish'],
    ['奇遇', 'leap', 'eclipse', 'fall', 'visitor'],
  ];
  const has = (name) => data.badges.includes(name),
    found = ([kind, ...names]) => names.some(has) || (kind === '奇遇' && !!data.legacyEncounter),
    count = () => shards.filter(found).length,
    unlocked = () => count() === 4;
  // Start the saved landscape before the remaining game scripts finish loading.
  world.start(unlocked() ? 3 : 0);
  let active = '',
    scene = 0,
    toastId,
    stampChoice = '',
    pending = '',
    loaded = false;
  const views = {},
    covers = {},
    api = {
      data,
      save,
      earn,
      go,
      reveal,
      init,
      unlocked,
      stamp,
      stamps,
      notify,
      has,
      $,
      covers,
      drawCover,
      getProgress() {
        const secrets = Object.entries(badges)
          .filter(([, [, , category]]) => category === 'secret')
          .map(([id, [title]]) => ({ id, title, earned: has(id) }));
        const achievements = Object.entries(badges).map(([id, [title, detail, category]]) => ({
          id,
          title,
          detail,
          category,
          earned: has(id),
        }));
        return {
          shards: [count(), shards.length],
          marks: [achievements.filter((item) => item.earned).length, achievements.length],
          secrets,
          achievements,
        };
      },
      registerAchievement,
      registerGame,
      getGames() {
        return [...games.values()].map((game) => ({ ...game }));
      },
      gameStats,
      pixel,
      get active() {
        return active;
      },
      register(name, make) {
        views[name] = make();
      },
      sky: setScene,
      // A temporary fishing spot never replaces the selected landscape.
      levelScene: (level) => (scene === 3 ? scene : level),
    };
  function pixel(g, rows, colors, x, y, size = 1) {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        const color = colors[row[i]];
        if (color) {
          g.fillStyle = color;
          g.fillRect(Math.round(x + i * size), Math.round(y + j * size), Math.ceil(size), Math.ceil(size));
        }
      }
    });
  }
  function notify(msg) {
    const el = document.querySelector('.toast');
    clearTimeout(toastId);
    el.hidden = false;
    el.textContent = msg;
    toastId = setTimeout(() => (el.hidden = true), 2650);
  }
  function save() {
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch {
      if (!api.warned) {
        api.warned = true;
        notify('浏览器未允许保存，进度仅在本次打开时保留。');
      }
    }
  }
  function syncConstellation() {
    const button = $('constellation');
    button.setAttribute('aria-label', `让星座闪烁，星图碎片 ${count()} / ${shards.length}`);
    button.classList.toggle('complete', unlocked());
    button.querySelectorAll('svg > use').forEach((star, i) => star.classList.toggle('lit', found(shards[i])));
  }
  function earn(id) {
    if (!badges[id]) registerAchievement(id, { title: id, detail: '完成一项挑战' });
    if (has(id)) return;
    const before = count();
    data.badges.push(id);
    if (before !== count()) syncConstellation();
    if (before < 4 && unlocked()) setScene(3);
    save();
    if (
      $('panel').open ||
      (before === count() &&
        !document.querySelector('.toast').hidden &&
        document.querySelector('.toast').textContent.includes('流灯幻境'))
    )
      return;
    notify(
      before !== count()
        ? unlocked()
          ? '星图已集齐，流灯幻境已成为默认风景'
          : `获得「${shards.find((s) => s.includes(id))[0]}」碎片　${count()} / 4`
        : `获得印记 · ${badges[id][0]}`,
    );
  }
  function setScene(i, instant = false) {
    if (i === 3 && !unlocked()) return;
    scene = i;
    api.markVisited?.(i);
    restore(instant);
  }
  function restore(instant = false) {
    if (world.index !== scene) {
      world.change(scene, instant);
      sound.scene(scene);
    }
    $('location').textContent = world.names[scene];
  }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let crossing, pendingView;
  // A key may arrive before the browser captures the outgoing view.
  window.addEventListener('keydown', () => pendingView?.(), true);
  function reveal(el, direction = 1) {
    if (reduce.matches || !el.animate) return;
    for (const animation of el.getAnimations()) {
      if (animation.id === 'reveal') animation.cancel();
    }
    el.animate(
      [
        { opacity: 0, translate: `${direction * 18}px 0` },
        { opacity: 1, translate: '0 0' },
      ],
      { id: 'reveal', duration: 280, easing: 'cubic-bezier(.2,.75,.24,1)' },
    );
  }
  function go(name, after) {
    if (!loaded) {
      pending = name;
      return;
    }
    pendingView?.();
    if (name === (active || 'home')) return after?.();
    const back =
      name === 'home' || (name === 'atlas' && !!active) || (active === 'tank' && name === 'fishing');
    const update = (pendingView = () => {
      if (pendingView !== update) return;
      pendingView = null;
      showView(name);
      after?.();
    });
    crossing?.skipTransition();
    if (!document.startViewTransition || reduce.matches || document.hidden) {
      update();
      reveal(active ? $('journey') : home, back ? -1 : 1);
      return;
    }
    document.documentElement.dataset.travel = back ? 'back' : 'forward';
    const current = (crossing = document.startViewTransition(update));
    current.ready.catch(() => {}); // A second navigation can skip the first capture.
    current.finished.finally(() => {
      if (crossing !== current) return;
      crossing = null;
      delete document.documentElement.dataset.travel;
    });
  }
  function updateBackLabel() {
    $('backLabel').textContent = active === 'atlas' ? '主页' : views[active]?.backLabel?.() || '地图';
  }
  function back() {
    if (!active) return;
    if (views[active]?.back?.()) {
      updateBackLabel();
      return;
    }
    go(active === 'atlas' ? 'home' : 'atlas');
  }
  function showView(name) {
    api.lastPage = active;
    views[active]?.leave?.(name);
    api.stopSecrets?.();
    clearTimeout(toastId);
    document.querySelector('.toast').hidden = true;
    active = name === 'home' ? '' : name;
    home.hidden = !!active;
    $('journey').hidden = !active;
    $('journey').dataset.page = active;
    for (const el of document.querySelectorAll('#journey .view')) el.hidden = el.id !== active;
    $('toMap').hidden = active === 'atlas';
    $('areaTitle').textContent = titles[active] || '';
    updateBackLabel();
    if (active !== 'echoes') restore();
    world.setGame(!!active && active !== 'fishing');
    if (active) {
      $(active).scrollTop = 0;
      views[active]?.enter?.();
      $('backHome').focus({ preventScroll: true });
    } else {
      $('play').focus({ preventScroll: true });
      world.refresh();
    }
    sound.chime(active ? [72, 79] : [76, 72]);
  }
  function drawJournalIcon() {
    const g = $('bookIcon').getContext('2d');
    pixel(
      g,
      [
        '..pppppppppp..',
        '..pwwwwwwwwa..',
        '.pppppppppppa.',
        '.pcbbbbbbbgpa.',
        '.pcbbbybbbgpa.',
        '.pcbbbybbbgpa.',
        '.pcbywwwybgpa.',
        '.pcbbbybbbgpa.',
        '.pcbbbybbbgpa.',
        '.pcbbbbbbbgpa.',
        '.pppppppppppa.',
        '........rr....',
      ],
      {
        p: '#ffc361',
        w: '#fffce2',
        a: '#8b4e6e',
        c: '#7763b8',
        b: '#423077',
        g: '#5d4b96',
        y: '#ffdb78',
        r: '#fa6a91',
      },
      1,
      0,
      2,
    );
  }
  function starCover(g) {
    g.fillStyle = '#200e3944';
    g.fillRect(0, 0, 202, 122);
    world.glow(g, 96, 99, 57, '#ffb473', 0.44);
    world.cat(g, 91, 119, 1.03, 0, true);
    for (const [x, y, ink, size] of [
      [40, 76, '#ff89ca', 2],
      [146, 61, '#ffda54', 2],
      [85, 33, '#ffde6e', 2.5],
      [124, 14, '#ff99d8', 1],
      [176, 96, '#ff96d7', 1],
      [22, 37, '#ffd05d', 1],
    ]) {
      world.glow(g, x, y, 15 * size, ink, 0.79);
      for (let j = 1; j < 5; j++)
        world.point(g, x + Math.sin(j * 4) * 3, y - (j + 2) * 3 * size, 1, ink, 1 - j / 5);
      pixel(
        g,
        [
          '....a....',
          '....a....',
          '...aba...',
          '..abbba..',
          'aabbcbbaa',
          '..abbba..',
          '...aba...',
          '....a....',
          '....a....',
        ],
        { a: ink, b: '#fff6aa', c: '#ffffff' },
        x - 4 * size,
        y - 4 * size,
        size,
      );
    }
  }
  function drawCover(canvas, game, pictures) {
    const g = canvas.getContext('2d');
    g.imageSmoothingEnabled = false;
    if (game === 'dive') return covers.dive(g);
    const sceneId = api.levelScene({ echoes: 0, orbit: 2, fishing: 1, classic: 3, dungeon: 2 }[game]);
    const pic = pictures?.[sceneId] ?? world.snapshot(sceneId);
    pic.addEventListener('load', () => drawCover(canvas, game, pictures), { once: true });
    g.drawImage(pic, 63, 0, 399, 241, 0, 0, 202, 122);
    if (game === 'echoes') {
      g.fillStyle = '#15113e48';
      g.fillRect(0, 0, 202, 122);
      for (let j = 0; j < 3; j++) {
        const x = 39 + j * 57,
          y = 105 - j * 13,
          c = ['#7bf6ff', '#ffa7dc', '#ffdf7d'][j];
        world.glow(g, x, y - 14, 36, c, 0.42);
        g.fillStyle = '#281951';
        g.fillRect(x - 21, y, 42, 7);
        g.fillStyle = c;
        g.fillRect(x - 20, y, 40, 3);
        g.save();
        if (j < 2) {
          g.globalAlpha = 0.8;
          g.filter = `brightness(2.4) hue-rotate(${j ? 280 : 155}deg)`;
        }
        world.cat(g, x - 2, y, 0.64, 0, true);
        g.restore();
      }
      world.point(g, 151, 23, 5, '#ffee83');
    } else if (game === 'classic') starCover(g);
    else if (games.get(game)?.cover) games.get(game).cover(g, { canvas, game, pictures, world, trek: api });
    else covers[game]?.(g);
  }
  views.atlas = {
    enter() {
      drawJournalIcon();
      for (const btn of document.querySelectorAll('.routes button')) {
        drawCover(btn.querySelector('canvas'), btn.dataset.route || btn.id);
      }
      $('echoProgress').textContent = `${data.echo.length} / 3 关`;
      $('orbitProgress').textContent = '最高 ' + data.record + ' 分';
      $('fishProgress').textContent = `${Object.keys(data.catch).length} / ${api.species.length} 种`;
      $('mazeProgress').textContent = api.mazeProgress();
      $('diveProgress').textContent = `委托 ${data.dive.completed} 次`;
      $('shardCount').textContent = count() + ' / 4';
      $('caughtCount').textContent = `${Object.keys(data.catch).length} / ${api.species.length}`;
    },
  };
  function journal() {
    $('pieceCount').textContent = count() + ' / 4';
    $('pieces').replaceChildren();
    shards.forEach((s, i) => {
      const el = document.createElement('button');
      el.className = found(s) ? 'lit' : '';
      el.innerHTML = `<i></i>${s[0]}`;
      el.onclick = () => go(['echoes', 'orbit', 'fishing', 'home'][i]);
      $('pieces').append(el);
    });
    $('unlock').textContent = unlocked()
      ? '流灯幻境已解锁，冒险时也能看到满天流灯。'
      : '通过一关回声猫、清空第一片星域、钓到一条鱼，再发现一个主页彩蛋，即可解锁流灯幻境。';
    const progress = api.getProgress();
    $('badgeCount').textContent = progress.marks[0] + ' / ' + progress.marks[1];
    $('badges').replaceChildren();
    for (const { id, title, detail, earned } of progress.achievements) {
      let el = document.createElement('div');
      el.className = earned ? 'lit' : '';
      el.innerHTML = `<b>${title}</b><small>${detail}</small>`;
      $('badges').append(el);
    }
  }
  views.journal = { enter: journal };
  function stamps(redraw) {
    const bar = $('stamps');
    bar.replaceChildren();
    bar.hidden = !count();
    const opts = [
      ['', '不盖章'],
      ...shards.filter(found).map(([name]) => [name, name]),
      ...(unlocked() ? [['流灯', '流灯']] : []),
    ];
    for (const [id, label] of opts) {
      const b = document.createElement('button');
      b.textContent = label;
      b.classList.toggle('chosen', id === stampChoice);
      b.onclick = () => {
        stampChoice = id;
        stamps(redraw);
        redraw();
      };
      bar.append(b);
    }
  }
  function stamp(g) {
    if (!stampChoice) return;
    g.save();
    g.translate(1430, 765);
    g.rotate(-0.18);
    g.fillStyle = '#fff4d9';
    g.fillRect(-86, -86, 172, 172);
    g.strokeStyle = g.fillStyle = '#b83c56';
    g.lineWidth = 5;
    g.strokeRect(-77, -77, 154, 154);
    g.textAlign = 'center';
    g.font = 'bold 44px sans-serif';
    g.fillText(stampChoice, 0, 17);
    g.font = 'bold 20px monospace';
    g.fillText('TINOLE', 0, 54);
    world.point(g, 0, -46, 13, '#b83c56');
    g.restore();
  }
  function init() {
    syncConstellation();
    $('play').onclick = () => go('atlas');
    $('backHome').onclick = back;
    $('toMap').onclick = () => go('atlas');
    for (const b of document.querySelectorAll('[data-route]')) b.onclick = () => go(b.dataset.route);
    const routes = document.querySelector('#atlas .routes');
    routes.addEventListener('focusin', (e) => {
      if (routes.scrollWidth > routes.clientWidth && e.target.matches('button:focus-visible')) {
        e.target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    });
    routes.addEventListener('wheel', (e) => {
      // Keep horizontal trackpad gestures and browser zoom native.
      const { deltaMode, deltaX, deltaY } = e;
      if (e.ctrlKey || e.metaKey || e.shiftKey || Math.abs(deltaX) >= Math.abs(deltaY)) return;
      const end = routes.scrollWidth - routes.clientWidth;
      if (end <= 0 || (deltaY < 0 ? routes.scrollLeft <= 0 : routes.scrollLeft >= end)) return;
      let step = deltaY;
      if (deltaMode === WheelEvent.DOM_DELTA_LINE) step *= 16;
      if (deltaMode === WheelEvent.DOM_DELTA_PAGE) step *= routes.clientWidth;
      e.preventDefault();
      routes.scrollLeft += step;
    }, { passive: false });
    const sync = () => {
      const on = $('sound').getAttribute('aria-pressed') === 'true';
      $('tune').setAttribute('aria-pressed', on);
      $('tune')
        .querySelector('use')
        .setAttribute('href', on ? '#audio' : '#mute');
    };
    new MutationObserver(sync).observe($('sound'), { attributes: true, attributeFilter: ['aria-pressed'] });
    $('tune').onclick = () => $('sound').click();
    sync();
    addEventListener('resize', () => views[active]?.resize?.());
    addEventListener('keydown', (e) => {
      if (!active || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        back();
      } else if (e.target.tagName !== 'INPUT' && e.code === 'KeyM') $('tune').click();
    });
    world.ready
      .then(() => {
        loaded = true;
        setScene(world.index, true);
        sound.scene(world.index);
        world.refresh();
        if (pending) go(pending);
      })
      .catch(() => {});
  }
  return api;
})();
