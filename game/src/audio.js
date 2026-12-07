// audio.js — every sound is synthesized with WebAudio: no audio files,
// no network, no copyrighted anything. One job: make noise on purpose.
// The context starts on the first user gesture (autoplay policy).

export function createAudio() {
  const A = {
    ctx: null,
    master: null,
    crowdGain: null,
    muted: false,
    started: false,
  };

  A.ensure = () => {
    if (A.ctx) {
      if (A.ctx.state === 'suspended') A.ctx.resume();
      return true;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      A.ctx = new Ctx();
      A.master = A.ctx.createGain();
      A.master.gain.value = A.muted ? 0 : 0.5;
      A.master.connect(A.ctx.destination);
      A.startCrowd();
      A.started = true;
      return true;
    } catch {
      return false;
    }
  };

  // Low crowd murmur: looped filtered noise, swelling with excitement.
  A.startCrowd = () => {
    const len = A.ctx.sampleRate * 2;
    const buf = A.ctx.createBuffer(1, len, A.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = A.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = A.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.6;
    A.crowdGain = A.ctx.createGain();
    A.crowdGain.gain.value = 0.015;
    src.connect(filter);
    filter.connect(A.crowdGain);
    A.crowdGain.connect(A.master);
    src.start();
  };

  A.setExcitement = (v) => {
    if (A.crowdGain) A.crowdGain.gain.setTargetAtTime(0.015 + v * 0.05, A.ctx.currentTime, 0.4);
  };

  A.setMuted = (m) => {
    A.muted = m;
    if (A.master) A.master.gain.value = m ? 0 : 0.5;
  };

  function tone(freq, dur, type, vol, slideTo) {
    if (!A.ctx || A.muted) return;
    const t = A.ctx.currentTime;
    const o = A.ctx.createOscillator();
    const g = A.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(A.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function noiseBurst(dur, vol, freq) {
    if (!A.ctx || A.muted) return;
    const t = A.ctx.currentTime;
    const len = Math.floor(A.ctx.sampleRate * dur);
    const buf = A.ctx.createBuffer(1, len, A.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = A.ctx.createBufferSource();
    src.buffer = buf;
    const filter = A.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const g = A.ctx.createGain();
    g.gain.value = vol;
    src.connect(filter);
    filter.connect(g);
    g.connect(A.master);
    src.start(t);
  }

  // Boot thump, scaled by power.
  A.kick = (power = 0.5) => {
    tone(140, 0.12, 'sine', 0.25 + power * 0.45, 55);
    noiseBurst(0.05, 0.1 + power * 0.15, 900);
  };

  // Referee whistle: two blasts, or three at full-time.
  A.whistle = (blasts = 1) => {
    if (!A.ctx || A.muted) return;
    for (let i = 0; i < blasts; i++) {
      const t0 = A.ctx.currentTime + i * 0.28;
      const o = A.ctx.createOscillator();
      const g = A.ctx.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(2350, t0);
      o.frequency.setValueAtTime(2150, t0 + 0.09);
      o.frequency.setValueAtTime(2350, t0 + 0.16);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.12, t0 + 0.02);
      g.gain.setValueAtTime(0.12, t0 + 0.18);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.24);
      o.connect(g);
      g.connect(A.master);
      o.start(t0);
      o.stop(t0 + 0.26);
    }
  };

  // Goal: crowd roar + a little air-horn chord.
  A.goal = () => {
    noiseBurst(1.4, 0.5, 700);
    tone(233, 0.5, 'sawtooth', 0.16);
    tone(294, 0.5, 'sawtooth', 0.16);
    tone(370, 0.5, 'sawtooth', 0.14);
    setTimeout(() => { tone(294, 0.4, 'sawtooth', 0.14); tone(370, 0.4, 'sawtooth', 0.12); }, 420);
  };

  A.click = () => tone(660, 0.07, 'triangle', 0.18);

  A.save = () => {
    noiseBurst(0.5, 0.3, 500);
    tone(180, 0.25, 'sawtooth', 0.12, 90);
  };

  return A;
}
