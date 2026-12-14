/* Lightweight 8-bit Web Audio menu SFX for Atletica */
(function (global) {
  'use strict';

  let ctx = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, duration, type = 'square', gainVal = 0.06, delay = 0) {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  global.AtleticaSFX = {
    setMuted(val) {
      muted = Boolean(val);
    },
    isMuted() {
      return muted;
    },
    move() {
      tone(520, 0.045, 'square', 0.04);
    },
    filter() {
      tone(660, 0.05, 'triangle', 0.06);
    },
    launch() {
      tone(523.25, 0.06, 'square', 0.05, 0);
      tone(659.25, 0.06, 'square', 0.05, 0.05);
      tone(783.99, 0.09, 'square', 0.06, 0.10);
    },
  };
})(window);
