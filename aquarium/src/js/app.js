// Hồ Thủy Sinh: vòng lặp chính, trạng thái bể (đói, độ sạch, mực nước, rêu), cá lớn lên và sinh sản, thanh công cụ.
(function () {
  const Aq = window.Aq;
  const KEY = 'hothuysinh.v1';
  const canvas = document.getElementById('tank');
  const ctx = canvas.getContext('2d');
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  let W = 0,
    H = 0,
    DPR = 1;
  let scape, layers;
  let fishes = [];
  const food = [];
  const bubbles = [];
  const specks = [];
  let school = null;
  let time = 0;
  let mouse = { x: -999, y: -999, down: false };
  let change = null; // tiến trình thay nước
  let autoTimer = 0;
  let breedTimer = 5;
  const audio = new Aq.Ambient();
  const host = window.aqHost || null; // có khi chạy trong app desktop (preload.cjs)
  const MAX_FISH = 60;
  const PACES = { real: 1, fast: 20 };

  // ---------- trạng thái lưu ----------
  function defaultState() {
    const fish = [];
    const add = (sp, n) => {
      const def = Aq.SPECIES[sp];
      for (let i = 0; i < n; i++)
        fish.push({ sp, ci: i % def.colors.length, size: def.size[0] + Math.random() * (def.size[1] - def.size[0]), full: 0.8 });
    };
    add('discus', 5);
    add('betta', 5);
    add('guppy', 8);
    add('goldfish', 3);
    add('neon', 10);
    add('platy', 4);
    add('cory', 4);
    add('shrimp', 6);
    return {
      v: 1,
      theme: 'rung',
      seed: 20261205,
      prevSeed: null,
      extraPlants: [],
      fish,
      quality: 100,
      level: 100,
      algae: [],
      waste: [],
      eggs: [],
      settings: {
        light: 'auto',
        brightness: 1,
        rays: true,
        clock: true,
        clockPos: null,
        music: false,
        volume: 0.5,
        auto: false,
        sticky: false,
        stickyPos: null,
        breed: true,
        pace: 'real',
        pet: { on: false, count: 2, notify: true, kenpets: true },
      },
      note: 'Nhớ cho cá ăn và uống nước nha 🐟',
      savedAt: Date.now(),
    };
  }

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (!s || s.v !== 1) return null;
      const d = defaultState();
      s.settings = Object.assign(d.settings, s.settings || {});
      s.settings.pet = Object.assign({}, d.settings.pet, s.settings.pet || {});
      if (!Array.isArray(s.eggs)) s.eggs = [];
      if (!Aq.THEMES[s.theme]) s.theme = 'rung';
      s.fish = (s.fish || []).filter((f) => Aq.SPECIES[f.sp]);
      return s;
    } catch (e) {
      console.warn('[aquarium] không đọc được dữ liệu lưu, dùng mặc định', e);
      return null;
    }
  }

  const state = load() || defaultState();

  // mô phỏng thời gian đã trôi khi app tắt (tối đa 2 ngày)
  (function catchUp() {
    const sec = clamp((Date.now() - (state.savedAt || Date.now())) / 1000, 0, 172800);
    if (sec < 30) return;
    const pace = PACES[state.settings.pace] || 1;
    for (const f of state.fish) {
      // cá con vẫn lớn khi app tắt, nhưng chỉ trong lúc còn no (khoảng 45 phút sau bữa cuối)
      const fedSec = Math.min(sec, ((f.full ?? 0.8) - 0.3) * 2700);
      if (f.grow != null && f.grow < 1 && fedSec > 0) f.grow = Math.min(1, f.grow + (fedSec * pace) / Aq.GROW_TIME);
      if (f.age != null) f.age += sec * pace;
      f.full = Math.max(0.05, (f.full ?? 0.8) - sec / 2700);
    }
    for (const e of state.eggs) e.t -= sec * pace;
    state.quality = Math.max(15, state.quality - (sec / 60) * 0.35);
    state.level = Math.max(70, state.level - (sec / 60) * 0.02);
    const n = Math.min(14, Math.floor(sec / 1500));
    for (let i = 0; i < n; i++) growAlgae(true);
  })();

  function save() {
    state.fish = fishes.map((f) => f.save());
    state.savedAt = Date.now();
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('[aquarium] lưu thất bại', e);
    }
  }
  setInterval(save, 10000);
  window.addEventListener('beforeunload', save);

  // ---------- hình học ----------
  const surfaceY = () => H * (1 - state.level / 100) * 0.55 + 4;
  const subY = (x) => scape.subY(clamp(x / W, 0, 1)) * H;
  const swimBottom = () => H * 0.8;
  const pace = () => PACES[state.settings.pace] || 1;

  function rebuildScape() {
    scape = Aq.buildScape(state.seed, state.theme, state.extraPlants);
    layers = Aq.renderStatic(scape, W, H, DPR);
  }

  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    Aq.fishScale = clamp(H / 650, 0.8, 1.7);
    rebuildScape();
    placeWidget($('clock'), state.settings.clockPos, () => ({ x: W * 0.55, y: H * 0.18 }));
    placeWidget($('sticky'), state.settings.stickyPos, () => ({ x: W - 240, y: 90 }));
  }

  function makeFishes() {
    fishes = state.fish.map((d) => new Aq.Fish(d, W, H, surfaceY() + 30, swimBottom()));
    for (const f of fishes) if (f.def.floor) f.y = subY(f.x) - f.L * 0.2;
  }

  function newFish(sp, ci, x, y, baby) {
    const def = Aq.SPECIES[sp];
    const f = new Aq.Fish({ sp, ci, size: def.size[0] + Math.random() * (def.size[1] - def.size[0]), full: 0.7, grow: baby ? 0 : 1 }, W, H, surfaceY() + 30, swimBottom());
    if (x != null) {
      f.x = f.tx = x;
      f.y = f.ty = y;
    }
    fishes.push(f);
    return f;
  }

  // ---------- sinh sản ----------
  function tryBreed() {
    if (!state.settings.breed || state.quality < 50 || fishes.length >= MAX_FISH) return;
    for (const sp of Object.keys(Aq.SPECIES)) {
      const same = fishes.filter((f) => f.sp === sp);
      if (same.length >= 18) continue;
      const ready = same.filter((f) => f.adult && f.full > 0.6 && f.love <= 0);
      if (ready.length < 2) continue;
      if (Math.random() > (15 * pace()) / Aq.BREED_TIME) continue;
      const a = ready[(Math.random() * ready.length) | 0];
      const b = ready.filter((f) => f !== a)[(Math.random() * (ready.length - 1)) | 0];
      a.love = b.love = 3.5;
      a.mate = b;
      b.mate = a;
      setTimeout(() => spawn(a, b), 3500);
      return; // mỗi lượt chỉ một cặp
    }
  }

  function spawn(a, b) {
    a.mate = b.mate = null;
    if (fishes.length >= MAX_FISH || !fishes.includes(a)) return;
    const def = a.def;
    const n = Math.min(MAX_FISH - fishes.length, def.live ? 2 + ((Math.random() * 3) | 0) : 3 + ((Math.random() * 3) | 0));
    if (n <= 0) return;
    const cis = [a.ci, b.ci];
    if (def.live) {
      for (let i = 0; i < n; i++) newFish(a.sp, cis[i % 2], a.x + (Math.random() - 0.5) * 20, a.y + (Math.random() - 0.5) * 14, true);
      toast(`${def.name} vừa đẻ ${n} cá con 🐣`);
      notifyHost('birth', `${def.name} vừa đẻ ${n} cá con`);
    } else {
      const nest = a.sp === 'betta';
      const x = clamp(a.x, 30, W - 30);
      state.eggs.push({ sp: a.sp, ci: cis, n, x: x / W, y: nest ? null : (subY(x) - 6) / H, nest, t: 1200, seed: (Math.random() * 1e9) | 0 });
      toast(nest ? `${def.name} làm tổ bọt và đẻ trứng trên mặt nước 🫧` : `${def.name} vừa đẻ trứng, khoảng 20 phút nữa sẽ nở`);
    }
    save();
  }

  function hatchEggs() {
    for (let i = state.eggs.length - 1; i >= 0; i--) {
      const e = state.eggs[i];
      if (e.t > 0) continue;
      state.eggs.splice(i, 1);
      if (!Aq.SPECIES[e.sp]) continue;
      const x = e.x * W;
      const y = e.nest ? surfaceY() + 14 : e.y * H;
      const n = Math.min(e.n, MAX_FISH - fishes.length);
      for (let k = 0; k < n; k++) newFish(e.sp, e.ci[k % e.ci.length], x + (Math.random() - 0.5) * 24, y - 4 - Math.random() * 10, true);
      if (n > 0) {
        toast(`Trứng ${Aq.SPECIES[e.sp].name} đã nở ${n} cá con 🐣`);
        notifyHost('birth', `Trứng ${Aq.SPECIES[e.sp].name} đã nở ${n} con`);
      }
      save();
    }
  }

  // ---------- sự kiện bể ----------
  function dropFood(x, y) {
    const top = surfaceY() + 4;
    const n = 5 + ((Math.random() * 4) | 0);
    for (let i = 0; i < n; i++) {
      food.push({
        x: x + (Math.random() - 0.5) * 40,
        y: Math.max(top, y - 20 + Math.random() * 15),
        vy: 14 + Math.random() * 10,
        ph: Math.random() * 6,
        settled: false,
        age: 0,
        c: `hsl(${20 + Math.random() * 20} 70% ${35 + Math.random() * 15}%)`,
      });
    }
    for (let i = 0; i < 4; i++) addBubble(x + (Math.random() - 0.5) * 20, Math.max(top, y), 2 + Math.random() * 2);
  }

  function addBubble(x, y, r) {
    if (bubbles.length > 260) return;
    bubbles.push({ x, y, r, ph: Math.random() * 6, v: 30 + r * 10 });
  }

  function growAlgae(silent) {
    if (state.algae.length < 26 && (Math.random() < 0.6 || !state.algae.length)) {
      state.algae.push({ x: Math.random(), y: 0.08 + Math.random() * 0.75, r: 0.03 + Math.random() * 0.05, a: 0.15 });
    } else if (state.algae.length) {
      const a = state.algae[(Math.random() * state.algae.length) | 0];
      a.a = Math.min(0.75, a.a + 0.1);
      a.r = Math.min(0.12, a.r * 1.08);
    }
    if (!silent) save();
  }

  function startWaterChange() {
    if (change) return;
    change = { stage: 'drain', from: state.level, t: 0 };
    toast('Đang thay nước…');
  }

  function cleanAt(x, y, dt) {
    const R = 46;
    let cleaned = false;
    for (const a of state.algae) {
      if (Math.hypot(a.x * W - x, a.y * H - y) < R + a.r * W * 0.6) {
        a.a -= dt * 1.4;
        cleaned = true;
      }
    }
    const before = state.algae.length;
    state.algae = state.algae.filter((a) => a.a > 0.04);
    state.quality = clamp(state.quality + (before - state.algae.length) * 2.5, 0, 100);
    for (let i = state.waste.length - 1; i >= 0; i--) {
      const w = state.waste[i];
      if (Math.hypot(w.x * W - x, subY(w.x * W) - 3 - y) < R) {
        state.waste.splice(i, 1);
        state.quality = clamp(state.quality + 0.6, 0, 100);
        cleaned = true;
      }
    }
    for (let i = food.length - 1; i >= 0; i--) {
      if (food[i].settled && Math.hypot(food[i].x - x, food[i].y - y) < R) {
        food.splice(i, 1);
        cleaned = true;
      }
    }
    if (cleaned && Math.random() < dt * 20) addBubble(x + (Math.random() - 0.5) * 30, y, 1.5 + Math.random() * 2);
  }

  const world = {
    food,
    get W() {
      return W;
    },
    get top() {
      return surfaceY() + 24;
    },
    get bottom() {
      return swimBottom();
    },
    get school() {
      return school;
    },
    get pace() {
      return pace();
    },
    ground: (x) => subY(x),
    night: false,
    onEat(f) {
      addBubble(f.x + f.face * f.L * 0.45, f.y, 1.5);
      if (audio.on && Math.random() < 0.3) audio.bubble();
    },
    onPoop(f) {
      if (state.waste.length > 80) return;
      food.push({ x: f.x - f.face * f.L * 0.4, y: f.y, vy: 10, ph: 0, settled: false, age: 0, poop: true, c: '#3b2f22' });
    },
  };

  // ---------- ánh sáng ----------
  function lightMode() {
    const m = state.settings.light;
    if (m !== 'auto') return m;
    const h = new Date().getHours() + new Date().getMinutes() / 60;
    if (h >= 6.5 && h < 17) return 'day';
    if ((h >= 17 && h < 19) || (h >= 5.5 && h < 6.5)) return 'dusk';
    return 'night';
  }

  // ---------- cập nhật ----------
  function update(dt) {
    time += dt;
    const mode = lightMode();
    world.night = mode === 'night';

    // đàn neon
    if (!school || Math.random() < dt / 7) {
      school = { x: 80 + Math.random() * (W - 160), y: surfaceY() + 60 + Math.random() * (swimBottom() - surfaceY() - 100) };
    }
    for (const f of fishes) f.update(dt, world);

    // sinh sản, trứng nở
    breedTimer -= dt;
    if (breedTimer <= 0) {
      breedTimer = 15;
      tryBreed();
    }
    if (state.eggs.length) {
      for (const e of state.eggs) e.t -= dt * pace();
      hatchEggs();
    }

    // thức ăn
    for (let i = food.length - 1; i >= 0; i--) {
      const f = food[i];
      if (f.eaten) {
        food.splice(i, 1);
        continue;
      }
      if (!f.settled) {
        f.ph += dt * 2;
        f.y += f.vy * dt;
        f.x += Math.sin(f.ph) * 8 * dt;
        const g = subY(f.x) - 2;
        if (f.y >= g) {
          f.y = g;
          f.settled = true;
          if (f.poop) {
            state.waste.push({ x: f.x / W, s: 1.5 + Math.random() * 1.5 });
            food.splice(i, 1);
            continue;
          }
        }
      } else {
        f.age += dt;
        if (f.age > 45) {
          state.waste.push({ x: f.x / W, s: 2 });
          state.quality = clamp(state.quality - 0.8, 0, 100);
          food.splice(i, 1);
        }
      }
    }

    // nước bẩn dần, bay hơi, rêu mọc
    const dirtRate = (0.35 + state.waste.length * 0.02 + fishes.length * 0.006) / 60;
    state.quality = clamp(state.quality - dirtRate * dt, 0, 100);
    if (!change) state.level = clamp(state.level - (0.02 / 60) * dt, 60, 100);
    if (state.quality < 88 && Math.random() < dt / (8 + state.quality / 4)) growAlgae(true);

    // thay nước
    if (change) {
      change.t += dt;
      if (change.stage === 'drain') {
        state.level = Math.max(52, state.level - dt * 12);
        if (Math.random() < dt * 6) state.waste.splice(0, 1);
        if (state.level <= 52.5) change.stage = 'fill';
      } else {
        state.level = Math.min(100, state.level + dt * 10);
        state.quality = clamp(state.quality + dt * 14, 0, 100);
        for (let i = 0; i < 3; i++) addBubble(W * 0.5 + (Math.random() - 0.5) * 80, surfaceY() + 10 + Math.random() * 30, 1.5 + Math.random() * 3);
        if (state.level >= 100) {
          state.quality = Math.max(state.quality, 96);
          change = null;
          toast('Nước đã trong lành ✨');
          save();
        }
      }
    }

    // tự chăm
    if (state.settings.auto) {
      autoTimer -= dt;
      if (autoTimer <= 0) {
        autoTimer = 3;
        const avg = fishes.reduce((s, f) => s + f.full, 0) / (fishes.length || 1);
        if (avg < 0.45 && food.length < 6) dropFood(W * (0.2 + Math.random() * 0.6), surfaceY() + 10);
        if (state.algae.length) {
          const a = state.algae[0];
          a.a -= 0.2;
          if (a.a <= 0.04) state.algae.shift();
        }
        if (state.waste.length > 4) state.waste.splice(0, 2);
        if (!change && (state.quality < 55 || state.level < 85)) startWaterChange();
      }
    }

    // sục khí
    if (Math.random() < dt * 5) addBubble(W * 0.93 + (Math.random() - 0.5) * 6, subY(W * 0.93) - 5, 1.5 + Math.random() * 3);
    const top = surfaceY();
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i];
      b.ph += dt * 3;
      b.y -= b.v * dt;
      b.x += Math.sin(b.ph) * 12 * dt;
      if (b.y < top) bubbles.splice(i, 1);
    }

    // hạt lơ lửng
    while (specks.length < 70) specks.push({ x: Math.random() * W, y: Math.random() * H, v: 2 + Math.random() * 5, r: 0.5 + Math.random() * 1.3 });
    for (const s of specks) {
      s.y -= s.v * dt * 0.4;
      s.x += Math.sin(time * 0.3 + s.r * 10) * 3 * dt;
      if (s.y < top) {
        s.y = H * 0.85;
        s.x = Math.random() * W;
      }
    }

    if (state.settings.cleaning && mouse.down) cleanAt(mouse.x, mouse.y, dt);
  }

  // ---------- vẽ ----------
  function draw() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.drawImage(layers.back, 0, 0, W, H);
    const mode = lightMode();
    const top = surfaceY();

    // tia nắng
    if (state.settings.rays && mode !== 'night') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) {
        const x = W * (0.1 + i * 0.17) + Math.sin(time * 0.07 + i * 2) * W * 0.05;
        const w1 = 30 + 25 * Math.sin(i * 3.1),
          w2 = w1 * 3;
        const a = (0.06 + 0.04 * Math.sin(time * 0.3 + i)) * (mode === 'dusk' ? 0.6 : 1);
        const g = ctx.createLinearGradient(0, top, 0, H * 0.85);
        g.addColorStop(0, `rgba(255,255,230,${a})`);
        g.addColorStop(1, 'rgba(255,255,230,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x - w1, top);
        ctx.lineTo(x + w1, top);
        ctx.lineTo(x + w2 + 120, H * 0.85);
        ctx.lineTo(x - w2 + 120, H * 0.85);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    Aq.drawPlants(ctx, scape, W, H, time, 0);
    ctx.drawImage(layers.front, 0, 0, W, H);

    // chất thải trên nền
    for (const w of state.waste) {
      const x = w.x * W;
      ctx.fillStyle = 'rgba(55,40,25,0.85)';
      ctx.beginPath();
      ctx.ellipse(x, subY(x) - 1, w.s * 1.6, w.s, 0, 0, 6.28);
      ctx.fill();
    }
    // trứng: tổ bọt của betta trên mặt nước, trứng các loài khác dưới nền
    for (const e of state.eggs) {
      const r = Aq.rng(e.seed || 1);
      const x = e.x * W;
      const y = e.nest ? surfaceY() + 5 : e.y * H;
      for (let i = 0; i < (e.nest ? 26 : 12); i++) {
        const ex = x + (r() - 0.5) * (e.nest ? 46 : 18);
        const ey = y + (r() - 0.5) * (e.nest ? 6 : 8);
        if (e.nest) {
          ctx.strokeStyle = 'rgba(240,255,255,0.75)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(ex, ey, 2 + r() * 3, 0, 6.28);
          ctx.stroke();
        } else {
          ctx.fillStyle = 'rgba(255,245,215,0.9)';
          ctx.beginPath();
          ctx.arc(ex, ey, 1.6, 0, 6.28);
          ctx.fill();
        }
      }
    }
    // thức ăn
    for (const f of food) {
      ctx.fillStyle = f.c;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.poop ? 1.6 : 2.6, 0, 6.28);
      ctx.fill();
    }

    const small = (f) => f.def.floor || f.sp === 'neon' || f.sp === 'guppy' || f.sp === 'platy';
    for (const f of fishes) if (small(f)) f.draw(ctx);
    for (const f of fishes) if (!small(f)) f.draw(ctx);

    Aq.drawPlants(ctx, scape, W, H, time, 1);
    Aq.drawMoss(ctx, scape, W, H, time);

    // bong bóng
    ctx.strokeStyle = 'rgba(235,255,255,0.7)';
    ctx.lineWidth = 1;
    for (const b of bubbles) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, 6.28);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.arc(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.3, 0, 6.28);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(230,255,240,0.35)';
    for (const s of specks) {
      if (s.y < top) continue;
      ctx.fillRect(s.x, s.y, s.r, s.r);
    }

    // nước đục
    const murk = (1 - state.quality / 100) * 0.42;
    if (murk > 0.01) {
      ctx.fillStyle = `rgba(95,110,40,${murk})`;
      ctx.fillRect(0, top, W, H - top);
    }

    // phần không khí phía trên mặt nước
    if (top > 6) {
      const ag = ctx.createLinearGradient(0, 0, 0, top);
      ag.addColorStop(0, 'rgba(225,245,240,0.7)');
      ag.addColorStop(1, 'rgba(190,230,225,0.55)');
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(W, 0);
      for (let x = W; x >= 0; x -= 10) ctx.lineTo(x, top + Math.sin(x * 0.02 + time * 1.5) * 2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 10) {
      const y = top + Math.sin(x * 0.02 + time * 1.5) * 2;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();

    // rêu bám kính
    for (const a of state.algae) {
      const x = a.x * W,
        y = a.y * H,
        r = a.r * W;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(70,120,30,${a.a})`);
      g.addColorStop(0.6, `rgba(80,130,40,${a.a * 0.6})`);
      g.addColorStop(1, 'rgba(80,130,40,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 6.28);
      ctx.fill();
    }

    // ánh sáng tổng
    const tint = { day: null, dusk: 'rgba(255,140,70,0.16)', night: 'rgba(10,25,80,0.55)' }[mode];
    if (tint) {
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, W, H);
    }
    if (mode === 'night') {
      const g = ctx.createRadialGradient(W * 0.5, -H * 0.2, 10, W * 0.5, -H * 0.2, H);
      g.addColorStop(0, 'rgba(150,190,255,0.22)');
      g.addColorStop(1, 'rgba(150,190,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    const br = state.settings.brightness;
    if (br < 1) {
      ctx.fillStyle = `rgba(0,10,15,${(1 - br) * 0.85})`;
      ctx.fillRect(0, 0, W, H);
    } else if (br > 1) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(255,255,240,${(br - 1) * 0.25})`;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    // con trỏ miếng bọt biển
    if (state.settings.cleaning && mouse.x > 0) {
      ctx.save();
      ctx.translate(mouse.x, mouse.y);
      ctx.rotate(-0.2);
      ctx.fillStyle = mouse.down ? '#ffe07a' : '#ffd24a';
      ctx.strokeStyle = 'rgba(80,60,0,0.6)';
      ctx.lineWidth = 2;
      roundRect(ctx, -26, -16, 52, 32, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#3fae5a';
      roundRect(ctx, -26, 6, 52, 10, 4);
      ctx.fill();
      ctx.fillStyle = 'rgba(150,110,0,0.35)';
      for (let i = 0; i < 7; i++) {
        ctx.beginPath();
        ctx.arc(-18 + i * 6, -6 + (i % 2) * 6, 1.8, 0, 6.28);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  // ---------- vòng lặp ----------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  // ---------- giao diện ----------
  const ICONS = {
    fish: '<path d="M3 12c3-5 9-6 13-3l5-3v12l-5-3c-4 3-10 2-13-3z"/><circle cx="8" cy="11" r="1"/>',
    scene: '<path d="M3 20l6-9 4 5 3-3 5 7z"/><circle cx="16" cy="6" r="2"/>',
    light: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    note: '<path d="M5 3h10l4 4v14H5z"/><path d="M9 10h6M9 14h6M9 18h3"/>',
    arrange: '<path d="M4 7h11M4 12h16M4 17h8"/><path d="M18 4l3 3-3 3"/>',
    wall: '<rect x="3" y="4" width="18" height="14" rx="2"/><path d="M8 21h8"/>',
    clean: '<path d="M4 15h12l-2 6H6z"/><path d="M14 15l5-11"/>',
    water: '<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/>',
    auto: '<path d="M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10z"/>',
    pet: '<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M6 11c2-2.5 5-3 7-1.5l3-1.5v6l-3-1.5c-2 1.5-5 1-7-1.5z"/><path d="M8 21h8"/>',
  };
  const TOOLS = [
    ['fish', 'Cá và cây'],
    ['scene', 'Bối cảnh'],
    ['light', 'Ánh sáng'],
    ['clock', 'Đồng hồ'],
    ['music', 'Âm nhạc'],
    ['note', 'Ghi chú'],
    ['arrange', 'Sắp xếp'],
    ['wall', 'Hình nền'],
    ['clean', 'Dọn bể'],
    ['water', 'Thay nước'],
    ['auto', 'Tự chăm'],
    ['pet', 'Cá dạo'],
  ];
  let openPanel = null;

  function buildToolbar() {
    const tb = $('toolbar');
    tb.innerHTML = '';
    for (const [id, label] of TOOLS) {
      const b = document.createElement('button');
      b.id = 'tb-' + id;
      b.innerHTML = `<svg viewBox="0 0 24 24">${ICONS[id]}</svg><span>${label}</span>`;
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        onTool(id);
      });
      tb.appendChild(b);
    }
    syncToolbar();
  }

  function syncToolbar() {
    const s = state.settings;
    const on = { clock: s.clock, music: s.music, clean: s.cleaning, auto: s.auto, water: !!change, pet: s.pet.on };
    for (const [id] of TOOLS) $('tb-' + id).classList.toggle('on', !!on[id] || openPanel === id);
    $('clock').classList.toggle('hidden', !s.clock);
    $('sticky').classList.toggle('hidden', !s.sticky);
    $('sticky').textContent = state.note;
    document.body.classList.toggle('cleaning', !!s.cleaning);
  }

  function onTool(id) {
    const s = state.settings;
    if (id === 'clock') {
      s.clock = !s.clock;
    } else if (id === 'clean') {
      s.cleaning = !s.cleaning;
      toast(s.cleaning ? 'Giữ chuột và lau lên rêu, hút cặn dưới nền' : 'Đã tắt chế độ dọn bể');
      closePanel();
    } else if (id === 'water') {
      startWaterChange();
    } else if (id === 'auto') {
      s.auto = !s.auto;
      toast(s.auto ? 'Tự chăm: bể sẽ tự cho ăn, lau rêu và thay nước' : 'Đã tắt tự chăm');
    } else {
      if (openPanel === id) closePanel();
      else showPanel(id);
    }
    save();
    syncToolbar();
  }

  function closePanel() {
    openPanel = null;
    $('panel').classList.add('hidden');
    syncToolbar();
  }

  function showPanel(id) {
    openPanel = id;
    const p = $('panel');
    p.classList.remove('hidden');
    p.innerHTML = '';
    const h = (tag, html, cls) => {
      const e = document.createElement(tag);
      if (html != null) e.innerHTML = html;
      if (cls) e.className = cls;
      p.appendChild(e);
      return e;
    };
    const row = () => h('div', null, 'row');
    const btn = (parent, label, fn, cls) => {
      const b = document.createElement('button');
      b.textContent = label;
      if (cls) b.className = cls;
      b.onclick = (e) => {
        e.stopPropagation();
        fn();
      };
      parent.appendChild(b);
      return b;
    };
    const s = state.settings;

    if (id === 'fish') {
      h('h3', 'Cá và cây');
      for (const [sp, def] of Object.entries(Aq.SPECIES)) {
        const r = row();
        const babies = fishes.filter((f) => f.sp === sp && !f.adult).length;
        r.innerHTML = `<span class="swatch" style="background:${def.colors[0][0]}"></span><span class="grow">${def.name}${babies ? ` <small>(${babies} con nhỏ)</small>` : ''}</span>`;
        const count = () => fishes.filter((f) => f.sp === sp).length;
        btn(r, '−', () => {
          const i = fishes.findIndex((f) => f.sp === sp);
          if (i >= 0) fishes.splice(i, 1);
          save();
          showPanel('fish');
        }, 'sq');
        const c = document.createElement('span');
        c.className = 'count';
        c.textContent = count();
        r.appendChild(c);
        btn(r, '+', () => {
          if (fishes.length >= MAX_FISH) return toast(`Bể đã đủ đông rồi (tối đa ${MAX_FISH} con)`);
          const ci = Math.floor(Math.random() * def.colors.length);
          const f = newFish(sp, ci);
          f.x = Math.random() < 0.5 ? 10 : W - 10;
          if (def.floor) f.y = subY(f.x) - f.L * 0.2;
          save();
          showPanel('fish');
        }, 'sq');
      }
      h('h4', 'Trồng thêm cây');
      const r = row();
      for (const [t, name] of Object.entries(Aq.PLANTS))
        btn(r, '+ ' + name, () => {
          state.extraPlants.push({ type: t, x: 0.05 + Math.random() * 0.9, seed: (Math.random() * 1e9) | 0 });
          rebuildScape();
          save();
        });
      btn(r, 'Nhổ cây vừa trồng', () => {
        state.extraPlants.pop();
        rebuildScape();
        save();
      });
      h('h4', 'Lớn lên và sinh sản');
      const r2 = row();
      btn(r2, s.breed ? 'Đang cho sinh sản' : 'Đã tắt sinh sản', () => {
        s.breed = !s.breed;
        save();
        showPanel('fish');
      }, 'chip' + (s.breed ? ' on' : ''));
      for (const [k, label] of [
        ['real', 'Nhịp thật'],
        ['fast', 'Nhịp nhanh ×20'],
      ])
        btn(r2, label, () => {
          s.pace = k;
          save();
          showPanel('fish');
        }, 'chip' + (s.pace === k ? ' on' : ''));
      h(
        'div',
        `Cá con lớn hết cỡ sau khoảng ${s.pace === 'fast' ? '18 phút' : '6 giờ'} nếu được ăn no. Hai con trưởng thành, no và nước sạch thì thỉnh thoảng sẽ sinh sản: ` +
          'cá bảy màu, hồng kim đẻ con; betta làm tổ bọt; ông tiên, cá chuột, tép đẻ trứng rồi nở sau ít phút. Cá không bao giờ chết.',
        'hint',
      );
      if (state.eggs.length) h('div', `Đang có ${state.eggs.length} ổ trứng chờ nở.`, 'hint');
      h('div', 'Mẹo: rê chuột lên cá để xem tuổi, độ lớn và cá no hay đói.', 'hint');
    } else if (id === 'scene') {
      h('h3', 'Bối cảnh');
      const r = row();
      for (const [k, th] of Object.entries(Aq.THEMES)) {
        btn(r, th.name, () => {
          state.theme = k;
          rebuildScape();
          save();
          showPanel('scene');
        }, 'chip' + (state.theme === k ? ' on' : ''));
      }
    } else if (id === 'light') {
      h('h3', 'Ánh sáng');
      const r = row();
      for (const [k, label] of [
        ['auto', 'Theo giờ thật'],
        ['day', 'Ban ngày'],
        ['dusk', 'Hoàng hôn'],
        ['night', 'Ban đêm'],
      ])
        btn(r, label, () => {
          s.light = k;
          save();
          showPanel('light');
        }, 'chip' + (s.light === k ? ' on' : ''));
      const r2 = row();
      r2.innerHTML = '<span>Độ sáng</span>';
      const sl = document.createElement('input');
      sl.type = 'range';
      sl.min = 0.4;
      sl.max = 1.4;
      sl.step = 0.05;
      sl.value = s.brightness;
      sl.oninput = () => {
        s.brightness = +sl.value;
      };
      sl.onchange = save;
      r2.appendChild(sl);
      const r3 = row();
      btn(r3, s.rays ? 'Tắt tia nắng' : 'Bật tia nắng', () => {
        s.rays = !s.rays;
        save();
        showPanel('light');
      });
    } else if (id === 'music') {
      h('h3', 'Âm nhạc');
      const r = row();
      btn(r, s.music ? '⏸ Tắt nhạc' : '▶ Bật nhạc thư giãn', () => {
        s.music = !s.music;
        s.music ? audio.start() : audio.stop();
        save();
        syncToolbar();
        showPanel('music');
      });
      const r2 = row();
      r2.innerHTML = '<span>Âm lượng</span>';
      const sl = document.createElement('input');
      sl.type = 'range';
      sl.min = 0;
      sl.max = 1;
      sl.step = 0.05;
      sl.value = s.volume;
      sl.oninput = () => {
        s.volume = +sl.value;
        audio.setVolume(s.volume);
      };
      sl.onchange = save;
      r2.appendChild(sl);
      h('div', 'Nhạc được tạo ngay trong app: hợp âm êm, tiếng chuông lác đác, tiếng nước và bong bóng.', 'hint');
    } else if (id === 'note') {
      h('h3', 'Ghi chú');
      const ta = document.createElement('textarea');
      ta.value = state.note;
      ta.placeholder = 'Viết gì đó…';
      ta.oninput = () => {
        state.note = ta.value;
        $('sticky').textContent = ta.value;
      };
      ta.onchange = save;
      ta.onclick = (e) => e.stopPropagation();
      p.appendChild(ta);
      const r = row();
      btn(r, s.sticky ? 'Bỏ ghim khỏi bể' : 'Ghim lên bể', () => {
        s.sticky = !s.sticky;
        save();
        syncToolbar();
        showPanel('note');
      });
    } else if (id === 'arrange') {
      h('h3', 'Sắp xếp');
      const r = row();
      btn(r, 'Bố cục mới ngẫu nhiên', () => {
        state.prevSeed = state.seed;
        state.seed = (Math.random() * 1e9) | 0;
        rebuildScape();
        save();
        showPanel('arrange');
      });
      if (state.prevSeed != null)
        btn(r, 'Quay lại bố cục trước', () => {
          [state.seed, state.prevSeed] = [state.prevSeed, state.seed];
          rebuildScape();
          save();
        });
      btn(r, 'Gọi cá lại gần', () => {
        for (const f of fishes) {
          f.tx = W / 2 + (Math.random() - 0.5) * W * 0.3;
          f.ty = (surfaceY() + swimBottom()) / 2 + (Math.random() - 0.5) * 120;
          f.timer = 6;
        }
      });
      h('div', 'Đá, cây và rêu được xếp lại theo kiểu bối cảnh đang chọn. Có thể kéo đồng hồ và ghi chú tới chỗ khác.', 'hint');
    } else if (id === 'wall') {
      h('h3', 'Hình nền');
      const r = row();
      btn(r, 'Chế độ hình nền', () => {
        closePanel();
        setWallpaperMode(true);
      });
      btn(r, 'Lưu ảnh bể (PNG)', () => {
        const a = document.createElement('a');
        a.download = 'ho-thuy-sinh.png';
        a.href = canvas.toDataURL('image/png');
        a.click();
      });
      h('div', 'Chế độ hình nền: toàn màn hình, ẩn thanh công cụ. Nhấn Esc hoặc nháy đúp để hiện lại.', 'hint');
    } else if (id === 'pet') {
      const pc = s.pet;
      h('h3', 'Cá dạo màn hình');
      if (!host) {
        h('div', 'Tính năng này cần bản app desktop (file .exe). Trên trình duyệt chỉ xem được bể.', 'hint');
      } else {
        const r = row();
        btn(r, pc.on ? 'Gọi cá về bể' : 'Thả cá ra màn hình', () => {
          pc.on = !pc.on;
          pushPetConfig();
          save();
          syncToolbar();
          showPanel('pet');
        }, 'chip' + (pc.on ? ' on' : ''));
        const r2 = row();
        r2.innerHTML = '<span>Số cá dạo</span>';
        for (const n of [1, 2, 3])
          btn(r2, String(n), () => {
            pc.count = n;
            pushPetConfig();
            save();
            showPanel('pet');
          }, 'chip' + (pc.count === n ? ' on' : ''));
        h('h4', 'Nhắc cho cá ăn');
        const r3 = row();
        btn(r3, pc.notify ? 'Thông báo Windows: bật' : 'Thông báo Windows: tắt', () => {
          pc.notify = !pc.notify;
          pushPetConfig();
          save();
          showPanel('pet');
        }, 'chip' + (pc.notify ? ' on' : ''));
        btn(r3, pc.kenpets ? 'Nhắc qua KenPets: bật' : 'Nhắc qua KenPets: tắt', () => {
          pc.kenpets = !pc.kenpets;
          pushPetConfig();
          save();
          showPanel('pet');
        }, 'chip' + (pc.kenpets ? ' on' : ''));
        const st = h('div', 'Đang kiểm tra KenPets…', 'hint');
        host.kenpetsStatus().then((ok) => {
          st.textContent = ok ? 'KenPets đang chạy: pet của bạn sẽ nhắc khi cá đói hoặc nước bẩn.' : 'Chưa thấy KenPets đang chạy. Mở KenPets để pet nhắc giúp, hoặc chỉ dùng thông báo.';
        });
        h(
          'div',
          'Cá dạo bơi trên màn hình, không chặn chuột. Bấm vào cá để mở menu: cho ăn, mở bể. Khi cá đói, cá dạo sẽ nói và app nhắc (tối đa 20 phút một lần). ' +
            'Đóng cửa sổ bể thì app vẫn chạy dưới khay hệ thống.',
          'hint',
        );
      }
    }
    syncToolbar();
  }

  function setWallpaperMode(on) {
    document.body.classList.toggle('ui-hidden', on);
    if (on && !document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    if (!on && document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  }

  let toastTimer;
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add('hidden'), 2600);
  }

  // ---------- đồng hồ, trạng thái ----------
  const DAYS = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  function tickUI() {
    const d = new Date();
    $('clock-time').textContent = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    $('clock-date').textContent = `${DAYS[d.getDay()]}, ${d.getDate()} Tháng ${d.getMonth() + 1} ${d.getFullYear()}`;
    const avg = fishes.reduce((s, f) => s + f.full, 0) / (fishes.length || 1);
    const hungry = avg < 0.35;
    const dirty = state.quality < 60 || state.algae.length > 8;
    const lowW = state.level < 85;
    const hint = state.settings.cleaning
      ? 'Giữ chuột để lau rêu và hút cặn'
      : hungry
        ? 'Cá đang đói, nhấn vào bể để cho ăn'
        : dirty
          ? 'Bể hơi bẩn, thử Dọn bể hoặc Thay nước'
          : 'Nhấn vào bể để cho cá ăn';
    $('status').innerHTML =
      `<span>🐟 ${fishes.length} cá${fishes.some((f) => !f.adult) ? ` (${fishes.filter((f) => !f.adult).length} con nhỏ)` : ''}</span>` +
      `<span class="${lowW ? 'warn' : ''}">💧 Nước ${Math.round(state.level)}%</span>` +
      `<span class="${dirty ? 'warn' : ''}">✨ Sạch ${Math.round(state.quality)}%</span>` +
      `<span class="${hungry ? 'warn' : ''}">🍤 No ${Math.round(avg * 100)}%</span>` +
      (state.settings.auto ? '<span>♥ Đang tự chăm</span>' : '') +
      (state.eggs.length ? `<span>🥚 ${state.eggs.length} ổ trứng</span>` : '') +
      `<span>${hint}</span>`;
    syncToolbar();
  }

  function ageText(sec) {
    if (!sec || sec < 3600) return `${Math.max(1, Math.round((sec || 0) / 60))} phút tuổi`;
    if (sec < 86400 * 2) return `${Math.round(sec / 3600)} giờ tuổi`;
    return `${Math.round(sec / 86400)} ngày tuổi`;
  }

  function placeWidget(el, pos, dflt) {
    const p = pos || dflt();
    el.style.left = clamp(p.x, 0, Math.max(0, W - 120)) + 'px';
    el.style.top = clamp(p.y, 0, Math.max(0, H - 80)) + 'px';
  }

  function draggable(el, key) {
    let st = null;
    el.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      st = { dx: e.clientX - el.offsetLeft, dy: e.clientY - el.offsetTop };
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', (e) => {
      if (!st) return;
      el.style.left = e.clientX - st.dx + 'px';
      el.style.top = e.clientY - st.dy + 'px';
    });
    el.addEventListener('pointerup', () => {
      if (!st) return;
      st = null;
      state.settings[key] = { x: el.offsetLeft, y: el.offsetTop };
      save();
    });
    el.addEventListener('click', (e) => e.stopPropagation());
  }

  // ---------- chuột ----------
  canvas.addEventListener('pointerdown', (e) => {
    mouse.down = true;
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    if (openPanel) {
      closePanel();
      return;
    }
    if (state.settings.cleaning) return;
    if (e.clientY > surfaceY()) {
      dropFood(e.clientX, e.clientY);
      if (state.settings.music) audio.bubble();
    }
  });
  window.addEventListener('pointerup', () => (mouse.down = false));
  canvas.addEventListener('pointerleave', () => {
    mouse.x = -999;
    $('tooltip').classList.add('hidden');
  });
  canvas.addEventListener('pointermove', (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    const tip = $('tooltip');
    if (state.settings.cleaning) return tip.classList.add('hidden');
    let hit = null;
    for (const f of fishes) if (Math.hypot(f.x - e.clientX, f.y - e.clientY) < f.L * 0.45) hit = f;
    if (hit) {
      const full = Math.round(hit.full * 100);
      const baby = hit.grow < 0.9 ? ` con · lớn ${Math.round(hit.grow * 100)}%` : '';
      tip.textContent = `${hit.def.name}${baby} · ${ageText(hit.age)} · ${full < 35 ? 'Đói' : 'No'} ${full}%`;
      tip.style.left = e.clientX + 14 + 'px';
      tip.style.top = e.clientY - 30 + 'px';
      tip.classList.remove('hidden');
    } else tip.classList.add('hidden');
  });
  canvas.addEventListener('dblclick', () => {
    if (document.body.classList.contains('ui-hidden')) setWallpaperMode(false);
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      setWallpaperMode(false);
      closePanel();
      if (state.settings.cleaning) onTool('clean');
    }
    if (e.key === 'F11') {
      e.preventDefault();
      document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    }
  });
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement) document.body.classList.remove('ui-hidden');
  });

  // ---------- nối với app desktop: cá dạo màn hình, nhắc nhở ----------
  function notifyHost(kind, text) {
    if (host) host.event({ kind, text });
  }

  function pushPetConfig() {
    if (host) host.setPetConfig(state.settings.pet);
  }

  function hostStatus() {
    const avg = fishes.reduce((s, f) => s + f.full, 0) / (fishes.length || 1);
    // cá dạo: chọn những con to nhất, mỗi loài một con cho đa dạng
    const seen = new Set();
    const pets = [];
    for (const f of [...fishes].filter((f) => !f.def.floor).sort((a, b) => b.L - a.L)) {
      if (seen.has(f.sp)) continue;
      seen.add(f.sp);
      pets.push({ sp: f.sp, ci: f.ci, full: +f.full.toFixed(2) });
    }
    return {
      fish: fishes.length,
      babies: fishes.filter((f) => !f.adult).length,
      eggs: state.eggs.length,
      full: +avg.toFixed(3),
      hungry: avg < 0.35,
      quality: Math.round(state.quality),
      level: Math.round(state.level),
      dirty: state.quality < 50 || state.algae.length > 12,
      pets: pets.slice(0, 3),
    };
  }

  if (host) {
    host.onCommand((cmd) => {
      if (cmd === 'feed') {
        dropFood(W * (0.25 + Math.random() * 0.5), surfaceY() + 20);
        dropFood(W * (0.25 + Math.random() * 0.5), surfaceY() + 20);
      } else if (cmd === 'water') startWaterChange();
      else if (cmd === 'pet-off') {
        state.settings.pet.on = false;
        pushPetConfig();
        save();
        syncToolbar();
        if (openPanel === 'pet') showPanel('pet');
      } else if (cmd === 'pet-on') {
        state.settings.pet.on = true;
        pushPetConfig();
        save();
        syncToolbar();
        if (openPanel === 'pet') showPanel('pet');
      }
    });
    setInterval(() => host.status(hostStatus()), 3000);
  }

  // cửa sổ bị ẩn xuống khay thì requestAnimationFrame dừng: vẫn cho bể sống tiếp bằng bộ đếm giờ
  setInterval(() => {
    if (!document.hidden) return;
    const now = performance.now();
    let el = Math.min(5, (now - last) / 1000);
    last = now;
    while (el > 0) {
      update(Math.min(0.05, el));
      el -= 0.05;
    }
  }, 1000);

  // ---------- khởi động ----------
  window.addEventListener('resize', resize);
  resize();
  makeFishes();
  buildToolbar();
  draggable($('clock'), 'clockPos');
  draggable($('sticky'), 'stickyPos');
  tickUI();
  setInterval(tickUI, 1000);
  if (state.settings.music) {
    // trình duyệt chỉ cho phát âm thanh sau lần nhấn đầu tiên
    const resume = () => {
      audio.start();
      audio.setVolume(state.settings.volume);
      window.removeEventListener('pointerdown', resume);
    };
    window.addEventListener('pointerdown', resume);
  }
  audio.vol = state.settings.volume;
  requestAnimationFrame(frame);
  pushPetConfig();
  if (host) host.status(hostStatus());

  // để chụp màn hình/kiểm thử
  window.__aquarium = { state, fishes: () => fishes, dropFood, startWaterChange, growAlgae, onTool, showPanel, setTime: (t) => (time = t), tryBreed, spawn, hatchEggs, newFish, hostStatus };
})();
