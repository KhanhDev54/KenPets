// Cá: hình vẽ bằng code (9 loài, kể cả cá chuột đáy và tép), cách bơi, lớn lên theo thời gian.
(function () {
  const Aq = (window.Aq = window.Aq || {});
  const TAU = Math.PI * 2;

  Aq.SPECIES = {
    betta: {
      name: 'Cá Betta',
      size: [46, 60],
      speed: 34,
      depth: [0.12, 0.6],
      colors: [
        ['#d3172a', '#ff5a4a', '#7c0c18'],
        ['#1c3bd0', '#5b86ff', '#0a1a6e'],
        ['#7a2bbf', '#c77dff', '#3a0f6e'],
        ['#f4eee8', '#ff3a3a', '#c41c2c'],
      ],
    },
    discus: {
      name: 'Cá Đĩa',
      size: [52, 68],
      speed: 26,
      depth: [0.25, 0.7],
      colors: [
        ['#ff4a24', '#fff0dc', '#c8200f', 'stripe'],
        ['#ff7a2a', '#ffd9a8', '#e0400f', 'dot'],
        ['#f6f1e6', '#e3242b', '#b81d22', 'dot'],
        ['#1eb5b0', '#ff8a3d', '#0b6f6c', 'stripe'],
      ],
    },
    guppy: {
      name: 'Cá Bảy màu',
      size: [22, 30],
      speed: 52,
      depth: [0.1, 0.65],
      colors: [
        ['#c9d4dc', '#ff4d2e', '#ffb02e'],
        ['#c9d4dc', '#2e6bff', '#21d4ff'],
        ['#d6dde2', '#ff2e7a', '#ffd23b'],
        ['#c9d4dc', '#ff7b22', '#ff2e2e'],
      ],
    },
    goldfish: {
      name: 'Cá Vàng',
      size: [40, 54],
      speed: 28,
      depth: [0.3, 0.75],
      colors: [
        ['#ff7a1a', '#ffb14a', '#e0520a'],
        ['#ff5a1a', '#fff4ea', '#ffffff'],
        ['#ffd23a', '#fff0b0', '#f0a010'],
      ],
    },
    neon: {
      name: 'Cá Neon',
      size: [16, 20],
      speed: 58,
      depth: [0.35, 0.7],
      school: true,
      colors: [['#bfcad2', '#19d2ff', '#ff2440']],
    },
    angel: {
      name: 'Cá Ông Tiên',
      size: [44, 58],
      speed: 22,
      depth: [0.15, 0.55],
      eggs: true,
      colors: [
        ['#d9dde0', '#1c1c22', '#f2f4f5'],
        ['#26262c', '#0c0c10', '#4a4a55'],
        ['#f3d27a', '#e07a1a', '#fff2c4'],
        ['#f4f1ea', '#e2431c', '#ffffff'],
      ],
    },
    platy: {
      name: 'Cá Hồng Kim',
      size: [22, 28],
      speed: 40,
      depth: [0.2, 0.7],
      live: true,
      colors: [
        ['#ff3b20', '#ff8a3c', '#2a2a2a'],
        ['#ffb21e', '#ff5a1a', '#ff3b20'],
        ['#ffd84a', '#1e1e22', '#ffd84a'],
        ['#ff6a3c', '#ffe1c8', '#ffd0a8'],
      ],
    },
    cory: {
      name: 'Cá Chuột',
      size: [22, 30],
      speed: 24,
      depth: [0.95, 1],
      floor: true,
      eggs: true,
      colors: [
        ['#a07a4a', '#3c5a46', '#d8c8a8'],
        ['#f2e2d4', '#f7c8b8', '#ffffff'],
        ['#ece6dc', '#1a1a1e', '#f8f4ee'],
      ],
    },
    shrimp: {
      name: 'Tép Đỏ',
      size: [15, 19],
      speed: 12,
      depth: [1, 1],
      floor: true,
      crawl: true,
      eggs: true,
      colors: [
        ['#e3242b', '#ff6a5a', '#9a0f16'],
        ['#2a5ad8', '#6a9cff', '#123088'],
        ['#ffc21a', '#fff07a', '#c88a00'],
      ],
    },
  };

  // thời gian (giây, theo nhịp thật) để cá con lớn hết cỡ và chu kỳ sinh sản trung bình
  Aq.GROW_TIME = 6 * 3600;
  Aq.BREED_TIME = 3 * 3600;
  Aq.BABY = 0.35; // cá con mới nở to bằng 35% cá trưởng thành

  let nextId = 1;
  Aq.fishScale = 1;

  class Fish {
    constructor(data, W, H, top, bottom) {
      const sp = Aq.SPECIES[data.sp];
      this.id = nextId++;
      this.sp = data.sp;
      this.def = sp;
      this.ci = data.ci % sp.colors.length;
      this.col = sp.colors[this.ci];
      this.base = data.size;
      this.grow = data.grow == null ? 1 : data.grow;
      this.age = data.age || 0;
      this.full = data.full == null ? 0.8 : data.full;
      this.love = 0; // > 0: đang tỏ tình (hiện tim)
      this.x = 60 + Math.random() * (W - 120);
      this.y = top + Math.random() * Math.max(10, bottom - top);
      this.vx = (Math.random() - 0.5) * 20;
      this.vy = 0;
      this.face = this.vx >= 0 ? 1 : -1;
      this.phase = Math.random() * TAU;
      this.tx = this.x;
      this.ty = this.y;
      this.timer = 0;
      this.ox = (Math.random() - 0.5) * 90;
      this.oy = (Math.random() - 0.5) * 50;
    }

    get L() {
      return this.base * (Aq.BABY + (1 - Aq.BABY) * this.grow) * Aq.fishScale;
    }

    get adult() {
      return this.grow >= 0.9;
    }

    save() {
      const o = { sp: this.sp, ci: this.ci, size: Math.round(this.base), full: +this.full.toFixed(3) };
      if (this.grow < 1) o.grow = +this.grow.toFixed(4);
      if (this.age) o.age = Math.round(this.age);
      return o;
    }

    update(dt, w) {
      const sp = this.def;
      const night = w.night;
      let maxV = sp.speed * (night ? 0.55 : 1) * (0.8 + this.L / 120);
      this.full = Math.max(0, this.full - dt / 2700);
      // lớn lên khi được ăn no (nhịp sống nhanh thì lớn nhanh hơn)
      const pace = w.pace || 1;
      this.age += dt * pace;
      if (this.grow < 1 && this.full > 0.3) this.grow = Math.min(1, this.grow + (dt * pace) / Aq.GROW_TIME);
      if (this.love > 0) this.love -= dt;
      const ground = (x) => (w.ground ? w.ground(x) : w.bottom + 20);

      // tìm thức ăn
      let food = null;
      if (this.full < 0.92 && w.food.length) {
        let best = 1e9;
        for (const f of w.food) {
          const d = Math.hypot(f.x - this.x, f.y - this.y);
          if (d < best && d < 520) {
            best = d;
            food = f;
          }
        }
      }
      if (food) {
        this.tx = food.x;
        this.ty = food.y;
        maxV *= 2;
        if (Math.hypot(food.x - this.x - this.face * this.L * 0.4, food.y - this.y) < Math.max(10, this.L * 0.32)) {
          food.eaten = true;
          this.full = Math.min(1, this.full + 0.22);
          w.onEat(this);
        }
      } else if (sp.school && w.school) {
        this.tx = w.school.x + this.ox;
        this.ty = w.school.y + this.oy;
      } else if (this.mate && this.love > 0) {
        this.tx = this.mate.x - this.mate.face * this.L * 0.6;
        this.ty = this.mate.y;
      } else {
        this.timer -= dt;
        if (this.timer <= 0 || Math.hypot(this.tx - this.x, this.ty - this.y) < 20) {
          const [d0, d1] = sp.depth;
          const span = w.bottom - w.top;
          this.tx = 50 + Math.random() * (w.W - 100);
          this.ty = sp.floor ? ground(this.tx) : w.top + span * (d0 + Math.random() * (d1 - d0));
          this.timer = sp.crawl ? 2 + Math.random() * 10 : 4 + Math.random() * 8;
          if (sp.crawl && Math.random() < 0.6) this.tx = this.x + (Math.random() - 0.5) * 80; // tép bò từng đoạn ngắn
        }
      }
      if (sp.floor) {
        // cá đáy, tép: sát nền, chỉ ngoi lên khi giành thức ăn đang chìm
        const g = ground(this.tx) - this.L * (sp.crawl ? 0.18 : 0.28);
        this.ty = food && !food.settled ? Math.max(w.top + this.L, Math.min(g, this.ty)) : g;
      } else this.ty = Math.max(w.top + this.L * 0.4, Math.min(w.bottom - this.L * 0.3, this.ty));

      const dx = this.tx - this.x,
        dy = this.ty - this.y;
      const d = Math.hypot(dx, dy) || 1;
      const slow = Math.min(1, d / 80);
      const dvx = (dx / d) * maxV * slow,
        dvy = (dy / d) * maxV * slow * 0.6;
      const k = Math.min(1, dt * (food ? 2.2 : 0.9));
      this.vx += (dvx - this.vx) * k;
      this.vy += (dvy - this.vy) * k;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.x = Math.max(this.L * 0.5, Math.min(w.W - this.L * 0.5, this.x));
      this.y = Math.max(w.top + 6, Math.min(sp.floor ? ground(this.x) - this.L * 0.12 : w.bottom, this.y));

      if (Math.abs(this.vx) > 4) {
        const tf = this.vx > 0 ? 1 : -1;
        this.face += (tf - this.face) * Math.min(1, dt * 3.5);
      }
      const sp2 = Math.hypot(this.vx, this.vy);
      this.phase += dt * (2.5 + (sp2 / maxV) * 6);

      // thải
      if (this.full > 0.5 && Math.random() < dt / 120) w.onPoop(this);
    }

    draw(ctx) {
      ctx.save();
      ctx.translate(this.x, this.y);
      const tilt = Math.max(-0.4, Math.min(0.4, Math.atan2(this.vy, Math.abs(this.vx) + 8) * 0.6));
      ctx.scale(this.face, 1);
      ctx.rotate(tilt * (this.face >= 0 ? 1 : 1));
      const f = Math.abs(this.face);
      ctx.scale(0.35 + 0.65 * f, 1);
      DRAW[this.sp](ctx, this.L, this.col, this.phase);
      ctx.restore();
      if (this.love > 0) heart(ctx, this.x, this.y - this.L * 0.5 - 6 - (3 - this.love) * 4, Math.min(1, this.love));
    }
  }
  Aq.Fish = Fish;

  function heart(ctx, x, y, a) {
    ctx.save();
    ctx.globalAlpha = a * 0.9;
    ctx.fillStyle = '#ff6b8a';
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.moveTo(0, 3);
    ctx.bezierCurveTo(-7, -2, -3, -8, 0, -4);
    ctx.bezierCurveTo(3, -8, 7, -2, 0, 3);
    ctx.fill();
    ctx.restore();
  }

  // vẽ một con cá ở toạ độ cho trước (dùng cho cửa sổ cá dạo màn hình và biểu tượng)
  Aq.drawFishAt = function (ctx, sp, ci, L, x, y, face, phase) {
    const def = Aq.SPECIES[sp];
    if (!def) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(face, 1);
    DRAW[sp](ctx, L, def.colors[ci % def.colors.length], phase);
    ctx.restore();
  };

  // ---------- vẽ ----------
  function bodyPath(ctx, L, H, tail = 0.42) {
    ctx.beginPath();
    ctx.moveTo(L * 0.5, 0);
    ctx.bezierCurveTo(L * 0.47, -H * 0.85, L * 0.08, -H, -L * 0.15, -H * 0.72);
    ctx.quadraticCurveTo(-L * (tail - 0.04), -H * 0.28, -L * tail, 0);
    ctx.quadraticCurveTo(-L * (tail - 0.04), H * 0.28, -L * 0.15, H * 0.72);
    ctx.bezierCurveTo(L * 0.08, H, L * 0.47, H * 0.85, L * 0.5, 0);
    ctx.closePath();
  }

  function bodyFill(ctx, L, H, top, belly) {
    const g = ctx.createLinearGradient(0, -H, 0, H);
    g.addColorStop(0, top);
    g.addColorStop(0.55, belly);
    g.addColorStop(1, belly);
    return g;
  }

  function eye(ctx, x, y, r, iris) {
    ctx.fillStyle = iris || '#f5f2e8';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#0b0b10';
    ctx.beginPath();
    ctx.arc(x + r * 0.15, y, r * 0.6, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(x + r * 0.35, y - r * 0.3, r * 0.22, 0, TAU);
    ctx.fill();
  }

  // quạt đuôi có mép gợn
  function fan(ctx, R, spread, ph, ripple, c1, c2, alpha) {
    const g = ctx.createRadialGradient(0, 0, R * 0.05, 0, 0, R);
    g.addColorStop(0, c1);
    g.addColorStop(1, c2);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    const n = 22;
    for (let i = 0; i <= n; i++) {
      const a = Math.PI - spread + (2 * spread * i) / n;
      const rr = R * (1 + ripple * Math.sin(i * 1.7 + ph * 1.3) + ripple * 0.6 * Math.sin(i * 3.1 - ph));
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = alpha * 0.35;
    ctx.strokeStyle = c2;
    ctx.lineWidth = 0.8;
    for (let i = 1; i < n; i += 2) {
      const a = Math.PI - spread + (2 * spread * i) / n;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * R * 0.95, Math.sin(a) * R * 0.95);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function pectoral(ctx, L, H, ph, col) {
    ctx.save();
    ctx.translate(L * 0.14, H * 0.35);
    ctx.rotate(0.6 + Math.sin(ph * 1.6) * 0.35);
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(-L * 0.08, 0, L * 0.1, L * 0.04, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  const DRAW = {
    betta(ctx, L, c, ph) {
      const H = L * 0.17;
      const flap = Math.sin(ph) * 0.28;
      // vây lưng
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = c[0];
      ctx.beginPath();
      ctx.moveTo(L * 0.05, -H * 0.9);
      ctx.bezierCurveTo(-L * 0.1, -H * 3.2 + Math.sin(ph) * 3, -L * 0.45, -H * 3 + Math.sin(ph + 1) * 4, -L * 0.62, -H * 1.2);
      ctx.lineTo(-L * 0.32, -H * 0.4);
      ctx.closePath();
      ctx.fill();
      // vây hậu môn dài
      ctx.beginPath();
      ctx.moveTo(L * 0.15, H * 0.8);
      ctx.bezierCurveTo(-L * 0.05, H * 4 + Math.sin(ph + 2) * 4, -L * 0.5, H * 3.6 + Math.sin(ph + 3) * 5, -L * 0.68, H * 1.4);
      ctx.lineTo(-L * 0.34, H * 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      // đuôi
      ctx.save();
      ctx.translate(-L * 0.38, 0);
      ctx.rotate(flap);
      fan(ctx, L * 0.75, 1.15, ph, 0.07, c[0], c[1], 0.88);
      ctx.restore();
      // vây bụng sợi
      ctx.strokeStyle = c[0];
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.8;
      ctx.beginPath();
      ctx.moveTo(L * 0.18, H * 0.8);
      ctx.quadraticCurveTo(L * 0.1, H * 2.5, -L * 0.05 + Math.sin(ph) * 3, H * 3.4);
      ctx.stroke();
      ctx.globalAlpha = 1;
      // thân
      bodyPath(ctx, L, H, 0.4);
      ctx.fillStyle = bodyFill(ctx, L, H, c[2], c[0]);
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = c[1];
      for (let i = 0; i < 7; i++) {
        ctx.beginPath();
        ctx.arc(-L * 0.25 + i * L * 0.08, (i % 2 ? -1 : 1) * H * 0.2, L * 0.05, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      pectoral(ctx, L, H, ph, c[1]);
      eye(ctx, L * 0.33, -H * 0.15, L * 0.05);
    },

    discus(ctx, L, c, ph) {
      const H = L * 0.42;
      // vây viền
      ctx.save();
      ctx.globalAlpha = 0.8;
      ctx.fillStyle = c[2];
      ctx.beginPath();
      ctx.ellipse(-L * 0.04, 0, L * 0.47, H * 1.15 + Math.sin(ph) * 0.8, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.translate(-L * 0.42, 0);
      ctx.rotate(Math.sin(ph) * 0.3);
      fan(ctx, L * 0.22, 0.8, ph, 0.04, c[2], c[0], 0.8);
      ctx.restore();
      // thân tròn
      ctx.beginPath();
      ctx.ellipse(0, 0, L * 0.45, H, 0, 0, TAU);
      ctx.fillStyle = bodyFill(ctx, L, H, c[0], c[0]);
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = c[1];
      ctx.fillStyle = c[1];
      if (c[3] === 'stripe') {
        ctx.lineWidth = L * 0.035;
        for (let i = -5; i <= 5; i++) {
          ctx.beginPath();
          for (let x = -L * 0.5; x <= L * 0.5; x += 3) {
            const y = i * H * 0.19 + Math.sin(x * 0.18 + i * 1.7) * H * 0.07;
            x === -L * 0.5 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      } else {
        const r = Aq.rng(Math.round(L * 7));
        for (let i = 0; i < 70; i++) {
          ctx.beginPath();
          ctx.arc((r() - 0.5) * L, (r() - 0.5) * 2 * H, L * (0.018 + r() * 0.03), 0, TAU);
          ctx.fill();
        }
      }
      const sh = ctx.createLinearGradient(0, -H, 0, H);
      sh.addColorStop(0, 'rgba(255,255,255,0.18)');
      sh.addColorStop(1, 'rgba(0,0,0,0.2)');
      ctx.fillStyle = sh;
      ctx.fillRect(-L, -H, 2 * L, 2 * H);
      ctx.restore();
      pectoral(ctx, L, H * 0.6, ph, c[1]);
      eye(ctx, L * 0.3, -H * 0.12, L * 0.055, '#e3262b');
    },

    guppy(ctx, L, c, ph) {
      const H = L * 0.15;
      ctx.save();
      ctx.translate(-L * 0.35, 0);
      ctx.rotate(Math.sin(ph) * 0.35);
      fan(ctx, L * 0.62, 0.7, ph, 0.05, c[1], c[2], 0.92);
      // đốm trên đuôi
      const r = Aq.rng(Math.round(L * 13));
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      for (let i = 0; i < 6; i++) {
        const a = Math.PI + (r() - 0.5) * 1.1,
          rr = L * (0.2 + r() * 0.35);
        ctx.beginPath();
        ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, L * 0.025, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = c[1];
      ctx.beginPath();
      ctx.moveTo(-L * 0.02, -H * 0.8);
      ctx.quadraticCurveTo(-L * 0.25, -H * 2.6, -L * 0.36, -H * 0.6);
      ctx.fill();
      ctx.globalAlpha = 1;
      bodyPath(ctx, L, H, 0.36);
      ctx.fillStyle = bodyFill(ctx, L, H, '#8b97a1', c[0]);
      ctx.fill();
      ctx.fillStyle = c[1];
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.ellipse(-L * 0.18, 0, L * 0.12, H * 0.5, 0, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
      eye(ctx, L * 0.32, -H * 0.15, L * 0.06);
    },

    goldfish(ctx, L, c, ph) {
      const H = L * 0.3;
      for (const s of [-1, 1]) {
        ctx.save();
        ctx.translate(-L * 0.36, 0);
        ctx.rotate(Math.sin(ph + s * 0.4) * 0.3 + s * 0.35);
        fan(ctx, L * 0.62, 0.45, ph + s, 0.08, c[0], c[1], 0.7);
        ctx.restore();
      }
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = c[0];
      ctx.beginPath();
      ctx.moveTo(L * 0.12, -H * 0.9);
      ctx.quadraticCurveTo(-L * 0.12, -H * 2, -L * 0.3, -H * 0.6);
      ctx.fill();
      ctx.globalAlpha = 1;
      bodyPath(ctx, L, H, 0.38);
      ctx.fillStyle = bodyFill(ctx, L, H, c[2], c[0]);
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = c[1];
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.ellipse(L * 0.05, H * 0.45, L * 0.3, H * 0.5, 0, 0, TAU);
      ctx.fill();
      if (c[2] === '#ffffff') {
        ctx.globalAlpha = 0.8;
        ctx.beginPath();
        ctx.ellipse(-L * 0.15, -H * 0.3, L * 0.18, H * 0.45, 0.4, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      // vảy
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 0.8;
      for (let i = 0; i < 5; i++)
        for (let j = -1; j <= 1; j++) {
          ctx.beginPath();
          ctx.arc(-L * 0.12 + i * L * 0.08, j * H * 0.35, L * 0.045, -1.2, 1.2);
          ctx.stroke();
        }
      pectoral(ctx, L, H, ph, c[1]);
      eye(ctx, L * 0.3, -H * 0.2, L * 0.06);
    },

    neon(ctx, L, c, ph) {
      const H = L * 0.16;
      ctx.save();
      ctx.translate(-L * 0.38, 0);
      ctx.rotate(Math.sin(ph) * 0.3);
      ctx.fillStyle = 'rgba(200,220,230,0.5)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-L * 0.25, -H * 1.4);
      ctx.lineTo(-L * 0.15, 0);
      ctx.lineTo(-L * 0.25, H * 1.4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      bodyPath(ctx, L, H, 0.4);
      ctx.fillStyle = bodyFill(ctx, L, H, '#4b5964', c[0]);
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = c[2];
      ctx.fillRect(-L * 0.45, 0, L * 0.5, H);
      ctx.fillStyle = c[1];
      ctx.shadowColor = c[1];
      ctx.shadowBlur = 6;
      ctx.fillRect(-L * 0.42, -H * 0.38, L * 0.85, H * 0.36);
      ctx.restore();
      eye(ctx, L * 0.32, -H * 0.1, L * 0.07);
    },

    angel(ctx, L, c, ph) {
      const H = L * 0.36;
      // vây lưng và vây hậu môn cao vút
      ctx.save();
      ctx.globalAlpha = 0.82;
      ctx.fillStyle = c[0];
      ctx.beginPath();
      ctx.moveTo(L * 0.12, -H * 0.8);
      ctx.quadraticCurveTo(-L * 0.05, -H * 2.2, -L * 0.42 + Math.sin(ph) * 2, -H * 2.6);
      ctx.quadraticCurveTo(-L * 0.2, -H * 1.2, -L * 0.3, -H * 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(L * 0.12, H * 0.8);
      ctx.quadraticCurveTo(-L * 0.05, H * 2.2, -L * 0.42 + Math.sin(ph + 1) * 2, H * 2.6);
      ctx.quadraticCurveTo(-L * 0.2, H * 1.2, -L * 0.3, H * 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      // sợi vây bụng
      ctx.strokeStyle = c[0];
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(L * 0.2, H * 0.6);
      ctx.quadraticCurveTo(L * 0.12, H * 1.8, L * 0.02 + Math.sin(ph) * 3, H * 2.6);
      ctx.stroke();
      ctx.save();
      ctx.translate(-L * 0.34, 0);
      ctx.rotate(Math.sin(ph) * 0.25);
      fan(ctx, L * 0.3, 0.7, ph, 0.04, c[0], c[2], 0.75);
      ctx.restore();
      // thân hình thoi
      ctx.beginPath();
      ctx.moveTo(L * 0.42, 0);
      ctx.quadraticCurveTo(L * 0.3, -H * 1.05, -L * 0.05, -H);
      ctx.quadraticCurveTo(-L * 0.3, -H * 0.6, -L * 0.34, 0);
      ctx.quadraticCurveTo(-L * 0.3, H * 0.6, -L * 0.05, H);
      ctx.quadraticCurveTo(L * 0.3, H * 1.05, L * 0.42, 0);
      ctx.closePath();
      ctx.fillStyle = bodyFill(ctx, L, H, c[2], c[0]);
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = c[1];
      ctx.globalAlpha = 0.85;
      if (c[1] === '#e2431c' || c[1] === '#e07a1a') {
        // mảng màu kiểu koi
        const r = Aq.rng(Math.round(L * 11));
        for (let i = 0; i < 5; i++) {
          ctx.beginPath();
          ctx.ellipse((r() - 0.5) * L * 0.6, (r() - 0.5) * H * 1.6, L * (0.06 + r() * 0.08), H * (0.2 + r() * 0.2), r() * 3, 0, TAU);
          ctx.fill();
        }
      } else {
        for (const x of [0.18, -0.02, -0.22]) ctx.fillRect(L * x - L * 0.025, -H * 1.2, L * 0.05, H * 2.4);
      }
      ctx.restore();
      eye(ctx, L * 0.27, -H * 0.2, L * 0.05, '#c8302a');
    },

    platy(ctx, L, c, ph) {
      const H = L * 0.24;
      ctx.save();
      ctx.translate(-L * 0.36, 0);
      ctx.rotate(Math.sin(ph) * 0.35);
      fan(ctx, L * 0.3, 0.6, ph, 0.03, c[2], c[1], 0.9);
      ctx.restore();
      ctx.fillStyle = c[1];
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.moveTo(L * 0.05, -H * 0.85);
      ctx.quadraticCurveTo(-L * 0.12, -H * 1.9, -L * 0.28, -H * 0.6);
      ctx.fill();
      ctx.globalAlpha = 1;
      bodyPath(ctx, L, H, 0.38);
      ctx.fillStyle = bodyFill(ctx, L, H, c[1], c[0]);
      ctx.fill();
      ctx.save();
      ctx.clip();
      const sh = ctx.createLinearGradient(0, -H, 0, H);
      sh.addColorStop(0, 'rgba(255,255,255,0.25)');
      sh.addColorStop(1, 'rgba(0,0,0,0.15)');
      ctx.fillStyle = sh;
      ctx.fillRect(-L, -H, 2 * L, 2 * H);
      ctx.restore();
      pectoral(ctx, L, H, ph, c[1]);
      eye(ctx, L * 0.32, -H * 0.12, L * 0.065);
    },

    cory(ctx, L, c, ph) {
      const H = L * 0.22;
      ctx.save();
      ctx.translate(-L * 0.36, -H * 0.1);
      ctx.rotate(Math.sin(ph) * 0.3);
      ctx.fillStyle = c[0];
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-L * 0.2, -H * 1.1);
      ctx.lineTo(-L * 0.12, 0);
      ctx.lineTo(-L * 0.2, H * 1.0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      // vây lưng nhọn
      ctx.fillStyle = c[0];
      ctx.beginPath();
      ctx.moveTo(L * 0.1, -H * 0.85);
      ctx.lineTo(-L * 0.02, -H * 2);
      ctx.lineTo(-L * 0.12, -H * 0.8);
      ctx.fill();
      // thân: lưng cong, bụng phẳng
      ctx.beginPath();
      ctx.moveTo(L * 0.46, H * 0.3);
      ctx.bezierCurveTo(L * 0.42, -H * 1.1, -L * 0.1, -H * 1.1, -L * 0.38, -H * 0.1);
      ctx.lineTo(-L * 0.36, H * 0.4);
      ctx.bezierCurveTo(-L * 0.1, H * 0.8, L * 0.3, H * 0.9, L * 0.46, H * 0.3);
      ctx.closePath();
      ctx.fillStyle = bodyFill(ctx, L, H, c[0], c[2]);
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = c[1];
      ctx.globalAlpha = c[1] === '#1a1a1e' ? 0.9 : 0.45;
      if (c[1] === '#1a1a1e') {
        // cá chuột panda: mảng đen quanh mắt, lưng và gốc đuôi
        ctx.beginPath();
        ctx.ellipse(L * 0.3, -H * 0.2, L * 0.07, H * 0.6, 0, 0, TAU);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(-L * 0.3, 0, L * 0.06, H * 0.5, 0, 0, TAU);
        ctx.fill();
      } else {
        ctx.fillRect(-L * 0.4, -H * 0.2, L * 0.75, H * 0.35);
      }
      ctx.restore();
      // râu
      ctx.strokeStyle = c[2];
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(L * 0.44, H * 0.4);
      ctx.lineTo(L * 0.52, H * 0.75 + Math.sin(ph * 2) * 1.2);
      ctx.moveTo(L * 0.4, H * 0.5);
      ctx.lineTo(L * 0.46, H * 0.85);
      ctx.stroke();
      eye(ctx, L * 0.3, -H * 0.25, L * 0.055, c[1] === '#f7c8b8' ? '#ff6a7a' : null);
    },

    shrimp(ctx, L, c, ph) {
      const H = L * 0.22;
      // chân bơi lăn tăn
      ctx.strokeStyle = c[1];
      ctx.lineWidth = 0.9;
      for (let i = 0; i < 5; i++) {
        const x = L * (0.2 - i * 0.11);
        ctx.beginPath();
        ctx.moveTo(x, H * 0.4);
        ctx.lineTo(x - L * 0.04 + Math.sin(ph * 3 + i) * L * 0.03, H * 1.2);
        ctx.stroke();
      }
      // râu dài
      ctx.beginPath();
      ctx.moveTo(L * 0.42, -H * 0.3);
      ctx.quadraticCurveTo(L * 0.9, -H * 1.6, L * 1.1 + Math.sin(ph) * 2, -H * 0.4);
      ctx.moveTo(L * 0.42, -H * 0.2);
      ctx.quadraticCurveTo(L * 0.8, -H * 2.2, L * 0.6 + Math.sin(ph + 1) * 2, -H * 2.6);
      ctx.stroke();
      // thân cong thành từng đốt
      ctx.fillStyle = c[0];
      for (let i = 0; i < 6; i++) {
        const t = i / 5;
        const x = L * (0.3 - t * 0.62);
        const y = -H * 0.3 * Math.sin(t * Math.PI) + t * t * H * 0.6;
        const r = H * (1 - t * 0.55);
        ctx.beginPath();
        ctx.ellipse(x, y, L * 0.11, r, -t * 0.5, 0, TAU);
        ctx.fill();
      }
      // đuôi quạt
      ctx.fillStyle = c[2];
      ctx.beginPath();
      ctx.moveTo(-L * 0.32, H * 0.55);
      ctx.lineTo(-L * 0.5, H * 0.1);
      ctx.lineTo(-L * 0.48, H * 1.1);
      ctx.closePath();
      ctx.fill();
      // vỏ đầu và chấm sáng
      ctx.fillStyle = c[2];
      ctx.beginPath();
      ctx.ellipse(L * 0.3, -H * 0.15, L * 0.16, H * 0.75, 0.15, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.ellipse(L * 0.05, -H * 0.55, L * 0.12, H * 0.18, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#111';
      ctx.beginPath();
      ctx.arc(L * 0.42, -H * 0.4, L * 0.035 + 0.4, 0, TAU);
      ctx.fill();
    },
  };
})();
