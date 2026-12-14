(() => {
  'use strict';

  // ==========================================================================
  // HURDLES GO! 110M — WEB AUDIO API SFX ENGINE (ZERO EXTERNAL ASSETS)
  // ==========================================================================
  class HurdlesSFX {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.compressor = null;
      this.noiseBuffer = null;

      this.muted = false;
      this.masterVolume = 0.65;
      this.lastStepTime = 0;

      this._bindAutoUnlock();
    }

    _bindAutoUnlock() {
      const unlock = () => {
        this.unlock();
        if (this.ctx && this.ctx.state === 'running') {
          window.removeEventListener('pointerdown', unlock, true);
          window.removeEventListener('keydown', unlock, true);
        }
      };
      window.addEventListener('pointerdown', unlock, true);
      window.addEventListener('keydown', unlock, true);
    }

    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return false;

        this.ctx = new AudioCtx();

        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.setValueAtTime(-16, this.ctx.currentTime);
        this.compressor.knee.setValueAtTime(18, this.ctx.currentTime);
        this.compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
        this.compressor.attack.setValueAtTime(0.003, this.ctx.currentTime);
        this.compressor.release.setValueAtTime(0.12, this.ctx.currentTime);

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.setValueAtTime(
          this.muted ? 0 : this.masterVolume,
          this.ctx.currentTime
        );

        this.compressor.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);

        this._buildNoiseBuffer();
      }

      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return true;
    }

    _buildNoiseBuffer() {
      if (!this.ctx) return;
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 0.7);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }

    _canPlay() {
      if (this.muted) return false;
      if (!this.unlock()) return false;
      return Boolean(this.ctx && this.compressor);
    }

    isMuted() {
      return this.muted;
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(
          this.muted ? 0 : this.masterVolume,
          now,
          0.01
        );
      }
      return this.muted;
    }

    toggleMute() {
      return this.setMuted(!this.muted);
    }

    _playTone({
      freqStart,
      freqEnd = freqStart,
      duration = 0.08,
      type = 'square',
      volume = 0.14,
      delay = 0,
      attack = 0.006,
    }) {
      if (!this._canPlay()) return;

      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freqStart), now);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + Math.min(attack, duration * 0.4));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(this.compressor);

      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    _playFilteredNoise({
      duration = 0.2,
      filterType = 'bandpass',
      freqStart = 1000,
      freqEnd = freqStart,
      q = 0.9,
      volume = 0.18,
      delay = 0,
    }) {
      if (!this._canPlay() || !this.noiseBuffer) return;

      const now = this.ctx.currentTime + delay;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(Math.max(40, freqStart), now);
      if (freqEnd !== freqStart) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
      }
      filter.Q.setValueAtTime(q, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.compressor);

      src.start(now, 0, Math.min(duration + 0.03, this.noiseBuffer.duration));
      src.stop(now + duration + 0.03);
    }

    // ------------------------------------------------------------------------
    // Public Hurdles SFX Methods
    // ------------------------------------------------------------------------

    playMarksBeep() {
      this._playTone({
        freqStart: 440,
        duration: 0.11,
        type: 'square',
        volume: 0.11,
      });
    }

    playSetBeep() {
      this._playTone({
        freqStart: 660,
        duration: 0.13,
        type: 'square',
        volume: 0.12,
      });
    }

    playStartGun() {
      this._playFilteredNoise({
        duration: 0.22,
        filterType: 'bandpass',
        freqStart: 2200,
        freqEnd: 420,
        q: 0.65,
        volume: 0.34,
      });
      this._playTone({
        freqStart: 240,
        freqEnd: 52,
        duration: 0.16,
        type: 'triangle',
        volume: 0.24,
        attack: 0.002,
      });
      this._playTone({
        freqStart: 980,
        freqEnd: 320,
        duration: 0.06,
        type: 'square',
        volume: 0.13,
        attack: 0.002,
      });
    }

    playFalseStart() {
      this._playTone({
        freqStart: 155,
        freqEnd: 132,
        duration: 0.15,
        type: 'sawtooth',
        volume: 0.14,
        delay: 0,
      });
      this._playTone({
        freqStart: 118,
        freqEnd: 84,
        duration: 0.26,
        type: 'sawtooth',
        volume: 0.15,
        delay: 0.16,
      });
    }

    playPerfectStart() {
      this._playTone({
        freqStart: 659.25,
        duration: 0.075,
        type: 'square',
        volume: 0.11,
        delay: 0,
      });
      this._playTone({
        freqStart: 987.77,
        duration: 0.13,
        type: 'triangle',
        volume: 0.14,
        delay: 0.065,
      });
    }

    playStep(speedRatio = 0, side = 'L') {
      if (!this._canPlay()) return;

      const nowMs = performance.now();
      if (nowMs - this.lastStepTime < 55) return;
      this.lastStepTime = nowMs;

      const clamped = Math.max(0, Math.min(1, speedRatio));
      const sideOffset = side === 'L' ? 0 : 14;
      const baseFreq = 148 + clamped * 135 + sideOffset;

      this._playTone({
        freqStart: baseFreq,
        freqEnd: baseFreq * 0.45,
        duration: 0.04,
        type: 'triangle',
        volume: 0.15,
        attack: 0.003,
      });

      this._playFilteredNoise({
        duration: 0.025,
        filterType: 'highpass',
        freqStart: 1450 + clamped * 1000,
        q: 0.75,
        volume: 0.06,
      });
    }

    playJump() {
      this._playTone({
        freqStart: 220,
        freqEnd: 520,
        duration: 0.13,
        type: 'triangle',
        volume: 0.16,
        attack: 0.003,
      });
      this._playFilteredNoise({
        duration: 0.07,
        filterType: 'bandpass',
        freqStart: 1200,
        freqEnd: 2400,
        q: 1.1,
        volume: 0.07,
      });
    }

    playHurdleClear() {
      this._playTone({
        freqStart: 660,
        duration: 0.055,
        type: 'triangle',
        volume: 0.11,
        delay: 0,
      });
      this._playTone({
        freqStart: 880,
        duration: 0.09,
        type: 'triangle',
        volume: 0.12,
        delay: 0.045,
      });
    }

    playHurdlePerfect(streak = 1) {
      const pitchShift = Math.min(1.25, 1 + Math.max(0, streak - 1) * 0.03);
      this._playTone({
        freqStart: 784 * pitchShift,
        duration: 0.06,
        type: 'square',
        volume: 0.08,
        delay: 0,
      });
      this._playTone({
        freqStart: 1046.5 * pitchShift,
        duration: 0.07,
        type: 'triangle',
        volume: 0.12,
        delay: 0.05,
      });
      this._playTone({
        freqStart: 1318.5 * pitchShift,
        duration: 0.12,
        type: 'triangle',
        volume: 0.14,
        delay: 0.1,
      });
    }

    playHurdleCrash() {
      // Metallic/wooden hurdle clatter + stumble thud
      this._playFilteredNoise({
        duration: 0.24,
        filterType: 'bandpass',
        freqStart: 1100,
        freqEnd: 320,
        q: 0.7,
        volume: 0.28,
      });
      this._playTone({
        freqStart: 280,
        freqEnd: 95,
        duration: 0.14,
        type: 'square',
        volume: 0.16,
        attack: 0.002,
      });
      this._playTone({
        freqStart: 165,
        freqEnd: 58,
        duration: 0.24,
        type: 'sawtooth',
        volume: 0.17,
        delay: 0.08,
      });
    }

    playFinishTape() {
      this._playTone({
        freqStart: 880,
        freqEnd: 240,
        duration: 0.08,
        type: 'square',
        volume: 0.12,
        attack: 0.002,
      });
      this._playFilteredNoise({
        duration: 0.48,
        filterType: 'bandpass',
        freqStart: 900,
        freqEnd: 1500,
        q: 0.55,
        volume: 0.18,
        delay: 0.03,
      });
    }

    playResultFanfare(tier = 'FINISHED', isNewRecord = false) {
      if (isNewRecord || tier === 'WORLD RECORD!') {
        const notes = [
          { f: 523.25, t: 0.0, d: 0.085 },
          { f: 659.25, t: 0.08, d: 0.085 },
          { f: 783.99, t: 0.16, d: 0.085 },
          { f: 1046.5, t: 0.24, d: 0.14 },
          { f: 1318.5, t: 0.36, d: 0.24 },
        ];
        notes.forEach((n) => {
          this._playTone({ freqStart: n.f, duration: n.d, type: 'square', volume: 0.1, delay: n.t });
          this._playTone({ freqStart: n.f * 0.5, duration: n.d, type: 'triangle', volume: 0.08, delay: n.t });
        });
        return;
      }

      if (tier === 'GOLD MEDAL') {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          this._playTone({
            freqStart: f,
            duration: i === 3 ? 0.22 : 0.08,
            type: 'triangle',
            volume: 0.13,
            delay: i * 0.075,
          });
        });
        return;
      }

      if (tier === 'SILVER MEDAL' || tier === 'BRONZE MEDAL') {
        [440, 554.37, 659.25].forEach((f, i) => {
          this._playTone({
            freqStart: f,
            duration: i === 2 ? 0.18 : 0.08,
            type: 'triangle',
            volume: 0.12,
            delay: i * 0.08,
          });
        });
        return;
      }

      [392, 493.88, 587.33].forEach((f, i) => {
        this._playTone({
          freqStart: f,
          duration: i === 2 ? 0.15 : 0.075,
          type: 'triangle',
          volume: 0.1,
          delay: i * 0.075,
        });
      });
    }
  }

  window.HurdlesSFX = HurdlesSFX;
})();
