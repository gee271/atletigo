(() => {
  'use strict';

  // ==========================================================================
  // HIGH JUMP GO! — WEB AUDIO API SFX ENGINE (ZERO EXTERNAL ASSETS)
  // ==========================================================================
  class HighJumpSFX {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.compressor = null;
      this.noiseBuffer = null;

      this.muted = false;
      this.masterVolume = 0.65;

      this.lastStepTime = 0;
      this.lastTickBucket = -1;
      this.wasInSweetSpot = false;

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
      const length = Math.floor(sampleRate * 0.5);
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
      gain.gain.linearRampToValueAtTime(volume, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.compressor);

      src.start(now, 0, Math.min(duration + 0.03, this.noiseBuffer.duration));
      src.stop(now + duration + 0.03);
    }

    playSprintStep(speedRatio = 0, isAlternating = true) {
      if (!this._canPlay()) return;

      const nowMs = performance.now();
      if (nowMs - this.lastStepTime < 55) return;
      this.lastStepTime = nowMs;

      const clamped = Math.max(0, Math.min(1, speedRatio));
      const baseFreq = (isAlternating ? 155 : 130) + clamped * 115;

      this._playTone({
        freqStart: baseFreq,
        freqEnd: baseFreq * 0.48,
        duration: 0.042,
        type: 'triangle',
        volume: isAlternating ? 0.16 : 0.11,
        attack: 0.003,
      });

      this._playFilteredNoise({
        duration: 0.028,
        filterType: 'highpass',
        freqStart: 1300 + clamped * 900,
        q: 0.7,
        volume: isAlternating ? 0.065 : 0.04,
      });
    }

    playBarAdjust(dir = 1) {
      this._playTone({
        freqStart: dir > 0 ? 520 : 390,
        freqEnd: dir > 0 ? 680 : 310,
        duration: 0.055,
        type: 'triangle',
        volume: 0.09,
        attack: 0.004,
      });
    }

    playChargeStart() {
      this.resetAngleAssist();
      this._playTone({
        freqStart: 360,
        freqEnd: 175,
        duration: 0.13,
        type: 'sine',
        volume: 0.11,
        attack: 0.01,
      });
    }

    resetAngleAssist() {
      this.lastTickBucket = -1;
      this.wasInSweetSpot = false;
    }

    playAngleAssist(angle, isSweetSpot) {
      if (!this._canPlay()) return;

      if (isSweetSpot && !this.wasInSweetSpot) {
        this._playTone({
          freqStart: 784,
          duration: 0.11,
          type: 'sine',
          volume: 0.11,
          attack: 0.008,
        });
        this._playTone({
          freqStart: 1046.5,
          duration: 0.14,
          type: 'sine',
          volume: 0.09,
          delay: 0.035,
          attack: 0.008,
        });
      }
      this.wasInSweetSpot = isSweetSpot;

      const bucket = Math.floor(angle / 5);
      if (bucket === this.lastTickBucket) return;
      this.lastTickBucket = bucket;

      const tickFreq = isSweetSpot ? 660 : 280 + angle * 3.4;
      this._playTone({
        freqStart: tickFreq,
        freqEnd: tickFreq * 0.94,
        duration: 0.026,
        type: isSweetSpot ? 'sine' : 'triangle',
        volume: isSweetSpot ? 0.075 : 0.055,
        attack: 0.003,
      });
    }

    playTakeoff(isSweetSpot = false) {
      this._playTone({
        freqStart: 220,
        freqEnd: isSweetSpot ? 820 : 660,
        duration: 0.19,
        type: 'square',
        volume: 0.12,
        attack: 0.005,
      });

      if (isSweetSpot) {
        this._playTone({
          freqStart: 587.33,
          freqEnd: 1174.66,
          duration: 0.18,
          type: 'triangle',
          volume: 0.13,
          delay: 0.04,
        });
      }
    }

    playBarClear() {
      this._playTone({
        freqStart: 659.25,
        freqEnd: 987.77,
        duration: 0.14,
        type: 'sine',
        volume: 0.12,
        attack: 0.006,
      });
      this._playTone({
        freqStart: 1318.5,
        duration: 0.16,
        type: 'triangle',
        volume: 0.09,
        delay: 0.06,
      });
    }

    playBarWobble() {
      this._playTone({
        freqStart: 390,
        freqEnd: 330,
        duration: 0.07,
        type: 'triangle',
        volume: 0.09,
      });
      this._playTone({
        freqStart: 350,
        freqEnd: 410,
        duration: 0.07,
        type: 'triangle',
        volume: 0.07,
        delay: 0.06,
      });
    }

    playBarKnock() {
      this._playTone({
        freqStart: 260,
        freqEnd: 95,
        duration: 0.16,
        type: 'square',
        volume: 0.13,
        attack: 0.003,
      });
      this._playFilteredNoise({
        duration: 0.12,
        filterType: 'bandpass',
        freqStart: 950,
        freqEnd: 320,
        q: 1.4,
        volume: 0.15,
      });
    }

    /**
     * Signature Elastic Mat Bounce:
     * Cushioned bass thump + vinyl puff + springy upward "boing" that softens on successive bounces.
     */
    playMatBounce(bounceIndex = 1, impactSpeed = 5) {
      if (!this._canPlay()) return;

      const idx = Math.max(1, bounceIndex);
      const decay = Math.pow(0.68, idx - 1);
      const speedFactor = Math.max(0.45, Math.min(1.15, impactSpeed / 6.5));
      const amp = decay * speedFactor;

      // 1. Cushioned foam compression thump
      this._playTone({
        freqStart: 120 + idx * 14,
        freqEnd: 48,
        duration: 0.11,
        type: 'sine',
        volume: 0.22 * amp,
        attack: 0.004,
      });

      // 2. Springy rebound "boing" sweep
      const boingStart = 135 + idx * 24;
      const boingEnd = 290 + idx * 40;
      this._playTone({
        freqStart: boingStart,
        freqEnd: boingEnd,
        duration: 0.16,
        type: 'triangle',
        volume: 0.15 * amp,
        delay: 0.018,
        attack: 0.008,
      });

      // 3. Soft vinyl air-whoosh
      this._playFilteredNoise({
        duration: 0.14,
        filterType: 'lowpass',
        freqStart: 850,
        freqEnd: 260,
        q: 0.8,
        volume: 0.16 * amp,
      });
    }

    playGroundThud() {
      this._playFilteredNoise({
        duration: 0.16,
        filterType: 'lowpass',
        freqStart: 700,
        freqEnd: 200,
        q: 0.9,
        volume: 0.22,
      });
      this._playTone({
        freqStart: 105,
        freqEnd: 42,
        duration: 0.13,
        type: 'triangle',
        volume: 0.18,
        attack: 0.003,
      });
    }

    playResultValid({ isSweetSpot = false, isNewRecord = false } = {}) {
      if (isNewRecord) {
        const notes = [
          { f: 523.25, t: 0.0, d: 0.09 },
          { f: 659.25, t: 0.085, d: 0.09 },
          { f: 783.99, t: 0.17, d: 0.09 },
          { f: 1046.5, t: 0.255, d: 0.22 },
        ];
        notes.forEach((n) => {
          this._playTone({ freqStart: n.f, duration: n.d, type: 'square', volume: 0.1, delay: n.t });
          this._playTone({ freqStart: n.f * 0.5, duration: n.d, type: 'triangle', volume: 0.08, delay: n.t });
        });
        return;
      }

      if (isSweetSpot) {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((f, i) => {
          this._playTone({
            freqStart: f,
            duration: i === notes.length - 1 ? 0.2 : 0.085,
            type: 'triangle',
            volume: 0.13,
            delay: i * 0.075,
          });
        });
        return;
      }

      const notes = [523.25, 659.25, 783.99];
      notes.forEach((f, i) => {
        this._playTone({
          freqStart: f,
          duration: i === 2 ? 0.16 : 0.08,
          type: 'triangle',
          volume: 0.12,
          delay: i * 0.075,
        });
      });
    }

    playFoul() {
      this._playTone({
        freqStart: 165,
        freqEnd: 140,
        duration: 0.14,
        type: 'sawtooth',
        volume: 0.12,
        delay: 0,
      });
      this._playTone({
        freqStart: 120,
        freqEnd: 88,
        duration: 0.22,
        type: 'sawtooth',
        volume: 0.12,
        delay: 0.13,
      });
    }
  }

  window.HighJumpSFX = HighJumpSFX;
})();
