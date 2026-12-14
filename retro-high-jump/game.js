(() => {
  'use strict';

  // ==========================================================================
  // 1. CONSTANTS & CONFIGURATION
  // ==========================================================================
  const CANVAS_W = 480;
  const CANVAS_H = 500;
  const GROUND_Y = 406; // Pixel Y where athlete's feet touch the 16-bit track
  const H_PPM = 42;     // Horizontal pixels per meter
  const V_PPM = 68;     // Vertical pixels per meter (elevates bar & arc clearly)

  // World positions (in meters)
  const START_X = 2.0;
  const TAKEOFF_ZONE_START = 22.0;
  const FOUL_LINE_X = 24.6;
  const BAR_X = 25.4;
  const MAT_START_X = 25.55;
  const MAT_END_X = 30.25;
  const MAT_HEIGHT = 0.72; // ~49 px thick elastic landing mat
  const WORLD_END_X = 32.5;

  // Target Bar Height Limits (Option B: Free Selection)
  const BAR_MIN = 1.40;
  const BAR_MAX = 2.70;
  const BAR_STEP = 0.05;
  const DEFAULT_BAR_HEIGHT = 1.70;

  // Run-up physics
  const MAX_RUN_SPEED = 10.6;
  const ALT_TAP_BOOST = 1.48;
  const SAME_TAP_BOOST = 0.42;
  const RUN_DRAG_BASE = 1.45;
  const RUN_DRAG_FACTOR = 0.16;
  const CHARGE_DRAG = 0.45;

  // Angle Assist (Hold & Release + Slow Motion)
  const MIN_ANGLE = 20;
  const MAX_ANGLE = 85;
  const CHARGING_TIME_SCALE = 0.28;
  const ANGLE_SWEEP_SPEED = 40; // Slow-mo degrees/sec

  // Jump & Mat Bounce Physics
  const GRAVITY = 13.4;
  const SWEET_SPOT_BONUS = 1.055;
  const MIN_JUMP_RUN_SPEED = 0.6;
  const BOUNCE_RESTITUTIONS = [0.54, 0.42, 0.30];

  // Storage keys (isolated for High Jump Go!)
  const STORAGE_KEY_BEST = 'high_jump_go_85_best_v1';
  const STORAGE_KEY_BAR = 'high_jump_go_85_bar_v1';
  const STORAGE_KEY_CHAR = 'high_jump_go_85_char_v1';
  const STORAGE_KEY_MUTE = 'high_jump_go_85_muted_v1';

  // Game Phases
  const PHASE = {
    READY: 'READY',
    RUNUP: 'RUNUP',
    CHARGING: 'CHARGING',
    AIRBORNE: 'AIRBORNE',
    BOUNCING: 'BOUNCING',
    LANDING: 'LANDING',
    FOUL: 'FOUL',
    RESULT: 'RESULT',
  };

  // ==========================================================================
  // 2. AUDIO ENGINE INSTANCE (LOADED FROM sfx.js)
  // ==========================================================================
  const audio = window.HighJumpSFX
    ? new window.HighJumpSFX()
    : {
        unlock() {},
        isMuted() { return true; },
        setMuted() { return true; },
        toggleMute() { return true; },
        playSprintStep() {},
        playBarAdjust() {},
        playChargeStart() {},
        resetAngleAssist() {},
        playAngleAssist() {},
        playTakeoff() {},
        playBarClear() {},
        playBarWobble() {},
        playBarKnock() {},
        playMatBounce() {},
        playGroundThud() {},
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
    btnJump: document.getElementById('btn-jump'),
    btnJumpTitle: document.getElementById('btn-jump-title'),

    // Floating HUD
    hudSpeedVal: document.getElementById('hud-speed-val'),
    hudSpeedBar: document.getElementById('hud-speed-bar'),
    hudNextL: document.getElementById('hud-next-l'),
    hudNextR: document.getElementById('hud-next-r'),
    hudCenterCard: document.getElementById('hud-center-card'),
    hudCenterLabel: document.getElementById('hud-center-label'),
    hudCenterVal: document.getElementById('hud-center-val'),
    hudBestVal: document.getElementById('hud-best-val'),
    hudHistory: document.getElementById('hud-history'),

    // Active Character & Bar Height Stepper
    hudCharDot: document.getElementById('hud-char-dot'),
    hudCharName: document.getElementById('hud-char-name'),
    hudCharAbility: document.getElementById('hud-char-ability'),
    btnBarDown: document.getElementById('btn-bar-down'),
    btnBarUp: document.getElementById('btn-bar-up'),
    hudBarHeight: document.getElementById('hud-bar-height'),

    // Result Overlay Card
    resultOverlay: document.getElementById('result-overlay'),
    resultCardBox: document.getElementById('result-card-box'),
    resStatusBadge: document.getElementById('res-status-badge'),
    resRecordBadge: document.getElementById('res-record-badge'),
    resHeight: document.getElementById('res-height'),
    resTelemetry: document.getElementById('res-telemetry'),
    btnDownloadCard: document.getElementById('btn-download-card'),
    btnShareCard: document.getElementById('btn-share-card'),
    btnResultRaise: document.getElementById('btn-result-raise'),
    btnResultRetry: document.getElementById('btn-result-retry'),
    btnResultChar: document.getElementById('btn-result-char'),

    // Character Select Modal
    charModal: document.getElementById('char-modal'),
    charGrid: document.getElementById('char-grid'),
    charSelectedSummary: document.getElementById('char-selected-summary'),
    btnStartPlay: document.getElementById('btn-start-play'),
    btnCloseChar: document.getElementById('btn-close-char'),

    // Help Modal
    helpModal: document.getElementById('help-modal'),
    btnCloseHelp: document.getElementById('btn-close-help'),
    btnHelpOk: document.getElementById('btn-help-ok'),

    // Toast
    toastBanner: document.getElementById('toast-banner'),
  };

  const hudCache = {
    speedText: '',
    speedPct: -1,
    nextSide: '',
    centerLabel: '',
    centerVal: '',
    centerTone: '',
    bestText: '',
    historyText: '',
    barText: '',
    barEditable: null,
  };

  let isHelpOpen = false;
  let isCharModalOpen = true;
  let hasSelectedOnce = false;
  let toastTimer = null;

  const charLib = window.HighJumpCharacters;
  const cardGen = window.ResultCardGenerator;
  const gfx16 = new window.Pixel16Renderer(CANVAS_W, GROUND_Y);

  function loadSelectedCharId() {
    try {
      return localStorage.getItem(STORAGE_KEY_CHAR) || 'riko';
    } catch {
      return 'riko';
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

  function getEffectiveFoulX() {
    return FOUL_LINE_X + (selectedChar.stats.foulTolerance || 0);
  }

  function clampBarHeight(h) {
    const stepped = Math.round(h / BAR_STEP) * BAR_STEP;
    return Math.max(BAR_MIN, Math.min(BAR_MAX, Number(stepped.toFixed(2))));
  }

  function loadBarHeight() {
    try {
      const raw = parseFloat(localStorage.getItem(STORAGE_KEY_BAR));
      return Number.isFinite(raw) ? clampBarHeight(raw) : DEFAULT_BAR_HEIGHT;
    } catch {
      return DEFAULT_BAR_HEIGHT;
    }
  }

  function saveBarHeight(h) {
    try {
      localStorage.setItem(STORAGE_KEY_BAR, h.toFixed(2));
    } catch {
      // Ignore storage errors
    }
  }

  function loadBestHeight() {
    try {
      const raw = parseFloat(localStorage.getItem(STORAGE_KEY_BEST));
      return Number.isFinite(raw) && raw > 0 ? raw : 0;
    } catch {
      return 0;
    }
  }

  function saveBestHeight(val) {
    try {
      localStorage.setItem(STORAGE_KEY_BEST, val.toFixed(2));
    } catch {
      // Ignore storage errors
    }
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

  function showToast(message, tone = 'info') {
    if (!ui.toastBanner) return;
    ui.toastBanner.textContent = message;
    ui.toastBanner.className = `toast-banner${tone === 'success' ? ' is-success' : tone === 'warn' ? ' is-warn' : ''}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      ui.toastBanner.classList.add('hidden');
    }, 3200);
  }

  // Main game state
  const state = {
    phase: PHASE.READY,
    time: 0,
    uiTime: 0,
    phaseTimer: 0,

    // Athlete physics (world meters)
    x: START_X,
    y: 0,
    vx: 0,
    vy: 0,
    speed: 0,
    strideDistance: 0,
    stepAudioAccum: 0,
    lastRunSide: null,
    tapFlashTimer: 0,
    airRotation: 0,
    bounceSpin: 0,
    fellOnFoul: false,
    fallImpactPlayed: false,

    // Angle Assist state
    angle: MIN_ANGLE,
    angleDir: 1,
    takeoffX: 0,
    takeoffSpeed: 0,
    takeoffAngle: 0,
    isSweetSpot: false,
    peakHeight: 0,

    // Target Bar & Interactive Crossbar Physics
    bar: {
      targetHeight: loadBarHeight(),
      status: 'INTACT', // 'INTACT' | 'WOBBLING' | 'KNOCKED'
      drawX: BAR_X,
      drawY: DEFAULT_BAR_HEIGHT,
      vx: 0,
      vy: 0,
      angle: 0,
      vAngle: 0,
      wobblePhase: 0,
      wobbleAmp: 0,
      checkedPass: false,
      clearAnnounced: false,
    },

    // Elastic Landing Mat Spring-Damper State
    mat: {
      dentX: (MAT_START_X + MAT_END_X) * 0.5,
      dentDepth: 0,
      dentVel: 0,
    },
    bounceCount: 0,
    bounceRings: [],
    landedOnMat: false,

    // Camera (world meters at left edge of canvas)
    cameraX: 0,

    // Trail & particles
    trail: [],
    trailTimer: 0,
    particles: [],

    // Result & Records
    attempts: 0,
    bestHeight: loadBestHeight(),
    history: [],
    resultStatus: '',
    isNewRecord: false,
    foulReason: '',
    lastResultData: null,

    // Screen feedback
    shakeTimer: 0,
    shakeMag: 0,
    flashTimer: 0,
    cheerTimer: 0,
  };

  // ==========================================================================
  // 3B. CHARACTER SELECT, BAR STEPPER, RESULT OVERLAY & SHARE CARD
  // ==========================================================================
  function syncActiveCharHUD() {
    if (ui.hudCharDot) {
      ui.hudCharDot.style.background = selectedChar.accent;
    }
    if (ui.hudCharName) ui.hudCharName.textContent = selectedChar.name;
    if (ui.hudCharAbility) {
      ui.hudCharAbility.textContent = `${selectedChar.abilityName} (${selectedChar.abilityTag})`;
    }
  }

  function adjustBarHeight(delta) {
    if (state.phase !== PHASE.READY && state.phase !== PHASE.RESULT) return;
    audio.unlock();

    const next = clampBarHeight(state.bar.targetHeight + delta);
    if (next === state.bar.targetHeight) {
      showToast(
        delta > 0 ? `Mistar sudah di batas maksimum (${BAR_MAX.toFixed(2)} m)` : `Mistar sudah di batas minimum (${BAR_MIN.toFixed(2)} m)`,
        'info'
      );
      return;
    }

    state.bar.targetHeight = next;
    saveBarHeight(next);
    audio.playBarAdjust(delta);

    if (state.phase === PHASE.RESULT) {
      resetJump();
    } else {
      state.bar.drawY = next;
    }
    updateFloatingHUD();
  }

  function updateCharCardSelectionUI() {
    const cards = ui.charGrid.querySelectorAll('.char-card');
    cards.forEach((card) => {
      const isSel = card.dataset.charId === pendingCharId;
      card.classList.toggle('is-selected', isSel);
      card.setAttribute('aria-checked', String(isSel));
    });
    const ch = charLib.getById(pendingCharId);
    if (ui.charSelectedSummary) {
      ui.charSelectedSummary.innerHTML =
        `Terpilih: <strong>${ch.name}</strong> (${ch.gender}) — ${ch.abilityName} (${ch.abilityTag})`;
    }
  }

  function buildCharacterSelectUI() {
    if (!ui.charGrid || !charLib) return;
    ui.charGrid.innerHTML = '';

    charLib.list.forEach((ch) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'char-card';
      card.dataset.charId = ch.id;
      card.setAttribute('role', 'radio');

      const genderClass = ch.gender === 'Cewek' ? 'is-female' : 'is-male';
      card.innerHTML = `
        <div class="char-card-top">
          <div class="char-preview-wrap">
            <canvas class="char-preview-canvas" width="56" height="56" aria-hidden="true"></canvas>
          </div>
          <div class="char-meta">
            <div class="char-name-row">
              <span class="char-name">${ch.name}</span>
              <span class="char-gender ${genderClass}">${ch.gender}</span>
            </div>
            <div class="char-ability-row">
              <span class="char-ability-pill">${ch.abilityName}</span>
              <span class="char-ability-tag">${ch.abilityTag}</span>
            </div>
          </div>
        </div>
        <p class="char-desc">${ch.description}</p>
      `;

      const previewCanvas = card.querySelector('.char-preview-canvas');
      const pctx = previewCanvas.getContext('2d');
      pctx.imageSmoothingEnabled = false;
      pctx.save();
      pctx.translate(28, 52);
      charLib.drawAthleteSprite(
        pctx,
        ch,
        { bodyLean: 1, crouch: 0, legFront: 4, legBack: -4, armFront: -3, armBack: 4, animTime: 0.3 },
        1.0
      );
      pctx.restore();

      card.addEventListener('click', () => {
        audio.unlock();
        pendingCharId = ch.id;
        updateCharCardSelectionUI();
        audio.playSprintStep(0.55, true);
      });

      card.addEventListener('dblclick', () => {
        pendingCharId = ch.id;
        confirmCharacterSelection();
      });

      ui.charGrid.appendChild(card);
    });

    updateCharCardSelectionUI();
  }

  function openCharModal() {
    isCharModalOpen = true;
    pendingCharId = selectedChar.id;
    releaseAllJumpSources();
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
    selectedChar = charLib.getById(pendingCharId);
    saveSelectedCharId(selectedChar.id);
    hasSelectedOnce = true;
    isCharModalOpen = false;
    ui.charModal.classList.add('hidden');
    syncActiveCharHUD();
    resetJump();
    showToast(`Atlet aktif: ${selectedChar.name} • ${selectedChar.abilityName} (${selectedChar.abilityTag})`, 'info');
  }

  function showResultOverlay() {
    if (!ui.resultOverlay || !state.lastResultData) return;
    const d = state.lastResultData;
    const isFoul = d.status === 'FOUL';
    const isSweet = d.status === 'SWEET CLEAR!';

    ui.resultCardBox.className = `result-card-box${isFoul ? ' is-foul' : isSweet ? ' is-sweet' : ''}`;
    ui.resStatusBadge.textContent = d.status;
    ui.resRecordBadge.classList.toggle('hidden', !d.isNewRecord);
    ui.resHeight.textContent = isFoul ? 'FOUL' : `${d.barHeight.toFixed(2)} m`;

    if (isFoul) {
      ui.resTelemetry.textContent = `${d.foulReason} · Target ${d.barHeight.toFixed(2)} m · ${d.character.name}`;
    } else {
      ui.resTelemetry.textContent = `Puncak ${d.peakHeight.toFixed(2)} m · ${Math.round(d.angle)}° · ${d.speed.toFixed(1)} m/s · ${d.bounces}x pantul`;
    }

    if (ui.btnResultRaise) {
      const canRaise = !isFoul && state.bar.targetHeight < BAR_MAX;
      ui.btnResultRaise.classList.toggle('hidden', !canRaise);
    }

    ui.resultOverlay.classList.remove('hidden');
  }

  function hideResultOverlay() {
    if (ui.resultOverlay) {
      ui.resultOverlay.classList.add('hidden');
    }
  }

  async function copyTextToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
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
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }

  async function handleDownloadCard() {
    if (!state.lastResultData || !cardGen) return;
    try {
      const blob = await cardGen.generateBlob(state.lastResultData);
      const filename = cardGen.buildFilename(state.lastResultData);
      cardGen.downloadBlob(blob, filename);
      showToast(`Kartu PNG disimpan (${filename})`, 'success');
    } catch {
      showToast('Gagal membuat gambar kartu hasil.', 'warn');
    }
  }

  async function handleShareCard() {
    if (!state.lastResultData || !cardGen) return;
    try {
      const blob = await cardGen.generateBlob(state.lastResultData);
      const filename = cardGen.buildFilename(state.lastResultData);
      const shareText = cardGen.buildShareText(state.lastResultData);
      const file = new File([blob], filename, { type: 'image/png' });

      if (
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] })
      ) {
        try {
          await navigator.share({
            title: 'High Jump Go! — Hasil Lompatan',
            text: shareText,
            files: [file],
          });
          showToast('Kartu hasil berhasil dibagikan!', 'success');
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }

      cardGen.downloadBlob(blob, filename);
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
  const jumpHoldSources = new Set();
  let jumpLockUntilRelease = false;

  function flashButton(btn, duration = 90) {
    if (!btn) return;
    btn.classList.add('is-pressed');
    clearTimeout(btn._pressTimer);
    btn._pressTimer = setTimeout(() => {
      btn.classList.remove('is-pressed');
    }, duration);
  }

  function updateJumpButtonUI() {
    const held = jumpHoldSources.size > 0;
    const isCharging = state.phase === PHASE.CHARGING;
    ui.btnJump.classList.toggle('is-pressed', held);
    ui.btnJump.classList.toggle('is-charging', isCharging);
    if (ui.btnJumpTitle) {
      ui.btnJumpTitle.textContent = isCharging ? 'LEPAS UNTUK LOMPAT!' : 'TAHAN & LEPAS LOMPAT';
    }
  }

  function openHelpModal() {
    isHelpOpen = true;
    releaseAllJumpSources();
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
      state.phase = PHASE.RUNUP;
      state.phaseTimer = 0;
      state.lastRunSide = null;
    }

    if (state.phase !== PHASE.RUNUP) return;

    const stats = getCharStats();
    const isAlternating = state.lastRunSide !== side;
    const rawBoost = (isAlternating ? ALT_TAP_BOOST : SAME_TAP_BOOST) * stats.tapBoostMult;
    const headroom = Math.max(0.22, 1 - (state.speed / MAX_RUN_SPEED) * 0.52);
    state.speed = Math.min(MAX_RUN_SPEED, state.speed + rawBoost * headroom);
    state.lastRunSide = side;
    state.tapFlashTimer = 0.14;

    audio.playSprintStep(state.speed / MAX_RUN_SPEED, isAlternating);

    if (isAlternating && state.speed > 4.5) {
      spawnParticles(state.x - 0.15, 0.05, 2, '#d8b48a', -1, 1.4, 2.2);
    }
  }

  function pressJump(sourceId) {
    if (isCharModalOpen || isHelpOpen) return;
    audio.unlock();
    if (jumpHoldSources.has(sourceId)) return;

    const wasEmpty = jumpHoldSources.size === 0;
    jumpHoldSources.add(sourceId);

    if (wasEmpty && !jumpLockUntilRelease) {
      if (state.phase === PHASE.RUNUP && state.speed >= MIN_JUMP_RUN_SPEED) {
        beginCharging();
      }
    }
    updateJumpButtonUI();
  }

  function releaseJump(sourceId) {
    if (!jumpHoldSources.has(sourceId)) return;
    jumpHoldSources.delete(sourceId);

    if (jumpHoldSources.size === 0) {
      jumpLockUntilRelease = false;
      if (state.phase === PHASE.CHARGING) {
        executeTakeoff();
      }
    }
    updateJumpButtonUI();
  }

  function releaseAllJumpSources() {
    const hadSources = jumpHoldSources.size > 0;
    jumpHoldSources.clear();
    jumpLockUntilRelease = false;
    if (hadSources && state.phase === PHASE.CHARGING) {
      executeTakeoff();
    }
    updateJumpButtonUI();
  }

  window.addEventListener('keydown', (e) => {
    const code = e.code;

    if (isCharModalOpen) {
      if (code === 'Enter' || code === 'Space') {
        e.preventDefault();
        confirmCharacterSelection();
      } else if (code === 'Escape' && hasSelectedOnce) {
        e.preventDefault();
        closeCharModal();
      }
      return;
    }

    if (isHelpOpen) {
      if (code === 'Escape' || code === 'Enter' || code === 'Space') {
        e.preventDefault();
        closeHelpModal();
      }
      return;
    }

    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    if (e.repeat) return;

    if (code === 'KeyZ' || code === 'KeyA' || code === 'ArrowLeft') {
      handleRunTap('L');
    } else if (code === 'KeyX' || code === 'KeyD' || code === 'ArrowRight') {
      handleRunTap('R');
    } else if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') {
      pressJump('key:' + code);
    } else if (code === 'KeyQ' || code === 'Minus' || code === 'NumpadSubtract') {
      adjustBarHeight(-BAR_STEP);
    } else if (code === 'KeyE' || code === 'Equal' || code === 'NumpadAdd') {
      adjustBarHeight(BAR_STEP);
    } else if (code === 'KeyR' || (code === 'Enter' && state.phase === PHASE.RESULT)) {
      audio.unlock();
      resetJump();
    } else if (code === 'KeyM') {
      toggleMuteUI();
    } else if (code === 'KeyC') {
      openCharModal();
    } else if (code === 'Slash' && e.shiftKey) {
      openHelpModal();
    }
  });

  window.addEventListener('keyup', (e) => {
    const code = e.code;
    if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') {
      releaseJump('key:' + code);
    }
  });

  window.addEventListener('blur', () => {
    releaseAllJumpSources();
  });

  function bindTapButton(btn, side) {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      btn.blur();
      handleRunTap(side);
    });
  }

  bindTapButton(ui.btnRunLeft, 'L');
  bindTapButton(ui.btnRunRight, 'R');

  ui.btnJump.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    ui.btnJump.blur();
    try {
      ui.btnJump.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable
    }
    pressJump('ptr:' + e.pointerId);
  });

  const endJumpPointer = (e) => {
    releaseJump('ptr:' + e.pointerId);
  };
  ui.btnJump.addEventListener('pointerup', endJumpPointer);
  ui.btnJump.addEventListener('pointercancel', endJumpPointer);

  ui.btnBarDown.addEventListener('click', () => {
    adjustBarHeight(-BAR_STEP);
    ui.btnBarDown.blur();
  });

  ui.btnBarUp.addEventListener('click', () => {
    adjustBarHeight(BAR_STEP);
    ui.btnBarUp.blur();
  });

  ui.btnRestart.addEventListener('click', () => {
    audio.unlock();
    resetJump();
    ui.btnRestart.blur();
  });

  if (ui.btnResultRaise) {
    ui.btnResultRaise.addEventListener('click', () => {
      adjustBarHeight(BAR_STEP);
      ui.btnResultRaise.blur();
    });
  }

  if (ui.btnResultRetry) {
    ui.btnResultRetry.addEventListener('click', () => {
      audio.unlock();
      resetJump();
      ui.btnResultRetry.blur();
    });
  }

  if (ui.btnResultChar) {
    ui.btnResultChar.addEventListener('click', () => {
      openCharModal();
      ui.btnResultChar.blur();
    });
  }

  if (ui.btnDownloadCard) {
    ui.btnDownloadCard.addEventListener('click', () => {
      handleDownloadCard();
      ui.btnDownloadCard.blur();
    });
  }

  if (ui.btnShareCard) {
    ui.btnShareCard.addEventListener('click', () => {
      handleShareCard();
      ui.btnShareCard.blur();
    });
  }

  if (ui.btnCharacters) {
    ui.btnCharacters.addEventListener('click', () => {
      openCharModal();
      ui.btnCharacters.blur();
    });
  }

  if (ui.btnStartPlay) {
    ui.btnStartPlay.addEventListener('click', () => {
      confirmCharacterSelection();
      ui.btnStartPlay.blur();
    });
  }

  if (ui.btnCloseChar) {
    ui.btnCloseChar.addEventListener('click', () => {
      closeCharModal();
      ui.btnCloseChar.blur();
    });
  }

  if (ui.btnHelp) {
    ui.btnHelp.addEventListener('click', () => {
      openHelpModal();
      ui.btnHelp.blur();
    });
  }

  if (ui.btnCloseHelp) {
    ui.btnCloseHelp.addEventListener('click', () => {
      closeHelpModal();
      ui.btnCloseHelp.blur();
    });
  }

  if (ui.btnHelpOk) {
    ui.btnHelpOk.addEventListener('click', () => {
      closeHelpModal();
      ui.btnHelpOk.blur();
    });
  }

  ui.helpModal.addEventListener('click', (e) => {
    if (e.target === ui.helpModal) closeHelpModal();
  });

  ui.charModal.addEventListener('click', (e) => {
    if (e.target === ui.charModal && hasSelectedOnce) closeCharModal();
  });

  function syncMuteUI(muted) {
    ui.btnMute.classList.toggle('is-muted', muted);
    if (ui.iconSoundOn && ui.iconSoundOff) {
      ui.iconSoundOn.classList.toggle('hidden', muted);
      ui.iconSoundOff.classList.toggle('hidden', !muted);
    }
    if (ui.muteLabel) {
      ui.muteLabel.textContent = muted ? 'SFX Off' : 'SFX On';
    }
  }

  function toggleMuteUI() {
    const muted = audio.toggleMute();
    saveMutePreference(muted);
    syncMuteUI(muted);
  }

  ui.btnMute.addEventListener('click', () => {
    toggleMuteUI();
    ui.btnMute.blur();
  });

  // ==========================================================================
  // 5. GAME FLOW & PHYSICS ACTIONS
  // ==========================================================================
  function resetJump() {
    state.phase = PHASE.READY;
    state.phaseTimer = 0;

    state.x = START_X;
    state.y = 0;
    state.vx = 0;
    state.vy = 0;
    state.speed = 0;
    state.strideDistance = 0;
    state.stepAudioAccum = 0;
    state.lastRunSide = null;
    state.tapFlashTimer = 0;
    state.airRotation = 0;
    state.bounceSpin = 0;
    state.fellOnFoul = false;
    state.fallImpactPlayed = false;

    state.angle = MIN_ANGLE;
    state.angleDir = 1;
    state.takeoffX = 0;
    state.takeoffSpeed = 0;
    state.takeoffAngle = 0;
    state.isSweetSpot = false;
    state.peakHeight = 0;

    state.bar.status = 'INTACT';
    state.bar.drawX = BAR_X;
    state.bar.drawY = state.bar.targetHeight;
    state.bar.vx = 0;
    state.bar.vy = 0;
    state.bar.angle = 0;
    state.bar.vAngle = 0;
    state.bar.wobblePhase = 0;
    state.bar.wobbleAmp = 0;
    state.bar.checkedPass = false;
    state.bar.clearAnnounced = false;

    state.mat.dentX = (MAT_START_X + MAT_END_X) * 0.5;
    state.mat.dentDepth = 0;
    state.mat.dentVel = 0;
    state.bounceCount = 0;
    state.bounceRings = [];
    state.landedOnMat = false;

    state.cameraX = 0;
    state.trail = [];
    state.trailTimer = 0;
    state.particles = [];

    state.resultStatus = '';
    state.isNewRecord = false;
    state.foulReason = '';
    state.lastResultData = null;

    state.shakeTimer = 0;
    state.shakeMag = 0;
    state.flashTimer = 0;
    state.cheerTimer = 0;

    audio.resetAngleAssist();
    hideResultOverlay();

    if (jumpHoldSources.size > 0) {
      jumpLockUntilRelease = true;
    }
    updateJumpButtonUI();
    updateFloatingHUD();
  }

  function beginCharging() {
    state.phase = PHASE.CHARGING;
    state.phaseTimer = 0;
    state.angle = MIN_ANGLE + 4;
    state.angleDir = 1;
    audio.playChargeStart();
    updateJumpButtonUI();
  }

  function executeTakeoff() {
    const stats = getCharStats();
    const effectiveFoulX = getEffectiveFoulX();

    if (state.x > effectiveFoulX) {
      triggerFoul('MELEWATI GARIS TOLAKAN!');
      return;
    }

    state.phase = PHASE.AIRBORNE;
    state.phaseTimer = 0;
    state.takeoffX = state.x;
    state.takeoffSpeed = state.speed;
    state.takeoffAngle = state.angle;
    state.isSweetSpot = state.angle >= stats.sweetMin && state.angle <= stats.sweetMax;

    const rad = (state.angle * Math.PI) / 180;
    const basePower = state.speed * 0.62 + 1.80;
    const power =
      basePower *
      stats.takeoffPowerMult *
      (state.isSweetSpot ? SWEET_SPOT_BONUS : 1.0);

    state.vx = power * Math.cos(rad) * 0.85;
    state.vy = power * Math.sin(rad);
    state.y = 0.25;
    state.peakHeight = state.y;
    state.airRotation = -0.32;

    state.trail = [{ x: state.x, y: state.y, sweet: state.isSweetSpot }];
    state.trailTimer = 0;

    audio.playTakeoff(state.isSweetSpot);

    spawnParticles(
      state.x,
      0.06,
      state.isSweetSpot ? 12 : 6,
      state.isSweetSpot ? '#ffd54f' : '#ffffff',
      -1,
      2.2,
      3.5
    );
    if (state.isSweetSpot) {
      state.flashTimer = 0.14;
    }

    updateJumpButtonUI();
  }

  function triggerFoul(reason) {
    const runSpd = Math.max(2.4, state.speed);
    if (state.takeoffSpeed === 0) {
      state.takeoffSpeed = state.speed;
    }

    state.phase = PHASE.FOUL;
    state.phaseTimer = 0;
    state.speed = 0;
    state.fellOnFoul = true;
    state.fallImpactPlayed = false;
    state.vx = Math.min(4.2, runSpd * 0.48);
    state.vy = 2.3;
    state.y = 0.06;
    state.airRotation = 0.25;
    state.foulReason = reason;
    state.resultStatus = 'FOUL';
    state.isNewRecord = false;
    state.shakeTimer = 0.18;
    state.shakeMag = 3.5;

    spawnParticles(state.x, 0.05, 6, '#d8b48a', -1, 1.8, 2.0);
    audio.playFoul();
    recordAttempt(true, 0);
    updateJumpButtonUI();
  }

  function finalizeResult() {
    state.phase = PHASE.RESULT;
    state.phaseTimer = 0;

    const barCleared = state.bar.status !== 'KNOCKED' && state.bar.clearAnnounced;
    const validClear = barCleared && state.landedOnMat;

    if (!validClear) {
      let reason = 'MISTAR TERJATUH!';
      if (!state.landedOnMat) {
        reason = 'TIDAK MENDARAT DI MATRAS';
      } else if (state.bar.status === 'KNOCKED') {
        reason = 'MENYENTUH & MENJATUHKAN MISTAR';
      }
      state.foulReason = reason;
      state.resultStatus = 'FOUL';
      state.isNewRecord = false;
      audio.playFoul();
      recordAttempt(true, 0);
      showResultOverlay();
      return;
    }

    const clearedH = state.bar.targetHeight;
    state.resultStatus = state.isSweetSpot ? 'SWEET CLEAR!' : 'CLEAR!';
    state.foulReason = '';

    state.isNewRecord = clearedH > state.bestHeight;
    if (state.isNewRecord) {
      state.bestHeight = clearedH;
      saveBestHeight(clearedH);
    }

    if (state.isSweetSpot || state.isNewRecord) {
      state.cheerTimer = 2.4;
    } else {
      state.cheerTimer = 1.4;
    }

    audio.playResultValid({
      isSweetSpot: state.isSweetSpot,
      isNewRecord: state.isNewRecord,
    });

    recordAttempt(false, clearedH);
    showResultOverlay();
  }

  function recordAttempt(isFoul, clearedH) {
    state.attempts += 1;
    state.history.unshift({
      foul: isFoul,
      height: isFoul ? 0 : clearedH,
    });
    if (state.history.length > 3) {
      state.history.pop();
    }

    state.lastResultData = {
      status: state.resultStatus,
      barHeight: state.bar.targetHeight,
      peakHeight: state.peakHeight,
      angle: isFoul && state.takeoffAngle === 0 ? null : state.takeoffAngle,
      speed: isFoul && state.takeoffSpeed === 0 ? state.speed : state.takeoffSpeed,
      bestHeight: state.bestHeight,
      isNewRecord: state.isNewRecord,
      foulReason: state.foulReason,
      bounces: state.bounceCount,
      character: selectedChar,
    };
  }

  // ==========================================================================
  // 6. PARTICLE & BOUNCE RING EFFECTS
  // ==========================================================================
  function spawnParticles(wx, wy, count, color, dirSign = 1, spreadVx = 2.0, spreadVy = 2.8) {
    for (let i = 0; i < count; i++) {
      state.particles.push({
        x: wx + (Math.random() - 0.5) * 0.25,
        y: wy + Math.random() * 0.08,
        vx: (dirSign * (0.5 + Math.random() * 1.4) + (Math.random() - 0.5) * 0.8) * spreadVx * 0.5,
        vy: (0.4 + Math.random() * 0.9) * spreadVy,
        size: 3 + Math.floor(Math.random() * 3),
        color,
        life: 0.35 + Math.random() * 0.32,
        maxLife: 0.65,
      });
    }
  }

  function spawnBounceRing(wx, strength) {
    state.bounceRings.push({
      x: wx,
      y: MAT_HEIGHT,
      radius: 6,
      maxRadius: 24 + strength * 18,
      life: 0.38,
      maxLife: 0.38,
    });
  }

  function updateParticlesAndEffects(dt) {
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        state.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy -= GRAVITY * 0.65 * dt;
      if (p.y < 0) {
        p.y = 0;
        p.vx *= 0.5;
        p.vy = 0;
      }
    }

    for (let i = state.bounceRings.length - 1; i >= 0; i--) {
      const r = state.bounceRings[i];
      r.life -= dt;
      if (r.life <= 0) {
        state.bounceRings.splice(i, 1);
        continue;
      }
      const prog = 1 - r.life / r.maxLife;
      r.radius = 6 + (r.maxRadius - 6) * prog;
    }
  }

  function updateMatSpring(dt) {
    // Damped harmonic spring for elastic vinyl/foam mat surface
    const stiffness = 190;
    const damping = 11.5;
    const force = -stiffness * state.mat.dentDepth - damping * state.mat.dentVel;
    state.mat.dentVel += force * dt;
    state.mat.dentDepth += state.mat.dentVel * dt;

    if (Math.abs(state.mat.dentDepth) < 0.05 && Math.abs(state.mat.dentVel) < 0.2) {
      state.mat.dentDepth = 0;
      state.mat.dentVel = 0;
    }
  }

  function updateCrossbarPhysics(dt) {
    const bar = state.bar;
    if (bar.status === 'WOBBLING') {
      bar.wobblePhase += dt;
      bar.wobbleAmp = Math.max(0, bar.wobbleAmp - dt * 0.85);
      if (bar.wobbleAmp <= 0.02) {
        bar.status = 'INTACT';
      }
    } else if (bar.status === 'KNOCKED') {
      bar.drawX += bar.vx * dt;
      bar.drawY += bar.vy * dt;
      bar.vy -= GRAVITY * 0.9 * dt;
      bar.angle += bar.vAngle * dt;

      // Rest knocked bar on mat or track
      const floorY =
        bar.drawX >= MAT_START_X && bar.drawX <= MAT_END_X ? MAT_HEIGHT + 0.04 : 0.04;
      if (bar.drawY <= floorY && bar.vy < 0) {
        bar.drawY = floorY;
        if (Math.abs(bar.vy) > 1.2) {
          bar.vy = -bar.vy * 0.35;
          bar.vx *= 0.6;
          bar.vAngle *= 0.45;
        } else {
          bar.vy = 0;
          bar.vx = 0;
          bar.vAngle = 0;
        }
      }
    }
  }

  // ==========================================================================
  // 7. UPDATE LOOP (60 FPS + SLOW-MO + CROSSBAR + ELASTIC MAT BOUNCE)
  // ==========================================================================
  function update(dt) {
    state.uiTime += dt;
    const stats = getCharStats();
    const effectiveFoulX = getEffectiveFoulX();
    const isCharging = state.phase === PHASE.CHARGING;
    const worldDt = isCharging ? dt * CHARGING_TIME_SCALE : dt;

    state.time += worldDt;
    state.phaseTimer += dt;

    if (state.tapFlashTimer > 0) state.tapFlashTimer = Math.max(0, state.tapFlashTimer - dt);
    if (state.shakeTimer > 0) state.shakeTimer = Math.max(0, state.shakeTimer - dt);
    if (state.flashTimer > 0) state.flashTimer = Math.max(0, state.flashTimer - dt);
    if (state.cheerTimer > 0) state.cheerTimer = Math.max(0, state.cheerTimer - dt);

    updateParticlesAndEffects(worldDt);
    updateMatSpring(dt);
    updateCrossbarPhysics(worldDt);

    switch (state.phase) {
      case PHASE.READY:
        break;

      case PHASE.RUNUP: {
        const drag = (RUN_DRAG_BASE + state.speed * RUN_DRAG_FACTOR) * stats.dragMult;
        state.speed = Math.max(0, state.speed - drag * worldDt);

        const dx = state.speed * worldDt;
        state.x += dx;
        state.strideDistance += dx;
        state.stepAudioAccum += dx;

        const strideLen = 1.45;
        if (state.speed > 0.8 && state.stepAudioAccum >= strideLen) {
          state.stepAudioAccum -= strideLen;
          audio.playSprintStep(state.speed / MAX_RUN_SPEED, true);
        }

        if (state.x > effectiveFoulX) {
          triggerFoul('MELEWATI GARIS TOLAKAN');
        }
        break;
      }

      case PHASE.CHARGING: {
        state.speed = Math.max(0.4, state.speed - CHARGE_DRAG * stats.dragMult * worldDt);
        const dx = state.speed * worldDt;
        state.x += dx;
        state.strideDistance += dx * 0.85;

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

        if (state.x > effectiveFoulX) {
          triggerFoul('TERLALU LAMA MENAHAN — FOUL');
        }
        break;
      }

      case PHASE.AIRBORNE: {
        const prevY = state.y;
        const g = GRAVITY * stats.gravityMult;

        state.x += state.vx * worldDt;
        state.y += state.vy * worldDt;
        state.vy -= g * worldDt;

        if (state.y > state.peakHeight) {
          state.peakHeight = state.y;
        }

        // Smooth Fosbury Flop body rotation over the bar
        const progressToBar = Math.max(
          0,
          Math.min(1.3, (state.x - state.takeoffX) / Math.max(0.8, BAR_X - state.takeoffX))
        );
        if (progressToBar < 0.7) {
          // Rising takeoff drive -> arching back
          state.airRotation = -0.32 - (progressToBar / 0.7) * 1.15;
        } else {
          // Horizontal flop arch over bar -> gentle leg follow-through
          state.airRotation = -1.47 - Math.min(0.75, (progressToBar - 0.7) * 0.9);
        }

        // Trail dots
        state.trailTimer += worldDt;
        if (state.trailTimer >= 0.025) {
          state.trailTimer = 0;
          state.trail.push({
            x: state.x,
            y: Math.max(0.08, state.y),
            sweet: state.isSweetSpot,
          });
        }

        // Crossbar collision detection when athlete torso crosses BAR_X
        const bar = state.bar;
        if (bar.status !== 'KNOCKED' && state.x >= BAR_X - 0.34 && state.x <= BAR_X + 0.34) {
          const clearance = state.y - bar.targetHeight;
          const knockThreshold = -0.02 - (stats.barGrace || 0);

          if (clearance < knockThreshold) {
            bar.status = 'KNOCKED';
            bar.vx = Math.max(1.2, state.vx * 0.65);
            bar.vy = Math.max(0.8, state.vy * 0.35 + 1.4);
            bar.vAngle = 7.5;
            state.vx *= 0.88;
            state.shakeTimer = 0.22;
            state.shakeMag = 4;
            audio.playBarKnock();
            spawnParticles(BAR_X, bar.targetHeight, 10, '#f8fafc', 1, 2.5, 2.5);
            spawnParticles(BAR_X, bar.targetHeight, 6, '#ef4444', 1, 2.2, 2.0);
          } else if (clearance < 0.06 && bar.status === 'INTACT') {
            bar.status = 'WOBBLING';
            bar.wobblePhase = 0;
            bar.wobbleAmp = 1.0;
            audio.playBarWobble();
          }
        }

        // Announce clean clear once athlete passes bar cleanly
        if (state.x > BAR_X + 0.42 && bar.status !== 'KNOCKED' && !bar.clearAnnounced) {
          bar.clearAnnounced = true;
          audio.playBarClear();
          state.cheerTimer = 1.6;
        }

        // Check Elastic Mat impact or Off-Mat hard ground impact
        const overMat = state.x >= MAT_START_X - 0.16 && state.x <= MAT_END_X + 0.16;
        if (overMat && state.y <= MAT_HEIGHT && state.vy < 0) {
          handleMatImpact(prevY);
        } else if (!overMat && state.y <= 0 && state.vy < 0) {
          state.y = 0;
          state.vx = 0;
          state.vy = 0;
          state.airRotation = 0;
          state.landedOnMat = false;
          state.shakeTimer = 0.26;
          state.shakeMag = 5;
          audio.playGroundThud();
          spawnParticles(state.x, 0.04, 12, '#d8b48a', 0, 2.2, 2.2);
          state.phase = PHASE.LANDING;
          state.phaseTimer = 0;
        }
        break;
      }

      case PHASE.BOUNCING: {
        const g = GRAVITY * stats.gravityMult;
        state.x += state.vx * worldDt;
        state.y += state.vy * worldDt;
        state.vy -= g * worldDt;

        // Keep athlete comfortably inside mat bounds during rebounds
        if (state.x > MAT_END_X - 0.45) {
          state.x = MAT_END_X - 0.45;
          state.vx = Math.min(0, -Math.abs(state.vx) * 0.4);
        } else if (state.x < MAT_START_X + 0.3) {
          state.x = MAT_START_X + 0.3;
          state.vx = Math.max(0, Math.abs(state.vx) * 0.4);
        }

        // Playful eased bounce rotation back toward upright sitting/standing
        state.airRotation += state.bounceSpin * worldDt;

        if (state.y <= MAT_HEIGHT && state.vy < 0) {
          handleMatImpact(state.y);
        }
        break;
      }

      case PHASE.LANDING: {
        // Settle athlete upright on top of mat (or track if missed mat)
        state.airRotation *= Math.max(0, 1 - dt * 10);
        if (state.landedOnMat) {
          // Ride the mat's final micro-oscillation!
          const matOffsetM = -(state.mat.dentDepth * 0.55) / V_PPM;
          state.y = Math.max(0.4, MAT_HEIGHT + matOffsetM);
        }

        if (state.phaseTimer >= 0.55) {
          state.airRotation = 0;
          if (state.landedOnMat) state.y = MAT_HEIGHT;
          finalizeResult();
        }
        break;
      }

      case PHASE.FOUL: {
        if (state.fellOnFoul) {
          if (state.y > 0 || state.vy > 0) {
            state.x += state.vx * dt;
            state.y += state.vy * dt;
            state.vy -= GRAVITY * dt;
            state.airRotation = Math.min(1.48, state.airRotation + 4.8 * dt);

            if (state.y <= 0 && state.vy <= 0) {
              state.y = 0;
              state.vy = 0;
              state.airRotation = 1.48;
              if (!state.fallImpactPlayed) {
                state.fallImpactPlayed = true;
                audio.playGroundThud();
                state.shakeTimer = 0.24;
                state.shakeMag = 4.5;
                spawnParticles(state.x + 0.2, 0.04, 12, '#d8b48a', 1, 2.2, 2.0);
              }
            }
          } else {
            state.vx *= Math.max(0, 1 - dt * 7.5);
            state.x += state.vx * dt;
          }

          if (state.x > MAT_START_X - 0.18) {
            state.x = MAT_START_X - 0.18;
            state.vx = 0;
          }
          if (state.x >= BAR_X - 0.12 && state.bar.status === 'INTACT') {
            state.bar.status = 'WOBBLING';
            state.bar.wobblePhase = 0;
            state.bar.wobbleAmp = 0.7;
          }
        }

        if (state.phaseTimer >= 0.85 && (!state.fellOnFoul || state.fallImpactPlayed)) {
          state.phase = PHASE.RESULT;
          state.phaseTimer = 0;
          showResultOverlay();
        }
        break;
      }

      case PHASE.RESULT:
        break;
    }

    updateCamera(dt);
    updateFloatingHUD();
  }

  function handleMatImpact(prevY) {
    const impactSpeed = Math.abs(state.vy);
    state.y = MAT_HEIGHT;
    state.landedOnMat = true;
    state.bounceCount += 1;

    // Clamp dent X inside mat
    const dentWorldX = Math.max(MAT_START_X + 0.32, Math.min(MAT_END_X - 0.32, state.x));
    state.mat.dentX = dentWorldX;
    state.mat.dentVel += Math.min(265, impactSpeed * 35);

    audio.playMatBounce(state.bounceCount, impactSpeed);
    spawnBounceRing(dentWorldX, Math.min(1.2, impactSpeed / 6));
    spawnParticles(
      dentWorldX,
      MAT_HEIGHT + 0.05,
      Math.max(5, 14 - state.bounceCount * 3),
      state.bounceCount === 1 ? '#60a5fa' : '#facc15',
      0,
      2.2,
      2.4
    );

    if (state.bounceCount === 1) {
      state.shakeTimer = 0.16;
      state.shakeMag = 2.8;
    }

    const restIdx = Math.min(BOUNCE_RESTITUTIONS.length - 1, state.bounceCount - 1);
    const rest = BOUNCE_RESTITUTIONS[restIdx];
    const reboundVy = impactSpeed * rest;

    if (state.bounceCount <= 3 && reboundVy > 1.05) {
      state.phase = PHASE.BOUNCING;
      state.phaseTimer = 0;
      state.vy = reboundVy;
      state.vx *= 0.58;
      // Gently spin back toward upright across bounces
      state.bounceSpin = -state.airRotation / Math.max(0.28, (2 * reboundVy) / GRAVITY);
    } else {
      state.phase = PHASE.LANDING;
      state.phaseTimer = 0;
      state.vx = 0;
      state.vy = 0;
      if (prevY < MAT_HEIGHT) {
        state.y = MAT_HEIGHT;
      }
    }
  }

  function updateCamera(dt) {
    const viewSpanM = CANVAS_W / H_PPM; // ~11.43 m visible horizontally
    const maxCam = Math.max(0, WORLD_END_X - viewSpanM);

    let targetCam;
    if (
      state.phase === PHASE.AIRBORNE ||
      state.phase === PHASE.BOUNCING ||
      state.phase === PHASE.LANDING ||
      state.phase === PHASE.RESULT
    ) {
      // Frame crossbar around 32% screen width so uprights + full landing mat stay in view
      targetCam = BAR_X - viewSpanM * 0.32;
    } else {
      const leadOffset = state.phase === PHASE.CHARGING ? 3.2 : 3.6;
      targetCam = state.x - leadOffset;
    }

    targetCam = Math.max(0, Math.min(maxCam, targetCam));

    const lerpRate =
      state.phase === PHASE.AIRBORNE || state.phase === PHASE.BOUNCING ? 6.5 : 10.5;
    state.cameraX += (targetCam - state.cameraX) * Math.min(1, dt * lerpRate);
  }

  // ==========================================================================
  // 8. RENDERING (16-BIT ARENA + CROSSBAR + ELASTIC MAT + ATHLETE)
  // ==========================================================================
  function worldToScreenX(wx) {
    return Math.round((wx - state.cameraX) * H_PPM);
  }

  function worldToScreenY(wy) {
    return Math.round(GROUND_Y - wy * V_PPM);
  }

  function render() {
    ctx.save();

    if (state.shakeTimer > 0) {
      const mag = (state.shakeMag || 4) * (state.shakeTimer / 0.25);
      const sx = (Math.random() - 0.5) * mag * 2;
      const sy = (Math.random() - 0.5) * mag * 2;
      ctx.translate(Math.round(sx), Math.round(sy));
    }

    const isCheering = state.cheerTimer > 0;
    gfx16.drawSkyAndClouds(ctx, state.cameraX, state.time);
    gfx16.drawStadium(ctx, state.cameraX, state.time, isCheering);
    gfx16.drawTexturedGrassStrip(ctx, state.cameraX, gfx16.topGrassY, gfx16.topGrassH, true);

    drawRunwayAndArena();
    gfx16.drawStartSign(ctx, worldToScreenX(START_X) - 34, gfx16.trackTop + 4);

    // Draw back stanchion behind athlete & crossbar
    const barSX = worldToScreenX(BAR_X);
    const barSY = worldToScreenY(state.bar.targetHeight);
    const bestSY = state.bestHeight > 0 ? worldToScreenY(state.bestHeight) : null;
    gfx16.drawUprightBack(ctx, barSX, GROUND_Y, barSY, bestSY, Math.round(2.85 * V_PPM));

    // Draw Elastic Landing Mat
    const matStartSX = worldToScreenX(MAT_START_X);
    const matEndSX = worldToScreenX(MAT_END_X);
    const matHeightPx = Math.round(MAT_HEIGHT * V_PPM);
    gfx16.drawElasticLandingMat(
      ctx,
      matStartSX,
      matEndSX,
      GROUND_Y,
      matHeightPx,
      state.mat,
      worldToScreenX
    );

    drawBounceRings();
    drawTrajectoryTrail();
    drawCrossbarAndBadge();
    drawAthlete();

    // Foreground upright cap in front of athlete for 2.5D depth
    gfx16.drawUprightFront(ctx, barSX, barSY);

    drawParticles();

    if (state.phase === PHASE.CHARGING) {
      drawSlowMoOverlay();
      drawAngleAssist();
    }

    drawPhasePrompts();

    if (state.flashTimer > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${state.flashTimer * 2.1})`;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }

    ctx.restore();
  }

  function drawRunwayAndArena() {
    const trackTop = gfx16.trackTop;
    gfx16.drawTexturedTrack(ctx, state.cameraX);
    gfx16.drawTexturedGrassStrip(ctx, state.cameraX, gfx16.botGrassY, CANVAS_H - gfx16.botGrassY, false);

    // Distance countdown markers to take-off line (5M, 10M, 15M, 20M)
    ctx.font = 'bold 12px "Courier New", monospace';
    ctx.textAlign = 'center';
    for (let dist = 5; dist <= 20; dist += 5) {
      const mx = FOUL_LINE_X - dist;
      const sx = worldToScreenX(mx);
      if (sx < -25 || sx > CANVAS_W + 25) continue;

      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.fillRect(sx, trackTop + 9, 2, 49);

      ctx.fillStyle = '#3b1209';
      ctx.fillText(`${dist}M`, sx + 1, trackTop + 81);
      ctx.fillStyle = '#fff5dc';
      ctx.fillText(`${dist}M`, sx, trackTop + 80);
    }

    // Start line
    const startSX = worldToScreenX(START_X);
    if (startSX > -20 && startSX < CANVAS_W + 20) {
      ctx.fillStyle = '#f8f5ec';
      ctx.fillRect(startSX - 2, trackTop + 9, 4, 49);
    }

    // Take-off zone & foul line
    const zoneStartSX = worldToScreenX(TAKEOFF_ZONE_START);
    const foulSX = worldToScreenX(FOUL_LINE_X);
    gfx16.drawTakeoffZone(ctx, zoneStartSX, foulSX);
    drawZoneLamp(foulSX, trackTop - 2);
  }

  function drawZoneLamp(foulSX, baseY) {
    if (foulSX < -30 || foulSX > CANVAS_W + 30) return;

    ctx.fillStyle = '#cfd8dc';
    ctx.fillRect(foulSX - 2, baseY - 26, 4, 26);

    ctx.fillStyle = '#1a1e2e';
    ctx.fillRect(foulSX - 8, baseY - 38, 16, 14);
    ctx.strokeStyle = '#90a4ae';
    ctx.lineWidth = 1;
    ctx.strokeRect(foulSX - 8, baseY - 38, 16, 14);

    let lampColor = '#455a64';
    if (state.phase === PHASE.FOUL || (state.phase === PHASE.RESULT && state.resultStatus === 'FOUL')) {
      lampColor = Math.floor(state.time * 12) % 2 === 0 ? '#ff1744' : '#7f0000';
    } else if (state.phase === PHASE.CHARGING) {
      lampColor = '#ffea00';
    } else if (
      state.phase === PHASE.AIRBORNE ||
      state.phase === PHASE.BOUNCING ||
      state.phase === PHASE.LANDING ||
      state.phase === PHASE.RESULT
    ) {
      lampColor = '#00e676';
    }

    ctx.fillStyle = lampColor;
    ctx.fillRect(foulSX - 5, baseY - 35, 10, 8);
  }

  function drawCrossbarAndBadge() {
    gfx16.drawCrossbar(ctx, state.bar, worldToScreenX, worldToScreenY);

    // Target bar height floating tag above bar pole
    const barSX = worldToScreenX(BAR_X);
    const barSY = worldToScreenY(state.bar.targetHeight);
    if (barSX > -40 && barSX < CANVAS_W + 40) {
      const label = `${state.bar.targetHeight.toFixed(2)}m`;
      const bx = Math.round(barSX - 24);
      const by = Math.round(barSY - 28);
      ctx.fillStyle = '#111111';
      ctx.fillRect(bx + 2, by + 2, 48, 16);
      ctx.fillStyle = state.bar.clearAnnounced ? '#4ade80' : state.bar.status === 'KNOCKED' ? '#ef4444' : '#fde047';
      ctx.fillRect(bx, by, 48, 16);
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx, by, 48, 16);
      ctx.font = 'bold 10px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = state.bar.status === 'KNOCKED' ? '#ffffff' : '#111111';
      ctx.fillText(label, bx + 24, by + 11);
    }
  }

  function drawBounceRings() {
    for (let i = 0; i < state.bounceRings.length; i++) {
      const r = state.bounceRings[i];
      const sx = worldToScreenX(r.x);
      const sy = worldToScreenY(r.y) + Math.round(state.mat.dentDepth * 0.5);
      const alpha = Math.max(0, r.life / r.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(sx, sy, r.radius, Math.max(3, r.radius * 0.28), 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawTrajectoryTrail() {
    if (state.trail.length === 0) return;
    for (let i = 0; i < state.trail.length; i++) {
      const pt = state.trail[i];
      const sx = worldToScreenX(pt.x);
      const sy = worldToScreenY(pt.y) - 10;
      if (sx < -10 || sx > CANVAS_W + 10) continue;

      const size = i === state.trail.length - 1 ? 6 : 4;
      ctx.fillStyle = pt.sweet
        ? i % 2 === 0 ? '#ffd54f' : '#69f0ae'
        : 'rgba(255, 255, 255, 0.85)';
      ctx.fillRect(sx - size / 2, sy - size / 2, size, size);
    }
  }

  function drawParticles() {
    for (let i = 0; i < state.particles.length; i++) {
      const p = state.particles[i];
      const sx = worldToScreenX(p.x);
      const sy = worldToScreenY(p.y);
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.fillStyle = p.color;
      ctx.fillRect(sx, sy - p.size, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawAthlete() {
    const sx = worldToScreenX(state.x);
    let sy = worldToScreenY(state.y);

    // Account for mat surface depression under athlete if resting or bouncing near mat
    if (state.landedOnMat && state.phase === PHASE.LANDING) {
      // state.y already includes matOffsetM
    }

    // Ground/mat shadow beneath athlete
    const baseHeight =
      state.x >= MAT_START_X && state.x <= MAT_END_X ? MAT_HEIGHT : 0;
    const heightAboveBase = Math.max(0, state.y - baseHeight);
    const shadowScale = Math.max(0.35, 1 - heightAboveBase * 0.25);
    const shadowW = Math.round(24 * shadowScale);
    const shadowY = worldToScreenY(baseHeight) + (baseHeight > 0 ? Math.round(state.mat.dentDepth * 0.65) : -2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
    ctx.fillRect(sx - Math.round(shadowW / 2), shadowY, shadowW, 5);

    // Speed lines during sprint
    if (state.phase === PHASE.RUNUP && state.speed > 7.2) {
      const intensity = (state.speed - 7.2) / (MAX_RUN_SPEED - 7.2);
      ctx.fillStyle = `rgba(255, 255, 255, ${0.35 + intensity * 0.45})`;
      for (let i = 0; i < 3; i++) {
        const ly = sy - 34 + i * 11;
        const lx = sx - 22 - (Math.floor(state.time * 40 + i * 11) % 16);
        ctx.fillRect(lx, ly, 12 + Math.round(intensity * 10), 2);
      }
    }

    // Shift downward proportionally when rotated horizontally so visual lowest edge matches state.y!
    const horizOffset = Math.round(15 * Math.abs(Math.sin(state.airRotation)));
    sy += horizOffset;

    ctx.save();
    ctx.translate(sx, sy);

    const stridePhase = state.strideDistance * 2.55;
    let bodyLean = 0;
    let crouch = 0;
    let legFront = 0;
    let legBack = 0;
    let legLiftFront = 0;
    let legLiftBack = 0;
    let armFront = 0;
    let armBack = 0;
    let armLiftFront = 0;
    let armLiftBack = 0;
    let celebrate = false;
    let disappointed = false;

    if (state.phase === PHASE.READY) {
      crouch = Math.sin(state.time * 5) > 0 ? 1 : 0;
      bodyLean = 2;
      legFront = 4;
      legBack = -4;
      armFront = -3;
      armBack = 4;
    } else if (state.phase === PHASE.RUNUP) {
      const amp = Math.min(1, state.speed / 6.5);
      const s = Math.sin(stridePhase);
      bodyLean = Math.round(3 + (state.speed / MAX_RUN_SPEED) * 5);
      crouch = Math.round(Math.abs(Math.cos(stridePhase)) * 3 * amp);
      legFront = Math.round(s * 12 * amp);
      legBack = Math.round(-s * 12 * amp);
      armFront = Math.round(-s * 11 * amp);
      armBack = Math.round(s * 11 * amp);
    } else if (state.phase === PHASE.CHARGING) {
      const s = Math.sin(stridePhase);
      bodyLean = 5;
      crouch = 6;
      legFront = Math.round(s * 8);
      legBack = Math.round(-s * 8);
      armFront = -7;
      armBack = 8;
    } else if (state.phase === PHASE.AIRBORNE || state.phase === PHASE.BOUNCING) {
      // Fosbury Flop arched limbs
      bodyLean = -2;
      crouch = 2;
      legFront = 7;
      legBack = 2;
      legLiftFront = -6;
      legLiftBack = -4;
      armFront = -7;
      armBack = 5;
      armLiftFront = -4;
      armLiftBack = -6;
    } else if (state.phase === PHASE.LANDING) {
      crouch = 7;
      bodyLean = 2;
      legFront = 6;
      legBack = -3;
      armFront = 8;
      armBack = -6;
    } else if (state.fellOnFoul && (state.phase === PHASE.FOUL || state.phase === PHASE.RESULT)) {
      bodyLean = 4;
      crouch = 2;
      legFront = -6;
      legBack = -11;
      legLiftFront = -2;
      legLiftBack = -5;
      armFront = 11;
      armBack = 8;
      armLiftFront = -6;
      armLiftBack = -4;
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
        legLiftFront,
        legLiftBack,
        armFront,
        armBack,
        armLiftFront,
        armLiftBack,
        celebrate,
        disappointed,
        airRotation: state.airRotation,
        pivotY: -22,
        animTime: state.time,
      },
      1
    );

    ctx.restore();

    // Dizzy retro stars orbiting above the fallen athlete's head
    if (state.fellOnFoul && state.fallImpactPlayed && (state.phase === PHASE.FOUL || state.phase === PHASE.RESULT)) {
      const headSX = sx + 18;
      const headSY = GROUND_Y - 20;
      for (let i = 0; i < 3; i++) {
        const ang = state.uiTime * 5.2 + (i * Math.PI * 2) / 3;
        const starX = Math.round(headSX + Math.cos(ang) * 11);
        const starY = Math.round(headSY + Math.sin(ang) * 4);
        ctx.fillStyle = '#111111';
        ctx.fillRect(starX - 3, starY - 3, 6, 6);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(starX - 2, starY - 2, 4, 4);
      }
    }
  }

  // ==========================================================================
  // 9. ANGLE ASSIST PROTRACTOR (20°–85°, HIGH-JUMP SWEET SPOT 56°–66°)
  // ==========================================================================
  function drawSlowMoOverlay() {
    ctx.save();
    const grad = ctx.createRadialGradient(
      CANVAS_W * 0.45,
      GROUND_Y - 50,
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
    const ox = worldToScreenX(state.x) + 10;
    const oy = GROUND_Y - 16;
    const radius = 92;
    const stats = getCharStats();
    const sweetMin = stats.sweetMin;
    const sweetMax = stats.sweetMax;
    const inSweet = state.angle >= sweetMin && state.angle <= sweetMax;

    ctx.save();

    // Sector backdrop (20° to 85°)
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.arc(ox, oy, radius, (-MAX_ANGLE * Math.PI) / 180, (-MIN_ANGLE * Math.PI) / 180, false);
    ctx.closePath();
    ctx.fillStyle = 'rgba(10, 14, 24, 0.62)';
    ctx.fill();

    // Sweet Spot Sector
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.arc(ox, oy, radius, (-sweetMax * Math.PI) / 180, (-sweetMin * Math.PI) / 180, false);
    ctx.closePath();
    ctx.fillStyle = inSweet ? 'rgba(0, 230, 118, 0.58)' : 'rgba(0, 230, 118, 0.30)';
    ctx.fill();

    // Outer arc ring
    ctx.beginPath();
    ctx.arc(ox, oy, radius, (-MAX_ANGLE * Math.PI) / 180, (-MIN_ANGLE * Math.PI) / 180, false);
    ctx.strokeStyle = '#cfd8dc';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Sweet spot arc highlight
    ctx.beginPath();
    ctx.arc(ox, oy, radius, (-sweetMax * Math.PI) / 180, (-sweetMin * Math.PI) / 180, false);
    ctx.strokeStyle = inSweet ? '#ffea00' : '#00e676';
    ctx.lineWidth = 6;
    ctx.stroke();

    // Tick marks every 15 degrees
    for (let deg = 25; deg <= MAX_ANGLE; deg += 15) {
      const r = (-deg * Math.PI) / 180;
      const x1 = ox + Math.cos(r) * (radius - 7);
      const y1 = oy + Math.sin(r) * (radius - 7);
      const x2 = ox + Math.cos(r) * (radius + 3);
      const y2 = oy + Math.sin(r) * (radius + 3);
      ctx.strokeStyle = deg >= sweetMin && deg <= sweetMax ? '#00e676' : '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    const midRad = (-((sweetMin + sweetMax) / 2) * Math.PI) / 180;
    ctx.font = 'bold 11px "Courier New", monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#00e676';
    ctx.fillText(
      `SWEET ${sweetMin}°-${sweetMax}°`,
      Math.round(ox + Math.cos(midRad) * (radius + 10)),
      Math.round(oy + Math.sin(midRad) * (radius + 10))
    );

    const curRad = (-state.angle * Math.PI) / 180;
    const tipX = ox + Math.cos(curRad) * (radius + 8);
    const tipY = oy + Math.sin(curRad) * (radius + 8);

    for (let step = 1; step <= 4; step++) {
      const dist = radius + 16 + step * 11;
      const px = Math.round(ox + Math.cos(curRad) * dist);
      const py = Math.round(oy + Math.sin(curRad) * dist);
      ctx.fillStyle = inSweet ? 'rgba(255, 234, 0, 0.85)' : 'rgba(255, 255, 255, 0.55)';
      ctx.fillRect(px - 2, py - 2, 4, 4);
    }

    ctx.strokeStyle = inSweet ? '#ffea00' : '#ff5252';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();

    ctx.fillStyle = inSweet ? '#ffffff' : '#ffea00';
    ctx.fillRect(Math.round(tipX) - 4, Math.round(tipY) - 4, 8, 8);

    const badgeX = ox - 18;
    const badgeY = oy - radius - 26;
    ctx.fillStyle = '#0c101b';
    ctx.fillRect(badgeX - 4, badgeY - 16, 84, 34);
    ctx.strokeStyle = inSweet ? '#00e676' : '#29b6f6';
    ctx.lineWidth = 2;
    ctx.strokeRect(badgeX - 4, badgeY - 16, 84, 34);

    ctx.font = 'bold 16px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = inSweet ? '#00e676' : '#ffd54f';
    ctx.fillText(`${Math.round(state.angle)}°`, badgeX + 38, badgeY);

    ctx.font = 'bold 9px "Courier New", monospace';
    ctx.fillStyle = Math.floor(state.uiTime * 6) % 2 === 0 ? '#29b6f6' : '#81d4fa';
    ctx.fillText('SLOW-MO', badgeX + 38, badgeY + 13);

    ctx.restore();
  }

  // ==========================================================================
  // 10. HUD UPDATES & START PROMPT
  // ==========================================================================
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

  function updateFloatingHUD() {
    const speedRatio = Math.min(1, state.speed / MAX_RUN_SPEED);
    const speedText = state.speed.toFixed(1);
    const speedPct = Math.round(speedRatio * 1000) / 10;

    if (hudCache.speedText !== speedText) {
      hudCache.speedText = speedText;
      ui.hudSpeedVal.textContent = speedText;
    }
    if (hudCache.speedPct !== speedPct) {
      hudCache.speedPct = speedPct;
      ui.hudSpeedBar.style.width = `${speedPct}%`;
    }

    const nextSide = state.lastRunSide === 'L' ? 'R' : 'L';
    if (hudCache.nextSide !== nextSide) {
      hudCache.nextSide = nextSide;
      ui.hudNextL.classList.toggle('is-active', nextSide === 'L');
      ui.hudNextR.classList.toggle('is-active', nextSide === 'R');
    }

    const distToZone = FOUL_LINE_X - state.x;
    let centerLabel = 'TO ZONE';
    let centerVal = `${Math.max(0, distToZone).toFixed(1)} m`;
    let centerTone = '';

    if (state.phase === PHASE.READY || state.phase === PHASE.RUNUP) {
      centerLabel = 'TO ZONE';
      centerVal = `${Math.max(0, distToZone).toFixed(1)} m`;
      if (distToZone < 4.5 && distToZone > 0) {
        centerTone = 'is-urgent';
      }
    } else if (state.phase === PHASE.CHARGING) {
      const stats = getCharStats();
      const inSweet = state.angle >= stats.sweetMin && state.angle <= stats.sweetMax;
      const distToFoul = Math.max(0, getEffectiveFoulX() - state.x);
      centerLabel = inSweet ? 'SWEET SPOT!' : 'SLOW-MO';
      centerVal = `${Math.round(state.angle)}° · ${distToFoul.toFixed(1)}m`;
      centerTone = inSweet ? 'is-sweet' : 'is-slowmo';
    } else if (state.phase === PHASE.AIRBORNE || state.phase === PHASE.BOUNCING || state.phase === PHASE.LANDING) {
      if (state.phase === PHASE.BOUNCING) {
        centerLabel = `BOUNCE ×${state.bounceCount}`;
        centerVal = `${state.peakHeight.toFixed(2)} m`;
        centerTone = state.bar.clearAnnounced ? 'is-sweet' : state.bar.status === 'KNOCKED' ? 'is-foul' : '';
      } else {
        centerLabel = `PUNCAK · ${Math.round(state.takeoffAngle)}°`;
        centerVal = `${state.peakHeight.toFixed(2)} m`;
        centerTone = state.bar.status === 'KNOCKED' ? 'is-foul' : state.isSweetSpot ? 'is-sweet' : '';
      }
    } else {
      centerLabel = state.resultStatus || 'DONE';
      centerVal = state.resultStatus === 'FOUL' ? 'FOUL' : `${state.bar.targetHeight.toFixed(2)} m`;
      centerTone =
        state.resultStatus === 'FOUL'
          ? 'is-foul'
          : state.resultStatus === 'SWEET CLEAR!'
            ? 'is-sweet'
            : '';
    }

    if (hudCache.centerLabel !== centerLabel) {
      hudCache.centerLabel = centerLabel;
      ui.hudCenterLabel.textContent = centerLabel;
    }
    if (hudCache.centerVal !== centerVal) {
      hudCache.centerVal = centerVal;
      ui.hudCenterVal.textContent = centerVal;
    }
    if (hudCache.centerTone !== centerTone) {
      hudCache.centerTone = centerTone;
      ui.hudCenterCard.className = `hud-card hud-center${centerTone ? ' ' + centerTone : ''}`;
    }

    const bestText = state.bestHeight > 0 ? `${state.bestHeight.toFixed(2)} m` : '--.-- m';
    if (hudCache.bestText !== bestText) {
      hudCache.bestText = bestText;
      ui.hudBestVal.textContent = bestText;
    }

    const historyText =
      state.history.length > 0
        ? state.history
            .slice(0, 2)
            .map((h) => (h.foul ? 'FOUL' : `${h.height.toFixed(2)}m`))
            .join(' · ')
        : 'READY';
    if (hudCache.historyText !== historyText) {
      hudCache.historyText = historyText;
      ui.hudHistory.textContent = historyText;
    }

    const barText = `${state.bar.targetHeight.toFixed(2)} m`;
    if (hudCache.barText !== barText) {
      hudCache.barText = barText;
      ui.hudBarHeight.textContent = barText;
    }

    const barEditable = state.phase === PHASE.READY || state.phase === PHASE.RESULT;
    if (hudCache.barEditable !== barEditable) {
      hudCache.barEditable = barEditable;
      ui.btnBarDown.disabled = !barEditable || state.bar.targetHeight <= BAR_MIN;
      ui.btnBarUp.disabled = !barEditable || state.bar.targetHeight >= BAR_MAX;
    } else if (barEditable) {
      ui.btnBarDown.disabled = state.bar.targetHeight <= BAR_MIN;
      ui.btnBarUp.disabled = state.bar.targetHeight >= BAR_MAX;
    }
  }

  function drawPhasePrompts() {
    if (state.phase !== PHASE.READY || isCharModalOpen) return;

    const stats = getCharStats();
    ctx.save();
    ctx.textAlign = 'center';

    const w = 424;
    const h = 62;
    const bx = Math.round((CANVAS_W - w) / 2);
    const by = 44;

    drawRoundedRect(bx + 5, by + 5, w, h, 10);
    ctx.fillStyle = '#111111';
    ctx.fill();

    drawRoundedRect(bx, by, w, h, 10);
    ctx.fillStyle = '#fffdf5';
    ctx.fill();
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.font = '800 13.5px "Plus Jakarta Sans", -apple-system, sans-serif';
    ctx.fillStyle = '#111111';
    ctx.fillText(
      `Target Mistar ${state.bar.targetHeight.toFixed(2)} m • Ketuk RUN L / RUN R`,
      CANVAS_W / 2,
      by + 25
    );

    ctx.font = '700 11.5px "Plus Jakarta Sans", -apple-system, sans-serif';
    ctx.fillStyle = '#dc2626';
    ctx.fillText(
      `Tahan LOMPAT di zona tolakan • Bidik ${stats.sweetMin}°–${stats.sweetMax}°`,
      CANVAS_W / 2,
      by + 46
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
  resetJump();
  openCharModal();
  requestAnimationFrame(frame);
})();
