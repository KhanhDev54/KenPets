// Cá dạo màn hình: vài con cá trong bể bơi ra desktop (cửa sổ trong suốt, không chặn chuột),
// nói khi cá đói hoặc nước bẩn, bấm vào cá để cho ăn hoặc mở bể.
(function () {
  const Aq = window.Aq;
  const host = window.aqHost || null;
  const canvas = document.getElementById('sky');
  const ctx = canvas.getContext('2d');
  const menu = document.getElementById('menu');
  const TAU = Math.PI * 2;

  let W = 0,
    H = 0,
    DPR = 1;
  let status = { hungry: false, dirty: false, full: 0.8, pets: [{ sp: 'betta', ci: 0 }, { sp: 'goldfish', ci: 1 }] };
  let config = { count: 2 };
  let walkers = [];
  let interactive = false;
  let menuFor = null;
  let lastNag = -1e9;

  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
  }

  class Walker {
    constructor(p, i) {
      this.sp = p.sp;
      this.ci = p.ci;
      const def = Aq.SPECIES[p.sp] || Aq.SPECIES.betta;
      this.L = Math.max(54, def.size[1] * 1.35);
      this.x = i % 2 ? W - this.L : this.L; // xuất hiện sát mép màn hình rồi bơi vào
      this.y = H * (0.35 + Math.random() * 0.45);
      this.vx = 0;
      this.vy = 0;
      this.face = i % 2 ? -1 : 1;
      this.phase = Math.random() * TAU;
      this.speed = Math.max(30, def.speed * 1.2);
      this.pick();
      this.say = null; // { text, t }
      this.happy = 0;
    }

    pick() {
      const m = this.L;
      this.tx = m + Math.random() * (W - 2 * m);
      this.ty = H * 0.18 + Math.random() * (H * 0.72);
      this.rest = Math.random() < 0.35 ? 2 + Math.random() * 5 : 0;
    }

    update(dt) {
      if (menuFor === this) {
        this.vx *= 0.9;
        this.vy *= 0.9;
      } else {
        const d = Math.hypot(this.tx - this.x, this.ty - this.y);
        if (d < 12) {
          this.rest -= dt;
          if (this.rest <= 0) this.pick();
        }
        const tired = status.hungry ? 0.55 : 1;
        const v = this.speed * tired * Math.min(1, d / 120);
        const k = Math.min(1, dt * 1.5);
        this.vx += (((this.tx - this.x) / (d || 1)) * v - this.vx) * k;
        this.vy += (((this.ty - this.y) / (d || 1)) * v * 0.5 - this.vy) * k;
      }
      this.x += this.vx * dt;
      this.y += this.vy * dt + Math.sin(this.phase * 0.3) * 0.15;
      if (Math.abs(this.vx) > 3) this.face += ((this.vx > 0 ? 1 : -1) - this.face) * Math.min(1, dt * 3);
      this.phase += dt * (2.5 + Math.hypot(this.vx, this.vy) / 12);
      if (this.say && (this.say.t -= dt) <= 0) this.say = null;
      if (this.happy > 0) this.happy -= dt;
    }

    draw() {
      ctx.save();
      // bóng nước mờ quanh cá để nhìn rõ trên mọi hình nền
      const g = ctx.createRadialGradient(this.x, this.y, 2, this.x, this.y, this.L * 0.8);
      g.addColorStop(0, 'rgba(160,235,230,0.22)');
      g.addColorStop(1, 'rgba(160,235,230,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.L * 0.8, 0, TAU);
      ctx.fill();
      ctx.restore();
      const f = Math.abs(this.face);
      ctx.save();
      ctx.translate(this.x, this.y);
      const tilt = this.happy > 0 ? Math.sin(this.happy * 12) * 0.3 : Math.max(-0.35, Math.min(0.35, Math.atan2(this.vy, Math.abs(this.vx) + 8) * 0.6));
      ctx.rotate(tilt * Math.sign(this.face || 1));
      ctx.scale(0.35 + 0.65 * f, 1);
      Aq.drawFishAt(ctx, this.sp, this.ci, this.L, 0, 0, Math.sign(this.face || 1), this.phase);
      ctx.restore();
      if (this.say) bubbleText(this.say.text, this.x, this.y - this.L * 0.55, Math.min(1, this.say.t));
    }

    hit(x, y) {
      return Math.abs(x - this.x) < this.L * 0.55 && Math.abs(y - this.y) < this.L * 0.4;
    }

    speak(text, sec = 7) {
      this.say = { text, t: sec };
    }
  }

  function bubbleText(text, x, y, a) {
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
    const w = Math.min(280, ctx.measureText(text).width + 24);
    const bx = Math.max(6, Math.min(W - w - 6, x - w / 2));
    const by = Math.max(6, y - 40);
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.strokeStyle = 'rgba(20,90,80,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(bx, by, w, 30, 12);
    ctx.moveTo(x - 6, by + 30);
    ctx.lineTo(x, by + 38);
    ctx.lineTo(x + 6, by + 30);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#134a44';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, bx + 12, by + 15, w - 24);
    ctx.restore();
  }

  // bong bóng nhỏ nổi lên quanh cá
  const bubbles = [];
  function addBubbles(dt) {
    for (const w of walkers) {
      if (Math.random() < dt * 0.6) bubbles.push({ x: w.x + w.face * w.L * 0.45, y: w.y - 4, r: 1.5 + Math.random() * 2.5, t: 3, ph: Math.random() * 6 });
    }
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i];
      b.t -= dt;
      b.y -= 26 * dt;
      b.ph += dt * 3;
      b.x += Math.sin(b.ph) * 10 * dt;
      if (b.t <= 0) bubbles.splice(i, 1);
    }
  }

  function syncWalkers() {
    const pets = (status.pets && status.pets.length ? status.pets : [{ sp: 'betta', ci: 0 }]).slice(0, Math.max(1, config.count || 1));
    // giữ cá cũ nếu vẫn là loài đó, chỉ thêm/bớt cho khớp
    const next = pets.map((p, i) => {
      const old = walkers.find((w) => w.sp === p.sp);
      if (old) {
        old.ci = p.ci;
        return old;
      }
      return new Walker(p, i);
    });
    walkers = next;
    if (menuFor && !walkers.includes(menuFor)) closeMenu();
  }

  function nag() {
    if (!walkers.length) return;
    const now = performance.now();
    if (now - lastNag < 60000) return;
    const w = walkers[(Math.random() * walkers.length) | 0];
    if (status.hungry) {
      w.speak(['Đói quá, cho tụi mình ăn với! 🍤', 'Bụng réo rồi nè…', 'Bấm vào mình để cho cả bể ăn nha'][(Math.random() * 3) | 0]);
      lastNag = now;
    } else if (status.dirty) {
      w.speak('Nước bể hơi đục, thay nước giúp nha 💧');
      lastNag = now;
    }
  }

  function openMenu(w) {
    menuFor = w;
    menu.classList.remove('hidden');
    placeMenu();
  }
  function placeMenu() {
    if (!menuFor) return;
    const mw = menu.offsetWidth || 160,
      mh = menu.offsetHeight || 110;
    menu.style.left = Math.max(6, Math.min(W - mw - 6, menuFor.x + menuFor.L * 0.6)) + 'px';
    menu.style.top = Math.max(6, Math.min(H - mh - 6, menuFor.y - mh / 2)) + 'px';
  }
  function closeMenu() {
    menuFor = null;
    menu.classList.add('hidden');
  }

  menu.addEventListener('click', (e) => {
    const act = e.target && e.target.dataset && e.target.dataset.act;
    const w = menuFor;
    closeMenu();
    if (act === 'feed') {
      if (host) host.feed();
      for (const x of walkers) {
        x.happy = 1.2;
        x.speak('Cảm ơn nha, ngon quá! 😋', 4);
      }
      status.hungry = false;
    } else if (act === 'open') {
      if (host) host.openTank();
    } else if (act === 'home') {
      if (host) host.petOff();
    }
    if (w) w.pick();
  });

  function setInteractive(on) {
    if (on === interactive) return;
    interactive = on;
    if (host) host.setInteractive(on);
  }

  // cửa sổ cho chuột xuyên qua, chỉ "bắt" chuột khi rê lên cá hoặc menu
  window.addEventListener('mousemove', (e) => {
    const overMenu = menuFor && menu.contains(e.target);
    const overFish = walkers.some((w) => w.hit(e.clientX, e.clientY));
    setInteractive(!!(overMenu || overFish));
    document.body.style.cursor = overFish ? 'pointer' : '';
  });
  window.addEventListener('mousedown', (e) => {
    if (menu.contains(e.target)) return;
    const w = walkers.find((x) => x.hit(e.clientX, e.clientY));
    if (w) openMenu(w);
    else closeMenu();
  });

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    for (const w of walkers) w.update(dt);
    addBubbles(dt);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(230,255,255,0.7)';
    ctx.lineWidth = 1;
    for (const b of bubbles) {
      ctx.globalAlpha = Math.min(1, b.t);
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (const w of walkers) w.draw();
    placeMenu();
    requestAnimationFrame(frame);
  }

  if (host) {
    host.onStatus((s) => {
      const wasHungry = status.hungry;
      status = s;
      syncWalkers();
      if (s.hungry && !wasHungry) lastNag = -1e9;
    });
    host.onConfig((c) => {
      config = c;
      syncWalkers();
    });
    host.onEvent((e) => {
      if (e.kind === 'birth' && walkers.length) walkers[0].speak('Bể vừa có cá con đó! 🐣', 6);
    });
  }

  window.addEventListener('resize', resize);
  resize();
  syncWalkers();
  setInterval(nag, 5000);
  requestAnimationFrame(frame);

  // để kiểm thử trong trình duyệt
  window.__pet = { setStatus: (s) => ((status = Object.assign(status, s)), syncWalkers()), setConfig: (c) => ((config = c), syncWalkers()), walkers: () => walkers, nag, openMenu };
})();
