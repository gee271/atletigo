(() => {
  'use strict';

  // ==========================================================================
  // RETRO LONG JUMP — WEB AUDIO API SFX ENGINE (ZERO EXTERNAL ASSETS)
  // ==========================================================================
  class LongJumpSFX {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.compressor = null;
      this.noiseBuffer = null;

      this.muted = false;
      this.masterVolume = 0.65;

      // State guards to prevent audio stacking or spamming
      this.lastStepTime = 0;
      this.lastTickBucket = -1;
      this.wasInSweetSpot = false;

      this._bindAutoUnlock();
    }

    /**
     * Automatically unlock / resume AudioContext on first user gesture
     * (click, touch, or keyboard press) per browser autoplay policy.
     */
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

    /**
     * Lazily create AudioContext, compressor limiter, master gain,
     * and reusable white-noise buffer.
     */
    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return false;

        this.ctx = new AudioCtx();

        // Soft compressor prevents clipping / volume stacking during rapid mashing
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
      const length = Math.floor(sampleRate * 0.5); // 0.5s reusable white noise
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

    // ------------------------------------------------------------------------
    // Low-level Synthesis Helpers
    // ------------------------------------------------------------------------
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

    // ------------------------------------------------------------------------
    // Public Game SFX Methods
    // ------------------------------------------------------------------------

    /**
     * 1. Sprint Step: crisp short footstep whose pitch scales with run speed.
     *    Throttled cleanly so rapid button mashing never stacks muddily.
     */
    playSprintStep(speedRatio = 0, isAlternating = true) {
      if (!this._canPlay()) return;

      const nowMs = performance.now();
      if (nowMs - this.lastStepTime < 55) return;
      this.lastStepTime = nowMs;

      const clamped = Math.max(0, Math.min(1, speedRatio));
      const baseFreq = (isAlternating ? 155 : 130) + clamped * 115;

      // Sharp percussive tap + subtle track grit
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

    /**
     * 2a. Slow-Mo Charge Start: subtle downward focus sweep when holding jump.
     */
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

    /**
     * Reset angle tracking before a new charge or jump reset.
     */
    resetAngleAssist() {
      this.lastTickBucket = -1;
      this.wasInSweetSpot = false;
    }

    /**
     * 2b. Angle Hold & Sweet Spot:
     *     - Subtle tick as the arc moves every 5 degrees.
     *     - Soft pleasant chime cue when entering the Sweet Spot zone (35°-45°).
     */
    playAngleAssist(angle, isSweetSpot) {
      if (!this._canPlay()) return;

      // Soft harmonic cue right on entry into Sweet Spot (35°-45°)
      if (isSweetSpot && !this.wasInSweetSpot) {
        this._playTone({
          freqStart: 784,   // G5
          duration: 0.11,
          type: 'sine',
          volume: 0.11,
          attack: 0.008,
        });
        this._playTone({
          freqStart: 1046.5, // C6
          duration: 0.14,
          type: 'sine',
          volume: 0.09,
          delay: 0.035,
          attack: 0.008,
        });
      }
      this.wasInSweetSpot = isSweetSpot;

      // Subtle tick every 5 degrees while sweeping
      const bucket = Math.floor(angle / 5);
      if (bucket === this.lastTickBucket) return;
      this.lastTickBucket = bucket;

      const tickFreq = isSweetSpot ? 660 : 310 + angle * 3.8;
      this._playTone({
        freqStart: tickFreq,
        freqEnd: tickFreq * 0.94,
        duration: 0.026,
        type: isSweetSpot ? 'sine' : 'triangle',
        volume: isSweetSpot ? 0.075 : 0.055,
        attack: 0.003,
      });
    }

    /**
     * 3. Jump Take-off: springy rising sweep when jump button is released.
     */
    playTakeoff(isSweetSpot = false) {
      this._playTone({
        freqStart: 210,
        freqEnd: isSweetSpot ? 760 : 620,
        duration: 0.18,
        type: 'square',
        volume: 0.12,
        attack: 0.005,
      });

      if (isSweetSpot) {
        // Extra crisp shimmer on sweet spot take-off
        this._playTone({
          freqStart: 587.33, // D5
          freqEnd: 1174.66,  // D6
          duration: 0.17,
          type: 'triangle',
          volume: 0.13,
          delay: 0.04,
        });
      }
    }

    /**
     * 4. Sand Landing: short filtered white-noise burst + soft ground thud.
     */
    playSandLanding() {
      this._playFilteredNoise({
        duration: 0.24,
        filterType: 'bandpass',
        freqStart: 1250,
        freqEnd: 420,
        q: 0.75,
        volume: 0.28,
      });

      this._playTone({
        freqStart: 125,
        freqEnd: 46,
        duration: 0.14,
        type: 'triangle',
        volume: 0.18,
        attack: 0.004,
      });
    }

    /**
     * 5a. Valid Result: crisp positive chime for GOOD JUMP, SWEET SPOT, or NEW RECORD.
     */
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

      // Standard valid jump positive chime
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

    /**
     * 5b. Foul: short low-pitched buzz.
     */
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
        duration: 0.24,
        type: 'sawtooth',
        volume: 0.13,
        delay: 0.15,
      });
    }

    /**
     * 6. Triple Jump: crisp track foot-plant between Hop->Step and Step->Jump.
     */
    playPhaseLand(stepIndex = 1) {
      if (!this._canPlay()) return;
      const pitchBoost = stepIndex === 2 ? 1.15 : 1.0;
      this._playFilteredNoise({
        duration: 0.08,
        filterType: 'bandpass',
        freqStart: 950 * pitchBoost,
        freqEnd: 420,
        q: 1.4,
        volume: 0.16,
      });
      this._playTone({
        freqStart: 150 * pitchBoost,
        freqEnd: 75,
        duration: 0.065,
        type: 'triangle',
        volume: 0.14,
      });
    }

    /**
     * 7. Triple Jump: progressive takeoff tone per phase (Hop=1, Step=2, Jump=3).
     */
    playPhaseTakeoff(stepIndex = 1, isSweetSpot = false) {
      if (!this._canPlay()) return;
      const baseMult = 1 + (stepIndex - 1) * 0.16;
      this._playTone({
        freqStart: 220 * baseMult,
        freqEnd: (isSweetSpot ? 620 : 480) * baseMult,
        duration: 0.11,
        type: 'square',
        volume: 0.11,
      });
      if (isSweetSpot) {
        this._playTone({
          freqStart: 660 * baseMult,
          freqEnd: 980 * baseMult,
          duration: 0.13,
          type: 'triangle',
          volume: 0.12,
          delay: 0.05,
        });
      }
    }
  }

  window.LongJumpSFX = LongJumpSFX;
})();
