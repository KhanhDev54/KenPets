// Bối cảnh bể: nền nước, đá, nền cát, thảm cây, cây thủy sinh, rêu treo.
// Mọi thứ được vẽ bằng code (không dùng ảnh), toạ độ lưu dạng tỉ lệ 0..1 để co giãn theo cửa sổ.
(function () {
  const Aq = (window.Aq = window.Aq || {});

  Aq.rng = function (a) {
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  const hsl = (h, s, l, a) => (a == null ? `hsl(${h} ${s}% ${l}%)` : `hsl(${h} ${s}% ${l}% / ${a})`);
  Aq.hsl = hsl;

  Aq.THEMES = {
    rung: {
      name: 'Rừng nhiệt đới',
      water: ['#5fd0c0', '#23988f', '#0d5a5a'],
      glow: 'rgba(200,255,235,0.35)',
      sub: ['#4a3e2e', '#2c241a'],
      rock: [150, 8],
      rocks: 5,
      plants: 38,
      weights: { grass: 0.32, stem: 0.3, red: 0.2, fern: 0.18 },
      hanging: true,
      carpet: 1,
      wood: false,
    },
    iwagumi: {
      name: 'Đá Iwagumi',
      water: ['#8fdbe6', '#3aa3b8', '#0f5870'],
      glow: 'rgba(230,250,255,0.4)',
      sub: ['#9c8a68', '#6b5d46'],
      rock: [200, 6],
      rocks: 8,
      plants: 26,
      weights: { grass: 0.7, stem: 0.15, red: 0.0, fern: 0.15 },
      hanging: false,
      carpet: 1.3,
      wood: false,
    },
    dam: {
      name: 'Đầm rêu',
      water: ['#4fa39a', '#1f5f62', '#0a2b33'],
      glow: 'rgba(210,240,200,0.28)',
      sub: ['#3a3024', '#1e1811'],
      rock: [100, 6],
      rocks: 3,
      plants: 30,
      weights: { grass: 0.25, stem: 0.25, red: 0.3, fern: 0.2 },
      hanging: true,
      carpet: 0.7,
      wood: true,
    },
    amazon: {
      name: 'Sông Amazon',
      water: ['#d8b77a', '#8a6a34', '#2e2110'],
      glow: 'rgba(255,225,170,0.35)',
      sub: ['#4a3622', '#22170c'],
      rock: [30, 10],
      rocks: 2,
      plants: 26,
      weights: { grass: 0.05, stem: 0.08, fern: 0.17, vallis: 0.35, crypt: 0.35 },
      hanging: false,
      carpet: 0.3,
      wood: true,
      litter: true,
    },
    suoi: {
      name: 'Suối đá cuội',
      water: ['#b3ecf4', '#52b9cf', '#145a72'],
      glow: 'rgba(240,255,255,0.45)',
      sub: ['#a8987c', '#6e6250'],
      rock: [205, 5],
      rocks: 11,
      plants: 20,
      weights: { grass: 0.3, vallis: 0.45, ball: 0.25 },
      hanging: false,
      carpet: 0.4,
      wood: false,
      pebbles: true,
    },
    halan: {
      name: 'Vườn Hà Lan',
      water: ['#7fe0c4', '#2aa184', '#0b4f46'],
      glow: 'rgba(220,255,230,0.4)',
      sub: ['#3d3226', '#201a12'],
      rock: [150, 8],
      rocks: 1,
      plants: 50,
      weights: { grass: 0.1, stem: 0.38, red: 0.32, crypt: 0.14, ball: 0.06 },
      hanging: false,
      carpet: 1.2,
      wood: false,
    },
  };

  // loại cây có thể trồng (dùng cho bảng Cá và cây)
  Aq.PLANTS = {
    grass: 'Cỏ',
    stem: 'Cây thân',
    red: 'Cây đỏ',
    fern: 'Dương xỉ',
    vallis: 'Hẹ nước',
    crypt: 'Rau mác',
    ball: 'Rêu cầu',
  };

  function pickType(r, w) {
    const keys = Object.keys(w);
    let x = r() * keys.reduce((s, k) => s + w[k], 0);
    for (const k of keys) {
      if ((x -= w[k]) <= 0) return k;
    }
    return 'grass';
  }

  function makePlant(r, type, x, layer) {
    const ranges = { grass: [0.07, 0.2], stem: [0.22, 0.48], red: [0.16, 0.36], fern: [0.1, 0.2], vallis: [0.35, 0.62], crypt: [0.08, 0.17], ball: [0.025, 0.045] };
    const [a, b] = ranges[type] || ranges.grass;
    let h = a + r() * (b - a);
    if (layer === 1) h *= 0.55;
    return {
      type,
      x,
      h,
      layer,
      hue: type === 'fern' ? 120 + r() * 20 : type === 'crypt' ? 60 + r() * 50 : 88 + r() * 40,
      phase: r() * 6.28,
      seed: (r() * 1e9) | 0,
    };
  }
  Aq.makePlant = makePlant;

  Aq.buildScape = function (seed, themeKey, extra) {
    const th = Aq.THEMES[themeKey] || Aq.THEMES.rung;
    const r = Aq.rng(seed);
    const p1 = r() * 6.28,
      p2 = r() * 6.28,
      tilt = (r() - 0.5) * 0.06;
    const subY = (x) => 0.85 + tilt * (x - 0.5) + 0.018 * Math.sin(x * 5 + p1) + 0.009 * Math.sin(x * 13 + p2);

    const rocks = [];
    const nBig = Math.ceil(th.rocks / 3);
    for (let i = 0; i < th.rocks; i++) {
      const big = i < nBig;
      const x = big ? (i % 2 === 0 ? 0.06 + r() * 0.3 : 0.58 + r() * 0.34) : 0.05 + r() * 0.9;
      const w = big ? 0.12 + r() * 0.12 : 0.035 + r() * 0.06;
      const h = big ? 0.15 + r() * 0.17 : 0.035 + r() * 0.06;
      const n = 11;
      const pts = [];
      for (let k = 0; k <= n; k++) {
        const ang = Math.PI + (Math.PI * k) / n;
        const rr = k === 0 || k === n ? 1 : 0.72 + r() * 0.38;
        pts.push([Math.cos(ang) * rr, Math.sin(ang) * rr]);
      }
      rocks.push({ x, w, h, lean: (r() - 0.5) * 0.7, pts, shade: r(), big, seed: (r() * 1e9) | 0 });
    }
    rocks.sort((a, b) => b.h - a.h);

    const plants = [];
    for (let i = 0; i < th.plants; i++) {
      const type = pickType(r, th.weights);
      let x = r();
      const front = (type === 'grass' || type === 'fern' || type === 'crypt' || type === 'ball') && r() < 0.35;
      if (front) x = r() < 0.5 ? r() * 0.25 : 0.75 + r() * 0.25;
      plants.push(makePlant(r, type, x, front ? 1 : 0));
    }
    for (const e of extra || []) {
      const rr = Aq.rng(e.seed);
      plants.push(makePlant(rr, e.type, e.x, 0));
    }
    plants.sort((a, b) => b.h - a.h);

    const moss = [];
    if (th.hanging) {
      const c1 = 0.25 + r() * 0.5;
      const span = 0.25 + r() * 0.2;
      for (let i = 0; i < 46; i++) {
        const x = c1 + (r() - 0.5) * span * 2 + (r() < 0.2 ? (r() - 0.5) * 0.6 : 0);
        moss.push({ x, len: 0.04 + r() * r() * 0.32, phase: r() * 6.28, seed: (r() * 1e9) | 0 });
      }
      moss.branch = { c: c1, span };
    }

    return { seed, theme: themeKey, th, subY, rocks, plants, moss, wood: th.wood ? { seed: (r() * 1e9) | 0 } : null };
  };

  function mk(W, H, dpr) {
    const c = document.createElement('canvas');
    c.width = Math.round(W * dpr);
    c.height = Math.round(H * dpr);
    const x = c.getContext('2d');
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    return [c, x];
  }

  function drawRock(ctx, rk, sc, W, H) {
    const X = rk.x * W;
    const base = sc.subY(rk.x) * H + H * 0.03;
    const rw = (rk.w * W) / 2;
    const rh = rk.h * H;
    const P = rk.pts.map(([px, py]) => [X + px * rw - py * rk.lean * rw * 0.5, base + py * rh]);
    const [hue, sat] = sc.th.rock;
    const l0 = 30 + rk.shade * 18;
    ctx.beginPath();
    ctx.moveTo(P[0][0], base + 20);
    for (const p of P) ctx.lineTo(p[0], p[1]);
    ctx.lineTo(P[P.length - 1][0], base + 20);
    ctx.closePath();
    const g = ctx.createLinearGradient(X - rw, base - rh, X + rw, base);
    g.addColorStop(0, hsl(hue, sat, l0 + 22));
    g.addColorStop(0.45, hsl(hue, sat, l0));
    g.addColorStop(1, hsl(hue, sat + 4, l0 - 18));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    ctx.clip();
    const r = Aq.rng(rk.seed);
    // vân đá
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 9; i++) {
      const y = base - rh * r();
      ctx.strokeStyle = hsl(hue, sat, l0 + (r() < 0.5 ? 18 : -14), 0.35);
      ctx.beginPath();
      ctx.moveTo(X - rw * 1.2, y + (r() - 0.5) * 20);
      ctx.bezierCurveTo(X - rw * 0.3, y - 15 * r(), X + rw * 0.3, y + 15 * r(), X + rw * 1.2, y + (r() - 0.5) * 30);
      ctx.stroke();
    }
    // bóng tối phía dưới
    const sh = ctx.createLinearGradient(0, base - rh * 0.4, 0, base);
    sh.addColorStop(0, 'rgba(0,20,20,0)');
    sh.addColorStop(1, 'rgba(0,20,20,0.45)');
    ctx.fillStyle = sh;
    ctx.fillRect(X - rw * 2, base - rh, rw * 4, rh + 20);
    // rêu bám mép trên
    for (let i = 0; i < rk.pts.length - 1; i++) {
      const a = P[i],
        b = P[i + 1];
      const steps = 14;
      for (let k = 0; k < steps; k++) {
        if (r() < 0.25) continue;
        const t = k / steps;
        const x = a[0] + (b[0] - a[0]) * t + (r() - 0.5) * 4;
        const y = a[1] + (b[1] - a[1]) * t + r() * 7;
        ctx.fillStyle = hsl(85 + r() * 35, 55, 30 + r() * 25, 0.85);
        ctx.beginPath();
        ctx.arc(x, y, 1.5 + r() * 3, 0, 6.28);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawWood(ctx, sc, W, H) {
    const r = Aq.rng(sc.wood.seed);
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const x0 = W * (0.15 + r() * 0.3);
      const y0 = sc.subY(x0 / W) * H + 5;
      const x1 = x0 + W * (0.2 + r() * 0.25);
      const y1 = H * (0.25 + r() * 0.3);
      ctx.strokeStyle = hsl(25, 30, 14 + i * 4);
      ctx.lineWidth = 14 - i * 3;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.bezierCurveTo(x0 + 60, y0 - 80, x1 - 80, y1 + 60, x1, y1);
      ctx.stroke();
      for (let k = 0; k < 3; k++) {
        const t = 0.4 + r() * 0.5;
        const bx = x0 + (x1 - x0) * t,
          by = y0 + (y1 - y0) * t;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.quadraticCurveTo(bx + (r() - 0.3) * 60, by - 40, bx + (r() - 0.2) * 90, by - 60 - r() * 60);
        ctx.stroke();
      }
    }
  }

  Aq.renderStatic = function (sc, W, H, dpr) {
    const [back, b] = mk(W, H, dpr);
    const [front, f] = mk(W, H, dpr);
    const th = sc.th;
    const r = Aq.rng(sc.seed + 7);

    // --- nền nước ---
    const g = b.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, th.water[0]);
    g.addColorStop(0.45, th.water[1]);
    g.addColorStop(1, th.water[2]);
    b.fillStyle = g;
    b.fillRect(0, 0, W, H);
    const rg = b.createRadialGradient(W * 0.55, -H * 0.1, 10, W * 0.55, -H * 0.1, H * 0.9);
    rg.addColorStop(0, th.glow);
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    b.fillStyle = rg;
    b.fillRect(0, 0, W, H);

    // --- cảnh xa mờ ---
    b.save();
    b.filter = 'blur(3px)';
    for (let i = 0; i < 5; i++) {
      const x = r() * W,
        w = W * (0.1 + r() * 0.15),
        h = H * (0.1 + r() * 0.15);
      b.fillStyle = 'rgba(20,70,70,0.22)';
      b.beginPath();
      b.ellipse(x, H * 0.82, w, h, 0, Math.PI, 0);
      b.fill();
    }
    for (let i = 0; i < 240; i++) {
      const x = r() * W;
      const y = H * (0.8 + r() * 0.05);
      const h = H * (0.08 + r() * 0.3);
      const lean = (r() - 0.5) * 40;
      b.fillStyle = hsl(120 + r() * 40, 45, 28 + r() * 18, 0.3);
      b.beginPath();
      b.moveTo(x - 3, y);
      b.quadraticCurveTo(x + lean * 0.3, y - h * 0.5, x + lean, y - h);
      b.quadraticCurveTo(x + lean * 0.3 + 3, y - h * 0.5, x + 3, y);
      b.fill();
    }
    b.restore();

    // --- trước: gỗ, đá, nền, thảm ---
    if (sc.wood) drawWood(f, sc, W, H);
    for (const rk of sc.rocks) drawRock(f, rk, sc, W, H);

    // nền cát
    f.beginPath();
    f.moveTo(0, H);
    for (let x = 0; x <= W; x += 8) f.lineTo(x, sc.subY(x / W) * H);
    f.lineTo(W, H);
    f.closePath();
    const sg = f.createLinearGradient(0, H * 0.8, 0, H);
    sg.addColorStop(0, th.sub[0]);
    sg.addColorStop(1, th.sub[1]);
    f.fillStyle = sg;
    f.fill();
    for (let i = 0; i < W * 1.2; i++) {
      const x = r() * W;
      const y0 = sc.subY(x / W) * H;
      const y = y0 + r() * (H - y0);
      f.fillStyle = hsl(30 + r() * 20, 15 + r() * 15, 20 + r() * 40, 0.5);
      f.beginPath();
      f.arc(x, y, 0.6 + r() * 2.2, 0, 6.28);
      f.fill();
    }

    // sỏi cuội lớn (Suối đá cuội)
    if (th.pebbles) {
      for (let i = 0; i < W / 9; i++) {
        const x = r() * W;
        const y0 = sc.subY(x / W) * H;
        const y = y0 + 2 + r() * (H - y0) * 0.9;
        const rw = 4 + r() * 9;
        const pg = f.createRadialGradient(x - rw * 0.3, y - rw * 0.3, 1, x, y, rw);
        const l = 45 + r() * 30;
        pg.addColorStop(0, hsl(25 + r() * 30, 12 + r() * 15, l + 15));
        pg.addColorStop(1, hsl(25 + r() * 30, 10 + r() * 10, l - 15));
        f.fillStyle = pg;
        f.beginPath();
        f.ellipse(x, y, rw, rw * (0.55 + r() * 0.25), (r() - 0.5) * 0.6, 0, 6.28);
        f.fill();
      }
    }
    // lá khô rụng dưới nền (Sông Amazon)
    if (th.litter) {
      for (let i = 0; i < W / 14; i++) {
        const x = r() * W;
        const y = sc.subY(x / W) * H + 2 + r() * 30;
        const lw = 7 + r() * 9;
        const a = r() * 6.28;
        f.fillStyle = hsl(18 + r() * 20, 45 + r() * 20, 18 + r() * 18, 0.95);
        f.beginPath();
        f.ellipse(x, y, lw, lw * 0.4, a, 0, 6.28);
        f.fill();
        f.strokeStyle = 'rgba(30,15,5,0.5)';
        f.lineWidth = 0.8;
        f.beginPath();
        f.moveTo(x - Math.cos(a) * lw, y - Math.sin(a) * lw);
        f.lineTo(x + Math.cos(a) * lw, y + Math.sin(a) * lw);
        f.stroke();
      }
    }

    // thảm cây (carpet)
    const dens = th.carpet;
    for (let x = -4; x < W + 4; x += 2.2 / dens) {
      const y0 = sc.subY(x / W) * H;
      const tuft = 6 + 10 * (0.5 + 0.5 * Math.sin(x * 0.02 + sc.seed)) * dens;
      for (let k = 0; k < 2; k++) {
        const y = y0 + 4 - r() * tuft;
        f.fillStyle = hsl(88 + r() * 30, 60, 26 + r() * 30, 0.9);
        f.beginPath();
        f.arc(x + (r() - 0.5) * 3, y, 1.2 + r() * 2.2, 0, 6.28);
        f.fill();
      }
    }

    // nhánh gỗ treo rêu phía trên
    if (sc.moss.branch) {
      const { c, span } = sc.moss.branch;
      f.strokeStyle = hsl(28, 25, 16);
      f.lineCap = 'round';
      f.lineWidth = 10;
      f.beginPath();
      f.moveTo(W * (c - span - 0.1), -10);
      f.bezierCurveTo(W * (c - span * 0.5), H * 0.05, W * (c + span * 0.4), H * 0.02, W * (c + span + 0.1), -8);
      f.stroke();
      for (let i = 0; i < 260; i++) {
        const t = r();
        const x = W * (c - span - 0.1 + t * (span * 2 + 0.2));
        const y = H * 0.035 * Math.sin(t * Math.PI) + (r() - 0.3) * 14;
        f.fillStyle = hsl(80 + r() * 35, 50, 22 + r() * 22, 0.9);
        f.beginPath();
        f.arc(x, y, 2 + r() * 4, 0, 6.28);
        f.fill();
      }
    }
    return { back, front };
  };

  // --- Cây chuyển động ---
  function grass(ctx, p, X, Y, Hp, t) {
    const r = Aq.rng(p.seed);
    const n = 12 + ((r() * 10) | 0);
    for (let i = 0; i < n; i++) {
      const bx = X + (r() - 0.5) * 34;
      const bh = Hp * (0.45 + r() * 0.55);
      const lean = (r() - 0.5) * 0.7;
      const sway = Math.sin(t * 0.9 + p.phase + i * 0.7) * bh * 0.08;
      const tx = bx + lean * bh * 0.5 + sway,
        ty = Y - bh;
      const w = 2.5 + r() * 3.5;
      ctx.fillStyle = hsl(p.hue + r() * 15, 55, 28 + r() * 22);
      ctx.beginPath();
      ctx.moveTo(bx - w / 2, Y);
      ctx.quadraticCurveTo(bx + lean * bh * 0.2 - w / 2 + sway * 0.3, Y - bh * 0.55, tx, ty);
      ctx.quadraticCurveTo(bx + lean * bh * 0.2 + w / 2 + sway * 0.3, Y - bh * 0.55, bx + w / 2, Y);
      ctx.fill();
    }
  }

  function stem(ctx, p, X, Y, Hp, t, red) {
    const r = Aq.rng(p.seed);
    const ns = 3 + ((r() * 4) | 0);
    for (let s = 0; s < ns; s++) {
      const sx = X + (r() - 0.5) * 30;
      const hs = Hp * (0.6 + r() * 0.4);
      const n = 12;
      const pts = [];
      for (let k = 0; k <= n; k++) {
        const fr = k / n;
        const sw = Math.sin(t * 0.7 + p.phase + s) * hs * 0.06 * fr * fr + Math.sin(t * 1.3 + k * 0.5 + s) * 1.2 * fr;
        pts.push([sx + sw + (r() - 0.5) * 2, Y - fr * hs]);
      }
      ctx.strokeStyle = red ? hsl(15, 40, 28) : hsl(p.hue, 40, 26);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (const q of pts) ctx.lineTo(q[0], q[1]);
      ctx.stroke();
      for (let k = 1; k <= n; k++) {
        const fr = k / n;
        const [x, y] = pts[k];
        const L = (red ? 9 : 12) * (1.15 - fr * 0.5) + r() * 3;
        const hue = red ? 105 - 100 * Math.min(1, fr * 1.4) : p.hue + fr * 10;
        const light = red ? 30 + fr * 18 : 26 + fr * 22;
        ctx.fillStyle = hsl((hue + 360) % 360, red ? 65 : 55, light);
        for (const side of [-1, 1]) {
          const ang = side * (0.6 + r() * 0.5) - Math.PI / 2 + Math.sin(t + k + s) * 0.08;
          ctx.beginPath();
          ctx.ellipse(x + Math.cos(ang) * L * 0.5, y + Math.sin(ang) * L * 0.5, L * 0.55, L * 0.2, ang, 0, 6.28);
          ctx.fill();
        }
      }
    }
  }

  function fern(ctx, p, X, Y, Hp, t) {
    const r = Aq.rng(p.seed);
    const n = 5 + ((r() * 4) | 0);
    for (let i = 0; i < n; i++) {
      const ang = -Math.PI / 2 + (r() - 0.5) * 1.6 + Math.sin(t * 0.6 + p.phase + i) * 0.05;
      const L = Hp * (0.6 + r() * 0.4);
      const w = L * (0.12 + r() * 0.05);
      const tx = X + Math.cos(ang) * L,
        ty = Y + Math.sin(ang) * L;
      const nx = -Math.sin(ang) * w,
        ny = Math.cos(ang) * w;
      const mx = (X + tx) / 2,
        my = (Y + ty) / 2;
      ctx.fillStyle = hsl(p.hue, 45, 16 + r() * 12);
      ctx.beginPath();
      ctx.moveTo(X, Y);
      ctx.quadraticCurveTo(mx + nx, my + ny, tx, ty);
      ctx.quadraticCurveTo(mx - nx, my - ny, X, Y);
      ctx.fill();
      ctx.strokeStyle = hsl(p.hue, 35, 34, 0.7);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(X, Y);
      ctx.lineTo(tx, ty);
      ctx.stroke();
    }
  }

  function vallis(ctx, p, X, Y, Hp, t) {
    const r = Aq.rng(p.seed);
    const n = 6 + ((r() * 6) | 0);
    for (let i = 0; i < n; i++) {
      const bx = X + (r() - 0.5) * 26;
      const bh = Hp * (0.6 + r() * 0.4);
      const w = 3 + r() * 2.5;
      ctx.fillStyle = hsl(p.hue + r() * 12, 48, 30 + r() * 18, 0.92);
      ctx.beginPath();
      const pts = [];
      for (let k = 0; k <= 10; k++) {
        const fr = k / 10;
        const sw = Math.sin(t * 0.8 + p.phase + i * 0.9 + fr * 2.4) * bh * 0.07 * fr + (r() - 0.5) * 0.6;
        pts.push([bx + sw + fr * fr * (i % 2 ? 1 : -1) * bh * 0.12, Y - fr * bh]);
      }
      ctx.moveTo(pts[0][0] - w / 2, Y);
      for (const [x, y] of pts) ctx.lineTo(x - w / 2, y);
      for (let k = pts.length - 1; k >= 0; k--) ctx.lineTo(pts[k][0] + w / 2, pts[k][1]);
      ctx.closePath();
      ctx.fill();
    }
  }

  function crypt(ctx, p, X, Y, Hp, t) {
    const r = Aq.rng(p.seed);
    const n = 5 + ((r() * 5) | 0);
    for (let i = 0; i < n; i++) {
      const ang = -Math.PI / 2 + (r() - 0.5) * 1.9 + Math.sin(t * 0.5 + p.phase + i) * 0.04;
      const L = Hp * (0.6 + r() * 0.4);
      const stemL = L * 0.35;
      const sx = X + Math.cos(ang) * stemL,
        sy = Y + Math.sin(ang) * stemL;
      ctx.strokeStyle = hsl(p.hue - 30, 35, 24);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(X, Y);
      ctx.lineTo(sx, sy);
      ctx.stroke();
      const lw = L * 0.65,
        lh = L * 0.2;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(ang);
      const g = ctx.createLinearGradient(0, -lh, 0, lh);
      g.addColorStop(0, hsl(p.hue, 40, 34 + r() * 10));
      g.addColorStop(1, hsl(p.hue - 40, 45, 22));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (let k = 0; k <= 8; k++) ctx.lineTo((lw * k) / 8, -lh * Math.sin((Math.PI * k) / 8) * (1 + 0.12 * Math.sin(k * 2.3)));
      for (let k = 8; k >= 0; k--) ctx.lineTo((lw * k) / 8, lh * Math.sin((Math.PI * k) / 8) * (1 + 0.12 * Math.cos(k * 2.1)));
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,230,200,0.25)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(lw, 0);
      ctx.stroke();
      ctx.restore();
    }
  }

  function ball(ctx, p, X, Y, Hp, t) {
    const r = Aq.rng(p.seed);
    const R = Hp * 0.55;
    const cy = Y - R * 0.75 + Math.sin(t * 0.4 + p.phase) * 0.6;
    const g = ctx.createRadialGradient(X - R * 0.35, cy - R * 0.35, R * 0.1, X, cy, R);
    g.addColorStop(0, hsl(105, 55, 42));
    g.addColorStop(1, hsl(115, 55, 16));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(X, cy, R, 0, 6.28);
    ctx.fill();
    for (let i = 0; i < 40; i++) {
      const a = r() * 6.28,
        rr = R * (0.7 + r() * 0.35);
      ctx.fillStyle = hsl(95 + r() * 25, 50, 25 + r() * 25, 0.8);
      ctx.beginPath();
      ctx.arc(X + Math.cos(a) * rr, cy + Math.sin(a) * rr, 0.8 + r() * 1.4, 0, 6.28);
      ctx.fill();
    }
  }

  Aq.drawPlants = function (ctx, sc, W, H, t, layer) {
    const k = Math.min(1.25, H / 800);
    for (const p of sc.plants) {
      if (p.layer !== layer) continue;
      const X = p.x * W;
      const Y = sc.subY(p.x) * H + 6;
      const Hp = p.h * H;
      if (p.type === 'grass') grass(ctx, p, X, Y, Hp, t);
      else if (p.type === 'stem') stem(ctx, p, X, Y, Hp, t, false);
      else if (p.type === 'red') stem(ctx, p, X, Y, Hp, t, true);
      else if (p.type === 'vallis') vallis(ctx, p, X, Y, Hp, t);
      else if (p.type === 'crypt') crypt(ctx, p, X, Y, Hp * k, t);
      else if (p.type === 'ball') ball(ctx, p, X, Y, Hp, t);
      else fern(ctx, p, X, Y, Hp * k * 0.9, t);
    }
  };

  Aq.drawMoss = function (ctx, sc, W, H, t) {
    if (!sc.moss.length) return;
    const { c, span } = sc.moss.branch;
    for (const m of sc.moss) {
      const r = Aq.rng(m.seed);
      const x0 = m.x * W;
      const rel = (m.x - (c - span - 0.1)) / (span * 2 + 0.2);
      const y0 = H * 0.035 * Math.sin(Math.max(0, Math.min(1, rel)) * Math.PI);
      const len = m.len * H;
      const n = 9;
      let px = x0,
        py = y0;
      ctx.strokeStyle = hsl(95, 35, 22, 0.85);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(px, py);
      const pts = [];
      for (let k = 1; k <= n; k++) {
        const x = x0 + Math.sin(t * 0.6 + m.phase + k * 0.35) * k * 1.3;
        const y = y0 + (len * k) / n;
        ctx.lineTo(x, y);
        pts.push([x, y]);
      }
      ctx.stroke();
      for (const [x, y] of pts) {
        ctx.fillStyle = hsl(80 + r() * 35, 45, 22 + r() * 22, 0.85);
        ctx.beginPath();
        ctx.arc(x + (r() - 0.5) * 5, y, 1.5 + r() * 3, 0, 6.28);
        ctx.fill();
      }
    }
  };
})();
