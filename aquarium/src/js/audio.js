// Nhạc nền tự tạo bằng WebAudio: hợp âm êm, nốt chuông lác đác, tiếng nước và bong bóng.
(function () {
  const Aq = (window.Aq = window.Aq || {});
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const CHORDS = [
    [53, 57, 60, 64],
    [52, 55, 59, 62],
    [50, 53, 57, 60, 64],
    [48, 52, 55, 59],
  ];
  const PENTA = [72, 74, 76, 79, 81, 84];

  class Ambient {
    constructor() {
      this.ac = null;
      this.on = false;
      this.vol = 0.5;
      this.timers = [];
      this.ci = 0;
    }

    _init() {
      const ac = (this.ac = new (window.AudioContext || window.webkitAudioContext)());
      this.master = ac.createGain();
      this.master.gain.value = 0;
      this.master.connect(ac.destination);
      this.lp = ac.createBiquadFilter();
      this.lp.type = 'lowpass';
      this.lp.frequency.value = 1400;
      this.lp.connect(this.master);
      // tiếng nước: nhiễu lọc
      const len = ac.sampleRate * 2;
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const d = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        last = last * 0.97 + (Math.random() * 2 - 1) * 0.03;
        d[i] = last * 3;
      }
      const src = ac.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const bp = ac.createBiquadFilter();
      bp.type = 'lowpass';
      bp.frequency.value = 500;
      const g = ac.createGain();
      g.gain.value = 0.18;
      src.connect(bp).connect(g).connect(this.master);
      src.start();
    }

    start() {
      if (!this.ac) this._init();
      this.ac.resume();
      this.on = true;
      this.master.gain.setTargetAtTime(this.vol * 0.6, this.ac.currentTime, 1.5);
      this._chord();
      this.timers.push(setInterval(() => this._chord(), 8000));
      const loopNote = () => {
        if (!this.on) return;
        if (Math.random() < 0.7) this._bell();
        this.timers.push(setTimeout(loopNote, 1500 + Math.random() * 3500));
      };
      const loopBubble = () => {
        if (!this.on) return;
        this.bubble();
        this.timers.push(setTimeout(loopBubble, 1200 + Math.random() * 4000));
      };
      loopNote();
      loopBubble();
    }

    stop() {
      this.on = false;
      for (const t of this.timers) {
        clearInterval(t);
        clearTimeout(t);
      }
      this.timers = [];
      if (this.ac) this.master.gain.setTargetAtTime(0, this.ac.currentTime, 0.4);
    }

    setVolume(v) {
      this.vol = v;
      if (this.ac && this.on) this.master.gain.setTargetAtTime(v * 0.6, this.ac.currentTime, 0.2);
    }

    _chord() {
      const ac = this.ac,
        t = ac.currentTime;
      const notes = CHORDS[this.ci++ % CHORDS.length];
      for (const m of notes) {
        for (const det of [-4, 4]) {
          const o = ac.createOscillator();
          o.type = 'triangle';
          o.frequency.value = mtof(m);
          o.detune.value = det;
          const g = ac.createGain();
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(0.035, t + 2.5);
          g.gain.linearRampToValueAtTime(0.025, t + 6);
          g.gain.linearRampToValueAtTime(0, t + 10);
          o.connect(g).connect(this.lp);
          o.start(t);
          o.stop(t + 10.2);
        }
      }
    }

    _bell() {
      const ac = this.ac,
        t = ac.currentTime;
      const o = ac.createOscillator();
      o.type = 'sine';
      o.frequency.value = mtof(PENTA[(Math.random() * PENTA.length) | 0]);
      const g = ac.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.05, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.5);
      o.connect(g).connect(this.master);
      o.start(t);
      o.stop(t + 2.6);
    }

    bubble() {
      if (!this.ac || !this.on) return;
      const ac = this.ac,
        t = ac.currentTime;
      const o = ac.createOscillator();
      o.type = 'sine';
      const f0 = 250 + Math.random() * 300;
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(f0 * 3, t + 0.07);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.06, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      o.connect(g).connect(this.master);
      o.start(t);
      o.stop(t + 0.1);
    }
  }
  Aq.Ambient = Ambient;
})();
