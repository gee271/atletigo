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
  const START_X = 2.0;
  const LINE_WIDTH = 0.55;
  const FOUL_LINE_X = 32.0; // Exact throwing arc / foul line (0.00 m mark)
  const LINE_START_X = FOUL_LINE_X - LINE_WIDTH;
  const FIELD_START_X = FOUL_LINE_X;
  const FIELD_END_X = FOUL_LINE_X + 125.0;
  const WORLD_END_X = FIELD_END_X + 8.0;

  // Run-up physics
  const MAX_RUN_SPEED = 10.8;       // m/s
  const ALT_TAP_BOOST = 1.48;       // m/s boost on alternating L/R press
  const SAME_TAP_BOOST = 0.42;      // m/s smaller boost on repeated same-side press
  const RUN_DRAG_BASE = 1.45;       // m/s^2 baseline deceleration
  const RUN_DRAG_FACTOR = 0.16;     // proportional drag
  const CHARGE_DRAG = 0.45;         // minimal drag during slow-mo aim

  // Angle Assist (Hold & Release + Slow Motion)
  const MIN_ANGLE = 5;
  const MAX_ANGLE = 75;
  const CHARGING_TIME_SCALE = 0.28; // Slow-motion factor for world & athlete during aim
  const ANGLE_SWEEP_SPEED = 42;     // Slow-mo degrees per second (~1.7s full sweep)

  // Javelin projectile physics (pure speed + angle + timing, no wind)
  const GRAVITY = 10.4;             // m/s^2 tuned for realistic ~35m–100m+ throws
  const SWEET_SPOT_BONUS = 1.055;   // +5.5% launch impulse in sweet spot
  const MIN_THROW_RUN_SPEED = 0.6;  // must be running before charging throw
  const BASE_THROW_SPEED = 12.0;    // base arm whip velocity (m/s)
  const RUN_TO_THROW_MULT = 1.65;   // converts run-up momentum into release speed
  const JAV_LEN_PX = 68;            // 16-bit javelin length in pixels

  // Storage keys
  const STORAGE_KEY_BEST = 'javellin_go_85_best_v1';
  const STORAGE_KEY_CHAR = 'javellin_go_85_char_v1';
  const STORAGE_KEY_MUTE = 'javellin_go_85_muted_v1';

  // Game Phases
  const PHASE = {
    READY: 'READY',
    RUNUP: 'RUNUP',
    CHARGING: 'CHARGING',
    AIRBORNE: 'AIRBORNE',
    LANDING: 'LANDING',
    FOUL: 'FOUL',
    RESULT: 'RESULT',
  };

  // ==========================================================================
  // 2. AUDIO ENGINE INSTANCE (LOADED FROM sfx.js)
  // ==========================================================================
  const audio = window.JavelinSFX
    ? new window.JavelinSFX()
    : {
        unlock() {},
        isMuted() { return true; },
        setMuted() { return true; },
        toggleMute() { return true; },
        playSprintStep() {},
        playChargeStart() {},
        resetAngleAssist() {},
        playAngleAssist() {},
        playThrowRelease() {},
        playTurfStick() {},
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

    // Toast Notification
    toastBanner: document.getElementById('toast-banner'),
  };

  const hudCache = {
    speedText: '',
    speedPct: -1,
    isMaxSpeed: false,
    nextSide: '',
    centerLabel: '',
    centerVal: '',
    centerTone: '',
    bestText: '',
    historyText: '',
  };

  let isHelpOpen = false;
  let isCharModalOpen = true;
  let hasSelectedOnce = false;
  let toastTimer = null;

  const charLib = window.JavelinCharacters;
  const cardGen = window.ResultCardGenerator;
  const gfx16 = new window.Pixel16Renderer(CANVAS_W, GROUND_Y);

  function loadSelectedCharId() {
    try {
      return localStorage.getItem(STORAGE_KEY_CHAR) || 'damar';
    } catch {
      return 'damar';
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

    // Athlete physics (world meters)
    x: START_X,
    speed: 0,
    strideDistance: 0,
    stepAudioAccum: 0,
    lastRunSide: null,     // 'L' or 'R'
    tapFlashTimer: 0,

    // Angle Assist & Release state
    angle: MIN_ANGLE,
    angleDir: 1,           // +1 rising, -1 falling
    releaseX: 0,
    releaseRunSpeed: 0,
    releaseSpeed: 0,
    releaseAngle: 0,
    isSweetSpot: false,

    // Javelin flight physics (world meters)
    javX: START_X,
    javY: 1.7,
    javVx: 0,
    javVy: 0,
    javPitch: -0.2,        // canvas rotation radians (negative = pointing up-right)
    javStickAngle: 0.65,   // pitch angle on impact
    javWobbleTimer: 0,
    maxAltitude: 0,

    // 2D Camera (world meters at left edge & vertical pan above ground)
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
      card.style.setProperty('--char-accent', ch.accent);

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
        {
          bodyLean: 1,
          crouch: 0,
          legFront: 4,
          legBack: -4,
          armFront: -2,
          armBack: 4,
          hasJavelin: true,
          javMode: 'carry',
          javAngleDeg: 18,
          javLength: 42,
          animTime: 0.3,
        },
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
    selectedChar = charLib.getById(pendingCharId);
    saveSelectedCharId(selectedChar.id);
    hasSelectedOnce = true;
    isCharModalOpen = false;
    ui.charModal.classList.add('hidden');
    syncActiveCharHUD();
    resetThrow();
    showToast(`Atlet aktif: ${selectedChar.name} • ${selectedChar.abilityName} (${selectedChar.abilityTag})`, 'info');
  }

  function showResultOverlay() {
    if (!ui.resultOverlay || !state.lastResultData) return;
    const d = state.lastResultData;
    const isFoul = d.status === 'FOUL';
    const isSweet = d.status === 'SWEET SPOT!';

    ui.resultCardBox.className = `result-card-box${isFoul ? ' is-foul' : isSweet ? ' is-sweet' : ''}`;
    ui.resStatusBadge.textContent = d.status;
    ui.resRecordBadge.classList.toggle('hidden', !d.isNewRecord);
    ui.resDistance.textContent = isFoul ? '0.00 m' : `${d.distance.toFixed(2)} m`;

    if (isFoul) {
      ui.resTelemetry.textContent = `${d.foulReason}  ·  ${d.character.name} [${d.character.abilityName}]`;
    } else {
      ui.resTelemetry.textContent = `${Math.round(d.angle)}°  ·  ${d.releaseSpeed.toFixed(1)} m/s  ·  ${d.character.name} [${d.character.abilityName}]`;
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
        // Fall through to legacy textarea copy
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
            title: 'Javellin Go! — Hasil Lemparan',
            text: shareText,
            files: [file],
          });
          showToast('Kartu hasil berhasil dibagikan!', 'success');
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') {
            return;
          }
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
      state.phase = PHASE.RUNUP;
      state.phaseTimer = 0;
      state.lastRunSide = null;
    }

    if (state.phase !== PHASE.RUNUP) return;

    const stats = getCharStats();
    const isAlt = state.lastRunSide === null || state.lastRunSide !== side;
    const rawBoost = isAlt ? ALT_TAP_BOOST : SAME_TAP_BOOST;
    const boost = rawBoost * stats.tapBoostMult;
    state.speed = Math.min(MAX_RUN_SPEED, state.speed + boost);
    state.lastRunSide = side;
    state.tapFlashTimer = 0.12;

    audio.playSprintStep(state.speed / MAX_RUN_SPEED, isAlt);

    if (state.speed > 4.0) {
      spawnDust(state.x - 0.25, 0.04, isAlt ? 3 : 1, '#e8c49a');
    }
  }

  function pressThrow(sourceId) {
    if (isCharModalOpen || isHelpOpen) return;
    audio.unlock();

    if (throwHoldSources.has(sourceId)) return;
    throwHoldSources.add(sourceId);
    updateThrowButtonUI();

    if (throwLockUntilRelease) return;

    if (state.phase === PHASE.RUNUP && state.speed >= MIN_THROW_RUN_SPEED) {
      beginCharging();
    }
  }

  function releaseThrow(sourceId) {
    if (!throwHoldSources.has(sourceId)) return;
    throwHoldSources.delete(sourceId);

    if (throwHoldSources.size === 0) {
      throwLockUntilRelease = false;
    }

    if (state.phase === PHASE.CHARGING && throwHoldSources.size === 0) {
      executeThrow();
    }

    updateThrowButtonUI();
  }

  function releaseAllThrowSources() {
    if (throwHoldSources.size === 0) return;
    throwHoldSources.clear();
    throwLockUntilRelease = false;
    if (state.phase === PHASE.CHARGING) {
      executeThrow();
    }
    updateThrowButtonUI();
  }

  // Keyboard bindings
  const LEFT_KEYS = new Set(['KeyZ', 'KeyA', 'ArrowLeft']);
  const RIGHT_KEYS = new Set(['KeyX', 'KeyD', 'ArrowRight']);
  const THROW_KEYS = new Set(['Space', 'ArrowUp', 'KeyW']);

  window.addEventListener('keydown', (e) => {
    if (
      LEFT_KEYS.has(e.code) ||
      RIGHT_KEYS.has(e.code) ||
      THROW_KEYS.has(e.code)
    ) {
      e.preventDefault();
    }

    if (e.repeat) return;

    if (e.code === 'Escape') {
      if (isHelpOpen) closeHelpModal();
      else if (isCharModalOpen && hasSelectedOnce) closeCharModal();
      return;
    }

    if (e.code === 'KeyM') {
      toggleMuteUI();
      return;
    }

    if (e.code === 'KeyH' || e.key === '?') {
      if (isHelpOpen) closeHelpModal();
      else if (!isCharModalOpen) openHelpModal();
      return;
    }

    if (e.code === 'KeyC' && !isHelpOpen) {
      if (isCharModalOpen && hasSelectedOnce) closeCharModal();
      else openCharModal();
      return;
    }

    if (isCharModalOpen) {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        confirmCharacterSelection();
      }
      return;
    }

    if (isHelpOpen) return;

    if (e.code === 'KeyR') {
      audio.unlock();
      resetThrow();
      return;
    }

    if (e.code === 'Enter' && state.phase === PHASE.RESULT) {
      audio.unlock();
      resetThrow();
      return;
    }

    if (LEFT_KEYS.has(e.code)) {
      handleRunTap('L');
    } else if (RIGHT_KEYS.has(e.code)) {
      handleRunTap('R');
    } else if (THROW_KEYS.has(e.code)) {
      pressThrow('key:' + e.code);
    }
  });

  window.addEventListener('keyup', (e) => {
    if (THROW_KEYS.has(e.code)) {
      e.preventDefault();
      releaseThrow('key:' + e.code);
    }
  });

  window.addEventListener('blur', () => {
    releaseAllThrowSources();
  });

  // On-screen Touch & Mouse Arcade Controls
  function bindTapButton(btn, side) {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      btn.blur();
      handleRunTap(side);
    });
  }

  bindTapButton(ui.btnRunLeft, 'L');
  bindTapButton(ui.btnRunRight, 'R');

  ui.btnThrow.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    ui.btnThrow.blur();
    try {
      ui.btnThrow.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable
    }
    pressThrow('ptr:' + e.pointerId);
  });

  const endThrowPointer = (e) => {
    releaseThrow('ptr:' + e.pointerId);
  };
  ui.btnThrow.addEventListener('pointerup', endThrowPointer);
  ui.btnThrow.addEventListener('pointercancel', endThrowPointer);

  ui.btnRestart.addEventListener('click', () => {
    audio.unlock();
    resetThrow();
    ui.btnRestart.blur();
  });

  function syncMuteUI(muted) {
    ui.btnMute.classList.toggle('is-muted', muted);
    if (ui.iconSoundOn) ui.iconSoundOn.classList.toggle('hidden', muted);
    if (ui.iconSoundOff) ui.iconSoundOff.classList.toggle('hidden', !muted);
    if (ui.muteLabel) ui.muteLabel.textContent = muted ? 'SFX Off' : 'SFX On';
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
  // 5. GAME FLOW & JAVELIN PHYSICS ACTIONS
  // ==========================================================================
  function resetThrow() {
    state.phase = PHASE.READY;
    state.phaseTimer = 0;

    state.x = START_X;
    state.speed = 0;
    state.strideDistance = 0;
    state.stepAudioAccum = 0;
    state.lastRunSide = null;
    state.tapFlashTimer = 0;

    state.angle = MIN_ANGLE;
    state.angleDir = 1;
    state.releaseX = 0;
    state.releaseRunSpeed = 0;
    state.releaseSpeed = 0;
    state.releaseAngle = 0;
    state.isSweetSpot = false;

    state.javX = START_X;
    state.javY = 1.7;
    state.javVx = 0;
    state.javVy = 0;
    state.javPitch = -0.2;
    state.javStickAngle = 0.65;
    state.javWobbleTimer = 0;
    state.maxAltitude = 0;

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

    if (throwHoldSources.size > 0) {
      throwLockUntilRelease = true;
    }
    audio.resetAngleAssist();
    updateThrowButtonUI();
  }

  function beginCharging() {
    state.phase = PHASE.CHARGING;
    state.phaseTimer = 0;
    state.angle = MIN_ANGLE + 2;
    state.angleDir = 1;
    audio.playChargeStart();
    updateThrowButtonUI();
  }

  function executeThrow() {
    if (state.x > getEffectiveFoulX()) {
      triggerFoul('STEPPED OVER FOUL LINE');
      return;
    }

    const stats = getCharStats();
    state.phase = PHASE.AIRBORNE;
    state.phaseTimer = 0;
    state.releaseX = state.x;
    state.releaseRunSpeed = state.speed;
    state.releaseAngle = state.angle;
    state.isSweetSpot = state.angle >= stats.sweetMin && state.angle <= stats.sweetMax;

    // Realistic javelin aerodynamics: steep throws (>46 deg) lose forward glide
    const aeroFactor =
      state.releaseAngle > 46
        ? Math.max(0.76, 1 - (state.releaseAngle - 46) * 0.008)
        : 1.0;

    const baseThrow = BASE_THROW_SPEED + state.releaseRunSpeed * RUN_TO_THROW_MULT;
    const launchSpeed =
      baseThrow *
      stats.throwPowerMult *
      (state.isSweetSpot ? SWEET_SPOT_BONUS : 1.0) *
      aeroFactor;

    state.releaseSpeed = launchSpeed;

    const rad = (state.releaseAngle * Math.PI) / 180;
    state.javX = state.x + 0.45;
    state.javY = 1.75; // Shoulder release height in meters
    state.javVx = launchSpeed * Math.cos(rad);
    state.javVy = launchSpeed * Math.sin(rad);
    state.javPitch = Math.atan2(-state.javVy, state.javVx);
    state.maxAltitude = state.javY;

    state.trail = [{ x: state.javX, y: state.javY, sweet: state.isSweetSpot }];
    state.trailTimer = 0;

    audio.playThrowRelease(state.isSweetSpot);
    spawnDust(state.x + 0.2, 0.06, state.isSweetSpot ? 12 : 7, state.isSweetSpot ? '#ffd54f' : '#ffffff');
    if (state.isSweetSpot) {
      state.flashTimer = 0.14;
    }
    updateThrowButtonUI();
  }

  function triggerFoul(reason) {
    const foulReleaseSpeed =
      state.releaseSpeed > 0
        ? state.releaseSpeed
        : BASE_THROW_SPEED + state.speed * RUN_TO_THROW_MULT;
    const foulAngle = state.releaseSpeed > 0 ? state.releaseAngle : null;

    state.phase = PHASE.FOUL;
    state.phaseTimer = 0;
    state.foulReason = reason;
    state.resultStatus = 'FOUL';
    state.resultDetail = reason;
    state.isNewRecord = false;
    state.landingX = null;
    state.attempts += 1;
    state.lastDistance = 0;
    state.history.unshift({ foul: true, dist: 0 });
    if (state.history.length > 3) state.history.pop();

    state.lastResultData = {
      distance: 0,
      status: 'FOUL',
      angle: foulAngle,
      releaseSpeed: foulReleaseSpeed,
      character: selectedChar,
      bestDistance: state.bestDistance,
      isNewRecord: false,
      lineLabel: '',
      foulReason: reason,
    };

    state.shakeTimer = 0.28;
    audio.playFoul();
    spawnDust(state.x, 0.06, 10, '#ff5252');
    updateThrowButtonUI();
  }

  function finishLanding(landingX) {
    state.javX = landingX;
    state.javY = 0;
    state.javStickAngle = Math.max(0.28, Math.min(1.22, state.javPitch));
    state.javVx = 0;
    state.javVy = 0;
    state.landingX = landingX;
    state.javWobbleTimer = 0.72;

    if (landingX < FIELD_START_X) {
      spawnTurfSplash(landingX);
      triggerFoul('SHORT THROW — BEFORE LINE');
      return;
    }

    // Valid throw measured strictly from the throwing foul line (FOUL_LINE_X = 0.00 m)
    const rawDist = Math.max(0, landingX - FOUL_LINE_X);
    const measured = Math.round(rawDist * 100) / 100;

    state.attempts += 1;
    state.lastDistance = measured;
    state.isNewRecord = measured > state.bestDistance && measured > 0;
    if (state.isNewRecord) {
      state.bestDistance = measured;
      saveBestDistance(measured);
    }

    state.resultStatus = state.isSweetSpot ? 'SWEET SPOT!' : 'GOOD THROW';
    const lineDelta = state.releaseX - FOUL_LINE_X;
    const lineText =
      lineDelta > 0
        ? `SAFE LINE +${lineDelta.toFixed(2)}m`
        : Math.abs(lineDelta) < 0.12
          ? 'PERFECT RELEASE LINE!'
          : `LINE ${lineDelta.toFixed(2)}m`;
    state.resultDetail = `${Math.round(state.releaseAngle)}°  |  ${state.releaseSpeed.toFixed(1)} m/s  |  ${lineText}`;

    state.lastResultData = {
      distance: measured,
      status: state.resultStatus,
      angle: state.releaseAngle,
      releaseSpeed: state.releaseSpeed,
      character: selectedChar,
      bestDistance: state.bestDistance,
      isNewRecord: state.isNewRecord,
      lineLabel: lineText,
      foulReason: '',
    };

    state.history.unshift({
      foul: false,
      dist: measured,
      sweet: state.isSweetSpot,
    });
    if (state.history.length > 3) state.history.pop();

    state.phase = PHASE.LANDING;
    state.phaseTimer = 0;
    state.shakeTimer = 0.18;
    state.cheerTimer = 2.8;

    spawnTurfSplash(landingX);
    audio.playTurfStick();
  }

  // ==========================================================================
  // 6. PARTICLES (RUNWAY DUST + TURF IMPACT SPLASH)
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
    const colors = ['#4ade80', '#22c55e', '#15803d', '#854d0e', '#a16207'];
    for (let i = 0; i < 24; i++) {
      const spread = (Math.random() - 0.35) * 5.6;
      state.particles.push({
        x: wx + (Math.random() - 0.5) * 0.25,
        y: 0.04 + Math.random() * 0.1,
        vx: spread,
        vy: 1.8 + Math.random() * 4.6,
        life: 0.42 + Math.random() * 0.38,
        maxLife: 0.8,
        size: 3 + Math.floor(Math.random() * 4),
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
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy -= GRAVITY * 0.85 * dt;
      if (p.y < 0) {
        p.y = 0;
        p.vx *= 0.45;
        p.vy = 0;
      }
    }
  }

  // ==========================================================================
  // 7. UPDATE LOOP (FIXED-FEEL 60 FPS DELTA)
  // ==========================================================================
  function update(dt) {
    const isSlowMo = state.phase === PHASE.CHARGING;
    const worldDt = isSlowMo ? dt * CHARGING_TIME_SCALE : dt;

    state.uiTime += dt;
    state.time += worldDt;
    state.phaseTimer += dt;

    if (state.tapFlashTimer > 0) state.tapFlashTimer = Math.max(0, state.tapFlashTimer - dt);
    if (state.shakeTimer > 0) state.shakeTimer = Math.max(0, state.shakeTimer - dt);
    if (state.flashTimer > 0) state.flashTimer = Math.max(0, state.flashTimer - dt);
    if (state.cheerTimer > 0) state.cheerTimer = Math.max(0, state.cheerTimer - dt);
    if (state.javWobbleTimer > 0) state.javWobbleTimer = Math.max(0, state.javWobbleTimer - dt);

    updateParticles(worldDt);

    switch (state.phase) {
      case PHASE.READY:
        break;

      case PHASE.RUNUP: {
        const stats = getCharStats();
        const drag = (RUN_DRAG_BASE + state.speed * RUN_DRAG_FACTOR) * stats.dragMult;
        state.speed = Math.max(0, state.speed - drag * dt);

        const dx = state.speed * dt;
        state.x += dx;
        state.strideDistance += dx;
        state.stepAudioAccum += dx;

        const strideLen = 1.45;
        if (state.speed > 0.8 && state.stepAudioAccum >= strideLen) {
          state.stepAudioAccum -= strideLen;
          audio.playSprintStep(state.speed / MAX_RUN_SPEED, true);
        }

        if (state.x > getEffectiveFoulX()) {
          triggerFoul('STEPPED OVER FOUL LINE');
        }
        break;
      }

      case PHASE.CHARGING: {
        const stats = getCharStats();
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

        if (state.x > getEffectiveFoulX()) {
          triggerFoul('HELD TOO LONG — OVER LINE');
        }
        break;
      }

      case PHASE.AIRBORNE: {
        // Athlete braces front leg cleanly before foul line
        state.speed = Math.max(0, state.speed - 22 * dt);
        const maxBraceX = Math.min(getEffectiveFoulX() - 0.05, state.releaseX + 0.55);
        state.x = Math.min(maxBraceX, state.x + state.speed * dt);

        // Update javelin flight
        const stats = getCharStats();
        const prevX = state.javX;
        const prevY = state.javY;

        state.javX += state.javVx * dt;
        state.javY += state.javVy * dt;
        state.javVy -= GRAVITY * stats.gravityMult * dt;
        state.javPitch = Math.atan2(-state.javVy, state.javVx);

        if (state.javY > state.maxAltitude) {
          state.maxAltitude = state.javY;
        }

        // Trajectory dots
        state.trailTimer += dt;
        if (state.trailTimer >= 0.026) {
          state.trailTimer = 0;
          state.trail.push({
            x: state.javX,
            y: Math.max(0.05, state.javY),
            sweet: state.isSweetSpot,
          });
          if (state.trail.length > 90) {
            state.trail.shift();
          }
        }

        // Exact turf impact interpolation
        if (state.javY <= 0 && state.javVy < 0) {
          const denom = prevY - state.javY;
          const frac = denom > 0.0001 ? prevY / denom : 1;
          const hitX = prevX + (state.javX - prevX) * frac;
          state.trail.push({ x: hitX, y: 0.04, sweet: state.isSweetSpot });
          finishLanding(hitX);
        }
        break;
      }

      case PHASE.LANDING: {
        if (state.phaseTimer >= 0.52) {
          state.phase = PHASE.RESULT;
          state.phaseTimer = 0;
          audio.playResultValid({
            isSweetSpot: state.isSweetSpot,
            isNewRecord: state.isNewRecord,
          });
          showResultOverlay();
        }
        break;
      }

      case PHASE.FOUL: {
        state.speed = Math.max(0, state.speed - 14 * dt);
        state.x = Math.min(FOUL_LINE_X + 6, state.x + state.speed * dt);
        if (state.phaseTimer >= 0.55) {
          state.phase = PHASE.RESULT;
          state.phaseTimer = 0;
          showResultOverlay();
        }
        break;
      }

      case PHASE.RESULT:
        break;
    }

    // Smooth 2D Portrait Camera Tracking (X follows athlete or flying javelin, Y pans up into sky)
    const maxCamX = WORLD_END_X - CANVAS_W / PPM;
    let targetCamX = state.x - 3.1;
    let targetCamY = 0;
    let camSpeedX = 10;

    if (state.phase === PHASE.AIRBORNE) {
      targetCamX = state.javX - 5.2;
      targetCamY = Math.max(0, state.javY - 5.2);
      camSpeedX = 14;
    } else if (state.phase === PHASE.LANDING || (state.phase === PHASE.RESULT && state.landingX !== null)) {
      targetCamX = state.landingX - 5.8;
      targetCamY = 0;
      camSpeedX = 10;
    }

    targetCamX = Math.max(0, Math.min(maxCamX, targetCamX));
    const lerpX = 1 - Math.exp(-camSpeedX * dt);
    const lerpY = 1 - Math.exp(-8.5 * dt);
    state.cameraX += (targetCamX - state.cameraX) * lerpX;
    state.cameraY += (targetCamY - state.cameraY) * lerpY;
    if (state.cameraY < 0.005 && targetCamY === 0) state.cameraY = 0;
  }

  // ==========================================================================
  // 8. RETRO 16-BIT PIXEL-ART RENDERER
  // ==========================================================================
  function worldToScreenX(wx) {
    return Math.round((wx - state.cameraX) * PPM);
  }

  function worldToScreenY(wy) {
    return Math.round(GROUND_Y - (wy - state.cameraY) * PPM);
  }

  function render() {
    ctx.save();

    if (state.shakeTimer > 0) {
      const mag = state.shakeTimer * 18;
      const sx = Math.round((Math.random() - 0.5) * mag);
      const sy = Math.round((Math.random() - 0.5) * mag);
      ctx.translate(sx, sy);
    }

    const camOffsetY = state.cameraY * PPM;

    drawSkyAndClouds(camOffsetY);
    drawStadiumAndCrowd(camOffsetY);
    drawRunwayAndField(camOffsetY);
    drawDistanceFlags(camOffsetY);

    if (state.phase === PHASE.AIRBORNE || state.phase === PHASE.LANDING) {
      drawTrajectoryTrail();
    }
    drawParticles();
    drawAthlete();

    if (state.phase === PHASE.AIRBORNE) {
      drawFlyingJavelin();
    } else if (state.landingX !== null && (state.phase === PHASE.LANDING || state.phase === PHASE.RESULT)) {
      drawStuckJavelin();
    }

    if (state.phase === PHASE.CHARGING) {
      drawSlowMoOverlay();
      drawAngleAssist();
    }

    if (state.phase === PHASE.AIRBORNE) {
      drawFlightAltitudePill();
    }

    if (state.flashTimer > 0) {
      ctx.fillStyle = `rgba(255, 240, 130, ${state.flashTimer * 1.4})`;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }

    ctx.restore();

    updateFloatingHUD();
    drawPhasePrompts();
  }

  function drawSkyAndClouds(camOffsetY) {
    ctx.imageSmoothingEnabled = false;
    gfx16.drawSkyAndClouds(ctx, state.cameraX, state.time, camOffsetY);
  }

  function drawStadiumAndCrowd(camOffsetY) {
    const isCheering = state.cheerTimer > 0;
    gfx16.drawStadium(ctx, state.cameraX, state.time, isCheering, camOffsetY);
  }

  function drawRunwayAndField(camOffsetY) {
    const yShift = Math.round(camOffsetY);
    const trackTop = gfx16.trackTop + yShift;
    const foulSX = worldToScreenX(FOUL_LINE_X);

    // 1. Upper grass strip between ornate banner and runway/field
    gfx16.drawTexturedGrassStrip(ctx, state.cameraX, gfx16.topGrassY + yShift, gfx16.topGrassH, true);

    // 2. Terracotta runway (left) transitioning cleanly into mowed green javelin field (right)
    gfx16.drawRunwayAndThrowingField(ctx, state.cameraX, foulSX, FOUL_LINE_X, PPM, camOffsetY);

    // 3. Lower grass strip below runway/field
    gfx16.drawTexturedGrassStrip(
      ctx,
      state.cameraX,
      gfx16.botGrassY + yShift,
      CANVAS_H - gfx16.botGrassY + 8,
      true
    );

    if (trackTop > CANVAS_H + 30) return;

    // 4. Runway countdown distance markers (30M, 25M, 20M, 15M, 10M, 5M)
    ctx.font = 'bold 12px "Courier New", monospace';
    ctx.textAlign = 'center';
    for (let distToLine = 5; distToLine <= 30; distToLine += 5) {
      const mx = FOUL_LINE_X - distToLine;
      const sx = worldToScreenX(mx);
      if (sx < -30 || sx > CANVAS_W + 30) continue;

      ctx.fillStyle = 'rgba(255, 250, 240, 0.72)';
      ctx.fillRect(sx, trackTop + 9, 2, 49);

      ctx.fillStyle = '#3b1209';
      ctx.fillText(`${distToLine}M`, sx + 1, trackTop + 81);
      ctx.fillStyle = '#fff5dc';
      ctx.fillText(`${distToLine}M`, sx, trackTop + 80);
    }

    // 5. Start Line + Carved 16-Bit "START" Sign
    const startSX = worldToScreenX(START_X);
    if (startSX > -40 && startSX < CANVAS_W + 60) {
      ctx.fillStyle = '#f8f5ec';
      ctx.fillRect(startSX - 2, trackTop + 9, 4, 49);
      gfx16.drawStartSign(ctx, startSX - 38, trackTop);
    }

    // 6. Throwing Arc / Foul Line Board (White arc strip + Red foul indicator)
    const lineSX = worldToScreenX(LINE_START_X);
    const lineW = Math.max(8, foulSX - lineSX);

    if (foulSX > -40 && lineSX < CANVAS_W + 40) {
      ctx.fillStyle = '#252822';
      ctx.fillRect(lineSX - 1, trackTop + 8, lineW + 2, 51);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(lineSX, trackTop + 9, lineW, 49);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(lineSX, trackTop + 53, lineW, 5);

      // Red foul edge strip
      ctx.fillStyle = '#e02424';
      ctx.fillRect(foulSX - 4, trackTop + 9, 5, 49);
      ctx.fillStyle = '#ff6b6b';
      ctx.fillRect(foulSX - 4, trackTop + 9, 2, 49);

      // Safe Line ability visual tolerance strip
      const foulTol = getCharStats().foulTolerance || 0;
      if (foulTol > 0) {
        const tolEndSX = worldToScreenX(FOUL_LINE_X + foulTol);
        const tolW = Math.max(4, tolEndSX - foulSX);
        ctx.fillStyle = 'rgba(251, 146, 60, 0.45)';
        ctx.fillRect(foulSX + 1, trackTop + 9, tolW, 49);
        ctx.fillStyle = '#fb923c';
        ctx.fillRect(tolEndSX - 2, trackTop + 9, 2, 49);
      }

      // Foul warning lamp post
      drawBoardLamp(foulSX, trackTop - 2);
    }

    // 7. Throwing Field Distance Lines & Boards (every 10M from 10M to 120M, plus 5M ticks)
    const minM = Math.max(5, Math.floor((state.cameraX - FOUL_LINE_X) / 5) * 5);
    const maxM = Math.min(125, Math.ceil((state.cameraX + CANVAS_W / PPM - FOUL_LINE_X) / 5) * 5);

    ctx.font = 'bold 12px "Courier New", monospace';
    ctx.textAlign = 'center';
    for (let m = minM; m <= maxM; m += 5) {
      const msx = worldToScreenX(FOUL_LINE_X + m);
      if (msx < -36 || msx > CANVAS_W + 36) continue;

      const isMajor = m % 10 === 0;
      if (isMajor) {
        // White chalk distance line across the grass field
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.fillRect(msx, trackTop + 9, 3, 51);

        // Foreground meter text
        ctx.fillStyle = '#0c240a';
        ctx.fillText(`${m}M`, msx + 1, trackTop + 81);
        ctx.fillStyle = m % 20 === 0 ? '#fde047' : '#ffffff';
        ctx.fillText(`${m}M`, msx, trackTop + 80);

        // 16-bit distance marker board on upper grass
        gfx16.drawDistanceBoard(ctx, msx, trackTop, `${m}M`, m === 80 || m === 90 || m === 100);
      } else {
        // Subtle 5m dashed tick
        ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.fillRect(msx, trackTop + 12, 2, 10);
        ctx.fillRect(msx, trackTop + 30, 2, 10);
        ctx.fillRect(msx, trackTop + 48, 2, 10);
      }
    }
  }

  function drawBoardLamp(foulSX, baseY) {
    if (foulSX < -30 || foulSX > CANVAS_W + 30 || baseY > CANVAS_H + 40) return;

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
    } else if (state.phase === PHASE.AIRBORNE || state.phase === PHASE.LANDING || state.phase === PHASE.RESULT) {
      lampColor = '#00e676';
    }

    ctx.fillStyle = lampColor;
    ctx.fillRect(foulSX - 5, baseY - 35, 10, 8);
  }

  function drawDistanceFlags(camOffsetY) {
    const baseY = GROUND_Y - 10 + Math.round(camOffsetY);
    if (baseY > CANVAS_H + 50) return;

    // Best Record Flag (gold pennant)
    if (state.bestDistance > 0) {
      const bestSX = worldToScreenX(FOUL_LINE_X + state.bestDistance);
      if (bestSX > -45 && bestSX < CANVAS_W + 45) {
        ctx.fillStyle = '#111111';
        ctx.fillRect(bestSX - 1, baseY - 35, 4, 36);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(bestSX, baseY - 34, 2, 34);
        ctx.fillStyle = '#111111';
        ctx.fillRect(bestSX + 1, baseY - 35, 30, 15);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(bestSX + 2, baseY - 34, 28, 13);
        ctx.fillStyle = '#111111';
        ctx.font = 'bold 9px "Courier New", monospace';
        ctx.textAlign = 'left';
        ctx.fillText('BEST', bestSX + 5, baseY - 24);
      }
    }

    // Current Throw Landing Marker (turf divot + red pin flag)
    if (state.landingX !== null && state.landingX >= FIELD_START_X) {
      const landSX = worldToScreenX(state.landingX);
      const groundSY = worldToScreenY(0);
      if (landSX > -40 && landSX < CANVAS_W + 40) {
        // Turf impact divot
        ctx.fillStyle = '#4a2e14';
        ctx.fillRect(landSX - 8, groundSY - 2, 16, 5);
        ctx.fillStyle = '#2d1c0c';
        ctx.fillRect(landSX - 4, groundSY - 1, 8, 3);

        // Pin flag slightly behind impact point
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(landSX + 8, baseY - 22, 2, 22);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(landSX + 10, baseY - 22, 16, 9);
      }
    }
  }

  function drawTrajectoryTrail() {
    if (state.trail.length === 0) return;

    for (let i = 0; i < state.trail.length; i++) {
      const pt = state.trail[i];
      const sx = worldToScreenX(pt.x);
      const sy = worldToScreenY(pt.y);
      if (sx < -10 || sx > CANVAS_W + 10 || sy < -10 || sy > CANVAS_H + 10) continue;

      const size = i === state.trail.length - 1 ? 5 : 3;
      ctx.fillStyle = pt.sweet
        ? i % 2 === 0 ? '#fde047' : '#4ade80'
        : 'rgba(255, 255, 255, 0.82)';
      ctx.fillRect(sx - Math.floor(size / 2), sy - Math.floor(size / 2), size, size);
    }
  }

  function drawParticles() {
    for (let i = 0; i < state.particles.length; i++) {
      const p = state.particles[i];
      const sx = worldToScreenX(p.x);
      const sy = worldToScreenY(p.y);
      if (sx < -12 || sx > CANVAS_W + 12 || sy < -12 || sy > CANVAS_H + 12) continue;
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.fillStyle = p.color;
      ctx.fillRect(sx, sy - p.size, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawAthlete() {
    const sx = worldToScreenX(state.x);
    const sy = worldToScreenY(0);
    if (sx < -90 || sx > CANVAS_W + 90 || sy > CANVAS_H + 80) return;

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.fillRect(sx - 12, sy - 2, 24, 5);

    // Speed lines behind athlete when sprinting fast
    if (state.phase === PHASE.RUNUP && state.speed > 7.5) {
      const intensity = (state.speed - 7.5) / (MAX_RUN_SPEED - 7.5);
      ctx.fillStyle = `rgba(255, 255, 255, ${0.35 + intensity * 0.45})`;
      for (let i = 0; i < 3; i++) {
        const ly = sy - 34 + i * 11;
        const lx = sx - 22 - (Math.floor(state.time * 40 + i * 11) % 16);
        ctx.fillRect(lx, ly, 12 + Math.round(intensity * 10), 2);
      }
    }

    ctx.save();
    ctx.translate(sx, sy);

    const stridePhase = state.strideDistance * 2.55;
    let bodyLean = 0;
    let crouch = 0;
    let legFront = 0;
    let legBack = 0;
    let armFront = 0;
    let armBack = 0;
    let celebrate = false;
    let disappointed = false;
    let hasJavelin = true;
    let javMode = 'carry';
    let javAngleDeg = 12;

    if (state.phase === PHASE.READY) {
      crouch = Math.sin(state.time * 5) > 0 ? 1 : 0;
      bodyLean = 2;
      legFront = 4;
      legBack = -4;
      armFront = 0;
      armBack = 4;
      hasJavelin = true;
      javMode = 'carry';
      javAngleDeg = 14;
    } else if (state.phase === PHASE.RUNUP) {
      const amp = Math.min(1, state.speed / 6.5);
      const s = Math.sin(stridePhase);
      bodyLean = Math.round(3 + (state.speed / MAX_RUN_SPEED) * 4);
      crouch = Math.round(Math.abs(Math.cos(stridePhase)) * 3 * amp);
      legFront = Math.round(s * 12 * amp);
      legBack = Math.round(-s * 12 * amp);
      armFront = Math.round(-s * 6 * amp);
      armBack = Math.round(s * 10 * amp);
      hasJavelin = true;
      javMode = 'carry';
      javAngleDeg = 10 + Math.sin(stridePhase) * 3;
    } else if (state.phase === PHASE.CHARGING) {
      // Cocked back pull-back pose while aiming angle in slow-mo!
      const s = Math.sin(stridePhase);
      bodyLean = -2;
      crouch = 4;
      legFront = Math.round(6 + s * 6);
      legBack = Math.round(-6 - s * 6);
      hasJavelin = true;
      javMode = 'aim';
      javAngleDeg = state.angle;
    } else if (state.phase === PHASE.AIRBORNE || state.phase === PHASE.LANDING) {
      // Explosive braced follow-through pose after release
      bodyLean = 8;
      crouch = 4;
      legFront = 12;
      legBack = -9;
      hasJavelin = false;
      javMode = 'follow';
    } else if (state.phase === PHASE.FOUL || (state.phase === PHASE.RESULT && state.resultStatus === 'FOUL')) {
      disappointed = true;
      crouch = 3;
      bodyLean = -2;
      legFront = 3;
      legBack = -3;
      hasJavelin = false;
    } else if (state.phase === PHASE.RESULT) {
      celebrate = true;
      crouch = Math.sin(state.time * 12) > 0 ? -4 : 0;
      legFront = 4;
      legBack = -4;
      hasJavelin = false;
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
        hasJavelin,
        javMode,
        javAngleDeg,
        javLength: 56,
        animTime: state.time,
      },
      1
    );

    ctx.restore();
  }

  function drawFlyingJavelin() {
    const sx = worldToScreenX(state.javX);
    const sy = worldToScreenY(state.javY);

    // Ground shadow directly beneath flying javelin (if ground is on screen)
    const groundSY = worldToScreenY(0);
    if (groundSY <= CANVAS_H + 10) {
      const shadowScale = Math.max(0.22, 1 - state.javY * 0.045);
      const sw = Math.round(42 * shadowScale);
      ctx.fillStyle = `rgba(0, 0, 0, ${(0.28 * shadowScale).toFixed(2)})`;
      ctx.fillRect(sx - Math.round(sw / 2), groundSY - 2, sw, 4);
    }

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(state.javPitch);
    charLib.drawJavelin16(ctx, JAV_LEN_PX, selectedChar.accent, state.isSweetSpot);
    ctx.restore();
  }

  function drawStuckJavelin() {
    if (state.landingX === null) return;
    const tipSX = worldToScreenX(state.landingX);
    const tipSY = worldToScreenY(0);
    if (tipSX < -90 || tipSX > CANVAS_W + 90 || tipSY > CANVAS_H + 60) return;

    // Damped spring wobble right after impact
    let wobble = 0;
    if (state.javWobbleTimer > 0) {
      const elapsed = 0.72 - state.javWobbleTimer;
      wobble = Math.sin(elapsed * 38) * Math.exp(-elapsed * 5.2) * 0.14;
    }

    ctx.save();
    ctx.translate(tipSX, tipSY + 1);
    ctx.rotate(state.javStickAngle + wobble);
    // Shift backward along javelin axis so the steel spearhead is embedded right into the turf!
    ctx.translate(-Math.round(JAV_LEN_PX / 2) + 7, 0);
    charLib.drawJavelin16(ctx, JAV_LEN_PX, selectedChar.accent, false);
    ctx.restore();
  }

  function drawFlightAltitudePill() {
    if (state.javY < 2.5) return;
    ctx.save();
    const w = 112;
    const h = 24;
    const x = CANVAS_W - w - 12;
    const y = 12;

    ctx.fillStyle = '#111111';
    ctx.fillRect(x + 2, y + 2, w, h);
    ctx.fillStyle = '#fffdf5';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);

    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#111111';
    ctx.fillText(`ALT ${state.javY.toFixed(1)} m`, x + w / 2, y + 16);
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
    const ox = worldToScreenX(state.x) + 10;
    const oy = GROUND_Y - 26;
    const radius = 88;
    const stats = getCharStats();
    const sweetMin = stats.sweetMin;
    const sweetMax = stats.sweetMax;
    const inSweet = state.angle >= sweetMin && state.angle <= sweetMax;

    ctx.save();

    // Sector backdrop (0° to 75°)
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.arc(ox, oy, radius, (-MAX_ANGLE * Math.PI) / 180, 0, false);
    ctx.closePath();
    ctx.fillStyle = 'rgba(10, 14, 24, 0.62)';
    ctx.fill();

    // Sweet Spot Sector (e.g. 32°–40°, or 28°–44° for Haru)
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
    ctx.fillStyle = inSweet ? 'rgba(0, 230, 118, 0.58)' : 'rgba(0, 230, 118, 0.30)';
    ctx.fill();

    // Outer arc ring
    ctx.beginPath();
    ctx.arc(ox, oy, radius, (-MAX_ANGLE * Math.PI) / 180, 0, false);
    ctx.strokeStyle = '#cfd8dc';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Bright Sweet Spot outer arc
    ctx.beginPath();
    ctx.arc(
      ox,
      oy,
      radius,
      (-sweetMax * Math.PI) / 180,
      (-sweetMin * Math.PI) / 180,
      false
    );
    ctx.strokeStyle = inSweet ? '#ffea00' : '#00e676';
    ctx.lineWidth = 6;
    ctx.stroke();

    // Tick marks every 15 degrees
    for (let deg = 0; deg <= MAX_ANGLE; deg += 15) {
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

    // Sweet spot label
    const midRad = (-((sweetMin + sweetMax) / 2) * Math.PI) / 180;
    ctx.font = 'bold 11px "Courier New", monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#00e676';
    ctx.fillText(
      `SWEET ${sweetMin}°-${sweetMax}°`,
      Math.round(ox + Math.cos(midRad) * (radius + 10)),
      Math.round(oy + Math.sin(midRad) * (radius + 10))
    );

    // Moving angle pointer + dotted launch preview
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

    // Live numeric angle readout badge + SLOW-MO tag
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
  // 10. NEO-BRUTALIST HUD SYNC & STAGE START PROMPT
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
    // 1. Speed metric & progress bar
    const displaySpeed =
      state.phase === PHASE.AIRBORNE || state.phase === PHASE.LANDING
        ? state.releaseRunSpeed
        : state.speed;
    const speedRatio = Math.min(1, displaySpeed / MAX_RUN_SPEED);
    const speedText = displaySpeed.toFixed(1);
    const speedPct = Math.round(speedRatio * 1000) / 10;
    const isMax = speedRatio > 0.9;

    if (hudCache.speedText !== speedText) {
      hudCache.speedText = speedText;
      ui.hudSpeedVal.textContent = speedText;
    }
    if (hudCache.speedPct !== speedPct) {
      hudCache.speedPct = speedPct;
      ui.hudSpeedBar.style.width = `${speedPct}%`;
    }
    if (hudCache.isMaxSpeed !== isMax) {
      hudCache.isMaxSpeed = isMax;
      ui.hudSpeedBar.classList.toggle('is-max', isMax);
    }

    const nextSide = state.lastRunSide === 'L' ? 'R' : 'L';
    if (hudCache.nextSide !== nextSide) {
      hudCache.nextSide = nextSide;
      ui.hudNextL.classList.toggle('is-active', nextSide === 'L');
      ui.hudNextR.classList.toggle('is-active', nextSide === 'R');
    }

    // 2. Center telemetry card
    const distToLine = FOUL_LINE_X - state.x;
    let centerLabel = 'TO LINE';
    let centerVal = `${Math.max(0, distToLine).toFixed(1)} m`;
    let centerTone = '';

    if (state.phase === PHASE.READY || state.phase === PHASE.RUNUP) {
      centerLabel = 'TO LINE';
      centerVal = `${Math.max(0, distToLine).toFixed(1)} m`;
      if (distToLine < 5.0 && distToLine > 0) {
        centerTone = 'is-urgent';
      }
    } else if (state.phase === PHASE.CHARGING) {
      const stats = getCharStats();
      const inSweet = state.angle >= stats.sweetMin && state.angle <= stats.sweetMax;
      const distToFoul = Math.max(0, getEffectiveFoulX() - state.x);
      centerLabel = inSweet ? 'SWEET SPOT!' : 'SLOW-MO';
      centerVal = `${Math.round(state.angle)}° · ${distToFoul.toFixed(1)}m`;
      centerTone = inSweet ? 'is-sweet' : 'is-slowmo';
    } else if (state.phase === PHASE.AIRBORNE || state.phase === PHASE.LANDING) {
      const liveDist = Math.max(0, state.javX - FOUL_LINE_X);
      centerLabel = `FLIGHT · ${Math.round(state.releaseAngle)}°`;
      centerVal = `${liveDist.toFixed(2)} m`;
      centerTone = state.isSweetSpot ? 'is-sweet' : '';
    } else {
      centerLabel = state.resultStatus || 'DONE';
      centerVal = state.lastDistance !== null ? `${state.lastDistance.toFixed(2)} m` : '0.00 m';
      centerTone =
        state.resultStatus === 'FOUL'
          ? 'is-foul'
          : state.resultStatus === 'SWEET SPOT!'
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

    // 3. Best distance & recent history
    const bestText = state.bestDistance > 0 ? `${state.bestDistance.toFixed(2)} m` : '--.-- m';
    if (hudCache.bestText !== bestText) {
      hudCache.bestText = bestText;
      ui.hudBestVal.textContent = bestText;
    }

    const historyText =
      state.history.length > 0
        ? state.history
            .slice(0, 2)
            .map((h) => (h.foul ? 'FOUL' : `${h.dist.toFixed(1)}m`))
            .join(' · ')
        : 'READY';
    if (hudCache.historyText !== historyText) {
      hudCache.historyText = historyText;
      ui.hudHistory.textContent = historyText;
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
    ctx.fillText('Ketuk bergantian RUN L / RUN R untuk lari', CANVAS_W / 2, by + 26);

    ctx.font = '700 11.5px "Plus Jakarta Sans", -apple-system, sans-serif';
    ctx.fillStyle = '#dc2626';
    ctx.fillText(
      `Tahan LEMPAR sebelum garis • Bidik ${stats.sweetMin}°–${stats.sweetMax}°`,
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

  // Initialize character roster, audio mute preference, and show Character Select
  const initialMuted = loadMutePreference();
  audio.setMuted(initialMuted);
  syncMuteUI(initialMuted);
  buildCharacterSelectUI();
  syncActiveCharHUD();
  resetThrow();
  openCharModal();
  requestAnimationFrame(frame);
})();
