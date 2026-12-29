'use strict';
// All distances are in metres. Screen shape and input devices do not change the dive.
const Dive = (() => {
  const clamp = (x, a, b) => Math.max(a, Math.min(x, b));
  const rand = (a, b) => a + Math.random() * (b - a);
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  const items = {
    wood: { name: '松木板', kind: 'hull', weight: 1, value: 6, work: 0.8 },
    beam: { name: '铁梁', kind: 'hull', weight: 2, value: 14, work: 1.3 },
    filter: { name: '净水芯', kind: 'power', weight: 1, value: 9, work: 1 },
    cell: { name: '灯塔电芯', kind: 'power', weight: 1, value: 12, work: 1 },
    puffer: { name: '星斑河豚', kind: 'fish', weight: 1, value: 17, work: 1.2 },
    watch: { name: '旧怀表', kind: 'relic', weight: 2, value: 42, work: 1.6 },
    pearl: { name: '落星石', kind: 'relic', weight: 3, value: 85, work: 2 },
  };
  const orders = [
    { title: '修好小木船', goal: '带回 3 件松木板或铁梁', kind: 'hull', need: 3, reward: 32, icon: 'wood' },
    {
      title: '点亮灯塔',
      goal: '带回 2 件净水芯或灯塔电芯',
      kind: 'power',
      need: 2,
      reward: 36,
      icon: 'cell',
    },
    { title: '河豚搬家', goal: '带回 2 只星斑河豚', kind: 'fish', need: 2, reward: 40, icon: 'puffer' },
    {
      title: '沉船的秘密',
      goal: '带回深水区的怀表或落星石',
      kind: 'relic',
      need: 1,
      reward: 60,
      icon: 'watch',
    },
    {
      title: '湖底测绘',
      goal: '到达 45 米深处再浮出水面',
      kind: 'depth',
      need: 45,
      reward: 34,
      icon: 'depth',
    },
    {
      title: '满载而归',
      goal: '带回价值 70 星币的宝物',
      kind: 'value',
      need: 70,
      reward: 30,
      icon: 'pearl',
    },
  ];
  const gear = {
    air: { name: '氧气瓶', cost: [30, 50, 80], detail: (n) => `储氧 ${170 + 20 * n} 秒` },
    weight: { name: '负重带', cost: [28, 46, 70], detail: (n) => `可负重 ${6 + n * 2} 格` },
    lamp: { name: '探照灯', cost: [24, 40, 60], detail: (n) => `照亮 ${10 + n * 3} 米` },
    cutter: {
      name: '切割器',
      cost: [26, 42, 64],
      detail: (n) => `作业耗时 ${Math.round(100 * 0.8 ** n)}%`,
    },
    balloon: { name: '应急气囊', cost: [35, 60], detail: (n) => `上浮冲刺 ${n} 次` },
  };
  function load(old = {}) {
    const safe = (n) => (Number.isSafeInteger(n) && n >= 0 ? n : 0);
    const levels = {};
    for (const [key, g] of Object.entries(gear))
      levels[key] = Math.min(g.cost.length, safe(old?.levels?.[key]));
    return {
      levels,
      coins: safe(old?.coins),
      runs: safe(old?.runs),
      best: safe(old?.best),
      completed: safe(old?.completed),
      deepest: Math.min(60, safe(old?.deepest)),
    };
  }
  function buy(stats, key) {
    const cost = gear[key]?.cost[stats.levels[key]];
    if (!cost || cost > stats.coins) return false;
    stats.coins -= cost;
    stats.levels[key]++;
    return true;
  }
  // Always offer a near-shore job and an expedition. Keep the first plank under the boat.
  function offers() {
    const near = shuffle(orders.slice(0, 3)),
      deep = shuffle(orders.slice(3));
    return [near[0], Math.random() < 0.5 ? near[1] : deep[1], deep[0]];
  }
  function begin(stats, order) {
    const l = stats.levels,
      air = 170 + l.air * 20;
    const r = {
      order,
      air,
      cap: air,
      capacity: 6 + l.weight * 2,
      light: 10 + l.lamp * 3,
      workTime: 0.8 ** l.cutter,
      charges: l.balloon,
      t: 0,
      depth: 0,
      started: false,
      p: { x: 20, y: 0.45, vx: 0, vy: 0, face: 1 },
      bag: [],
      nodes: [],
      nets: [],
      eels: [],
      decoys: [],
      shark: { x: rand(9, 31), y: 46, mode: 'patrol', face: 1, timer: 0 },
      currents: [
        [15, 18, 3.6],
        [29, 32.5, -4],
        [47, 50, 4.25],
      ],
      snag: null,
      target: null,
      progress: 0,
      boost: 0,
      stun: 0,
      immune: 0,
      flow: 0,
      notice: '',
      until: 0,
      event: 0,
      end: null,
    };
    const layers = {
      wood: [4, 8, 13, 19, 26, 33],
      beam: [11, 17, 25, 36],
      filter: [7, 15, 28, 40],
      cell: [12, 22, 34],
      puffer: [10, 20, 30, 45],
      watch: [44],
      pearl: [54],
    };
    // Pick the most open of several lanes to avoid burying loot in traps.
    function place(y, avoid, first = false) {
      const lanes = shuffle([3, 7, 11, 15, 20, 25, 29, 33, 37]);
      const x = first
        ? 20
        : (lanes.find((x) => avoid.every((a) => dist(a, { x, y }) > 4.25)) ??
          lanes.reduce((best, x) => {
            const room = (u) => Math.min(...avoid.map((a) => dist(a, { x: u, y })));
            return room(best) > room(x) ? best : x;
          }));
      return { x, y, phase: rand(0, 6.28) };
    }
    for (const [key, depths] of Object.entries(layers))
      for (const y of depths) {
        const at = place(y, r.nodes, y === 4);
        r.nodes.push({ ...at, key, home: at });
      }
    for (const y of [9, 16, 25, 33, 43]) r.nets.push(place(y, r.nodes));
    for (const y of [21, 37, 52]) r.eels.push({ ...place(y, [...r.nodes, ...r.nets]), cool: 0 });
    return r;
  }
  const sum = (bag, k) => bag.reduce((total, key) => total + items[key][k], 0);
  const weight = (r) => sum(r.bag, 'weight'),
    value = (r) => sum(r.bag, 'value');
  function progress(r) {
    const k = r.order.kind;
    return k === 'depth'
      ? Math.floor(r.depth)
      : k === 'value'
        ? value(r)
        : r.bag.filter((key) => items[key].kind === k).length;
  }
  function report(r, message, tone = 'info') {
    r.notice = message;
    r.tone = tone;
    r.until = r.t + 1.65;
    r.event++;
  }
  function finish(r, safe) {
    const lost = safe ? 0 : Math.floor(r.bag.length / 2);
    if (lost) r.bag = shuffle(r.bag).slice(lost);
    const bonus = safe && progress(r) >= r.order.need ? r.order.reward : 0;
    r.end = { safe, lost, bonus, earned: value(r) + bonus };
  }
  function bank(stats, r) {
    if (!r.end || r.paid) return;
    r.paid = true;
    stats.runs++;
    stats.coins += r.end.earned;
    stats.best = Math.max(stats.best, r.end.earned);
    stats.deepest = Math.max(stats.deepest, Math.floor(r.depth));
    if (r.end.bonus) stats.completed++;
  }
  function drop(r) {
    if (r.end || !r.bag.length) return;
    const key = r.bag.reduce((a, b) => (items[b].weight > items[a].weight ? b : a));
    r.bag.splice(r.bag.indexOf(key), 1);
    const bait = { key, x: r.p.x, y: r.p.y + 0.6, life: 8 };
    r.decoys.push(bait);
    const s = r.shark;
    if (dist(s, bait) < 20) {
      s.mode = 'lure';
      s.bait = bait;
    }
    report(r, `丢下${items[key].name}，减重 ${items[key].weight} 格`);
  }
  function boost(r) {
    if (!r.started || r.end || !r.charges || r.boost || r.snag || r.stun) return;
    r.charges--;
    r.boost = 1.7;
    report(r, '气囊展开，快速上浮', 'up');
  }
  function hit(r, enemy, cost) {
    const a = Math.atan2(r.p.y - enemy.y, r.p.x - enemy.x);
    r.p.vx = Math.cos(a) * 10;
    r.p.vy = Math.sin(a) * 10;
    r.air = Math.max(0, r.air - cost);
    r.stun = 0.52;
    r.immune = 1.4;
    r.boost = 0;
    report(r, `${cost === 7 ? '电鳗放电' : '鲨鱼袭击'}，损失 ${cost} 秒氧气`, 'hit');
  }
  function predator(r, dt) {
    const s = r.shark,
      p = r.p;
    const retreat = () => {
      s.mode = 'away';
      s.timer = 4.5;
      s.face = s.x > p.x ? 1 : -1;
    };
    const bait = r.decoys.find((b) => dist(s, b) < 13);
    if (bait && s.mode !== 'away') {
      s.mode = 'lure';
      s.bait = bait;
    }
    if (s.mode === 'patrol') {
      s.x += dt * 3.7 * s.face;
      s.y += (46 + Math.sin(r.t) * 1.5 - s.y) * dt;
      if (s.x < 2 || s.x > 38) s.face = s.x < 2 ? 1 : -1;
      if (dist(s, p) < 8) s.mode = 'chase';
    } else if (s.mode === 'away') {
      s.timer -= dt;
      s.x = clamp(s.x + s.face * dt * 4, 2, 38);
      s.y += (46 - s.y) * dt * 0.7;
      if (s.timer <= 0) s.mode = 'patrol';
    } else {
      const lure = s.mode === 'lure',
        target = lure ? s.bait : p,
        d = dist(target, s);
      if (lure ? target.life <= 0 : d > 15 || p.y < 15) return retreat();
      const speed = lure ? 7 : 5.25;
      s.face = target.x > s.x ? 1 : -1;
      s.x += ((target.x - s.x) * dt * speed) / Math.max(d, 0.1);
      s.y += ((target.y - s.y) * dt * speed) / Math.max(d, 0.1);
      if (d < 1.55) {
        if (lure) {
          target.life = 0;
          report(r, '鲨鱼被引开了', 'up');
        } else if (!r.immune) hit(r, s, 18);
        retreat();
      }
    }
  }
  const ascent = (r) => 5.5 * Math.max(0.25, 1 - 0.15 * Math.max(0, weight(r) - r.capacity));
  function tick(r, input, dt) {
    if (r.end) return;
    if (!r.started) {
      if (!(input.y > 0) && !input.x && !input.work) return;
      r.started = true;
    }
    const p = r.p;
    r.t += dt;
    for (const k of ['boost', 'stun', 'immune']) r[k] = Math.max(0, r[k] - dt);
    r.air = Math.max(0, r.air - dt * (1 + p.y / 100));
    if (!r.air) return finish(r, false);
    for (const n of r.nodes)
      if (n.key === 'puffer' && !n.gone && !(input.work && r.target === n)) {
        n.x = n.home.x + 1.15 * Math.sin(r.t + n.phase);
        n.y = n.home.y + 0.65 * Math.cos(r.t * 0.7 + n.phase);
      }
    for (const bait of r.decoys) {
      bait.y = Math.min(60, bait.y + 1.1 * dt);
      bait.life -= dt;
    }
    r.decoys = r.decoys.filter((b) => b.life > 0);
    const current = r.currents.find(([a, b]) => p.y > a && p.y < b);
    r.flow = current?.[2] || 0;
    const working = input.work && r.target && dist(p, r.target) < 2.65;
    if (r.snag) {
      p.vx = p.vy = 0;
    } else if (r.stun) {
      p.vx *= Math.exp(-3 * dt);
      p.vy *= Math.exp(-3 * dt);
    } else {
      const x = input.x || 0,
        y = input.y || 0;
      if (x) p.face = x > 0 ? 1 : -1;
      const sink = 1.25 + 0.34 * Math.max(0, weight(r) - r.capacity);
      const vy = r.boost ? -13 : y < 0 ? ascent(r) * y : y > 0 ? 6.7 * y : sink;
      const hold = working && !r.boost;
      p.vx += ((hold ? 0 : x * 6.3 + r.flow) - p.vx) * (1 - Math.exp(-10 * dt));
      p.vy += ((hold ? 0 : vy) - p.vy) * (1 - Math.exp(-12 * dt));
    }
    p.x = clamp(p.x + p.vx * dt, 1.8, 38.2);
    p.y = clamp(p.y + p.vy * dt, 0, 60);
    r.depth = Math.max(p.y, r.depth);
    if (!p.y) {
      if (r.depth >= 1.25) return finish(r, true);
      // A stray up press before diving shouldn't start the oxygen timer.
      p.y = 0.45;
      p.vy = 0;
      r.started = false;
      r.air = r.cap;
    }
    if (!r.snag && !r.immune && !r.boost) {
      r.snag = r.nets.find((net) => !net.gone && dist(net, p) < 1.7);
      if (r.snag) report(r, '被渔网缠住了，长按割网', 'hit');
    }
    for (const e of r.eels) {
      e.cool = Math.max(0, e.cool - dt);
      if (!e.cool && !r.immune && dist(e, p) < 2.25) {
        e.cool = 2.5;
        hit(r, e, 7);
      }
    }
    predator(r, dt);
    if (!r.air) return finish(r, false);
    let target = r.snag || null;
    if (!target && !r.boost && !r.stun) {
      let nearest = 2.65;
      for (const n of r.nodes) {
        const d = dist(p, n);
        if (!n.gone && d < nearest) {
          target = n;
          nearest = d;
        }
      }
    }
    if (target !== r.target) r.progress = 0;
    r.target = target;
    if (!input.work || !target || r.stun) {
      r.progress = Math.max(0, r.progress - 1.8 * dt);
      return;
    }
    r.progress += dt / ((r.snag ? 0.95 : items[target.key].work) * r.workTime);
    if (r.progress < 1) return;
    target.gone = true;
    r.target = null;
    r.progress = 0;
    if (r.snag) {
      r.snag = null;
      report(r, '已割开渔网', 'up');
    } else {
      r.pickup = { x: target.x, y: target.y, key: target.key, at: r.t };
      r.bag.push(target.key);
      const item = items[target.key];
      report(r, `${item.name}  +${item.value} 星币`, 'loot');
    }
  }
  return {
    items,
    orders,
    gear,
    load,
    offers,
    buy,
    begin,
    weight,
    value,
    progress,
    ascent,
    tick,
    drop,
    boost,
    bank,
  };
})();
