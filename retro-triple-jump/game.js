(() => {
  'use strict';

  // ==========================================================================
  // 1. CONSTANTS & CONFIGURATION
  // ==========================================================================
  const CANVAS_W = 480;
  const CANVAS_H = 500;
  const GROUND_Y = 406; // Pixel Y where athlete's feet touch the 16-bit track
  const PPM = 38;       // Pixels per meter (9:16 portrait view)

  // World positions (in meters)
  const START_X = 2.0;
  const BOARD_WIDTH = 0.65;
  const FOUL_LINE_X = 32.0; // Exact take-off line (0.00 m mark)
  const BOARD_START_X = FOUL_LINE_X - BOARD_WIDTH;
  const PIT_START_X = FOUL_LINE_X + 13.0; // Official Triple Jump distance: 13m from board to pit
  const PIT_END_X = FOUL_LINE_X + 25.0;   // 12m long sand pit (13m to 25m)
  const WORLD_END_X = PIT_END_X + 3.0;

  // Run-up physics
  const MAX_RUN_SPEED = 10.8;       // m/s
  const ALT_TAP_BOOST = 1.48;       // m/s boost on alternating L/R press
  const SAME_TAP_BOOST = 0.42;      // m/s smaller boost on repeated same-side press
  const RUN_DRAG_BASE = 1.45;       // m/s^2 baseline deceleration
  const RUN_DRAG_FACTOR = 0.16;     // proportional drag
  const CHARGE_DRAG = 0.45;         // minimal drag during slow-mo charge

  // Angle Assist (Hold & Release + Slow Motion)
  const MIN_ANGLE = 0;
  const MAX_ANGLE = 70;
  const CHARGING_TIME_SCALE = 0.28; // Slow-motion factor for world & athlete during aim
  const ANGLE_SWEEP_SPEED = 44;     // Slow-mo degrees per second
  const REBOUND_TIME_SCALE = 0.24;  // Slow-motion factor during rebound plant window
  const REBOUND_WINDOW_MAX = 1.15;  // Real-time seconds to initiate Step/Jump rebound

  // Phase-specific Sweet Spots & Physics
  // Step 1 = HOP, Step 2 = STEP, Step 3 = JUMP
  const TRIPLE_STEPS = {
    1: {
      name: 'HOP',
      sweetMin: 18,
      sweetMax: 26,
      powerMult: 1.0,
      sweetRetain: 0.96,
      normalRetain: 0.85,
      sweetBonus: 1.03,
    },
    2: {
      name: 'STEP',
      sweetMin: 22,
      sweetMax: 30,
      powerMult: 0.96,
      sweetRetain: 0.95,
      normalRetain: 0.84,
      sweetBonus: 1.03,
    },
    3: {
      name: 'JUMP',
      sweetMin: 32,
      sweetMax: 42,
      powerMult: 1.02,
      sweetRetain: 1.0,
      normalRetain: 1.0,
      sweetBonus: 1.045,
    },
  };

  const GRAVITY = 13.5;             // m/s^2 tuned for ~5-6m per phase (~14-18.5m total)
  const MIN_JUMP_RUN_SPEED = 0.6;   // must be running before charging Hop

  // Storage keys
  const STORAGE_KEY_BEST = 'retro_triple_jump_85_best_v1';
  const STORAGE_KEY_CHAR = 'retro_triple_jump_85_char_v1';
  const STORAGE_KEY_MUTE = 'retro_triple_jump_85_muted_v1';

  // Game Phases
  const PHASE = {
    READY: 'READY',
    RUNUP: 'RUNUP',
    CHARGING: 'CHARGING',
    AIRBORNE: 'AIRBORNE',
    REBOUND: 'REBOUND',
    LANDING: 'LANDING',
    FOUL: 'FOUL',
    RESULT: 'RESULT',
  };

  // ==========================================================================
  // 2. AUDIO, CHARACTER & RENDERER INSTANCES
  // ==========================================================================
  const audio = window.LongJumpSFX
    ? new window.LongJumpSFX()
    : {
        muted: false,
        unlock() {},
        setMuted() {},
        toggleMute() { return false; },
        playSprintStep() {},
        playChargeStart() {},
        playAngleAssist() {},
        playTakeoff() {},
        playPhaseTakeoff() {},
        playPhaseLand() {},
        playSandLanding() {},
        playResultValid() {},
        playFoul() {},
      };

  const charLib = window.LongJumpCharacters;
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
      // Ignore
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

  function getStepSweetRange(stepNum) {
    const base = TRIPLE_STEPS[stepNum] || TRIPLE_STEPS[3];
    const stats = getCharStats();
    // Standard characters have sweetMin=35, sweetMax=45 (width 10).
    // Characters like Kenji (30..50, width 20) get +5° expansion on each side.
    const extra = Math.max(0, ((stats.sweetMax - stats.sweetMin) - 10) / 2);
    return {
      min: Math.max(MIN_ANGLE + 2, base.sweetMin - extra),
      max: Math.min(MAX_ANGLE - 2, base.sweetMax + extra),
    };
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
      // Ignore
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
      // Ignore
    }
  }

  // ==========================================================================
  // 3. STATE & DOM REFERENCES
  // ==========================================================================
  const state = {
    phase: PHASE.READY,
    time: 0,
    uiTime: 0,
    phaseTimer: 0,

    // Triple jump step (1 = HOP, 2 = STEP, 3 = JUMP)
    jumpStep: 1,
    stepStartX: FOUL_LINE_X,
    stepDistances: [0, 0, 0], // [hopDist, stepDist, jumpDist]
    stepAngles: [null, null, null],
    stepSweets: [false, false, false],
    reboundTimer: 0,
    plantMarks: [], // { x, step }

    // Athlete physics (world meters)
    x: START_X,
    y: 0,
    vx: 0,
    vy: 0,
    speed: 0,
    strideDistance: 0,
    lastTapSide: null,
    tapFlashTimer: 0,
    cameraX: 0,

    // Angle Assist
    angle: 22,
    angleDir: 1,
    launchAngle: null,
    launchSpeed: 0,
    isSweetSpot: false,
    boardOffset: 0,
    boardLabel: '',

    // Jump results & records
    lastDistance: null,
    bestDistance: loadBestDistance(),
    isNewRecord: false,
    resultStatus: '',
    resultDetail: '',
    history: [],

    // Visual effects
    trail: [],
    trailTimer: 0,
    particles: [],
    shakeTimer: 0,
    flashTimer: 0,
    cheerTimer: 0,
    sandMarkX: null,

    // Modals & Cards
    hasChosenCharOnce: false,
    isGeneratingCard: false,
    lastResultCardData: null,
  };

  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  const ui = {
    btnMute: document.getElementById('btn-mute'),
    iconSoundOn: document.getElementById('icon-sound-on'),
    iconSoundOff: document.getElementById('icon-sound-off'),
    muteLabel: document.getElementById('mute-label'),
    btnRestart: document.getElementById('btn-restart'),
    btnCharacters: document.getElementById('btn-characters'),
    btnHelp: document.getElementById('btn-help'),

    hudSpeedVal: document.getElementById('hud-speed-val'),
    hudSpeedBar: document.getElementById('hud-speed-bar'),
    hudNextL: document.getElementById('hud-next-l'),
    hudNextR: document.getElementById('hud-next-r'),
    hudCenterCard: document.getElementById('hud-center-card'),
    hudCenterLabel: document.getElementById('hud-center-label'),
    hudCenterVal: document.getElementById('hud-center-val'),
    pillHop: document.getElementById('pill-hop'),
    pillStep: document.getElementById('pill-step'),
    pillJump: document.getElementById('pill-jump'),
    hudBestVal: document.getElementById('hud-best-val'),
    hudHistory: document.getElementById('hud-history'),
    hudCharDot: document.getElementById('hud-char-dot'),
    hudCharName: document.getElementById('hud-char-name'),
    hudCharAbility: document.getElementById('hud-char-ability'),

    btnRunLeft: document.getElementById('btn-run-left'),
    btnRunRight: document.getElementById('btn-run-right'),
    btnJump: document.getElementById('btn-jump'),
    btnJumpTitle: document.getElementById('btn-jump-title'),

    resultOverlay: document.getElementById('result-overlay'),
    resultCardBox: document.getElementById('result-card-box'),
    resStatusBadge: document.getElementById('res-status-badge'),
    resRecordBadge: document.getElementById('res-record-badge'),
    resDistance: document.getElementById('res-distance'),
    resBreakdown: document.getElementById('res-breakdown'),
    resTelemetry: document.getElementById('res-telemetry'),
    btnDownloadCard: document.getElementById('btn-download-card'),
    btnShareCard: document.getElementById('btn-share-card'),
    btnResultRetry: document.getElementById('btn-result-retry'),
    btnResultChar: document.getElementById('btn-result-char'),

    charModal: document.getElementById('char-modal'),
    charGrid: document.getElementById('char-grid'),
    charSelectedSummary: document.getElementById('char-selected-summary'),
    btnStartPlay: document.getElementById('btn-start-play'),
    btnCloseChar: document.getElementById('btn-close-char'),

    helpModal: document.getElementById('help-modal'),
    btnCloseHelp: document.getElementById('btn-close-help'),
    btnHelpOk: document.getElementById('btn-help-ok'),

    toastBanner: document.getElementById('toast-banner'),
  };

  let toastTimer = null;
  function showToast(message, tone = 'info') {
    if (!ui.toastBanner) return;
    ui.toastBanner.textContent = message;
    ui.toastBanner.className = `toast-banner${tone === 'success' ? ' is-success' : tone === 'warn' ? ' is-warn' : ''}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      ui.toastBanner.classList.add('hidden');
    }, 3400);
  }

  function applyMuteUI(muted) {
    if (ui.iconSoundOn) ui.iconSoundOn.classList.toggle('hidden', muted);
    if (ui.iconSoundOff) ui.iconSoundOff.classList.toggle('hidden', !muted);
    if (ui.muteLabel) ui.muteLabel.textContent = muted ? 'SFX Off' : 'SFX On';
    if (ui.btnMute) ui.btnMute.classList.toggle('is-muted', muted);
  }

  audio.setMuted(loadMutePreference());
  applyMuteUI(audio.muted);

  // ==========================================================================
  // 4. INPUT HANDLING (ANTI-KEY-REPEAT + MULTI-SOURCE JUMP TRACKING)
  // ==========================================================================
  const heldJumpSources = new Set();
  const heldRunKeys = new Set();

  function isJumpHeld() {
    return heldJumpSources.size > 0;
  }

  function isModalOpen() {
    const charOpen = ui.charModal && !ui.charModal.classList.contains('hidden');
    const helpOpen = ui.helpModal && !ui.helpModal.classList.contains('hidden');
    return charOpen || helpOpen;
  }

  function handleRunTap(side) {
    if (isModalOpen()) return;
    audio.unlock();

    if (state.phase === PHASE.READY) {
      state.phase = PHASE.RUNUP;
      state.phaseTimer = 0;
    }
    if (state.phase !== PHASE.RUNUP) return;

    const stats = getCharStats();
    const isAlt = state.lastTapSide === null || state.lastTapSide !== side;
    const baseBoost = isAlt ? ALT_TAP_BOOST : SAME_TAP_BOOST;
    const rawBoost = baseBoost * (stats.tapBoostMult || 1);
    // Diminishing return near max speed for crisp arcade feel
    const headroom = Math.max(0.22, 1 - (state.speed / MAX_RUN_SPEED) * 0.52);

    state.speed = Math.min(MAX_RUN_SPEED, state.speed + rawBoost * headroom);
    state.lastTapSide = side;
    state.tapFlashTimer = 0.14;

    audio.playSprintStep(state.speed / MAX_RUN_SPEED, isAlt);
    if (isAlt && state.speed > 4.5) {
      spawnFootDust(state.x - 0.15, 2);
    }

    const btn = side === 'L' ? ui.btnRunLeft : ui.btnRunRight;
    if (btn) {
      btn.classList.add('is-active');
      setTimeout(() => btn.classList.remove('is-active'), 85);
    }
  }

  function pressJump(sourceId) {
    if (isModalOpen()) return;
    if (heldJumpSources.has(sourceId)) return;
    heldJumpSources.add(sourceId);

    audio.unlock();
    if (ui.btnJump) ui.btnJump.classList.add('is-holding');

    if (state.phase === PHASE.RUNUP) {
      startCharging(1);
    } else if (state.phase === PHASE.REBOUND) {
      startCharging(state.jumpStep);
    }
  }

  function releaseJump(sourceId) {
    if (!heldJumpSources.has(sourceId)) return;
    heldJumpSources.delete(sourceId);

    if (!isJumpHeld() && ui.btnJump) {
      ui.btnJump.classList.remove('is-holding');
    }

    if (state.phase === PHASE.CHARGING && !isJumpHeld()) {
      executeTakeoff();
    }
  }

  function releaseAllJumpSources() {
    heldJumpSources.clear();
    if (ui.btnJump) ui.btnJump.classList.remove('is-holding');
  }

  window.addEventListener('keydown', (e) => {
    const code = e.code;

    if (code === 'Escape') {
      if (ui.helpModal && !ui.helpModal.classList.contains('hidden')) {
        closeHelpModal();
      } else if (ui.charModal && !ui.charModal.classList.contains('hidden') && state.hasChosenCharOnce) {
        closeCharModal();
      }
      return;
    }

    if (isModalOpen()) {
      if (code === 'Enter' && ui.charModal && !ui.charModal.classList.contains('hidden')) {
        e.preventDefault();
        confirmCharSelection();
      }
      return;
    }

    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'KeyW'
    ) {
      e.preventDefault();
    }

    if (e.repeat) return;

    if (code === 'KeyZ' || code === 'KeyA' || code === 'ArrowLeft') {
      heldRunKeys.add(code);
      handleRunTap('L');
      return;
    }

    if (code === 'KeyX' || code === 'KeyD' || code === 'ArrowRight') {
      heldRunKeys.add(code);
      handleRunTap('R');
      return;
    }

    if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') {
      pressJump('key:' + code);
      return;
    }

    if (code === 'KeyR') {
      resetJump();
      return;
    }

    if (code === 'Enter' && (state.phase === PHASE.RESULT || state.phase === PHASE.FOUL)) {
      resetJump();
      return;
    }

    if (code === 'KeyM') {
      toggleMuteUI();
      return;
    }

    if (code === 'KeyC') {
      openCharModal();
    }
  });

  window.addEventListener('keyup', (e) => {
    const code = e.code;
    heldRunKeys.delete(code);

    if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') {
      releaseJump('key:' + code);
    }
  });

  window.addEventListener('blur', () => {
    heldRunKeys.clear();
    releaseAllJumpSources();
  });

  function bindTapButton(btn, side) {
    if (!btn) return;
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      btn.blur();
      handleRunTap(side);
    });
  }

  bindTapButton(ui.btnRunLeft, 'L');
  bindTapButton(ui.btnRunRight, 'R');

  if (ui.btnJump) {
    ui.btnJump.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      ui.btnJump.blur();
      try {
        ui.btnJump.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      pressJump('ptr:' + e.pointerId);
    });

    const endJumpPointer = (e) => {
      releaseJump('ptr:' + e.pointerId);
    };
    ui.btnJump.addEventListener('pointerup', endJumpPointer);
    ui.btnJump.addEventListener('pointercancel', endJumpPointer);
  }

  if (ui.btnRestart) {
    ui.btnRestart.addEventListener('click', () => {
      audio.unlock();
      resetJump();
      ui.btnRestart.blur();
    });
  }

  function toggleMuteUI() {
    const muted = audio.toggleMute();
    saveMutePreference(muted);
    applyMuteUI(muted);
  }

  if (ui.btnMute) {
    ui.btnMute.addEventListener('click', () => {
      toggleMuteUI();
      ui.btnMute.blur();
    });
  }

  if (ui.btnResultRetry) {
    ui.btnResultRetry.addEventListener('click', () => {
      audio.unlock();
      resetJump();
    });
  }

  if (ui.btnResultChar) {
    ui.btnResultChar.addEventListener('click', () => {
      openCharModal();
    });
  }

  if (ui.btnDownloadCard) {
    ui.btnDownloadCard.addEventListener('click', handleDownloadCard);
  }

  if (ui.btnShareCard) {
    ui.btnShareCard.addEventListener('click', handleShareCard);
  }

  if (ui.btnCharacters) {
    ui.btnCharacters.addEventListener('click', () => {
      openCharModal();
      ui.btnCharacters.blur();
    });
  }

  if (ui.btnCloseChar) {
    ui.btnCloseChar.addEventListener('click', () => {
      closeCharModal();
    });
  }

  if (ui.btnStartPlay) {
    ui.btnStartPlay.addEventListener('click', () => {
      audio.unlock();
      confirmCharSelection();
    });
  }

  if (ui.btnHelp) {
    ui.btnHelp.addEventListener('click', () => {
      openHelpModal();
      ui.btnHelp.blur();
    });
  }

  if (ui.btnCloseHelp) {
    ui.btnCloseHelp.addEventListener('click', closeHelpModal);
  }

  if (ui.btnHelpOk) {
    ui.btnHelpOk.addEventListener('click', closeHelpModal);
  }

  if (ui.helpModal) {
    ui.helpModal.addEventListener('click', (e) => {
      if (e.target === ui.helpModal) closeHelpModal();
    });
  }

  if (ui.charModal) {
    ui.charModal.addEventListener('click', (e) => {
      if (e.target === ui.charModal && state.hasChosenCharOnce) {
        closeCharModal();
      }
    });
  }

  // ==========================================================================
  // 5. CHARACTER SELECT & RESULT CARD ACTIONS
  // ==========================================================================
  function renderCharacterGrid() {
    if (!ui.charGrid || !charLib) return;
    ui.charGrid.innerHTML = '';

    charLib.list.forEach((char) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `char-card${char.id === pendingCharId ? ' is-selected' : ''}`;
      card.setAttribute('role', 'radio');
      card.setAttribute('aria-checked', String(char.id === pendingCharId));
      card.style.setProperty('--char-accent', char.accent);

      const previewCanvas = document.createElement('canvas');
      previewCanvas.width = 56;
      previewCanvas.height = 58;
      previewCanvas.className = 'char-preview-canvas';
      const pctx = previewCanvas.getContext('2d');
      pctx.imageSmoothingEnabled = false;
      pctx.save();
      pctx.translate(28, 53);
      charLib.drawAthleteSprite(
        pctx,
        char,
        { bodyLean: 1, crouch: 0, legFront: 4, legBack: -4, armFront: -3, armBack: 4 },
        1.12
      );
      pctx.restore();

      const info = document.createElement('div');
      info.className = 'char-card-info';
      info.innerHTML = `
        <div class="char-card-top">
          <span class="char-card-name">${char.name}</span>
          <span class="char-gender-tag">${char.gender}</span>
        </div>
        <div class="char-ability-pill">${char.abilityName} · ${char.abilityTag}</div>
        <p class="char-card-desc">${char.description}</p>
      `;

      card.appendChild(previewCanvas);
      card.appendChild(info);

      card.addEventListener('click', () => {
        audio.unlock();
        pendingCharId = char.id;
        renderCharacterGrid();
        updatePendingCharSummary();
      });

      ui.charGrid.appendChild(card);
    });
  }

  function updatePendingCharSummary() {
    const ch = charLib.getById(pendingCharId);
    if (ui.charSelectedSummary) {
      ui.charSelectedSummary.innerHTML = `Terpilih: <strong>${ch.name}</strong> — ${ch.abilityName} (${ch.abilityTag})`;
    }
  }

  function updateActiveCharBadge() {
    if (ui.hudCharDot) ui.hudCharDot.style.background = selectedChar.accent;
    if (ui.hudCharName) ui.hudCharName.textContent = selectedChar.name;
    if (ui.hudCharAbility) {
      ui.hudCharAbility.textContent = `${selectedChar.abilityName} (${selectedChar.abilityTag})`;
    }
  }

  function openCharModal() {
    pendingCharId = selectedChar.id;
    renderCharacterGrid();
    updatePendingCharSummary();
    if (ui.btnCloseChar) {
      ui.btnCloseChar.classList.toggle('hidden', !state.hasChosenCharOnce);
    }
    if (ui.charModal) ui.charModal.classList.remove('hidden');
  }

  function closeCharModal() {
    if (ui.charModal) ui.charModal.classList.add('hidden');
  }

  function confirmCharSelection() {
    selectedChar = charLib.getById(pendingCharId);
    saveSelectedCharId(selectedChar.id);
    state.hasChosenCharOnce = true;
    updateActiveCharBadge();
    closeCharModal();
    resetJump();
    showToast(`Atlet aktif: ${selectedChar.name} (${selectedChar.abilityName})`, 'success');
  }

  function openHelpModal() {
    if (ui.helpModal) ui.helpModal.classList.remove('hidden');
  }

  function closeHelpModal() {
    if (ui.helpModal) ui.helpModal.classList.add('hidden');
  }

  async function handleDownloadCard() {
    if (!state.lastResultCardData || !cardGen || state.isGeneratingCard) return;
    state.isGeneratingCard = true;
    try {
      const blob = await cardGen.generateBlob(state.lastResultCardData);
      const filename = cardGen.buildFilename(state.lastResultCardData);
      cardGen.downloadBlob(blob, filename);
      showToast('Kartu hasil PNG berhasil diunduh!', 'success');
    } catch {
      showToast('Gagal membuat gambar PNG.', 'warn');
    } finally {
      state.isGeneratingCard = false;
    }
  }

  async function handleShareCard() {
    if (!state.lastResultCardData || !cardGen || state.isGeneratingCard) return;
    state.isGeneratingCard = true;
    try {
      const shareText = cardGen.buildShareText(state.lastResultCardData);
      const blob = await cardGen.generateBlob(state.lastResultCardData);
      const filename = cardGen.buildFilename(state.lastResultCardData);
      const file = new File([blob], filename, { type: 'image/png' });

      if (navigator.share) {
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: 'Three Step Go! — Triple Jump',
            text: shareText,
            files: [file],
          });
          showToast('Hasil berhasil dibagikan!', 'success');
          return;
        }
        await navigator.share({
          title: 'Three Step Go! — Triple Jump',
          text: shareText,
        });
        showToast('Hasil berhasil dibagikan!', 'success');
        return;
      }

      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareText);
        cardGen.downloadBlob(blob, filename);
        showToast('Teks hasil disalin & PNG diunduh!', 'success');
      } else {
        cardGen.downloadBlob(blob, filename);
        showToast('PNG hasil diunduh untuk dibagikan!', 'success');
      }
    } catch (err) {
      if (!err || err.name !== 'AbortError') {
        showToast('Berbagi dibatalkan atau tidak didukung browser.', 'warn');
      }
    } finally {
      state.isGeneratingCard = false;
    }
  }

  // ==========================================================================
  // 6. GAME FLOW & TRIPLE JUMP PHYSICS
  // ==========================================================================
  function hideResultOverlay() {
    if (ui.resultOverlay) ui.resultOverlay.classList.add('hidden');
  }

  function showResultOverlay({ status, distance, breakdown, telemetry, isNewRecord, isFoul, isSweet }) {
    if (!ui.resultOverlay) return;
    ui.resultOverlay.classList.remove('hidden');

    if (ui.resultCardBox) {
      ui.resultCardBox.classList.toggle('is-foul', Boolean(isFoul));
      ui.resultCardBox.classList.toggle('is-sweet', Boolean(isSweet && !isFoul));
    }

    if (ui.resStatusBadge) {
      ui.resStatusBadge.textContent = status;
      ui.resStatusBadge.classList.toggle('is-foul', Boolean(isFoul));
      ui.resStatusBadge.classList.toggle('is-sweet', Boolean(isSweet && !isFoul));
    }

    if (ui.resRecordBadge) {
      ui.resRecordBadge.classList.toggle('hidden', !isNewRecord);
    }

    if (ui.resDistance) {
      ui.resDistance.textContent = isFoul ? '0.00 m' : `${distance.toFixed(2)} m`;
      ui.resDistance.classList.toggle('is-foul', Boolean(isFoul));
    }

    if (ui.resBreakdown) {
      ui.resBreakdown.textContent = breakdown;
    }

    if (ui.resTelemetry) {
      ui.resTelemetry.textContent = telemetry;
    }
  }

  function resetJump() {
    state.phase = PHASE.READY;
    state.phaseTimer = 0;

    state.jumpStep = 1;
    state.stepStartX = FOUL_LINE_X;
    state.stepDistances = [0, 0, 0];
    state.stepAngles = [null, null, null];
    state.stepSweets = [false, false, false];
    state.reboundTimer = 0;
    state.plantMarks = [];

    state.x = START_X;
    state.y = 0;
    state.vx = 0;
    state.vy = 0;
    state.speed = 0;
    state.strideDistance = 0;
    state.lastTapSide = null;
    state.tapFlashTimer = 0;
    state.cameraX = Math.max(0, START_X - 2.6);

    const sweet1 = getStepSweetRange(1);
    state.angle = Math.round((sweet1.min + sweet1.max) / 2);
    state.angleDir = 1;
    state.launchAngle = null;
    state.launchSpeed = 0;
    state.isSweetSpot = false;
    state.boardOffset = 0;
    state.boardLabel = '';

    state.lastDistance = null;
    state.isNewRecord = false;
    state.resultStatus = '';
    state.resultDetail = '';

    state.trail = [];
    state.trailTimer = 0;
    state.particles = [];
    state.shakeTimer = 0;
    state.flashTimer = 0;
    state.cheerTimer = 0;
    state.sandMarkX = null;
    state.lastResultCardData = null;

    releaseAllJumpSources();
    hideResultOverlay();
  }

  function startCharging(stepNum) {
    if (stepNum === 1) {
      if (state.speed < MIN_JUMP_RUN_SPEED) return;
      if (state.x > getEffectiveFoulX()) {
        triggerFoul('LEWAT GARIS MERAH!');
        return;
      }
    }

    state.jumpStep = stepNum;
    state.phase = PHASE.CHARGING;
    state.phaseTimer = 0;
    // Start angle sweep near low end so player sweeps up into the sweet spot
    state.angle = stepNum === 1 ? 8 : stepNum === 2 ? 12 : 18;
    state.angleDir = 1;

    audio.playChargeStart();
  }

  function executeTakeoff() {
    const stepNum = state.jumpStep;
    const stepCfg = TRIPLE_STEPS[stepNum];
    const stats = getCharStats();
    const sweet = getStepSweetRange(stepNum);

    if (stepNum === 1 && state.x > getEffectiveFoulX()) {
      triggerFoul('LEWAT PAPAN TOLAKAN');
      return;
    }

    state.launchAngle = state.angle;
    state.stepAngles[stepNum - 1] = state.angle;

    const inSweet = state.angle >= sweet.min && state.angle <= sweet.max;
    state.isSweetSpot = inSweet;
    state.stepSweets[stepNum - 1] = inSweet;

    if (stepNum === 1) {
      state.stepStartX = state.x;
      state.boardOffset = FOUL_LINE_X - state.x;
      if (state.boardOffset >= 0 && state.boardOffset <= 0.3) {
        state.boardLabel = `PAPAN PAS (${state.boardOffset.toFixed(2)}m)`;
      } else if (state.boardOffset < 0) {
        state.boardLabel = `SAFE BOARD (+${Math.abs(state.boardOffset).toFixed(2)}m)`;
      } else {
        state.boardLabel = `TOLAKAN -${state.boardOffset.toFixed(2)}m`;
      }
    } else {
      state.stepStartX = state.x;
      state.plantMarks.push({ x: state.x, step: stepNum });
    }

    const rad = (state.angle * Math.PI) / 180;
    const sweetMult = inSweet ? stepCfg.sweetBonus : 1.0;
    const charPower = stats.takeoffPowerMult || 1.0;

    // Slight speed bonus on Step 1 if near the board
    const boardBonus =
      stepNum === 1 && state.boardOffset >= 0 && state.boardOffset < 0.8
        ? 1.02
        : 1.0;

    const effectiveSpeed = Math.max(3.4, state.speed) * stepCfg.powerMult * charPower * sweetMult * boardBonus;
    state.launchSpeed = effectiveSpeed;

    state.vx = effectiveSpeed * Math.cos(rad);
    state.vy = effectiveSpeed * Math.sin(rad);
    state.y = 0.04;

    state.phase = PHASE.AIRBORNE;
    state.phaseTimer = 0;
    state.trailTimer = 0;

    if (audio.playPhaseTakeoff) {
      audio.playPhaseTakeoff(stepNum, inSweet);
    } else {
      audio.playTakeoff(inSweet);
    }
    spawnFootDust(state.x, inSweet ? 10 : 6);

    if (inSweet) {
      state.flashTimer = 0.24;
    }
  }

  function handleStepTouchdown(landingX) {
    const stepNum = state.jumpStep;
    state.x = landingX;
    state.y = 0;
    state.vy = 0;

    if (stepNum === 1 || stepNum === 2) {
      const phaseDist = Math.max(0.2, landingX - (stepNum === 1 ? FOUL_LINE_X : state.stepStartX));
      state.stepDistances[stepNum - 1] = phaseDist;

      // Retain speed based on whether previous phase hit Sweet Spot
      const cfg = TRIPLE_STEPS[stepNum];
      const wasSweet = state.stepSweets[stepNum - 1];
      const retain = wasSweet ? cfg.sweetRetain : cfg.normalRetain;
      state.speed = Math.max(3.2, state.speed * retain);

      if (audio.playPhaseLand) audio.playPhaseLand(stepNum);
      spawnFootDust(landingX, 7);

      // Move to next step's rebound window
      state.jumpStep = stepNum + 1;
      state.phase = PHASE.REBOUND;
      state.phaseTimer = 0;
      state.reboundTimer = REBOUND_WINDOW_MAX;
      return;
    }

    // Step 3 (JUMP) finished -> Final Sand Pit Landing!
    const jumpDist = Math.max(0.2, landingX - state.stepStartX);
    state.stepDistances[2] = jumpDist;
    completeFinalLanding(landingX);
  }

  function completeFinalLanding(landingX) {
    state.x = landingX;
    state.y = 0;
    state.vx = 0;
    state.vy = 0;
    state.sandMarkX = landingX;

    audio.playSandLanding();
    spawnSandBurst(landingX);
    state.shakeTimer = 0.22;

    if (landingX < PIT_START_X) {
      triggerFoul(`KURANG JAUH (${(landingX - FOUL_LINE_X).toFixed(2)}m < 13.0m)`);
      return;
    }

    const totalDistance = Math.max(0, landingX - FOUL_LINE_X);
    state.lastDistance = totalDistance;
    state.phase = PHASE.LANDING;
    state.phaseTimer = 0;

    let isNewRecord = false;
    if (totalDistance > state.bestDistance) {
      state.bestDistance = totalDistance;
      saveBestDistance(totalDistance);
      isNewRecord = true;
    }
    state.isNewRecord = isNewRecord;

    const sweetCount = state.stepSweets.filter(Boolean).length;
    if (sweetCount === 3) {
      state.resultStatus = 'TRIPLE SWEET!';
    } else if (sweetCount >= 2) {
      state.resultStatus = 'GREAT CHAIN!';
    } else if (totalDistance >= 15.0) {
      state.resultStatus = 'BIG JUMP!';
    } else {
      state.resultStatus = 'GOOD JUMP';
    }

    const breakdownLabel = `HOP ${state.stepDistances[0].toFixed(1)}m · STEP ${state.stepDistances[1].toFixed(1)}m · JUMP ${state.stepDistances[2].toFixed(1)}m`;
    const anglesLabel = state.stepAngles.map((a) => (a !== null ? `${Math.round(a)}°` : '--')).join('/');

    state.resultDetail = `${selectedChar.name} [${selectedChar.abilityName}] · Chain ${sweetCount}/3 · ${anglesLabel}`;

    state.history.unshift({ dist: totalDistance, foul: false });
    if (state.history.length > 4) state.history.pop();

    state.lastResultCardData = {
      status: state.resultStatus,
      distance: totalDistance,
      angle: state.stepAngles[2] ?? state.launchAngle,
      anglesLabel,
      sweetCount,
      speed: state.launchSpeed,
      bestDistance: state.bestDistance,
      isNewRecord,
      boardLabel: state.boardLabel,
      breakdownLabel,
      foulReason: '',
      character: selectedChar,
      timestamp: Date.now(),
    };

    if (sweetCount >= 2 || isNewRecord) {
      state.cheerTimer = 1.6;
    }
    audio.playResultValid({ isSweetSpot: sweetCount >= 2, isNewRecord });
  }

  function triggerFoul(reason) {
    state.phase = PHASE.FOUL;
    state.phaseTimer = 0;
    state.vx = 0;
    state.vy = 0;
    state.speed = 0;
    state.lastDistance = 0;
    state.isNewRecord = false;
    state.resultStatus = 'FOUL';
    state.resultDetail = reason;
    state.shakeTimer = 0.28;

    releaseAllJumpSources();
    audio.playFoul();

    state.history.unshift({ dist: 0, foul: true });
    if (state.history.length > 4) state.history.pop();

    const anglesLabel = state.stepAngles.map((a) => (a !== null ? `${Math.round(a)}°` : '--')).join('/');
    state.lastResultCardData = {
      status: 'FOUL',
      distance: 0,
      angle: state.launchAngle,
      anglesLabel,
      sweetCount: state.stepSweets.filter(Boolean).length,
      speed: state.launchSpeed || state.speed,
      bestDistance: state.bestDistance,
      isNewRecord: false,
      boardLabel: 'FOUL',
      breakdownLabel: reason,
      foulReason: reason,
      character: selectedChar,
      timestamp: Date.now(),
    };
  }

  // ==========================================================================
  // 7. PARTICLES
  // ==========================================================================
  function spawnFootDust(wx, count) {
    for (let i = 0; i < count; i++) {
      state.particles.push({
        x: wx + (Math.random() - 0.5) * 0.25,
        y: 0.04 + Math.random() * 0.08,
        vx: -0.6 - Math.random() * 1.4,
        vy: 0.5 + Math.random() * 1.3,
        life: 0.24 + Math.random() * 0.2,
        maxLife: 0.44,
        size: Math.random() < 0.5 ? 2 : 3,
        color: Math.random() < 0.5 ? '#d7ccc8' : '#bcaaa4',
      });
    }
  }

  function spawnSandBurst(wx) {
    for (let i = 0; i < 24; i++) {
      const spread = (Math.random() - 0.35) * 3.8;
      state.particles.push({
        x: wx + (Math.random() - 0.5) * 0.3,
        y: 0.05,
        vx: spread,
        vy: 1.6 + Math.random() * 3.4,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        size: Math.random() < 0.5 ? 3 : 4,
        color: Math.random() < 0.5 ? '#ffe082' : '#d4a843',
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
      p.vy -= GRAVITY * 0.75 * dt;
      if (p.y < 0) {
        p.y = 0;
        p.vx *= 0.5;
        p.vy = 0;
      }
    }
  }

  // ==========================================================================
  // 8. UPDATE LOOP (60 FPS)
  // ==========================================================================
  function update(dt) {
    state.uiTime += dt;
    state.phaseTimer += dt;

    let worldDt = dt;
    if (state.phase === PHASE.CHARGING) {
      worldDt = dt * CHARGING_TIME_SCALE;
    } else if (state.phase === PHASE.REBOUND) {
      worldDt = dt * REBOUND_TIME_SCALE;
    }
    state.time += worldDt;

    if (state.tapFlashTimer > 0) state.tapFlashTimer = Math.max(0, state.tapFlashTimer - dt);
    if (state.shakeTimer > 0) state.shakeTimer = Math.max(0, state.shakeTimer - dt);
    if (state.flashTimer > 0) state.flashTimer = Math.max(0, state.flashTimer - dt);
    if (state.cheerTimer > 0) state.cheerTimer = Math.max(0, state.cheerTimer - dt);

    updateParticles(worldDt);

    switch (state.phase) {
      case PHASE.READY:
        break;

      case PHASE.RUNUP: {
        const stats = getCharStats();
        const drag = (RUN_DRAG_BASE + state.speed * RUN_DRAG_FACTOR) * (stats.dragMult || 1);
        state.speed = Math.max(0, state.speed - drag * worldDt);

        const dx = state.speed * worldDt;
        state.x += dx;
        state.strideDistance += dx;

        if (state.x > getEffectiveFoulX()) {
          triggerFoul('LEWAT PAPAN TOLAKAN');
        }
        break;
      }

      case PHASE.REBOUND: {
        state.reboundTimer -= dt;
        // Athlete plants foot completely stationary while waiting for next jump press
        if (state.reboundTimer <= 0) {
          triggerFoul(`TERLAMBAT TOLAKAN ${TRIPLE_STEPS[state.jumpStep].name}!`);
        }
        break;
      }

      case PHASE.CHARGING: {
        // Athlete stays completely stationary while aiming the angle bar
        // Angle sweep runs at steady real-time speed
        state.angle += state.angleDir * ANGLE_SWEEP_SPEED * dt;
        if (state.angle >= MAX_ANGLE) {
          state.angle = MAX_ANGLE;
          state.angleDir = -1;
        } else if (state.angle <= MIN_ANGLE) {
          state.angle = MIN_ANGLE;
          state.angleDir = 1;
        }

        const sweet = getStepSweetRange(state.jumpStep);
        const inSweet = state.angle >= sweet.min && state.angle <= sweet.max;
        audio.playAngleAssist(state.angle, inSweet);
        break;
      }

      case PHASE.AIRBORNE: {
        const stats = getCharStats();
        const prevX = state.x;
        const prevY = state.y;
        const effGravity = GRAVITY * (stats.gravityMult || 1);

        state.x += state.vx * worldDt;
        state.y += state.vy * worldDt;
        state.vy -= effGravity * worldDt;

        state.trailTimer += worldDt;
        if (state.trailTimer >= 0.026) {
          state.trailTimer = 0;
          state.trail.push({
            x: state.x,
            y: Math.max(0.05, state.y),
            sweet: state.isSweetSpot,
            step: state.jumpStep,
          });
        }

        if (state.y <= 0 && state.vy < 0) {
          const denom = prevY - state.y;
          const t = denom > 0.0001 ? prevY / denom : 1;
          const landingX = prevX + (state.x - prevX) * Math.max(0, Math.min(1, t));
          handleStepTouchdown(landingX);
        }
        break;
      }

      case PHASE.LANDING: {
        if (state.phaseTimer >= 0.6) {
          state.phase = PHASE.RESULT;
          state.phaseTimer = 0;
          const breakdownLabel = `HOP ${state.stepDistances[0].toFixed(1)}m · STEP ${state.stepDistances[1].toFixed(1)}m · JUMP ${state.stepDistances[2].toFixed(1)}m`;
          const sweetCount = state.stepSweets.filter(Boolean).length;
          showResultOverlay({
            status: state.resultStatus,
            distance: state.lastDistance,
            breakdown: breakdownLabel,
            telemetry: state.resultDetail,
            isNewRecord: state.isNewRecord,
            isFoul: false,
            isSweet: sweetCount >= 2,
          });
        }
        break;
      }

      case PHASE.FOUL: {
        // Decelerate smoothly to a stop after fouling
        state.speed = Math.max(0, state.speed - 14 * dt);
        state.x = Math.min(PIT_END_X - 1, state.x + state.speed * dt);
        if (state.phaseTimer >= 0.65 && ui.resultOverlay && ui.resultOverlay.classList.contains('hidden')) {
          showResultOverlay({
            status: 'FOUL',
            distance: 0,
            breakdown: state.resultDetail,
            telemetry: `${selectedChar.name} [${selectedChar.abilityName}]`,
            isNewRecord: false,
            isFoul: true,
            isSweet: false,
          });
        }
        break;
      }

      case PHASE.RESULT:
        break;
    }

    // Smooth portrait camera tracking
    const maxCamX = WORLD_END_X - CANVAS_W / PPM;
    let targetCamX = state.x - 3.1; // Keep athlete on left-quarter so runway ahead is clearly visible
    if (state.phase === PHASE.AIRBORNE || state.phase === PHASE.LANDING || state.phase === PHASE.RESULT) {
      targetCamX = state.x - 5.4;
    }
    targetCamX = Math.max(0, Math.min(maxCamX, targetCamX));
    const camLerp = 1 - Math.exp(-10 * dt);
    state.cameraX += (targetCamX - state.cameraX) * camLerp;
  }

  // ==========================================================================
  // 9. RETRO PIXEL-ART RENDERER
  // ==========================================================================
  function worldToScreenX(wx) {
    return Math.round((wx - state.cameraX) * PPM);
  }

  function worldToScreenY(wy) {
    return Math.round(GROUND_Y - wy * PPM);
  }

  function render() {
    ctx.save();

    if (state.shakeTimer > 0) {
      const mag = state.shakeTimer * 18;
      ctx.translate(Math.round((Math.random() - 0.5) * mag), Math.round((Math.random() - 0.5) * mag));
    }

    ctx.imageSmoothingEnabled = false;
    gfx16.drawSkyAndClouds(ctx, state.cameraX, state.time);
    gfx16.drawStadium(ctx, state.cameraX, state.time, state.cheerTimer > 0);
    drawTrackAndSandPit();
    drawDistanceFlags();
    drawPlantMarks();

    if (state.trail.length > 0) {
      drawTrajectoryTrail();
    }
    drawParticles();
    drawAthlete();

    if (state.phase === PHASE.CHARGING) {
      drawSlowMoOverlay();
      drawAngleAssist();
    } else if (state.phase === PHASE.REBOUND) {
      drawReboundRing();
    }

    if (state.flashTimer > 0) {
      ctx.fillStyle = `rgba(255, 240, 130, ${state.flashTimer * 1.4})`;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }

    ctx.restore();

    updateFloatingHUD();
    drawPhasePrompts();
  }

  function drawTrackAndSandPit() {
    const trackTop = gfx16.trackTop;
    gfx16.drawTexturedGrassStrip(ctx, state.cameraX, gfx16.topGrassY, gfx16.topGrassH, true);
    gfx16.drawTexturedTrack(ctx, state.cameraX);
    gfx16.drawTexturedGrassStrip(ctx, state.cameraX, gfx16.botGrassY, CANVAS_H - gfx16.botGrassY, true);

    // Runway distance markers (30M..5M before board, and 5M, 10M after board)
    ctx.font = 'bold 12px "Courier New", monospace';
    ctx.textAlign = 'center';
    for (let distToBoard = 5; distToBoard <= 30; distToBoard += 5) {
      const mx = FOUL_LINE_X - distToBoard;
      const sx = worldToScreenX(mx);
      if (sx < -30 || sx > CANVAS_W + 30) continue;

      ctx.fillStyle = 'rgba(255, 250, 240, 0.72)';
      ctx.fillRect(sx, trackTop + 9, 2, 49);
      ctx.fillStyle = '#3b1209';
      ctx.fillText(`${distToBoard}M`, sx + 1, trackTop + 81);
      ctx.fillStyle = '#fff5dc';
      ctx.fillText(`${distToBoard}M`, sx, trackTop + 80);
    }

    // Forward runway markers between board (0m) and pit (13.0m)
    [5, 10].forEach((m) => {
      const mx = FOUL_LINE_X + m;
      const sx = worldToScreenX(mx);
      if (sx < -30 || sx > CANVAS_W + 30) return;
      ctx.fillStyle = 'rgba(255, 250, 240, 0.55)';
      ctx.fillRect(sx, trackTop + 11, 2, 45);
      ctx.fillStyle = '#3b1209';
      ctx.fillText(`${m}M`, sx + 1, trackTop + 81);
      ctx.fillStyle = '#fde68a';
      ctx.fillText(`${m}M`, sx, trackTop + 80);
    });

    // Start line
    const startSX = worldToScreenX(START_X);
    if (startSX > -60 && startSX < CANVAS_W + 40) {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(startSX - 2, trackTop + 9, 4, 49);
      ctx.fillStyle = '#1f1612';
      ctx.fillRect(startSX - 50, trackTop + 67, 44, 16);
      ctx.fillStyle = '#ffda6a';
      ctx.font = 'bold 11px "Courier New", monospace';
      ctx.fillText('START', startSX - 28, trackTop + 79);
    }

    // White take-off board + red foul line
    const boardSX = worldToScreenX(BOARD_START_X);
    const foulSX = worldToScreenX(FOUL_LINE_X);
    const boardW = Math.max(8, foulSX - boardSX);

    if (foulSX > -20 && boardSX < CANVAS_W + 20) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(boardSX, trackTop + 9, boardW, 49);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(boardSX, trackTop + 52, boardW, 6);

      ctx.fillStyle = '#ff1744';
      ctx.fillRect(foulSX - 4, trackTop + 9, 5, 49);

      // Warning lamp above board
      const lampOn = state.phase === PHASE.FOUL
        ? Math.floor(state.uiTime * 10) % 2 === 0
        : state.x >= FOUL_LINE_X - 3.5 && state.phase === PHASE.RUNUP;
      ctx.fillStyle = '#334155';
      ctx.fillRect(foulSX - 2, trackTop - 16, 4, 16);
      ctx.fillStyle = lampOn ? '#ff1744' : '#64748b';
      ctx.fillRect(foulSX - 5, trackTop - 24, 10, 8);
    }

    // Sand Pit (13.0m to 25.0m)
    const pitSX = worldToScreenX(PIT_START_X);
    const pitEndSX = worldToScreenX(PIT_END_X);
    gfx16.drawTexturedSandPit(ctx, pitSX, pitEndSX, state.cameraX);

    // Pit distance ticks (14m, 16m, 18m, 20m, 22m, 24m)
    ctx.font = 'bold 11px "Courier New", monospace';
    ctx.textAlign = 'center';
    for (let m = 14; m <= 24; m += 2) {
      const mx = FOUL_LINE_X + m;
      const sx = worldToScreenX(mx);
      if (sx < -20 || sx > CANVAS_W + 20) continue;
      ctx.fillStyle = 'rgba(120, 80, 20, 0.55)';
      ctx.fillRect(sx, trackTop + 12, 2, 8);
      ctx.fillStyle = '#3b1209';
      ctx.fillText(`${m}M`, sx + 1, trackTop + 81);
      ctx.fillStyle = '#fff5dc';
      ctx.fillText(`${m}M`, sx, trackTop + 80);
    }
  }

  function drawDistanceFlags() {
    if (state.bestDistance > 0) {
      const bestX = FOUL_LINE_X + state.bestDistance;
      const bx = worldToScreenX(bestX);
      if (bx > -20 && bx < CANVAS_W + 20) {
        const y = GROUND_Y - 34;
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(bx - 1, y, 2, 34);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(bx + 1, y, 22, 13);
        ctx.fillStyle = '#111111';
        ctx.font = 'bold 9px "Courier New", monospace';
        ctx.textAlign = 'left';
        ctx.fillText('PB', bx + 4, y + 10);
      }
    }

    if (state.sandMarkX !== null && state.lastDistance > 0) {
      const lx = worldToScreenX(state.sandMarkX);
      if (lx > -20 && lx < CANVAS_W + 20) {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(lx - 4, GROUND_Y - 4, 8, 5);
      }
    }
  }

  function drawPlantMarks() {
    state.plantMarks.forEach((m) => {
      const sx = worldToScreenX(m.x);
      if (sx < -20 || sx > CANVAS_W + 20) return;
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(sx - 4, GROUND_Y - 3, 8, 4);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 9px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(m.step === 2 ? 'STEP' : 'JUMP', sx, GROUND_Y + 12);
    });
  }

  function drawTrajectoryTrail() {
    const stepColors = {
      1: '#38bdf8',
      2: '#fbbf24',
      3: '#4ade80',
    };
    state.trail.forEach((pt, idx) => {
      const sx = worldToScreenX(pt.x);
      const sy = worldToScreenY(pt.y);
      if (sx < -10 || sx > CANVAS_W + 10) return;
      ctx.fillStyle = pt.sweet ? '#fde047' : stepColors[pt.step] || '#ffffff';
      const sz = idx % 2 === 0 ? 4 : 3;
      ctx.fillRect(sx - 1, sy - 16, sz, sz);
    });
  }

  function drawParticles() {
    state.particles.forEach((p) => {
      const sx = worldToScreenX(p.x);
      const sy = worldToScreenY(p.y);
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(sx, sy - p.size, p.size, p.size);
    });
    ctx.globalAlpha = 1;
  }

  function drawAthlete() {
    const sx = worldToScreenX(state.x);
    const sy = worldToScreenY(state.y);

    // Ground shadow
    const shadowScale = Math.max(0.4, 1 - state.y * 0.28);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.fillRect(
      Math.round(sx - 11 * shadowScale),
      GROUND_Y - 2,
      Math.round(22 * shadowScale),
      4
    );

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

    const stridePhase = state.strideDistance * 2.55;
    const pose = { animTime: state.time };
    if (state.phase === PHASE.READY) {
      pose.crouch = Math.sin(state.time * 5) > 0 ? 1 : 0;
      pose.bodyLean = 2;
      pose.legFront = 4;
      pose.legBack = -4;
      pose.armFront = -3;
      pose.armBack = 4;
    } else if (state.phase === PHASE.RUNUP) {
      const amp = Math.min(1, state.speed / 6.5);
      const s = Math.sin(stridePhase);
      pose.bodyLean = Math.round(3 + (state.speed / MAX_RUN_SPEED) * 5);
      pose.crouch = Math.round(Math.abs(Math.cos(stridePhase)) * 3 * amp);
      pose.legFront = Math.round(s * 12 * amp);
      pose.legBack = Math.round(-s * 12 * amp);
      pose.armFront = Math.round(-s * 11 * amp);
      pose.armBack = Math.round(s * 11 * amp);
    } else if (state.phase === PHASE.CHARGING || state.phase === PHASE.REBOUND) {
      // Lowered coiled spring posture (stationary at plant point)
      pose.bodyLean = 6;
      pose.crouch = 6;
      pose.legFront = 5;
      pose.legBack = -5;
      pose.armFront = -6;
      pose.armBack = 8;
    } else if (state.phase === PHASE.AIRBORNE) {
      if (state.vy > 1.5) {
        // Ascending takeoff drive
        pose.bodyLean = 4;
        pose.legFront = 11;
        pose.legBack = -11;
        pose.armFront = -12;
        pose.armBack = 10;
      } else if (state.vy > -2.0) {
        // Apex hang pose
        pose.bodyLean = 2;
        pose.legFront = 9;
        pose.legBack = -5;
        pose.armFront = -13;
        pose.armBack = -9;
      } else {
        // Descending landing tuck (legs reaching forward)
        pose.bodyLean = 7;
        pose.crouch = 4;
        pose.legFront = 14;
        pose.legBack = 9;
        pose.armFront = 10;
        pose.armBack = -6;
      }
    } else if (state.phase === PHASE.LANDING) {
      // Knees bent in sand
      pose.bodyLean = 6;
      pose.crouch = 9;
      pose.legFront = 9;
      pose.legBack = -2;
      pose.armFront = 10;
      pose.armBack = -8;
    } else if (state.phase === PHASE.FOUL || (state.phase === PHASE.RESULT && state.resultStatus === 'FOUL')) {
      pose.disappointed = true;
      pose.crouch = 3;
      pose.bodyLean = -2;
      pose.legFront = 3;
      pose.legBack = -3;
    } else if (state.phase === PHASE.RESULT) {
      pose.celebrate = true;
      pose.crouch = Math.sin(state.time * 12) > 0 ? -4 : 0;
      pose.legFront = 4;
      pose.legBack = -4;
    }

    ctx.save();
    ctx.translate(sx, sy);
    charLib.drawAthleteSprite(ctx, selectedChar, pose, 1);
    ctx.restore();
  }

  function drawSlowMoOverlay() {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  }

  function drawAngleAssist() {
    const sx = worldToScreenX(state.x) + 6;
    const sy = worldToScreenY(state.y) - 20;
    const radius = 64;
    const sweet = getStepSweetRange(state.jumpStep);
    const inSweet = state.angle >= sweet.min && state.angle <= sweet.max;
    const stepName = TRIPLE_STEPS[state.jumpStep].name;

    ctx.save();
    // Base arc background
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(sx, sy, radius, -(MAX_ANGLE * Math.PI) / 180, -(MIN_ANGLE * Math.PI) / 180);
    ctx.stroke();

    // Sweet Spot green arc
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(sx, sy, radius, -(sweet.max * Math.PI) / 180, -(sweet.min * Math.PI) / 180);
    ctx.stroke();

    // Needle
    const rad = (state.angle * Math.PI) / 180;
    const nx = sx + Math.cos(rad) * (radius + 8);
    const ny = sy - Math.sin(rad) * (radius + 8);
    ctx.strokeStyle = inSweet ? '#fde047' : '#ffffff';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(nx, ny);
    ctx.stroke();

    // Angle badge
    ctx.fillStyle = '#111111';
    ctx.fillRect(sx - 34, sy - radius - 34, 86, 22);
    ctx.strokeStyle = inSweet ? '#22c55e' : '#facc15';
    ctx.lineWidth = 2;
    ctx.strokeRect(sx - 34, sy - radius - 34, 86, 22);

    ctx.fillStyle = inSweet ? '#4ade80' : '#ffffff';
    ctx.font = 'bold 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${stepName} ${Math.round(state.angle)}°`, sx + 9, sy - radius - 19);
    ctx.restore();
  }

  function drawReboundRing() {
    const sx = worldToScreenX(state.x);
    const sy = GROUND_Y - 12;
    const ratio = Math.max(0, state.reboundTimer / REBOUND_WINDOW_MAX);
    const stepName = TRIPLE_STEPS[state.jumpStep].name;

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Shrinking bar above athlete
    const bw = 96;
    const bx = sx - bw / 2;
    const by = sy - 64;
    ctx.fillStyle = '#111111';
    ctx.fillRect(bx - 2, by - 2, bw + 4, 14);
    ctx.fillStyle = ratio > 0.45 ? '#22c55e' : '#ef4444';
    ctx.fillRect(bx, by, Math.round(bw * ratio), 10);

    ctx.fillStyle = '#111111';
    ctx.fillRect(bx - 8, by - 24, bw + 16, 18);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`TAHAN ${stepName}!`, sx, by - 11);
    ctx.restore();
  }

  function updateFloatingHUD() {
    if (ui.hudSpeedVal) ui.hudSpeedVal.textContent = state.speed.toFixed(1);
    if (ui.hudSpeedBar) {
      const pct = Math.min(100, Math.round((state.speed / MAX_RUN_SPEED) * 100));
      ui.hudSpeedBar.style.width = `${pct}%`;
    }

    if (ui.hudNextL && ui.hudNextR) {
      const nextIsL = state.lastTapSide === null || state.lastTapSide === 'R';
      ui.hudNextL.classList.toggle('is-active', nextIsL && (state.phase === PHASE.READY || state.phase === PHASE.RUNUP));
      ui.hudNextR.classList.toggle('is-active', !nextIsL && (state.phase === PHASE.READY || state.phase === PHASE.RUNUP));
    }

    // Center telemetry
    if (ui.hudCenterLabel && ui.hudCenterVal) {
      if (state.phase === PHASE.READY || state.phase === PHASE.RUNUP) {
        ui.hudCenterLabel.textContent = 'TO BOARD';
        const rem = Math.max(0, FOUL_LINE_X - state.x);
        ui.hudCenterVal.textContent = `${rem.toFixed(1)} m`;
      } else if (state.phase === PHASE.CHARGING) {
        ui.hudCenterLabel.textContent = `${TRIPLE_STEPS[state.jumpStep].name} ANGLE`;
        ui.hudCenterVal.textContent = `${Math.round(state.angle)}°`;
      } else if (state.phase === PHASE.REBOUND) {
        ui.hudCenterLabel.textContent = `REBOUND`;
        ui.hudCenterVal.textContent = TRIPLE_STEPS[state.jumpStep].name;
      } else if (state.phase === PHASE.AIRBORNE) {
        ui.hudCenterLabel.textContent = TRIPLE_STEPS[state.jumpStep].name;
        ui.hudCenterVal.textContent = `${Math.max(0, state.x - FOUL_LINE_X).toFixed(2)} m`;
      } else if (state.phase === PHASE.FOUL) {
        ui.hudCenterLabel.textContent = 'STATUS';
        ui.hudCenterVal.textContent = 'FOUL!';
      } else {
        ui.hudCenterLabel.textContent = 'TOTAL';
        ui.hudCenterVal.textContent = `${(state.lastDistance || 0).toFixed(2)} m`;
      }
    }

    // 3 Phase Pills
    const pills = [ui.pillHop, ui.pillStep, ui.pillJump];
    pills.forEach((pill, idx) => {
      if (!pill) return;
      const stepNum = idx + 1;
      pill.classList.remove('is-active', 'is-done', 'is-sweet', 'is-foul');
      if (state.phase === PHASE.FOUL && state.jumpStep === stepNum) {
        pill.classList.add('is-foul');
      } else if (state.stepDistances[idx] > 0) {
        pill.classList.add(state.stepSweets[idx] ? 'is-sweet' : 'is-done');
      } else if (state.jumpStep === stepNum && state.phase !== PHASE.READY && state.phase !== PHASE.RUNUP) {
        pill.classList.add('is-active');
      }
    });

    // Best & history
    if (ui.hudBestVal) {
      ui.hudBestVal.textContent = state.bestDistance > 0 ? `${state.bestDistance.toFixed(2)} m` : '--.-- m';
    }
    if (ui.hudHistory) {
      if (state.history.length === 0) {
        ui.hudHistory.textContent = 'READY';
      } else {
        ui.hudHistory.textContent = state.history
          .slice(0, 3)
          .map((h) => (h.foul ? 'FOUL' : `${h.dist.toFixed(1)}m`))
          .join(' · ');
      }
    }

    // Jump button dynamic label
    if (ui.btnJumpTitle) {
      if (state.phase === PHASE.REBOUND || (state.phase === PHASE.CHARGING && state.jumpStep > 1)) {
        ui.btnJumpTitle.textContent = `TAHAN & LEPAS: ${TRIPLE_STEPS[state.jumpStep].name}`;
      } else {
        ui.btnJumpTitle.textContent = 'TAHAN & LEPAS (HOP · STEP · JUMP)';
      }
    }
  }

  function drawPhasePrompts() {
    if (state.phase === PHASE.READY) {
      const bx = CANVAS_W / 2 - 175;
      const by = 22;
      ctx.fillStyle = '#fffdf7';
      ctx.fillRect(bx, by, 350, 56);
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 3;
      ctx.strokeRect(bx, by, 350, 56);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#111111';
      ctx.font = 'bold 14px "Space Grotesk", sans-serif';
      ctx.fillText('TAP [RUN L] & [RUN R] UNTUK LARI!', CANVAS_W / 2, by + 25);

      ctx.fillStyle = '#475569';
      ctx.font = 'bold 11px "JetBrains Mono", monospace';
      ctx.fillText('3 TOLAKAN: HOP → STEP → JUMP', CANVAS_W / 2, by + 44);
    }
  }

  // ==========================================================================
  // 10. MAIN 60 FPS LOOP & INITIALIZATION
  // ==========================================================================
  let lastFrameTime = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;
    update(dt);
    render();
    requestAnimationFrame(frame);
  }

  updateActiveCharBadge();
  resetJump();
  openCharModal();
  requestAnimationFrame(frame);
})();
