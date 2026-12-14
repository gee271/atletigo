(() => {
  'use strict';

  // ==========================================================================
  // 1. CONSTANTS & CONFIGURATION
  // ==========================================================================
  const CANVAS_W = 480;
  const CANVAS_H = 500;
  const GROUND_Y = 406; // Pixel Y where athlete's feet touch the 16-bit track
  const PPM = 38;       // Pixels per meter (optimized for 9:16 portrait view)

  // World positions (in meters)
  const START_X = 2.0;
  const BOARD_WIDTH = 0.65;
  const FOUL_LINE_X = 32.0; // Exact take-off line (0.00 m mark)
  const BOARD_START_X = FOUL_LINE_X - BOARD_WIDTH;
  const PIT_START_X = FOUL_LINE_X;
  const PIT_END_X = FOUL_LINE_X + 12.5;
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
  const MAX_ANGLE = 75;
  const SWEET_MIN = 35;
  const SWEET_MAX = 45;
  const CHARGING_TIME_SCALE = 0.28; // Slow-motion factor for world & athlete during aim
  const ANGLE_SWEEP_SPEED = 42;     // Slow-mo degrees per second (~1.8s full sweep 0°-75°)

  // Jump projectile physics
  const GRAVITY = 12.2;             // m/s^2 tuned for ~4m-9.5m realistic arc
  const SWEET_SPOT_BONUS = 1.045;   // +4.5% take-off impulse in sweet spot
  const MIN_JUMP_RUN_SPEED = 0.6;   // must be running before charging jump

  // Storage keys
  const STORAGE_KEY_BEST = 'retro_long_jump_85_best_v1';
  const STORAGE_KEY_CHAR = 'retro_long_jump_85_char_v1';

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
  const STORAGE_KEY_MUTE = 'retro_long_jump_85_muted_v1';

  const audio = window.LongJumpSFX
    ? new window.LongJumpSFX()
    : {
        unlock() {},
        isMuted() { return true; },
        setMuted() { return true; },
        toggleMute() { return true; },
        playSprintStep() {},
        playChargeStart() {},
        resetAngleAssist() {},
        playAngleAssist() {},
        playTakeoff() {},
        playSandLanding() {},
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

    // Floating Glassmorphism HUD
    hudSpeedVal: document.getElementById('hud-speed-val'),
    hudSpeedBar: document.getElementById('hud-speed-bar'),
    hudNextL: document.getElementById('hud-next-l'),
    hudNextR: document.getElementById('hud-next-r'),
    hudCenterCard: document.getElementById('hud-center-card'),
    hudCenterLabel: document.getElementById('hud-center-label'),
    hudCenterVal: document.getElementById('hud-center-val'),
    hudBestVal: document.getElementById('hud-best-val'),
    hudHistory: document.getElementById('hud-history'),

    // Active Character Badge in HUD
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
      // Ignore storage errors in restricted contexts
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
      // Ignore storage errors in restricted contexts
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
    y: 0,
    vx: 0,
    vy: 0,
    speed: 0,
    strideDistance: 0,
    stepAudioAccum: 0,
    lastRunSide: null,     // 'L' or 'R'
    tapFlashTimer: 0,

    // Angle Assist state
    angle: 0,
    angleDir: 1,           // +1 rising, -1 falling
    takeoffX: 0,
    takeoffSpeed: 0,
    takeoffAngle: 0,
    isSweetSpot: false,

    // Camera (world meters at left edge of canvas)
    cameraX: 0,

    // Trail & particles
    trail: [],
    trailTimer: 0,
    particles: [],

    // Result & Records
    attempts: 0,
    lastDistance: null,
    bestDistance: loadBestDistance(),
    history: [],           // up to 3 most recent results
    resultStatus: '',      // 'FOUL' | 'GOOD JUMP' | 'SWEET SPOT!'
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

      // Render crisp 8-bit preview sprite on mini canvas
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
    const isSweet = d.status === 'SWEET SPOT!';

    ui.resultCardBox.className = `result-card-box${isFoul ? ' is-foul' : isSweet ? ' is-sweet' : ''}`;
    ui.resStatusBadge.textContent = d.status;
    ui.resRecordBadge.classList.toggle('hidden', !d.isNewRecord);
    ui.resDistance.textContent = isFoul ? '0.00 m' : `${d.distance.toFixed(2)} m`;

    if (isFoul) {
      ui.resTelemetry.textContent = `${d.foulReason}  ·  ${d.character.name} [${d.character.abilityName}]`;
    } else {
      ui.resTelemetry.textContent = `${Math.round(d.angle)}°  ·  ${d.speed.toFixed(1)} m/s  ·  ${d.character.name} [${d.character.abilityName}]`;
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

      // 1. Try native Web Share API with PNG file
      if (
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] })
      ) {
        try {
          await navigator.share({
            title: 'Satu Pijakan — Hasil Lompatan',
            text: shareText,
            files: [file],
          });
          showToast('Kartu hasil berhasil dibagikan!', 'success');
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') {
            return; // User cancelled native share sheet
          }
          // Fall back cleanly if native share failed
        }
      }

      // 2. Fallback: Auto-download PNG + Copy summary text to clipboard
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
    // Slight diminishing return near max speed for crisp arcade feel
    const headroom = Math.max(0.22, 1 - (state.speed / MAX_RUN_SPEED) * 0.52);
    state.speed = Math.min(MAX_RUN_SPEED, state.speed + rawBoost * headroom);
    state.lastRunSide = side;
    state.tapFlashTimer = 0.14;

    // Immediate crisp sprint step feedback (throttled inside LongJumpSFX)
    audio.playSprintStep(state.speed / MAX_RUN_SPEED, isAlternating);

    // Small dust puff when accelerating strongly
    if (isAlternating && state.speed > 4.5) {
      spawnDust(state.x - 0.15, 0.05, 2, '#d8b48a');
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

  // Keyboard bindings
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

    // Prevent browser scrolling on game keys
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    if (e.repeat) return; // Critical: never re-trigger on key auto-repeat

    if (code === 'KeyZ' || code === 'KeyA' || code === 'ArrowLeft') {
      handleRunTap('L');
    } else if (code === 'KeyX' || code === 'KeyD' || code === 'ArrowRight') {
      handleRunTap('R');
    } else if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') {
      pressJump('key:' + code);
    } else if (code === 'KeyR') {
      resetJump();
    } else if (code === 'KeyC') {
      openCharModal();
    } else if (code === 'Enter') {
      if (state.phase === PHASE.RESULT) {
        resetJump();
      }
    } else if (code === 'KeyM') {
      toggleMuteUI();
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

  // On-screen Touch & Pointer Controls (Multi-touch mashing + Hold & Release)
  const supportsPointer = 'PointerEvent' in window;

  function preventLongPressMenu(el) {
    if (!el) return;
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  function bindTapButton(btn, side) {
    preventLongPressMenu(btn);
    if (supportsPointer) {
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        btn.blur();
        handleRunTap(side);
      });
    } else {
      btn.addEventListener(
        'touchstart',
        (e) => {
          e.preventDefault();
          btn.blur();
          handleRunTap(side);
        },
        { passive: false }
      );
      btn.addEventListener('mousedown', (e) => {
        e.preventDefault();
        btn.blur();
        handleRunTap(side);
      });
    }
  }

  bindTapButton(ui.btnRunLeft, 'L');
  bindTapButton(ui.btnRunRight, 'R');

  preventLongPressMenu(ui.btnJump);
  if (supportsPointer) {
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
  } else {
    ui.btnJump.addEventListener(
      'touchstart',
      (e) => {
        e.preventDefault();
        ui.btnJump.blur();
        for (let i = 0; i < e.changedTouches.length; i++) {
          pressJump('touch:' + e.changedTouches[i].identifier);
        }
      },
      { passive: false }
    );
    const endJumpTouch = (e) => {
      e.preventDefault();
      for (let i = 0; i < e.changedTouches.length; i++) {
        releaseJump('touch:' + e.changedTouches[i].identifier);
      }
    };
    ui.btnJump.addEventListener('touchend', endJumpTouch, { passive: false });
    ui.btnJump.addEventListener('touchcancel', endJumpTouch, { passive: false });

    ui.btnJump.addEventListener('mousedown', (e) => {
      e.preventDefault();
      ui.btnJump.blur();
      pressJump('mouse:0');
    });
    window.addEventListener('mouseup', () => {
      releaseJump('mouse:0');
    });
  }

  ui.btnRestart.addEventListener('click', () => {
    audio.unlock();
    resetJump();
    ui.btnRestart.blur();
  });

  function syncMuteUI(muted) {
    ui.btnMute.classList.toggle('is-muted', muted);
    ui.btnMute.setAttribute('aria-pressed', String(muted));
    if (ui.iconSoundOn && ui.iconSoundOff) {
      ui.iconSoundOn.classList.toggle('hidden', muted);
      ui.iconSoundOff.classList.toggle('hidden', !muted);
    }
    if (ui.muteLabel) {
      ui.muteLabel.textContent = muted ? 'SFX Off' : 'SFX On';
    }
  }

  function toggleMuteUI() {
    audio.unlock();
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

  // Result Overlay Action Buttons (Download PNG, Share, Retry, Change Character)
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
    resetJump();
    ui.btnResultRetry.blur();
  });

  ui.btnResultChar.addEventListener('click', () => {
    openCharModal();
    ui.btnResultChar.blur();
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

    state.angle = 0;
    state.angleDir = 1;
    state.takeoffX = 0;
    state.takeoffSpeed = 0;
    state.takeoffAngle = 0;
    state.isSweetSpot = false;

    state.cameraX = 0;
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

    // If user is still holding jump key during reset, require fresh press next time
    if (jumpHoldSources.size > 0) {
      jumpLockUntilRelease = true;
    }
    audio.resetAngleAssist();
    updateJumpButtonUI();
  }

  function beginCharging() {
    state.phase = PHASE.CHARGING;
    state.phaseTimer = 0;
    state.angle = 2; // Start near 0 deg sweeping upward in slow motion
    state.angleDir = 1;
    audio.playChargeStart();
    updateJumpButtonUI();
  }

  function executeTakeoff() {
    if (state.x > getEffectiveFoulX()) {
      triggerFoul('STEPPED OVER TAKE-OFF BOARD');
      return;
    }

    const stats = getCharStats();
    state.phase = PHASE.AIRBORNE;
    state.phaseTimer = 0;
    state.takeoffX = state.x;
    state.takeoffSpeed = state.speed;
    state.takeoffAngle = state.angle;
    state.isSweetSpot = state.angle >= stats.sweetMin && state.angle <= stats.sweetMax;

    const rad = (state.takeoffAngle * Math.PI) / 180;
    const launchSpeed =
      state.takeoffSpeed *
      stats.takeoffPowerMult *
      (state.isSweetSpot ? SWEET_SPOT_BONUS : 1.0);

    state.vx = launchSpeed * Math.cos(rad);
    state.vy = launchSpeed * Math.sin(rad);
    state.y = 0.01;
    state.trail = [{ x: state.x, y: 0.15, sweet: state.isSweetSpot }];
    state.trailTimer = 0;

    audio.playTakeoff(state.isSweetSpot);
    spawnDust(state.x, 0.05, state.isSweetSpot ? 12 : 7, state.isSweetSpot ? '#ffd54f' : '#ffffff');
    if (state.isSweetSpot) {
      state.flashTimer = 0.14;
    }
    updateJumpButtonUI();
  }

  function triggerFoul(reason) {
    const foulSpeed = state.takeoffSpeed > 0 ? state.takeoffSpeed : state.speed;
    const foulAngle = state.takeoffSpeed > 0 ? state.takeoffAngle : null;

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
      speed: foulSpeed,
      character: selectedChar,
      bestDistance: state.bestDistance,
      isNewRecord: false,
      boardLabel: '',
      foulReason: reason,
    };

    state.shakeTimer = 0.28;
    audio.playFoul();
    spawnDust(state.x, 0.06, 10, '#ff5252');
    updateJumpButtonUI();
  }

  function finishLanding(landingX) {
    state.x = landingX;
    state.y = 0;
    state.vx = 0;
    state.vy = 0;
    state.landingX = landingX;

    if (landingX < PIT_START_X) {
      // Landed before reaching the sand pit
      spawnDust(landingX, 0.06, 10, '#d8b48a');
      triggerFoul('DID NOT REACH SAND PIT');
      return;
    }

    // Valid jump measured strictly from the take-off line (FOUL_LINE_X)
    const rawDist = Math.max(0, landingX - FOUL_LINE_X);
    const measured = Math.round(rawDist * 100) / 100;

    state.attempts += 1;
    state.lastDistance = measured;
    state.isNewRecord = measured > state.bestDistance && measured > 0;
    if (state.isNewRecord) {
      state.bestDistance = measured;
      saveBestDistance(measured);
    }

    state.resultStatus = state.isSweetSpot ? 'SWEET SPOT!' : 'GOOD JUMP';
    const boardDelta = state.takeoffX - FOUL_LINE_X;
    const boardText =
      boardDelta > 0
        ? `SAFE BOARD +${boardDelta.toFixed(2)}m`
        : Math.abs(boardDelta) < 0.08
          ? 'PERFECT BOARD!'
          : `BOARD ${boardDelta.toFixed(2)}m`;
    state.resultDetail = `${Math.round(state.takeoffAngle)}°  |  ${state.takeoffSpeed.toFixed(1)} m/s  |  ${boardText}`;

    state.lastResultData = {
      distance: measured,
      status: state.resultStatus,
      angle: state.takeoffAngle,
      speed: state.takeoffSpeed,
      character: selectedChar,
      bestDistance: state.bestDistance,
      isNewRecord: state.isNewRecord,
      boardLabel: boardText,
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
    state.shakeTimer = 0.16;
    state.cheerTimer = 2.6;

    // Sand splash particles!
    spawnSandSplash(landingX);
    audio.playSandLanding();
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

  function spawnSandSplash(wx) {
    const colors = ['#f6d57a', '#e3b953', '#fff0b3', '#c89b3c'];
    for (let i = 0; i < 26; i++) {
      const spread = (Math.random() - 0.35) * 5.2;
      state.particles.push({
        x: wx + (Math.random() - 0.5) * 0.3,
        y: 0.05 + Math.random() * 0.1,
        vx: spread,
        vy: 1.8 + Math.random() * 4.5,
        life: 0.45 + Math.random() * 0.4,
        maxLife: 0.85,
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
      p.vy -= GRAVITY * 0.75 * dt;
      if (p.y < 0) {
        p.y = 0;
        p.vx *= 0.5;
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

    updateParticles(worldDt);

    switch (state.phase) {
      case PHASE.READY:
        break;

      case PHASE.RUNUP: {
        // Apply natural speed decay (Pace ability slows down speed decay)
        const stats = getCharStats();
        const drag = (RUN_DRAG_BASE + state.speed * RUN_DRAG_FACTOR) * stats.dragMult;
        state.speed = Math.max(0, state.speed - drag * dt);

        // Advance athlete along runway
        const dx = state.speed * dt;
        state.x += dx;
        state.strideDistance += dx;
        state.stepAudioAccum += dx;

        // Footstep sound synced to stride distance
        const strideLen = 1.45;
        if (state.speed > 0.8 && state.stepAudioAccum >= strideLen) {
          state.stepAudioAccum -= strideLen;
          audio.playSprintStep(state.speed / MAX_RUN_SPEED, true);
        }

        // Check foul line (Safe Board ability gives small tolerance past line)
        if (state.x > getEffectiveFoulX()) {
          triggerFoul('STEPPED OVER TAKE-OFF BOARD');
        }
        break;
      }

      case PHASE.CHARGING: {
        // Slow-motion approach toward take-off board so player can aim the angle
        const stats = getCharStats();
        state.speed = Math.max(0.4, state.speed - CHARGE_DRAG * stats.dragMult * worldDt);
        const dx = state.speed * worldDt;
        state.x += dx;
        state.strideDistance += dx * 0.85;

        // Smooth slow-motion oscillation on the Angle Assist arc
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

        // Stepped over board while still holding jump -> FOUL!
        if (state.x > getEffectiveFoulX()) {
          triggerFoul('HELD TOO LONG — OVER BOARD');
        }
        break;
      }

      case PHASE.AIRBORNE: {
        const stats = getCharStats();
        const prevX = state.x;
        const prevY = state.y;

        state.x += state.vx * dt;
        state.y += state.vy * dt;
        // Glide ability slightly reduces airborne gravity
        state.vy -= GRAVITY * stats.gravityMult * dt;

        // Record trajectory dots
        state.trailTimer += dt;
        if (state.trailTimer >= 0.028) {
          state.trailTimer = 0;
          state.trail.push({
            x: state.x,
            y: Math.max(0.05, state.y),
            sweet: state.isSweetSpot,
          });
        }

        // Exact ground impact interpolation
        if (state.y <= 0 && state.vy < 0) {
          const denom = prevY - state.y;
          const frac = denom > 0.0001 ? prevY / denom : 1;
          const hitX = prevX + (state.x - prevX) * frac;
          state.trail.push({ x: hitX, y: 0.04, sweet: state.isSweetSpot });
          finishLanding(hitX);
        }
        break;
      }

      case PHASE.LANDING: {
        // Short settle moment before showing result fanfare
        if (state.phaseTimer >= 0.42) {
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
        // Decelerate to a stop after fouling
        state.speed = Math.max(0, state.speed - 14 * dt);
        state.x = Math.min(PIT_END_X - 1, state.x + state.speed * dt);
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

    // Smooth portrait camera tracking
    const maxCamX = WORLD_END_X - CANVAS_W / PPM;
    let targetCamX = state.x - 3.1; // Keep athlete on left-quarter so ~9.5m runway ahead is clearly visible
    if (state.phase === PHASE.AIRBORNE || state.phase === PHASE.LANDING || state.phase === PHASE.RESULT) {
      targetCamX = state.x - 5.4;
    }
    targetCamX = Math.max(0, Math.min(maxCamX, targetCamX));
    const camLerp = 1 - Math.exp(-10 * dt);
    state.cameraX += (targetCamX - state.cameraX) * camLerp;
  }

  // ==========================================================================
  // 8. RETRO PIXEL-ART RENDERER
  // ==========================================================================
  function worldToScreenX(wx) {
    return Math.round((wx - state.cameraX) * PPM);
  }

  function worldToScreenY(wy) {
    return Math.round(GROUND_Y - wy * PPM);
  }

  function render() {
    ctx.save();

    // Subtle screen shake on landing/foul
    if (state.shakeTimer > 0) {
      const mag = state.shakeTimer * 18;
      const sx = Math.round((Math.random() - 0.5) * mag);
      const sy = Math.round((Math.random() - 0.5) * mag);
      ctx.translate(sx, sy);
    }

    drawSkyAndClouds();
    drawStadiumAndCrowd();
    drawTrackAndSandPit();
    drawDistanceFlags();
    if (state.phase === PHASE.AIRBORNE || state.phase === PHASE.LANDING) {
      drawTrajectoryTrail();
    }
    drawParticles();
    drawAthlete();

    if (state.phase === PHASE.CHARGING) {
      drawSlowMoOverlay();
      drawAngleAssist();
    }

    // Sweet spot flash overlay
    if (state.flashTimer > 0) {
      ctx.fillStyle = `rgba(255, 240, 130, ${state.flashTimer * 1.4})`;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }

    ctx.restore();

    // Sync modern floating glassmorphism HUD & draw in-stage start prompt
    updateFloatingHUD();
    drawPhasePrompts();
  }

  function drawSkyAndClouds() {
    ctx.imageSmoothingEnabled = false;
    gfx16.drawSkyAndClouds(ctx, state.cameraX, state.time);
  }

  function drawStadiumAndCrowd() {
    const isCheering = state.cheerTimer > 0;
    gfx16.drawStadium(ctx, state.cameraX, state.time, isCheering);
  }

  function drawTrackAndSandPit() {
    const trackTop = gfx16.trackTop;

    // 1. 16-bit Textured Upper Grass (between ornate banner and runway)
    gfx16.drawTexturedGrassStrip(ctx, state.cameraX, gfx16.topGrassY, gfx16.topGrassH, true);

    // 2. 16-bit Textured Terracotta Runway + Crisp White Lane Lines
    gfx16.drawTexturedTrack(ctx, state.cameraX);

    // 3. 16-bit Textured Lower Grass (framing the bottom below the track)
    gfx16.drawTexturedGrassStrip(
      ctx,
      state.cameraX,
      gfx16.botGrassY,
      CANVAS_H - gfx16.botGrassY,
      true
    );

    // 4. Runway Distance Lines & Pixel Labels (30M, 25M, 20M, 15M, 10M, 5M)
    ctx.font = 'bold 12px "Courier New", monospace';
    ctx.textAlign = 'center';
    for (let distToBoard = 5; distToBoard <= 30; distToBoard += 5) {
      const mx = FOUL_LINE_X - distToBoard;
      const sx = worldToScreenX(mx);
      if (sx < -30 || sx > CANVAS_W + 30) continue;

      ctx.fillStyle = 'rgba(255, 250, 240, 0.72)';
      ctx.fillRect(sx, trackTop + 9, 2, 49);

      // Crisp 16-bit pixel label with drop shadow on lower terracotta apron
      ctx.fillStyle = '#3b1209';
      ctx.fillText(`${distToBoard}M`, sx + 1, trackTop + 81);
      ctx.fillStyle = '#fff5dc';
      ctx.fillText(`${distToBoard}M`, sx, trackTop + 80);
    }

    // 5. Start Line + Carved 16-Bit "START" Sign (placed cleanly to the left of start line so athlete never blocks it)
    const startSX = worldToScreenX(START_X);
    if (startSX > -40 && startSX < CANVAS_W + 60) {
      ctx.fillStyle = '#f8f5ec';
      ctx.fillRect(startSX - 2, trackTop + 9, 4, 49);
      gfx16.drawStartSign(ctx, startSX - 38, trackTop);
    }

    // 6. Take-off Board (16-bit shaded white board + red foul plasticine line)
    const boardSX = worldToScreenX(BOARD_START_X);
    const foulSX = worldToScreenX(FOUL_LINE_X);
    const boardW = Math.max(8, foulSX - boardSX);

    // White take-off board with subtle shading
    ctx.fillStyle = '#3b150c';
    ctx.fillRect(boardSX - 1, trackTop + 8, boardW + 2, 51);
    ctx.fillStyle = '#f7f5ee';
    ctx.fillRect(boardSX, trackTop + 9, boardW, 49);
    ctx.fillStyle = '#cbd5dc';
    ctx.fillRect(boardSX, trackTop + 53, boardW, 5);

    // Red foul plasticine strip on right edge of take-off board
    ctx.fillStyle = '#e02424';
    ctx.fillRect(foulSX - 4, trackTop + 9, 5, 49);
    ctx.fillStyle = '#ff6b6b';
    ctx.fillRect(foulSX - 4, trackTop + 9, 2, 49);

    // Safe Board ability visual tolerance strip (if active character has foulTolerance)
    const foulTol = getCharStats().foulTolerance || 0;
    if (foulTol > 0) {
      const tolEndSX = worldToScreenX(FOUL_LINE_X + foulTol);
      const tolW = Math.max(4, tolEndSX - foulSX);
      ctx.fillStyle = 'rgba(251, 146, 60, 0.42)';
      ctx.fillRect(foulSX + 1, trackTop + 9, tolW, 49);
      ctx.fillStyle = '#fb923c';
      ctx.fillRect(tolEndSX - 2, trackTop + 9, 2, 49);
    }

    // Foul warning lamp post right above the board on upper grass
    drawBoardLamp(foulSX, trackTop - 2);

    // 7. 16-bit Textured Golden Sand Pit + Meter Ruler (1M .. 12M)
    const pitSX = worldToScreenX(PIT_START_X);
    const pitEndSX = worldToScreenX(PIT_END_X);

    if (pitEndSX > 0 && pitSX < CANVAS_W) {
      gfx16.drawTexturedSandPit(ctx, pitSX, pitEndSX, state.cameraX);

      // Meter ruler along the lower apron of the sand pit (1M .. 12M)
      ctx.font = 'bold 12px "Courier New", monospace';
      ctx.textAlign = 'center';
      for (let m = 1; m <= 12; m++) {
        const msx = worldToScreenX(FOUL_LINE_X + m);
        if (msx < -20 || msx > CANVAS_W + 20) continue;

        ctx.fillStyle = '#fff9c4';
        ctx.fillRect(msx, trackTop + 61, 2, 7);

        ctx.fillStyle = '#3b1209';
        ctx.fillText(`${m}M`, msx + 1, trackTop + 81);
        ctx.fillStyle = m % 2 === 0 ? '#fde047' : '#fff5dc';
        ctx.fillText(`${m}M`, msx, trackTop + 80);

        // Half-meter tick
        const halfSX = worldToScreenX(FOUL_LINE_X + m - 0.5);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.fillRect(halfSX, trackTop + 61, 1, 4);
      }
    }
  }

  function drawBoardLamp(foulSX, baseY) {
    if (foulSX < -30 || foulSX > CANVAS_W + 30) return;

    // Post
    ctx.fillStyle = '#cfd8dc';
    ctx.fillRect(foulSX - 2, baseY - 26, 4, 26);

    // Lamp box
    ctx.fillStyle = '#1a1e2e';
    ctx.fillRect(foulSX - 8, baseY - 38, 16, 14);
    ctx.strokeStyle = '#90a4ae';
    ctx.lineWidth = 1;
    ctx.strokeRect(foulSX - 8, baseY - 38, 16, 14);

    // Lamp color by state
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

  function drawDistanceFlags() {
    const baseY = GROUND_Y - 12;

    // Best Record Flag (gold/cyan)
    if (state.bestDistance > 0) {
      const bestSX = worldToScreenX(FOUL_LINE_X + state.bestDistance);
      if (bestSX > -40 && bestSX < CANVAS_W + 40) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(bestSX, baseY - 34, 2, 34);
        ctx.fillStyle = '#ffd54f';
        ctx.fillRect(bestSX + 2, baseY - 34, 26, 13);
        ctx.fillStyle = '#000';
        ctx.font = 'bold 9px "Courier New", monospace';
        ctx.textAlign = 'left';
        ctx.fillText('BEST', bestSX + 4, baseY - 24);
      }
    }

    // Current Jump Landing Flag (red)
    if (state.landingX !== null && state.landingX >= PIT_START_X) {
      const landSX = worldToScreenX(state.landingX);
      if (landSX > -40 && landSX < CANVAS_W + 40) {
        // Sand impact crater mark
        ctx.fillStyle = '#b48a34';
        ctx.fillRect(landSX - 10, GROUND_Y - 2, 20, 6);
        ctx.fillStyle = '#997124';
        ctx.fillRect(landSX - 6, GROUND_Y, 12, 3);

        // Pin flag
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(landSX, baseY - 24, 2, 24);
        ctx.fillStyle = '#e53935';
        ctx.fillRect(landSX + 2, baseY - 24, 18, 10);
      }
    }
  }

  function drawTrajectoryTrail() {
    if (state.trail.length === 0) return;

    for (let i = 0; i < state.trail.length; i++) {
      const pt = state.trail[i];
      const sx = worldToScreenX(pt.x);
      const sy = worldToScreenY(pt.y) - 18; // center of body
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

  // Procedural Retro NES Athlete Sprite
  function drawAthlete() {
    const sx = worldToScreenX(state.x);
    const sy = worldToScreenY(state.y);

    // Ground shadow
    const shadowScale = Math.max(0.35, 1 - state.y * 0.22);
    const shadowW = Math.round(24 * shadowScale);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.fillRect(sx - Math.round(shadowW / 2), GROUND_Y - 2, shadowW, 5);

    // Speed lines behind athlete when sprinting fast
    if (state.phase === PHASE.RUNUP && state.speed > 7.5) {
      const intensity = (state.speed - 7.5) / (MAX_RUN_SPEED - 7.5);
      ctx.fillStyle = `rgba(255, 255, 255, ${0.35 + intensity * 0.45})`;
      for (let i = 0; i < 3; i++) {
        const ly = sy - 34 + i * 11;
        const lx = sx - 22 - ((Math.floor(state.time * 40 + i * 11) % 16));
        ctx.fillRect(lx, ly, 12 + Math.round(intensity * 10), 2);
      }
    }

    ctx.save();
    ctx.translate(sx, sy);

    // Determine pose angles
    let stridePhase = state.strideDistance * 2.55;
    let bodyLean = 0;
    let crouch = 0;
    let legFront = 0;
    let legBack = 0;
    let armFront = 0;
    let armBack = 0;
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
      // Lowered coiled spring posture
      const s = Math.sin(stridePhase);
      bodyLean = 6;
      crouch = 6;
      legFront = Math.round(s * 9);
      legBack = Math.round(-s * 9);
      armFront = -6;
      armBack = 8;
    } else if (state.phase === PHASE.AIRBORNE) {
      if (state.vy > 1.5) {
        // Ascending takeoff drive
        bodyLean = 4;
        legFront = 11;
        legBack = -11;
        armFront = -12;
        armBack = 10;
      } else if (state.vy > -2.0) {
        // Apex hang pose
        bodyLean = 2;
        legFront = 9;
        legBack = -5;
        armFront = -13;
        armBack = -9;
      } else {
        // Descending landing tuck (legs reaching forward)
        bodyLean = 7;
        crouch = 4;
        legFront = 14;
        legBack = 9;
        armFront = 10;
        armBack = -6;
      }
    } else if (state.phase === PHASE.LANDING) {
      // Knees bent in sand
      bodyLean = 6;
      crouch = 9;
      legFront = 9;
      legBack = -2;
      armFront = 10;
      armBack = -8;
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
      },
      1
    );

    ctx.restore();
  }

  // ==========================================================================
  // 9. ANGLE ASSIST PROTRACTOR (HOLD & RELEASE + SLOW MOTION)
  // ==========================================================================
  function drawSlowMoOverlay() {
    ctx.save();
    // Subtle retro focus vignette so slow-motion feels dramatic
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
    const oy = GROUND_Y - 16;
    const radius = 88;
    const stats = getCharStats();
    const sweetMin = stats.sweetMin;
    const sweetMax = stats.sweetMax;
    const inSweet = state.angle >= sweetMin && state.angle <= sweetMax;

    ctx.save();

    // Semi-transparent sector backdrop (0° to 75°)
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.arc(ox, oy, radius, (-MAX_ANGLE * Math.PI) / 180, 0, false);
    ctx.closePath();
    ctx.fillStyle = 'rgba(10, 14, 24, 0.62)';
    ctx.fill();

    // Sweet Spot Sector (dynamic per character, e.g. 35°-45° or 30°-50° for Precision)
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

    // Outer arc ring (0° to 75°)
    ctx.beginPath();
    ctx.arc(ox, oy, radius, (-MAX_ANGLE * Math.PI) / 180, 0, false);
    ctx.strokeStyle = '#cfd8dc';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Bright Sweet Spot outer arc highlight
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

    // Sweet spot label near center of sweet zone
    const midRad = (-((sweetMin + sweetMax) / 2) * Math.PI) / 180;
    ctx.font = 'bold 11px "Courier New", monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#00e676';
    ctx.fillText(
      `SWEET ${sweetMin}°-${sweetMax}°`,
      Math.round(ox + Math.cos(midRad) * (radius + 10)),
      Math.round(oy + Math.sin(midRad) * (radius + 10))
    );

    // Moving angle pointer line + short dotted launch preview
    const curRad = (-state.angle * Math.PI) / 180;
    const tipX = ox + Math.cos(curRad) * (radius + 8);
    const tipY = oy + Math.sin(curRad) * (radius + 8);

    // Subtle dotted aim guide extending beyond the arc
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

    // Pointer tip dot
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
  // 10. MODERN FLOATING GLASSMORPHISM HUD & STAGE OVERLAYS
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
    // 1. Speed metric & smooth gradient progress bar
    const speedRatio = Math.min(1, state.speed / MAX_RUN_SPEED);
    const speedText = state.speed.toFixed(1);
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

    // 2. Center telemetry card (compact labels for 9:16 portrait HUD)
    const distToBoard = FOUL_LINE_X - state.x;
    let centerLabel = 'TO BOARD';
    let centerVal = `${Math.max(0, distToBoard).toFixed(1)} m`;
    let centerTone = '';

    if (state.phase === PHASE.READY || state.phase === PHASE.RUNUP) {
      centerLabel = 'TO BOARD';
      centerVal = `${Math.max(0, distToBoard).toFixed(1)} m`;
      if (distToBoard < 5.0 && distToBoard > 0) {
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
      const liveDist = Math.max(0, state.x - FOUL_LINE_X);
      centerLabel = `AIR · ${Math.round(state.takeoffAngle)}°`;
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
            .map((h) => (h.foul ? 'FOUL' : `${h.dist.toFixed(2)}m`))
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

    // Start prompt disappears immediately once player presses a run button/key
    const w = 424;
    const h = 62;
    const bx = Math.round((CANVAS_W - w) / 2);
    const by = 46;

    // Solid Neo-Brutalist hard shadow
    drawRoundedRect(bx + 5, by + 5, w, h, 10);
    ctx.fillStyle = '#111111';
    ctx.fill();

    // Solid cream card + crisp black border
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
      `Tahan LOMPAT sebelum papan • Bidik ${stats.sweetMin}°–${stats.sweetMax}°`,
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
    // Clamp dt to max 50ms so tab switching never breaks physics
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
  resetJump();
  openCharModal();
  requestAnimationFrame(frame);
})();
