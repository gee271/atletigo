(() => {
  'use strict';

  // ==========================================================================
  // 1. CONSTANTS & CONFIGURATION
  // ==========================================================================
  const CANVAS_W = 480;
  const CANVAS_H = 500;
  const GROUND_Y = 406; // Pixel Y where feet & turf sit when cameraY = 0
  const PPM = 38;       // Pixels per meter (optimized for 9:16 portrait view)

  // World positions (in meters)
  const CIRCLE_CENTER_X = 3.8;
  const START_X = CIRCLE_CENTER_X;
  const FOUL_LINE_X = CIRCLE_CENTER_X + 1.48; // Front red rim of the 2.5m-class throwing circle
  const FIELD_START_X = FOUL_LINE_X;
  const FIELD_END_X = FOUL_LINE_X + 95.0;
  const WORLD_END_X = FIELD_END_X + 8.0;

  // Spin-up physics (in-place rotation inside circle)
  const MAX_SPIN_SPEED = 11.2;      // m/s equivalent rotational momentum
  const MAX_SPIN_TIME = 5.5;        // base seconds of balance pool (accelerating drain)
  const ALT_TAP_BOOST = 1.55;       // m/s boost on alternating L/R press
  const SAME_TAP_BOOST = 0.44;      // m/s smaller boost on repeated same-side press
  const SPIN_DRAG_BASE = 1.40;      // m/s^2 baseline momentum decay
  const SPIN_DRAG_FACTOR = 0.15;    // proportional decay
  const CHARGE_DRAG = 0.40;         // minimal decay during slow-mo aim

  // Angle Assist (Hold & Release + Slow Motion)
  const MIN_ANGLE = 5;
  const MAX_ANGLE = 75;
  const CHARGING_TIME_SCALE = 0.28; // Slow-motion factor for world & athlete during aim
  const ANGLE_SWEEP_SPEED = 42;     // Slow-mo degrees per second (~1.7s full sweep)

  // Discus projectile physics (pure spin + angle + timing, no wind)
  const GRAVITY = 10.8;             // m/s^2 tuned for realistic ~25m–75m+ throws
  const SWEET_SPOT_BONUS = 1.055;   // +5.5% launch impulse in sweet spot
  const MIN_THROW_SPIN_SPEED = 0.6; // must be spinning before charging throw
  const BASE_THROW_SPEED = 10.5;    // base rotational whip velocity (m/s)
  const SPIN_TO_THROW_MULT = 1.50;  // converts spin momentum into release speed

  // Storage keys
  const STORAGE_KEY_BEST = 'discus_go_85_best_v1';
  const STORAGE_KEY_CHAR = 'discus_go_85_char_v1';
  const STORAGE_KEY_MUTE = 'discus_go_85_muted_v1';

  // Game Phases
  const PHASE = {
    READY: 'READY',
    SPINUP: 'SPINUP',
    CHARGING: 'CHARGING',
    AIRBORNE: 'AIRBORNE',
    LANDING: 'LANDING',
    FOUL: 'FOUL',
    RESULT: 'RESULT',
  };

  // ==========================================================================
  // 2. AUDIO ENGINE INSTANCE (LOADED FROM sfx.js)
  // ==========================================================================
  const audio = window.DiscusSFX
    ? new window.DiscusSFX()
    : {
        unlock() {},
        isMuted() { return true; },
        setMuted() { return true; },
        toggleMute() { return true; },
        playSpinStep() {},
        playChargeStart() {},
        resetAngleAssist() {},
        playAngleAssist() {},
        playThrowRelease() {},
        playTurfImpact() {},
        playResultValid() {},
        playFoul() {},
      };

  // ==========================================================================
  // 3. GAME STATE & HELPERS
  // ==========================================================================
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const ui = {
    btnCharacters: document.getElementById('btn-characters'),
    btnHelp: document.getElementById('btn-help'),
    btnMute: document.getElementById('btn-mute'),
    iconSoundOn: document.getElementById('icon-sound-on'),
    iconSoundOff: document.getElementById('icon-sound-off'),
    muteLabel: document.getElementById('mute-label'),
    btnRestart: document.getElementById('btn-restart'),
    btnRunLeft: document.getElementById('btn-run-left'),
    btnRunRight: document.getElementById('btn-run-right'),
    btnThrow: document.getElementById('btn-throw'),
    btnThrowTitle: document.getElementById('btn-throw-title'),

    // Neo-Brutalist Stats HUD
    hudSpeedVal: document.getElementById('hud-speed-val'),
    hudSpeedBar: document.getElementById('hud-speed-bar'),
    hudNextL: document.getElementById('hud-next-l'),
    hudNextR: document.getElementById('hud-next-r'),
    hudCenterCard: document.getElementById('hud-center-card'),
    hudCenterLabel: document.getElementById('hud-center-label'),
    hudCenterVal: document.getElementById('hud-center-val'),
    hudBestVal: document.getElementById('hud-best-val'),
    hudHistory: document.getElementById('hud-history'),

    // Active Character Strip
    hudCharDot: document.getElementById('hud-char-dot'),
    hudCharName: document.getElementById('hud-char-name'),
    hudCharAbility: document.getElementById('hud-char-ability'),

    // Result Overlay Card
    resultOverlay: document.getElementById('result-overlay'),
    resultCardBox: document.getElementById('result-card-box'),
    resStatusBadge: document.getElementById('res-status-badge'),
    resRecordBadge: document.getElementById('res-record-badge'),
    resDistance: document.getElementById('res-distance'),
    resTelemetry: document.getElementById('res-telemetry'),
    btnDownloadCard: document.getElementById('btn-download-card'),
    btnShareCard: document.getElementById('btn-share-card'),
    btnResultRetry: document.getElementById('btn-result-retry'),
    btnResultChar: document.getElementById('btn-result-char'),

    // Modals
    charModal: document.getElementById('char-modal'),
    btnCloseChar: document.getElementById('btn-close-char'),
    charGrid: document.getElementById('char-grid'),
    charSelectedSummary: document.getElementById('char-selected-summary'),
    btnStartPlay: document.getElementById('btn-start-play'),

    helpModal: document.getElementById('help-modal'),
    btnCloseHelp: document.getElementById('btn-close-help'),
    btnHelpOk: document.getElementById('btn-help-ok'),

    // Toast
    toastBanner: document.getElementById('toast-banner'),
  };

  let isHelpOpen = false;
  let isCharModalOpen = true;
  let hasSelectedOnce = false;
  let toastTimer = null;

  const charLib = window.DiscusCharacters;
  const pixel16 = window.Pixel16Renderer
    ? new window.Pixel16Renderer(CANVAS_W, GROUND_Y)
    : null;
  const cardGen = window.ResultCardGenerator || null;

  function loadSelectedCharId() {
    try {
      return localStorage.getItem(STORAGE_KEY_CHAR) || 'bagas';
    } catch {
      return 'bagas';
    }
  }

  function saveSelectedCharId(id) {
    try {
      localStorage.setItem(STORAGE_KEY_CHAR, id);
    } catch {
      // Ignore storage errors
    }
  }

  let selectedChar = charLib.getById(loadSelectedCharId());
  let pendingCharId = selectedChar.id;

  function getCharStats() {
    return selectedChar.stats;
  }

  function getMaxSpinTime() {
    return MAX_SPIN_TIME + (selectedChar.stats.foulTimeBonus || 0);
  }

  function showToast(message, tone = 'info') {
    if (!ui.toastBanner) return;
    ui.toastBanner.textContent = message;
    ui.toastBanner.className = `toast-banner${tone === 'success' ? ' is-success' : tone === 'warn' ? ' is-warn' : ''}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      ui.toastBanner.classList.add('hidden');
    }, 3400);
  }

  function loadMutePreference() {
    try {
      return localStorage.getItem(STORAGE_KEY_MUTE) === '1';
    } catch {
      return false;
    }
  }

  function saveMutePreference(muted) {
    try {
      localStorage.setItem(STORAGE_KEY_MUTE, muted ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
  }

  function loadBestDistance() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_BEST);
      const val = parseFloat(raw);
      return Number.isFinite(val) && val > 0 ? val : 0;
    } catch {
      return 0;
    }
  }

  function saveBestDistance(val) {
    try {
      localStorage.setItem(STORAGE_KEY_BEST, val.toFixed(2));
    } catch {
      // Ignore storage errors
    }
  }

  // Main game state object
  const state = {
    phase: PHASE.READY,
    time: 0,
    uiTime: 0,
    phaseTimer: 0,

    // Athlete inside throwing circle (world meters)
    x: START_X,
    vx: 0,
    spinSpeed: 0,
    spinAngle: 0,
    spinTimeLeft: MAX_SPIN_TIME,
    stepAudioAccum: 0,
    lastRunSide: null,     // 'L' or 'R'
    tapFlashTimer: 0,

    // Angle Assist state
    angle: 0,
    angleDir: 1,           // +1 rising, -1 falling
    releaseX: 0,
    releaseSpeed: 0,
    releaseAngle: 0,
    isSweetSpot: false,

    // Discus projectile state (world meters)
    discX: START_X,
    discY: 1.35,
    discVx: 0,
    discVy: 0,
    discSpin: 0,
    discSkidOffset: 0,
    followTimer: 0,

    // Camera (world meters at left edge & vertical lift in meters)
    cameraX: 0,
    cameraY: 0,

    // Trail & particles
    trail: [],
    trailTimer: 0,
    particles: [],

    // Result & Records
    attempts: 0,
    lastDistance: null,
    bestDistance: loadBestDistance(),
    history: [],           // up to 3 most recent results
    resultStatus: '',      // 'FOUL' | 'GOOD THROW' | 'SWEET SPOT!'
    resultDetail: '',
    isNewRecord: false,
    foulReason: '',
    landingX: null,
    lastResultData: null,

    // Screen feedback
    shakeTimer: 0,
    flashTimer: 0,
    cheerTimer: 0,
  };

  // ==========================================================================
  // 3B. CHARACTER SELECT, RESULT OVERLAY & SHARE / DOWNLOAD CARD
  // ==========================================================================
  function syncActiveCharHUD() {
    if (ui.hudCharDot) {
      ui.hudCharDot.style.background = selectedChar.accent;
      ui.hudCharDot.style.color = selectedChar.accent;
    }
    if (ui.hudCharName) ui.hudCharName.textContent = selectedChar.name;
    if (ui.hudCharAbility) {
      ui.hudCharAbility.textContent = `${selectedChar.abilityName} (${selectedChar.abilityTag})`;
      ui.hudCharAbility.style.color = selectedChar.accent;
    }
  }

  function updateCharCardSelectionUI() {
    const cards = ui.charGrid.querySelectorAll('.char-card');
    cards.forEach((card) => {
      const isSelected = card.dataset.charId === pendingCharId;
      card.classList.toggle('is-selected', isSelected);
      card.setAttribute('aria-checked', isSelected ? 'true' : 'false');
    });

    const ch = charLib.getById(pendingCharId);
    if (ui.charSelectedSummary) {
      ui.charSelectedSummary.innerHTML = `Terpilih: <strong>${ch.name}</strong> — ${ch.abilityName} (${ch.abilityTag})`;
    }
  }

  function buildCharacterSelectUI() {
    if (!ui.charGrid) return;
    ui.charGrid.innerHTML = '';

    charLib.list.forEach((ch) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'char-card';
      card.dataset.charId = ch.id;
      card.setAttribute('role', 'radio');
      card.setAttribute('aria-checked', ch.id === pendingCharId ? 'true' : 'false');
      card.style.setProperty('--char-accent', ch.accent);

      const previewCanvas = document.createElement('canvas');
      previewCanvas.width = 76;
      previewCanvas.height = 84;
      previewCanvas.className = 'char-sprite-preview';
      const pctx = previewCanvas.getContext('2d');
      pctx.imageSmoothingEnabled = false;

      pctx.fillStyle = '#3f8ee8';
      pctx.fillRect(0, 0, 76, 56);
      pctx.fillStyle = '#347d2c';
      pctx.fillRect(0, 56, 76, 28);
      pctx.fillStyle = '#7c8591';
      pctx.fillRect(0, 62, 76, 16);
      pctx.fillStyle = 'rgba(0,0,0,0.28)';
      pctx.fillRect(24, 71, 28, 4);

      pctx.save();
      pctx.translate(36, 73);
      charLib.drawAthleteSprite(
        pctx,
        ch,
        {
          celebrate: true,
          hasDiscus: true,
          discRadius: 5.5,
          legFront: 4,
          legBack: -4,
          animTime: 0.2,
        },
        1.42
      );
      pctx.restore();

      const genderClass = ch.gender === 'Cewek' ? 'is-female' : 'is-male';
      const meta = document.createElement('div');
      meta.className = 'char-meta';
      meta.innerHTML = `
        <div class="char-name-row">
          <span class="char-name">${ch.name}</span>
          <span class="char-gender-pill ${genderClass}">${ch.gender}</span>
        </div>
        <div class="char-ability-pill">
          <span class="char-ability-name">${ch.abilityName}</span>
          <span class="char-ability-tag">${ch.abilityTag}</span>
        </div>
        <p class="char-desc">${ch.description}</p>
      `;

      card.appendChild(previewCanvas);
      card.appendChild(meta);

      card.addEventListener('click', () => {
        audio.unlock();
        pendingCharId = ch.id;
        updateCharCardSelectionUI();
      });

      ui.charGrid.appendChild(card);
    });

    updateCharCardSelectionUI();
  }

  function openCharModal() {
    isCharModalOpen = true;
    pendingCharId = selectedChar.id;
    releaseAllThrowSources();
    updateCharCardSelectionUI();
    if (ui.btnCloseChar) {
      ui.btnCloseChar.classList.toggle('hidden', !hasSelectedOnce);
    }
    ui.charModal.classList.remove('hidden');
  }

  function closeCharModal() {
    if (!hasSelectedOnce) return;
    isCharModalOpen = false;
    ui.charModal.classList.add('hidden');
  }

  function confirmCharacterSelection() {
    audio.unlock();
    const changed = selectedChar.id !== pendingCharId;
    selectedChar = charLib.getById(pendingCharId);
    saveSelectedCharId(selectedChar.id);
    hasSelectedOnce = true;
    isCharModalOpen = false;
    ui.charModal.classList.add('hidden');
    syncActiveCharHUD();

    if (changed || state.phase === PHASE.RESULT || state.phase === PHASE.FOUL) {
      resetThrow();
    } else {
      updateHUD();
    }
  }

  function hideResultOverlay() {
    if (ui.resultOverlay) {
      ui.resultOverlay.classList.add('hidden');
    }
  }

  function showResultOverlay(resultData) {
    if (!ui.resultOverlay) return;
    const isFoul = resultData.status === 'FOUL';
    const isSweet = resultData.status === 'SWEET SPOT!';

    ui.resultCardBox.classList.remove('is-foul', 'is-sweet');
    if (isFoul) ui.resultCardBox.classList.add('is-foul');
    else if (isSweet) ui.resultCardBox.classList.add('is-sweet');

    ui.resStatusBadge.textContent = resultData.status;
    ui.resRecordBadge.classList.toggle('hidden', !resultData.isNewRecord);

    ui.resDistance.textContent = isFoul ? '0.00 m' : `${resultData.distance.toFixed(2)} m`;
    if (isFoul) {
      ui.resTelemetry.textContent = `${resultData.foulReason} · ${resultData.character.name} [${resultData.character.abilityName}]`;
    } else {
      ui.resTelemetry.textContent = `${Math.round(resultData.angle)}° · ${resultData.releaseSpeed.toFixed(1)} m/s · ${resultData.character.name} [${resultData.character.abilityName}]`;
    }

    ui.resultOverlay.classList.remove('hidden');
  }

  async function handleDownloadCard() {
    if (!cardGen || !state.lastResultData) return;
    try {
      const blob = await cardGen.generateBlob(state.lastResultData);
      const filename = cardGen.buildFilename(state.lastResultData);
      cardGen.downloadBlob(blob, filename);
      showToast('Kartu Hasil PNG berhasil diunduh!', 'success');
    } catch {
      showToast('Gagal membuat gambar PNG.', 'warn');
    }
  }

  async function copyTextToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Fallback below
      }
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }

  async function handleShareCard() {
    if (!cardGen || !state.lastResultData) return;
    const data = state.lastResultData;
    const shareText = cardGen.buildShareText(data);

    try {
      const blob = await cardGen.generateBlob(data);
      const filename = cardGen.buildFilename(data);
      const file = new File([blob], filename, { type: 'image/png' });

      if (navigator.share) {
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: 'Discus Go! — Hasil Lempar Cakram',
            text: shareText,
            files: [file],
          });
          showToast('Berhasil dibagikan!', 'success');
          return;
        }
        await navigator.share({
          title: 'Discus Go! — Hasil Lempar Cakram',
          text: shareText,
        });
        showToast('Ringkasan hasil berhasil dibagikan!', 'success');
        return;
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }

    try {
      const blob = await cardGen.generateBlob(data);
      cardGen.downloadBlob(blob, cardGen.buildFilename(data));
      const copied = await copyTextToClipboard(shareText);
      if (copied) {
        showToast('Kartu PNG diunduh & ringkasan hasil disalin ke clipboard!', 'success');
      } else {
        showToast('Kartu PNG diunduh! (Clipboard diblokir browser)', 'warn');
      }
    } catch {
      showToast('Gagal menyiapkan kartu untuk dibagikan.', 'warn');
    }
  }

  // ==========================================================================
  // 4. INPUT MANAGEMENT (ZERO-BUG HOLD & RELEASE)
  // ==========================================================================
  const throwHoldSources = new Set();
  let throwLockUntilRelease = false;

  function flashButton(btn, duration = 90) {
    if (!btn) return;
    btn.classList.add('is-pressed');
    clearTimeout(btn._pressTimer);
    btn._pressTimer = setTimeout(() => {
      btn.classList.remove('is-pressed');
    }, duration);
  }

  function updateThrowButtonUI() {
    const held = throwHoldSources.size > 0;
    const isCharging = state.phase === PHASE.CHARGING;
    ui.btnThrow.classList.toggle('is-pressed', held);
    ui.btnThrow.classList.toggle('is-charging', isCharging);
    if (ui.btnThrowTitle) {
      ui.btnThrowTitle.textContent = isCharging ? 'LEPAS UNTUK LEMPAR!' : 'TAHAN & LEPAS LEMPAR';
    }
  }

  function openHelpModal() {
    isHelpOpen = true;
    releaseAllThrowSources();
    ui.helpModal.classList.remove('hidden');
  }

  function closeHelpModal() {
    isHelpOpen = false;
    ui.helpModal.classList.add('hidden');
  }

  function handleRunTap(side) {
    if (isCharModalOpen || isHelpOpen) return;
    audio.unlock();
    flashButton(side === 'L' ? ui.btnRunLeft : ui.btnRunRight);

    if (state.phase === PHASE.READY) {
      state.phase = PHASE.SPINUP;
      state.phaseTimer = 0;
      state.lastRunSide = null;
    }

    if (state.phase !== PHASE.SPINUP) return;

    const stats = getCharStats();
    const isAlternating = state.lastRunSide !== side;
    const baseBoost = isAlternating ? ALT_TAP_BOOST : SAME_TAP_BOOST;
    const boost = baseBoost * (stats.tapBoostMult || 1.0);
    state.spinSpeed = Math.min(MAX_SPIN_SPEED, state.spinSpeed + boost);
    state.lastRunSide = side;
    state.tapFlashTimer = 0.14;
    audio.playSpinStep(state.spinSpeed / MAX_SPIN_SPEED, isAlternating);
  }

  function startThrowHold(sourceId) {
    if (isCharModalOpen || isHelpOpen) return;
    audio.unlock();

    if (throwHoldSources.has(sourceId)) return;
    throwHoldSources.add(sourceId);

    if (throwLockUntilRelease) {
      updateThrowButtonUI();
      return;
    }

    if (state.phase === PHASE.SPINUP) {
      if (state.spinSpeed < MIN_THROW_SPIN_SPEED) {
        state.spinSpeed = MIN_THROW_SPIN_SPEED;
      }
      state.phase = PHASE.CHARGING;
      state.phaseTimer = 0;
      state.angle = MIN_ANGLE;
      state.angleDir = 1;
      audio.playChargeStart();
    } else if (state.phase === PHASE.READY) {
      state.phase = PHASE.SPINUP;
      state.spinSpeed = 2.4;
      state.phase = PHASE.CHARGING;
      state.phaseTimer = 0;
      state.angle = MIN_ANGLE;
      state.angleDir = 1;
      audio.playChargeStart();
    }

    updateThrowButtonUI();
  }

  function endThrowHold(sourceId) {
    const hadSource = throwHoldSources.delete(sourceId);
    if (!hadSource) return;

    if (throwHoldSources.size === 0) {
      throwLockUntilRelease = false;
      if (state.phase === PHASE.CHARGING) {
        executeThrow();
      }
    }

    updateThrowButtonUI();
  }

  function releaseAllThrowSources() {
    throwHoldSources.clear();
    throwLockUntilRelease = false;
    updateThrowButtonUI();
  }

  function handleWindowBlur() {
    if (state.phase === PHASE.CHARGING) {
      throwHoldSources.clear();
      executeThrow();
    } else {
      releaseAllThrowSources();
    }
  }

  window.addEventListener('blur', handleWindowBlur);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) handleWindowBlur();
  });

  // Keyboard Controls
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') {
      if (isHelpOpen) {
        closeHelpModal();
      } else if (isCharModalOpen && hasSelectedOnce) {
        closeCharModal();
      }
      return;
    }

    if (e.code === 'KeyM' && !e.repeat) {
      e.preventDefault();
      toggleMute();
      return;
    }

    if (e.code === 'KeyC' && !e.repeat && !isHelpOpen) {
      e.preventDefault();
      if (isCharModalOpen && hasSelectedOnce) closeCharModal();
      else openCharModal();
      return;
    }

    if (isCharModalOpen || isHelpOpen) return;

    if (e.code === 'KeyR' && !e.repeat) {
      e.preventDefault();
      resetThrow();
      return;
    }

    if (e.code === 'KeyZ' || e.code === 'KeyA' || e.code === 'ArrowLeft') {
      e.preventDefault();
      if (!e.repeat) handleRunTap('L');
      return;
    }

    if (e.code === 'KeyX' || e.code === 'KeyD' || e.code === 'ArrowRight') {
      e.preventDefault();
      if (!e.repeat) handleRunTap('R');
      return;
    }

    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      if (!e.repeat) {
        if (state.phase === PHASE.RESULT || state.phase === PHASE.FOUL) {
          resetThrow();
          throwLockUntilRelease = true;
          throwHoldSources.add(`key:${e.code}`);
          updateThrowButtonUI();
          return;
        }
        startThrowHold(`key:${e.code}`);
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      endThrowHold(`key:${e.code}`);
    }
  });

  // On-Screen Touch / Pointer Controls
  function bindTapButton(btn, side) {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      handleRunTap(side);
    });
  }

  bindTapButton(ui.btnRunLeft, 'L');
  bindTapButton(ui.btnRunRight, 'R');

  ui.btnThrow.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (ui.btnThrow.setPointerCapture) {
      try {
        ui.btnThrow.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if not supported
      }
    }
    if (state.phase === PHASE.RESULT || state.phase === PHASE.FOUL) {
      resetThrow();
      throwLockUntilRelease = true;
      throwHoldSources.add(`ptr:${e.pointerId}`);
      updateThrowButtonUI();
      return;
    }
    startThrowHold(`ptr:${e.pointerId}`);
  });

  const handleThrowPointerEnd = (e) => {
    e.preventDefault();
    endThrowHold(`ptr:${e.pointerId}`);
  };
  ui.btnThrow.addEventListener('pointerup', handleThrowPointerEnd);
  ui.btnThrow.addEventListener('pointercancel', handleThrowPointerEnd);

  ui.btnRestart.addEventListener('click', () => {
    audio.unlock();
    resetThrow();
    ui.btnRestart.blur();
  });

  function syncMuteUI(muted) {
    ui.iconSoundOn.classList.toggle('hidden', muted);
    ui.iconSoundOff.classList.toggle('hidden', !muted);
    ui.btnMute.classList.toggle('is-muted', muted);
    ui.muteLabel.textContent = muted ? 'SFX Off' : 'SFX On';
  }

  function toggleMute() {
    const muted = audio.toggleMute();
    saveMutePreference(muted);
    syncMuteUI(muted);
  }

  ui.btnMute.addEventListener('click', () => {
    toggleMute();
    ui.btnMute.blur();
  });

  // Help Modal events
  ui.btnHelp.addEventListener('click', () => {
    openHelpModal();
    ui.btnHelp.blur();
  });

  ui.btnCloseHelp.addEventListener('click', () => {
    closeHelpModal();
    ui.btnCloseHelp.blur();
  });

  ui.btnHelpOk.addEventListener('click', () => {
    closeHelpModal();
    ui.btnHelpOk.blur();
  });

  ui.helpModal.addEventListener('click', (e) => {
    if (e.target === ui.helpModal) {
      closeHelpModal();
    }
  });

  // Character Select Modal events
  ui.btnCharacters.addEventListener('click', () => {
    openCharModal();
    ui.btnCharacters.blur();
  });

  ui.btnStartPlay.addEventListener('click', () => {
    confirmCharacterSelection();
    ui.btnStartPlay.blur();
  });

  ui.btnCloseChar.addEventListener('click', () => {
    closeCharModal();
    ui.btnCloseChar.blur();
  });

  ui.charModal.addEventListener('click', (e) => {
    if (e.target === ui.charModal && hasSelectedOnce) {
      closeCharModal();
    }
  });

  // Result Overlay Action Buttons
  ui.btnDownloadCard.addEventListener('click', () => {
    handleDownloadCard();
    ui.btnDownloadCard.blur();
  });

  ui.btnShareCard.addEventListener('click', () => {
    handleShareCard();
    ui.btnShareCard.blur();
  });

  ui.btnResultRetry.addEventListener('click', () => {
    audio.unlock();
    resetThrow();
    ui.btnResultRetry.blur();
  });

  ui.btnResultChar.addEventListener('click', () => {
    openCharModal();
    ui.btnResultChar.blur();
  });

  // ==========================================================================
  // 5. CORE GAMEPLAY LOGIC & PHYSICS
  // ==========================================================================
  function resetThrow() {
    state.phase = PHASE.READY;
    state.phaseTimer = 0;

    state.x = START_X;
    state.vx = 0;
    state.spinSpeed = 0;
    state.spinAngle = 0;
    state.spinTimeLeft = getMaxSpinTime();
    state.stepAudioAccum = 0;
    state.lastRunSide = null;
    state.tapFlashTimer = 0;

    state.angle = 0;
    state.angleDir = 1;
    state.releaseX = 0;
    state.releaseSpeed = 0;
    state.releaseAngle = 0;
    state.isSweetSpot = false;

    state.discX = START_X;
    state.discY = 1.35;
    state.discVx = 0;
    state.discVy = 0;
    state.discSpin = 0;
    state.discSkidOffset = 0;
    state.followTimer = 0;

    state.cameraX = 0;
    state.cameraY = 0;

    state.trail = [];
    state.trailTimer = 0;
    state.particles = [];

    state.resultStatus = '';
    state.resultDetail = '';
    state.isNewRecord = false;
    state.foulReason = '';
    state.landingX = null;
    state.lastResultData = null;
    state.shakeTimer = 0;
    state.flashTimer = 0;
    state.cheerTimer = 0;

    hideResultOverlay();
    audio.resetAngleAssist();
    releaseAllThrowSources();
    updateHUD();
  }

  function triggerFoul(reason) {
    state.phase = PHASE.FOUL;
    state.phaseTimer = 0;
    state.vx = 0;
    state.spinSpeed = 0;
    state.attempts += 1;
    state.lastDistance = 0;
    state.resultStatus = 'FOUL';
    state.foulReason = reason;
    state.resultDetail = reason;
    state.isNewRecord = false;
    state.shakeTimer = 0.25;
    state.flashTimer = 0.22;

    state.history.unshift({ valid: false, value: 0 });
    if (state.history.length > 3) state.history.pop();

    state.lastResultData = {
      status: 'FOUL',
      distance: 0,
      angle: null,
      releaseSpeed: state.releaseSpeed || 0,
      bestDistance: state.bestDistance,
      isNewRecord: false,
      foulReason: reason,
      lineLabel: reason,
      character: selectedChar,
    };

    releaseAllThrowSources();
    audio.playFoul();
    updateHUD();
  }

  function executeThrow() {
    if (state.spinTimeLeft <= 0) {
      triggerFoul('HILANG KESEIMBANGAN!');
      return;
    }

    const stats = getCharStats();
    const angle = state.angle;
    const rad = (angle * Math.PI) / 180;
    const inSweetSpot = angle >= stats.sweetMin && angle <= stats.sweetMax;

    // Convert athlete's spin momentum into discus release speed
    let releaseSpeed =
      (BASE_THROW_SPEED + state.spinSpeed * SPIN_TO_THROW_MULT) *
      (stats.throwPowerMult || 1.0);

    if (inSweetSpot) {
      releaseSpeed *= SWEET_SPOT_BONUS;
    }

    // Discus aerodynamic stall penalty if thrown too steep (> 46 deg)
    let effSpeed = releaseSpeed;
    if (angle > 46) {
      effSpeed *= Math.max(0.72, 1 - (angle - 46) * 0.011);
    }

    state.releaseX = state.x;
    state.releaseSpeed = releaseSpeed;
    state.releaseAngle = angle;
    state.isSweetSpot = inSweetSpot;

    // Launch discus from athlete's hand
    state.discX = state.x + 0.45;
    state.discY = 1.48;
    state.discVx = Math.cos(rad) * effSpeed;
    state.discVy = Math.sin(rad) * effSpeed;
    state.discSpin = 0;

    state.vx = 0;
    state.followTimer = 0.42;
    state.phase = PHASE.AIRBORNE;
    state.phaseTimer = 0;
    state.trail = [];
    state.trailTimer = 0;

    if (inSweetSpot) {
      state.flashTimer = 0.16;
    }
    spawnDust(state.x, 0.08, 12, '#cbd5e1');
    audio.playThrowRelease(inSweetSpot);
    updateThrowButtonUI();
  }

  function completeLanding(landingX) {
    state.discY = 0;
    state.discVx = 0;
    state.discVy = 0;
    state.landingX = landingX;
    state.discSkidOffset = 0.18;

    const rawDist = Math.max(0, landingX - FOUL_LINE_X);
    const dist = Math.round(rawDist * 100) / 100;

    state.attempts += 1;
    state.lastDistance = dist;

    let newRec = false;
    if (dist > state.bestDistance) {
      state.bestDistance = dist;
      saveBestDistance(dist);
      newRec = true;
    }
    state.isNewRecord = newRec;
    state.resultStatus = state.isSweetSpot ? 'SWEET SPOT!' : 'GOOD THROW';

    const lineTag =
      state.spinTimeLeft < 1.0
        ? `Rilis Kritis (${state.spinTimeLeft.toFixed(1)}s)`
        : `Putaran Stabil (${state.spinTimeLeft.toFixed(1)}s)`;

    state.resultDetail = `${Math.round(state.releaseAngle)}° • ${state.releaseSpeed.toFixed(1)} m/s • ${lineTag}`;

    state.history.unshift({ valid: true, value: dist });
    if (state.history.length > 3) state.history.pop();

    state.lastResultData = {
      status: state.resultStatus,
      distance: dist,
      angle: state.releaseAngle,
      releaseSpeed: state.releaseSpeed,
      bestDistance: state.bestDistance,
      isNewRecord: newRec,
      foulReason: '',
      lineLabel: lineTag,
      character: selectedChar,
    };

    state.phase = PHASE.LANDING;
    state.phaseTimer = 0;
    state.shakeTimer = 0.16;
    state.cheerTimer = 2.6;

    spawnTurfSplash(landingX);
    audio.playTurfImpact();
  }

  // ==========================================================================
  // 6. PARTICLES
  // ==========================================================================
  function spawnDust(wx, wy, count, color) {
    for (let i = 0; i < count; i++) {
      state.particles.push({
        x: wx + (Math.random() - 0.5) * 0.25,
        y: wy + Math.random() * 0.12,
        vx: (Math.random() - 0.7) * 2.4,
        vy: 0.8 + Math.random() * 2.4,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
        size: 3 + Math.floor(Math.random() * 3),
        color,
      });
    }
  }

  function spawnTurfSplash(wx) {
    const colors = ['#4ade80', '#22c55e', '#166534', '#854d0e', '#fde047'];
    for (let i = 0; i < 22; i++) {
      const spread = (Math.random() - 0.25) * 4.8;
      state.particles.push({
        x: wx + (Math.random() - 0.5) * 0.25,
        y: 0.05 + Math.random() * 0.1,
        vx: spread,
        vy: 1.6 + Math.random() * 4.2,
        life: 0.42 + Math.random() * 0.38,
        maxLife: 0.8,
        size: 3 + Math.floor(Math.random() * 3),
        color: colors[i % colors.length],
      });
    }
  }

  function updateParticles(dt) {
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        state.particles.splice(i, 1);
        continue;
      }
      p.vy -= 11.0 * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0, p.y + p.vy * dt);
    }
  }

  // ==========================================================================
  // 7. UPDATE LOOP (60 FPS)
  // ==========================================================================
  function update(dt) {
    state.uiTime += dt;
    const stats = getCharStats();

    const isCharging = state.phase === PHASE.CHARGING;
    const dtWorld = isCharging ? dt * CHARGING_TIME_SCALE : dt;

    state.time += dtWorld;
    state.phaseTimer += dt;

    if (state.tapFlashTimer > 0) state.tapFlashTimer = Math.max(0, state.tapFlashTimer - dt);
    if (state.shakeTimer > 0) state.shakeTimer = Math.max(0, state.shakeTimer - dt);
    if (state.flashTimer > 0) state.flashTimer = Math.max(0, state.flashTimer - dt);
    if (state.cheerTimer > 0) state.cheerTimer = Math.max(0, state.cheerTimer - dt);
    if (state.followTimer > 0) state.followTimer = Math.max(0, state.followTimer - dt);

    updateParticles(dtWorld);

    if (state.phase === PHASE.SPINUP) {
      const dragMult = stats.dragMult || 1.0;
      const drag = (SPIN_DRAG_BASE + state.spinSpeed * SPIN_DRAG_FACTOR) * dragMult;
      state.spinSpeed = Math.max(0, state.spinSpeed - drag * dtWorld);

      // Spin in place at the center of the throwing circle
      state.x = CIRCLE_CENTER_X;
      state.vx = 0;
      state.spinAngle += (3.0 + state.spinSpeed * 1.65) * dtWorld;

      // Accelerating drain: higher spin speed drains stamina progressively faster
      const speedRatio = state.spinSpeed / MAX_SPIN_SPEED;
      const drainRate = 0.4 + Math.pow(speedRatio, 1.5) * 1.45;
      state.spinTimeLeft = Math.max(0, state.spinTimeLeft - dtWorld * drainRate);

      state.stepAudioAccum += state.spinSpeed * dtWorld * 0.55;
      if (state.stepAudioAccum >= 1.15) {
        state.stepAudioAccum = 0;
        spawnDust(state.x + (Math.random() - 0.5) * 0.4, 0.04, 2, '#94a3b8');
      }

      if (state.spinTimeLeft <= 0) {
        state.x = FOUL_LINE_X + 0.12;
        triggerFoul('HILANG KESEIMBANGAN!');
      }
    } else if (state.phase === PHASE.CHARGING) {
      state.spinSpeed = Math.max(0, state.spinSpeed - CHARGE_DRAG * dtWorld);
      state.x = CIRCLE_CENTER_X;
      state.vx = 0;
      state.spinTimeLeft = Math.max(0, state.spinTimeLeft - dtWorld);

      // Angle Assist sweeps smoothly in real-time during Slow-Mo
      state.angle += state.angleDir * ANGLE_SWEEP_SPEED * dt;
      if (state.angle >= MAX_ANGLE) {
        state.angle = MAX_ANGLE;
        state.angleDir = -1;
      } else if (state.angle <= MIN_ANGLE) {
        state.angle = MIN_ANGLE;
        state.angleDir = 1;
      }

      const inSweet = state.angle >= stats.sweetMin && state.angle <= stats.sweetMax;
      audio.playAngleAssist(state.angle, inSweet);

      if (state.spinTimeLeft <= 0) {
        state.x = FOUL_LINE_X + 0.12;
        triggerFoul('TERLAMBAT MELEPAS!');
      }
    } else if (state.phase === PHASE.AIRBORNE) {
      const prevY = state.discY;
      const prevX = state.discX;

      const effGravity = GRAVITY * (stats.gravityMult || 1.0);
      state.discVy -= effGravity * dtWorld;
      state.discX += state.discVx * dtWorld;
      state.discY += state.discVy * dtWorld;
      state.discSpin += dtWorld * 28;

      state.trailTimer += dtWorld;
      if (state.trailTimer >= 0.025) {
        state.trailTimer = 0;
        state.trail.push({ x: state.discX, y: state.discY });
        if (state.trail.length > 34) state.trail.shift();
      }

      if (state.discY <= 0.03 && state.discVy < 0) {
        const denom = Math.max(0.0001, prevY - state.discY);
        const t = Math.max(0, Math.min(1, (prevY - 0.03) / denom));
        const impactX = prevX + (state.discX - prevX) * t;
        state.discX = impactX;
        completeLanding(impactX);
      }
    } else if (state.phase === PHASE.LANDING) {
      if (state.phaseTimer >= 0.55) {
        state.phase = PHASE.RESULT;
        state.phaseTimer = 0;
        updateHUD();
        audio.playResultValid({
          isSweetSpot: state.isSweetSpot,
          isNewRecord: state.isNewRecord,
        });
        showResultOverlay(state.lastResultData);
      }
    } else if (state.phase === PHASE.FOUL) {
      if (state.phaseTimer >= 0.45 && ui.resultOverlay.classList.contains('hidden')) {
        showResultOverlay(state.lastResultData);
      }
    }

    // Smooth camera horizontal & vertical tracking
    const maxCamX = Math.max(0, WORLD_END_X - CANVAS_W / PPM);
    let targetCamX = state.cameraX;
    let targetCamY = 0;

    if (
      state.phase === PHASE.READY ||
      state.phase === PHASE.SPINUP ||
      state.phase === PHASE.CHARGING
    ) {
      targetCamX = Math.max(0, Math.min(maxCamX, state.x - 3.6));
      targetCamY = 0;
    } else if (state.phase === PHASE.AIRBORNE) {
      targetCamX = Math.max(0, Math.min(maxCamX, state.discX - 5.2));
      if (state.discY > 5.0) {
        targetCamY = Math.min(11.5, (state.discY - 5.0) * 0.92);
      }
    } else if (state.phase === PHASE.LANDING || state.phase === PHASE.RESULT) {
      const focusX = state.landingX !== null ? state.landingX : state.discX;
      targetCamX = Math.max(0, Math.min(maxCamX, focusX - 6.8));
      targetCamY = 0;
    } else if (state.phase === PHASE.FOUL) {
      targetCamX = Math.max(0, Math.min(maxCamX, state.x - 4.5));
      targetCamY = 0;
    }

    const camLerpX = state.phase === PHASE.AIRBORNE ? 0.18 : 0.14;
    const camLerpY = state.phase === PHASE.AIRBORNE ? 0.12 : 0.08;
    state.cameraX += (targetCamX - state.cameraX) * camLerpX;
    state.cameraY += (targetCamY - state.cameraY) * camLerpY;

    updateHUD();
  }

  function updateHUD() {
    const pct = Math.round((state.spinSpeed / MAX_SPIN_SPEED) * 100);
    ui.hudSpeedVal.textContent = state.spinSpeed.toFixed(1);
    ui.hudSpeedBar.style.width = `${pct}%`;

    const isSpinning = state.phase === PHASE.SPINUP || state.phase === PHASE.READY;
    const expectL = state.lastRunSide !== 'L';
    ui.hudNextL.classList.toggle('is-active', isSpinning && expectL);
    ui.hudNextR.classList.toggle('is-active', isSpinning && !expectL);

    ui.hudCenterCard.classList.remove('is-sweet', 'is-warn', 'is-foul');

    if (state.phase === PHASE.READY || state.phase === PHASE.SPINUP) {
      ui.hudCenterLabel.textContent = 'BALANCE';
      ui.hudCenterVal.textContent = `${state.spinTimeLeft.toFixed(1)} s`;
      if (state.spinTimeLeft < 2.5) {
        ui.hudCenterCard.classList.add('is-warn');
      }
    } else if (state.phase === PHASE.CHARGING) {
      const stats = getCharStats();
      const inSweet = state.angle >= stats.sweetMin && state.angle <= stats.sweetMax;
      ui.hudCenterLabel.textContent = inSweet ? 'SWEET SPOT' : 'ANGLE';
      ui.hudCenterVal.textContent = `${Math.round(state.angle)}°`;
      ui.hudCenterCard.classList.add(inSweet ? 'is-sweet' : 'is-warn');
    } else if (state.phase === PHASE.AIRBORNE || state.phase === PHASE.LANDING) {
      const liveDist = Math.max(0, state.discX - FOUL_LINE_X);
      ui.hudCenterLabel.textContent = 'LIVE DIST';
      ui.hudCenterVal.textContent = `${liveDist.toFixed(2)} m`;
    } else if (state.phase === PHASE.FOUL) {
      ui.hudCenterLabel.textContent = 'STATUS';
      ui.hudCenterVal.textContent = 'FOUL!';
      ui.hudCenterCard.classList.add('is-foul');
    } else if (state.phase === PHASE.RESULT) {
      ui.hudCenterLabel.textContent = state.resultStatus === 'SWEET SPOT!' ? 'SWEET SPOT' : 'RESULT';
      ui.hudCenterVal.textContent =
        state.lastDistance !== null ? `${state.lastDistance.toFixed(2)} m` : '0.00 m';
      if (state.resultStatus === 'SWEET SPOT!') {
        ui.hudCenterCard.classList.add('is-sweet');
      }
    }

    ui.hudBestVal.textContent = state.bestDistance > 0 ? `${state.bestDistance.toFixed(2)} m` : '--.-- m';

    if (state.history.length === 0) {
      ui.hudHistory.textContent = 'READY';
    } else {
      ui.hudHistory.textContent = state.history
        .map((item) => (item.valid ? `${item.value.toFixed(2)}m` : 'FOUL'))
        .join(' · ');
    }
  }

  // ==========================================================================
  // 8. 16-BIT PIXEL ART RENDERER
  // ==========================================================================
  function worldToScreenX(wx) {
    return Math.round((wx - state.cameraX) * PPM);
  }

  function worldToScreenY(wy) {
    return Math.round(GROUND_Y + state.cameraY * PPM - wy * PPM);
  }

  function drawRoundedRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function render() {
    ctx.save();

    if (state.shakeTimer > 0) {
      const mag = Math.ceil(state.shakeTimer * 18);
      const sx = Math.round((Math.random() - 0.5) * mag);
      const sy = Math.round((Math.random() - 0.5) * mag);
      ctx.translate(sx, sy);
    }

    const camOffsetY = state.cameraY * PPM;

    if (pixel16) {
      pixel16.renderBackdrop(
        ctx,
        state.cameraX,
        state.uiTime,
        state.cheerTimer > 0,
        camOffsetY
      );
    } else {
      ctx.fillStyle = '#4c9ef4';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }

    drawCircleAndField(camOffsetY);

    if (state.phase === PHASE.CHARGING) {
      drawSlowMoOverlay();
    }

    drawTrail();
    drawParticles();
    drawAthlete();
    drawAirborneOrLandedDiscus();

    if (state.phase === PHASE.CHARGING) {
      drawAngleAssist();
    }

    drawOnCanvasTelemetry();

    if (state.flashTimer > 0) {
      ctx.fillStyle =
        state.phase === PHASE.FOUL
          ? `rgba(255, 23, 68, ${state.flashTimer * 1.4})`
          : `rgba(255, 255, 255, ${state.flashTimer * 1.8})`;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }

    ctx.restore();
  }

  function drawCircleAndField(camOffsetY = 0) {
    const circleCenterSX = worldToScreenX(CIRCLE_CENTER_X);
    const foulSX = worldToScreenX(FOUL_LINE_X);
    const trackTop = (pixel16 ? pixel16.trackTop : 364) + Math.round(camOffsetY);
    const topGrassBottom = (pixel16 ? pixel16.topGrassY + pixel16.topGrassH : 364) + Math.round(camOffsetY);

    if (pixel16) {
      pixel16.drawCircleAndThrowingField(
        ctx,
        state.cameraX,
        circleCenterSX,
        foulSX,
        FOUL_LINE_X,
        PPM,
        camOffsetY
      );
    }

    // "SPIN" carved wooden sign on upper grass to the LEFT of the circle
    if (pixel16) {
      pixel16.drawStartSign(ctx, circleCenterSX - 84, topGrassBottom);
    }

    // Foul Warning Lamp Post right beside front edge of the circle
    if (foulSX > -20 && foulSX < CANVAS_W + 20) {
      drawRimLamp(foulSX + 6, topGrassBottom);
    }

    // Field Distance Markers every 10m (10M .. 90M) spanning the angled sector
    for (let m = 10; m <= 90; m += 10) {
      const mx = worldToScreenX(FOUL_LINE_X + m);
      if (mx < -30 || mx > CANVAS_W + 30) continue;

      const spread = Math.min(31, 11 + m * 0.34);
      const cy = trackTop + 36;

      // Subtle curved chalk arc inside the V-sector
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(mx - 2, cy - spread);
      ctx.quadraticCurveTo(mx + 4, cy, mx - 2, cy + spread);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#111111';
      ctx.fillRect(mx - 17, trackTop + 69, 34, 15);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(mx - 16, trackTop + 70, 32, 13);

      ctx.font = 'bold 10px "JetBrains Mono", "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#111111';
      ctx.fillText(`${m}M`, mx, trackTop + 80);
    }

    // Best Record Flag Marker in the Grass Field
    if (state.bestDistance > 0) {
      const bestSX = worldToScreenX(FOUL_LINE_X + state.bestDistance);
      if (bestSX > -40 && bestSX < CANVAS_W + 40) {
        const flagBaseY = trackTop + 14;
        ctx.fillStyle = '#111111';
        ctx.fillRect(bestSX - 1, flagBaseY - 30, 3, 30);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(bestSX + 2, flagBaseY - 30, 20, 11);
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bestSX + 2, flagBaseY - 30, 20, 11);

        ctx.font = 'bold 8px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#111111';
        ctx.fillText('PB', bestSX + 5, flagBaseY - 21);
      }
    }

    // Lower Grass Strip at Bottom of Canvas
    if (pixel16) {
      const botGrassY = pixel16.botGrassY + Math.round(camOffsetY);
      const botGrassH = Math.max(0, CANVAS_H - botGrassY);
      if (botGrassH > 0) {
        pixel16.drawTexturedGrassStrip(ctx, state.cameraX, botGrassY, botGrassH, false);
      }
    }
  }

  function drawRimLamp(sx, groundBaseY) {
    const isFoul = state.phase === PHASE.FOUL || (state.phase === PHASE.RESULT && state.resultStatus === 'FOUL');
    const isWarn = (state.phase === PHASE.SPINUP || state.phase === PHASE.CHARGING) && state.spinTimeLeft < 2.5;

    ctx.fillStyle = '#1f2937';
    ctx.fillRect(sx - 2, groundBaseY - 24, 4, 24);
    ctx.fillStyle = '#111827';
    ctx.fillRect(sx - 6, groundBaseY - 34, 12, 12);

    let lightCol = '#475569';
    if (isFoul) {
      lightCol = Math.floor(state.uiTime * 10) % 2 === 0 ? '#ef4444' : '#991b1b';
    } else if (isWarn) {
      lightCol = Math.floor(state.uiTime * 8) % 2 === 0 ? '#facc15' : '#ca8a04';
    } else if (state.phase === PHASE.AIRBORNE || state.phase === PHASE.LANDING || state.phase === PHASE.RESULT) {
      lightCol = '#22c55e';
    }

    ctx.fillStyle = lightCol;
    ctx.fillRect(sx - 4, groundBaseY - 32, 8, 8);
  }

  function drawTrail() {
    if (state.trail.length < 2) return;
    ctx.save();
    for (let i = 0; i < state.trail.length; i++) {
      const pt = state.trail[i];
      const sx = worldToScreenX(pt.x);
      const sy = worldToScreenY(pt.y);
      const alpha = ((i + 1) / state.trail.length) * 0.65;
      ctx.fillStyle = state.isSweetSpot
        ? `rgba(74, 222, 128, ${alpha})`
        : `rgba(250, 204, 21, ${alpha})`;
      const size = i % 2 === 0 ? 4 : 3;
      ctx.fillRect(sx - 1, sy - 1, size, size);
    }
    ctx.restore();
  }

  function drawParticles() {
    for (let i = 0; i < state.particles.length; i++) {
      const p = state.particles[i];
      const sx = worldToScreenX(p.x);
      const sy = worldToScreenY(p.y);
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.fillStyle = p.color;
      ctx.fillRect(sx, sy, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawAthlete() {
    const sx = worldToScreenX(state.x);
    const sy = worldToScreenY(0);
    if (sx < -60 || sx > CANVAS_W + 60) return;

    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.fillRect(sx - 13, sy - 3, 26, 5);

    ctx.translate(sx, sy);

    let bodyLean = 0;
    let crouch = 0;
    let legFront = 0;
    let legBack = 0;
    let armFront = 0;
    let armBack = 0;
    let celebrate = false;
    let disappointed = false;
    let hasDiscus = false;
    let discMode = 'none';
    let discAngleDeg = 38;

    if (state.phase === PHASE.READY) {
      crouch = Math.sin(state.uiTime * 3) > 0.3 ? 1 : 0;
      legFront = 4;
      legBack = -4;
      armBack = -4;
      hasDiscus = true;
      discMode = 'carry';
    } else if (state.phase === PHASE.SPINUP) {
      const s = Math.sin(state.spinAngle);
      const c = Math.cos(state.spinAngle);
      bodyLean = Math.round(c * 4) + (state.spinSpeed > 4 ? 2 : 1);
      crouch = Math.round(Math.abs(s) * 3);
      legFront = Math.round(s * 10);
      legBack = Math.round(-s * 10);
      armBack = Math.round(-c * 9);
      hasDiscus = true;
      discMode = 'carry';
    } else if (state.phase === PHASE.CHARGING) {
      bodyLean = -2;
      crouch = 5;
      legFront = 9;
      legBack = -8;
      armBack = 9;
      hasDiscus = true;
      discMode = 'aim';
      discAngleDeg = state.angle;
    } else if (state.phase === PHASE.AIRBORNE || state.phase === PHASE.LANDING) {
      if (state.followTimer > 0) {
        bodyLean = 6;
        crouch = 2;
        legFront = 9;
        legBack = -7;
        armBack = -8;
        discMode = 'follow';
      } else {
        bodyLean = 2;
        legFront = 5;
        legBack = -5;
        armFront = 4;
        armBack = -4;
      }
    } else if (state.phase === PHASE.FOUL || (state.phase === PHASE.RESULT && state.resultStatus === 'FOUL')) {
      disappointed = true;
      crouch = 3;
      bodyLean = -2;
      legFront = 3;
      legBack = -3;
    } else if (state.phase === PHASE.RESULT) {
      celebrate = true;
      crouch = Math.sin(state.time * 12) > 0 ? -4 : 0;
      legFront = 4;
      legBack = -4;
    }

    charLib.drawAthleteSprite(
      ctx,
      selectedChar,
      {
        bodyLean,
        crouch,
        legFront,
        legBack,
        armFront,
        armBack,
        celebrate,
        disappointed,
        animTime: state.time,
        hasDiscus,
        discMode,
        discAngleDeg,
        spinPhase: state.spinAngle,
        isSpinning: state.phase === PHASE.SPINUP,
        discRadius: 6.5,
      },
      1
    );

    ctx.restore();
  }

  function drawAirborneOrLandedDiscus() {
    if (
      state.phase !== PHASE.AIRBORNE &&
      state.phase !== PHASE.LANDING &&
      !(state.phase === PHASE.RESULT && state.resultStatus !== 'FOUL')
    ) {
      return;
    }

    const isAir = state.phase === PHASE.AIRBORNE;
    const renderX = isAir ? state.discX : state.discX + state.discSkidOffset;
    const sx = worldToScreenX(renderX);
    const sy = worldToScreenY(isAir ? state.discY : 0.08);
    if (sx < -60 || sx > CANVAS_W + 60) return;

    // Ground shadow directly beneath airborne discus
    if (isAir) {
      const shadowY = worldToScreenY(0);
      const shadowScale = Math.max(0.35, 1 - state.discY / 22);
      const sw = Math.round(16 * shadowScale);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
      ctx.fillRect(sx - Math.round(sw / 2), shadowY - 2, sw, 3);
    }

    ctx.save();
    ctx.translate(sx, sy);

    if (isAir) {
      // Slight aerodynamic pitch tilt along trajectory
      const pitch = Math.atan2(state.discVy, Math.max(0.5, state.discVx)) * 0.45;
      ctx.rotate(-pitch);
      charLib.drawDiscus16(ctx, 7.5, selectedChar.accent, state.discSpin, true);
    } else {
      // Resting/embedded at slight angle in the lush grass
      ctx.rotate(-0.22);
      charLib.drawDiscus16(ctx, 7.5, selectedChar.accent, 0, true);
    }

    ctx.restore();
  }

  // ==========================================================================
  // 9. ANGLE ASSIST PROTRACTOR (HOLD & RELEASE + SLOW MOTION)
  // ==========================================================================
  function drawSlowMoOverlay() {
    ctx.save();
    const grad = ctx.createRadialGradient(
      CANVAS_W * 0.42,
      GROUND_Y - 40,
      110,
      CANVAS_W * 0.5,
      CANVAS_H * 0.55,
      460
    );
    grad.addColorStop(0, 'rgba(10, 22, 48, 0.04)');
    grad.addColorStop(1, 'rgba(6, 12, 28, 0.46)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.restore();
  }

  function drawAngleAssist() {
    const ox = worldToScreenX(state.x) + 8;
    const oy = GROUND_Y - 28;
    const radius = 88;
    const stats = getCharStats();
    const sweetMin = stats.sweetMin;
    const sweetMax = stats.sweetMax;
    const inSweet = state.angle >= sweetMin && state.angle <= sweetMax;

    ctx.save();

    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.arc(ox, oy, radius, (-MAX_ANGLE * Math.PI) / 180, 0, false);
    ctx.closePath();
    ctx.fillStyle = 'rgba(10, 14, 24, 0.62)';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.arc(
      ox,
      oy,
      radius,
      (-sweetMax * Math.PI) / 180,
      (-sweetMin * Math.PI) / 180,
      false
    );
    ctx.closePath();
    ctx.fillStyle = inSweet ? 'rgba(0, 230, 118, 0.58)' : 'rgba(0, 230, 118, 0.34)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(ox, oy, radius, (-MAX_ANGLE * Math.PI) / 180, 0, false);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();

    for (let deg = 0; deg <= MAX_ANGLE; deg += 15) {
      const rad = (-deg * Math.PI) / 180;
      const x1 = ox + Math.cos(rad) * (radius - 7);
      const y1 = oy + Math.sin(rad) * (radius - 7);
      const x2 = ox + Math.cos(rad) * radius;
      const y2 = oy + Math.sin(rad) * radius;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    const aimRad = (-state.angle * Math.PI) / 180;
    const tipX = ox + Math.cos(aimRad) * (radius + 10);
    const tipY = oy + Math.sin(aimRad) * (radius + 10);

    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(tipX, tipY);
    ctx.strokeStyle = inSweet ? '#00e676' : '#ffea00';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(tipX, tipY, 5, 0, Math.PI * 2);
    ctx.fillStyle = inSweet ? '#00e676' : '#ffea00';
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.stroke();

    const pillW = 68;
    const pillH = 26;
    const pillX = Math.min(CANVAS_W - pillW - 10, Math.round(ox + 20));
    const pillY = Math.round(oy - radius - 26);

    drawRoundedRect(pillX + 3, pillY + 3, pillW, pillH, 6);
    ctx.fillStyle = '#111111';
    ctx.fill();

    drawRoundedRect(pillX, pillY, pillW, pillH, 6);
    ctx.fillStyle = inSweet ? '#4ade80' : '#fde047';
    ctx.fill();
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.font = '800 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#111111';
    ctx.fillText(`${Math.round(state.angle)}°`, pillX + pillW / 2, pillY + 17.5);

    ctx.font = '800 10.5px "JetBrains Mono", monospace';
    ctx.fillStyle = '#fde047';
    ctx.fillText('SLOW-MO AIM', ox + 46, oy + 16);

    ctx.restore();
  }

  // ==========================================================================
  // 10. ON-CANVAS TELEMETRY & PROMPTS
  // ==========================================================================
  function drawOnCanvasTelemetry() {
    ctx.save();
    ctx.textAlign = 'center';

    if (state.phase === PHASE.SPINUP) {
      const maxTime = getMaxSpinTime();
      const ratio = Math.max(0, Math.min(1, state.spinTimeLeft / maxTime));
      const speedRatio = state.spinSpeed / MAX_SPIN_SPEED;
      const isNearPeak = speedRatio >= 0.82;
      const urgent = state.spinTimeLeft < 2.5 && state.spinTimeLeft > 0;
      const blink = urgent && Math.floor(state.uiTime * 12) % 2 === 0;

      // Visual Over-Spin / Balance Bar directly above the athlete's head
      const athSX = worldToScreenX(state.x);
      const athHeadY = worldToScreenY(0) - 58;
      const barW = 58;
      const barH = 8;
      const barX = Math.round(athSX - barW / 2);
      const barY = Math.round(athHeadY - 8);

      ctx.fillStyle = '#111111';
      ctx.fillRect(barX - 2, barY - 2, barW + 4, barH + 4);
      ctx.fillStyle = '#334155';
      ctx.fillRect(barX, barY, barW, barH);
      ctx.fillStyle = ratio > 0.55 ? '#4ade80' : ratio > 0.3 ? '#facc15' : '#ef4444';
      ctx.fillRect(barX, barY, Math.round(barW * ratio), barH);

      // Top status pill ("MAX! SEGERA LEMPAR!" when near peak or low balance)
      const label = urgent
        ? `AWAS GOYAH! ${state.spinTimeLeft.toFixed(1)}s`
        : isNearPeak
          ? 'MAX! SEGERA LEMPAR!'
          : `STABIL ${state.spinTimeLeft.toFixed(1)}s`;

      const bw = urgent || isNearPeak ? 186 : 146;
      const bh = 30;
      const bx = Math.round((CANVAS_W - bw) / 2);
      const by = 14;

      drawRoundedRect(bx + 3, by + 3, bw, bh, 7);
      ctx.fillStyle = '#111111';
      ctx.fill();
      drawRoundedRect(bx, by, bw, bh, 7);
      ctx.fillStyle = blink ? '#ef4444' : urgent ? '#fecaca' : isNearPeak ? '#fde047' : '#fffdf5';
      ctx.fill();
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.font = '800 12.5px "JetBrains Mono", monospace';
      ctx.fillStyle = blink ? '#ffffff' : urgent ? '#b91c1c' : '#111111';
      ctx.fillText(label, CANVAS_W / 2, by + 19.5);
    } else if (state.phase === PHASE.CHARGING) {
      const bw = 200;
      const bh = 30;
      const bx = Math.round((CANVAS_W - bw) / 2);
      const by = 14;

      drawRoundedRect(bx + 3, by + 3, bw, bh, 7);
      ctx.fillStyle = '#111111';
      ctx.fill();
      drawRoundedRect(bx, by, bw, bh, 7);
      ctx.fillStyle = '#4ade80';
      ctx.fill();
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.font = '800 12px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = '#111111';
      ctx.fillText('LEPAS UNTUK LEMPAR!', CANVAS_W / 2, by + 19.5);
    } else if (state.phase === PHASE.AIRBORNE) {
      const liveDist = Math.max(0, state.discX - FOUL_LINE_X);
      const bw = 136;
      const bh = 30;
      const bx = Math.round((CANVAS_W - bw) / 2);
      const by = 14;

      drawRoundedRect(bx + 3, by + 3, bw, bh, 7);
      ctx.fillStyle = '#111111';
      ctx.fill();
      drawRoundedRect(bx, by, bw, bh, 7);
      ctx.fillStyle = '#fde047';
      ctx.fill();
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.font = '700 14px "JetBrains Mono", monospace';
      ctx.fillStyle = '#111111';
      ctx.fillText(`${liveDist.toFixed(2)} m`, CANVAS_W / 2, by + 20);
    }

    if (state.phase === PHASE.READY) {
      drawReadyPrompt();
    }

    ctx.restore();
  }

  function drawReadyPrompt() {
    const stats = getCharStats();
    ctx.save();
    ctx.textAlign = 'center';

    const w = 404;
    const h = 64;
    const bx = Math.round((CANVAS_W - w) / 2);
    const by = 46;

    drawRoundedRect(bx + 5, by + 5, w, h, 10);
    ctx.fillStyle = '#111111';
    ctx.fill();

    drawRoundedRect(bx, by, w, h, 10);
    ctx.fillStyle = '#fffdf5';
    ctx.fill();
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.font = '800 14px "Plus Jakarta Sans", -apple-system, sans-serif';
    ctx.fillStyle = '#111111';
    ctx.fillText('Ketuk bergantian SPIN L / SPIN R untuk berputar di tempat', CANVAS_W / 2, by + 26);

    ctx.font = '700 11.5px "Plus Jakarta Sans", -apple-system, sans-serif';
    ctx.fillStyle = '#dc2626';
    ctx.fillText(
      `Tahan LEMPAR sebelum waktu habis • Bidik ${stats.sweetMin}°–${stats.sweetMax}°`,
      CANVAS_W / 2,
      by + 47
    );

    ctx.restore();
  }

  // ==========================================================================
  // 11. MAIN 60 FPS GAME LOOP (requestAnimationFrame)
  // ==========================================================================
  let lastFrameTime = performance.now();

  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;

    update(dt);
    render();

    requestAnimationFrame(frame);
  }

  const initialMuted = loadMutePreference();
  audio.setMuted(initialMuted);
  syncMuteUI(initialMuted);
  buildCharacterSelectUI();
  syncActiveCharHUD();
  resetThrow();
  openCharModal();
  requestAnimationFrame(frame);
})();
