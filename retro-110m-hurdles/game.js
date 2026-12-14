(() => {
  'use strict';

  // ==========================================================================
  // 1. CONSTANTS & CONFIGURATION (9:16 PORTRAIT 480x500)
  // ==========================================================================
  const CANVAS_W = 480;
  const CANVAS_H = 500;
  const GROUND_Y = 412;
  const PPM = 36; // Pixels per meter (~9.6m visible ahead of runner)

  // World positions (in meters)
  const START_X = 2.0;
  const RACE_DISTANCE = 110.0;
  const FINISH_X = START_X + RACE_DISTANCE; // 112.0 m
  const WORLD_END_X = 130.0;

  // Official 110m Hurdles spacing (10 hurdles)
  const FIRST_HURDLE_DIST = 13.72;
  const HURDLE_SPACING = 9.14;
  const HURDLE_COUNT = 10;
  const HURDLE_HEIGHT = 0.92;
  const HURDLE_CLEAR_Y = 0.72;

  // Sprint mashing & jump physics
  const BASE_MAX_SPEED = 10.6; // m/s
  const ALT_TAP_BOOST = 1.55;  // m/s boost on alternating L/R tap
  const SAME_TAP_BOOST = 0.30; // m/s small boost on repeated same-side tap
  const RUN_DRAG_BASE = 1.9;   // m/s^2 baseline deceleration
  const RUN_DRAG_FACTOR = 0.36;
  const AIR_DRAG = 0.45;       // m/s^2 mild air drag while jumping

  const JUMP_VY = 9.0;         // m/s upward impulse (~1.08m apex, 0.48s airtime)
  const GRAVITY = 37.5;        // m/s^2
  const MIN_JUMP_SPEED = 4.8;  // m/s minimum forward speed when jumping
  const JUMP_BUFFER_MAX = 0.12;

  // Start cadence timings
  const MARKS_DURATION = 0.85;
  const MARKS_GRACE = 0.35;
  const FALSE_START_DURATION = 1.15;
  const COASTING_DURATION = 1.05;

  // Storage keys
  const STORAGE_KEY_BEST = 'hurdles_go_110m_best_v1';
  const STORAGE_KEY_MUTE = 'hurdles_go_110m_mute_v1';
  const STORAGE_KEY_CHAR = 'hurdles_go_110m_char_v1';

  const PHASE = {
    READY: 'READY',
    COUNTDOWN_MARKS: 'COUNTDOWN_MARKS',
    COUNTDOWN_SET: 'COUNTDOWN_SET',
    FALSE_START: 'FALSE_START',
    SPRINTING: 'SPRINTING',
    COASTING: 'COASTING',
    RESULT: 'RESULT',
  };

  // ==========================================================================
  // 2. PERSISTENCE HELPERS
  // ==========================================================================
  function loadBestTime() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_BEST);
      if (!raw) return null;
      const val = parseFloat(raw);
      return Number.isFinite(val) && val > 0 ? val : null;
    } catch {
      return null;
    }
  }

  function saveBestTime(val) {
    try {
      localStorage.setItem(STORAGE_KEY_BEST, val.toFixed(2));
    } catch {
      // Ignore storage error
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
      // Ignore storage error
    }
  }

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
      // Ignore storage error
    }
  }

  // ==========================================================================
  // 3. CANVAS, AUDIO & DOM SETUP
  // ==========================================================================
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const charLib = window.HurdlesCharacters;
  const audio = new window.HurdlesSFX();
  const cardGen = window.HurdlesResultCard;
  const pixel16 = new window.Pixel16Renderer(CANVAS_W, GROUND_Y, PPM);

  const ui = {
    btnRunLeft: document.getElementById('btn-run-left'),
    btnRunRight: document.getElementById('btn-run-right'),
    btnJump: document.getElementById('btn-jump'),
    btnRestart: document.getElementById('btn-restart'),
    btnMute: document.getElementById('btn-mute'),
    btnHelp: document.getElementById('btn-help'),
    btnCharacters: document.getElementById('btn-characters'),
    iconSoundOn: document.getElementById('icon-sound-on'),
    iconSoundOff: document.getElementById('icon-sound-off'),
    muteLabel: document.getElementById('mute-label'),

    hudSpeedVal: document.getElementById('hud-speed-val'),
    hudSpeedBar: document.getElementById('hud-speed-bar'),
    hudNextL: document.getElementById('hud-next-l'),
    hudNextR: document.getElementById('hud-next-r'),
    hudCenterCard: document.getElementById('hud-center-card'),
    hudCenterLabel: document.getElementById('hud-center-label'),
    hudCenterVal: document.getElementById('hud-center-val'),
    hudDistBar: document.getElementById('hud-dist-bar'),
    hudBestVal: document.getElementById('hud-best-val'),
    hudHistory: document.getElementById('hud-history'),
    hudCharDot: document.getElementById('hud-char-dot'),
    hudCharName: document.getElementById('hud-char-name'),
    hudCharAbility: document.getElementById('hud-char-ability'),

    resultOverlay: document.getElementById('result-overlay'),
    resultCardBox: document.getElementById('result-card-box'),
    resStatusBadge: document.getElementById('res-status-badge'),
    resCleanBadge: document.getElementById('res-clean-badge'),
    resRecordBadge: document.getElementById('res-record-badge'),
    resTime: document.getElementById('res-time'),
    resTelemetry: document.getElementById('res-telemetry'),
    resCharLine: document.getElementById('res-char-line'),
    btnDownloadCard: document.getElementById('btn-download-card'),
    btnShareCard: document.getElementById('btn-share-card'),
    btnResultRetry: document.getElementById('btn-result-retry'),
    btnResultChar: document.getElementById('btn-result-char'),

    charModal: document.getElementById('char-modal'),
    btnCloseChar: document.getElementById('btn-close-char'),
    charGrid: document.getElementById('char-grid'),
    charSelectedSummary: document.getElementById('char-selected-summary'),
    btnStartPlay: document.getElementById('btn-start-play'),

    helpModal: document.getElementById('help-modal'),
    btnCloseHelp: document.getElementById('btn-close-help'),
    btnHelpOk: document.getElementById('btn-help-ok'),

    toastBanner: document.getElementById('toast-banner'),
  };

  let selectedChar = charLib.getById(loadSelectedCharId());
  let pendingCharId = selectedChar.id;
  let hasSelectedOnce = false;
  let isCharModalOpen = true;
  let isHelpOpen = false;
  let toastTimer = null;

  function getCharStats() {
    return selectedChar.stats;
  }

  function showToast(message, tone = 'info') {
    if (!ui.toastBanner) return;
    ui.toastBanner.textContent = message;
    ui.toastBanner.className = `toast-banner${tone === 'success' ? ' is-success' : tone === 'warn' ? ' is-warn' : ''}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      ui.toastBanner.classList.add('hidden');
    }, 2800);
  }

  // ==========================================================================
  // 4. GAME STATE
  // ==========================================================================
  const state = {
    phase: PHASE.READY,
    phaseTimer: 0,
    setDuration: 1.25,
    time: 0,

    // Runner horizontal & vertical kinematics
    x: START_X,
    y: 0,
    vy: 0,
    isAirborne: false,
    jumpBufferTimer: 0,
    lastJumpX: null,
    pendingLandingBoost: 0,

    speed: 0,
    topSpeed: 0,
    strideDistance: 0,
    stepAudioAccum: 0,
    lastRunSide: null,
    tapFlashTimer: 0,

    // Fall & Hurdle tracking
    fallTimer: 0,
    fallDuration: 0.60,
    hurdles: [],
    hurdlesCleared: 0,
    perfectClears: 0,
    hurdlesHit: 0,
    cleanStreak: 0,
    maxCleanStreak: 0,

    // Race timing & telemetry
    raceTime: 0,
    reactionTime: null,
    hasReacted: false,
    finishTime: null,
    falseStartCount: 0,

    // Visual callouts & FX
    calloutText: '',
    calloutColor: '#fde047',
    calloutTimer: 0,
    tapeBroken: false,
    tapeBreakTimer: 0,
    gunSmokeTimer: 0,
    shakeTimer: 0,
    flashTimer: 0,
    cheerTimer: 0,
    particles: [],

    // Camera
    cameraX: 0,

    // Records & history
    bestTime: loadBestTime(),
    history: [],
    isNewRecord: false,
    lastResultData: null,
  };

  const hudCache = {
    speedText: '',
    speedPct: -1,
    isMaxSpeed: null,
    nextSide: '',
    jumpZoneReady: null,
    centerLabel: '',
    centerVal: '',
    centerTone: '',
    distPct: -1,
    bestText: '',
    histText: '',
  };

  // ==========================================================================
  // 5. CHARACTER SELECT & RESULT CARD UI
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
      charLib.drawCharacterPortrait(previewCanvas, ch);

      card.addEventListener('click', () => {
        audio.unlock();
        pendingCharId = ch.id;
        updateCharCardSelectionUI();
        audio.playStep(0.55, 'L');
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
    resetRace();
    showToast(`Atlet aktif: ${selectedChar.name} • ${selectedChar.abilityName} (${selectedChar.abilityTag})`, 'info');
  }

  function showResultOverlay() {
    if (!ui.resultOverlay || !state.lastResultData) return;
    const d = state.lastResultData;

    let tierClass = '';
    if (d.tier === 'WORLD RECORD!') tierClass = ' is-wr';
    else if (d.tier === 'GOLD MEDAL') tierClass = ' is-gold';
    else if (d.tier === 'SILVER MEDAL') tierClass = ' is-silver';
    else if (d.tier === 'BRONZE MEDAL') tierClass = ' is-bronze';

    ui.resultCardBox.className = `result-card-box${tierClass}`;
    ui.resStatusBadge.textContent = d.tier;
    ui.resCleanBadge.classList.toggle('hidden', d.hurdlesCleared !== HURDLE_COUNT);
    ui.resRecordBadge.classList.toggle('hidden', !d.isNewRecord);
    ui.resTime.textContent = `${d.time.toFixed(2)} s`;

    const reactStr = d.reactionTime !== null ? `${d.reactionTime.toFixed(2)}s` : '--';
    ui.resTelemetry.textContent = `Clean ${d.hurdlesCleared}/10 (${d.perfectClears} Perf) · Top ${d.topSpeed.toFixed(1)} m/s · React ${reactStr}`;
    ui.resCharLine.textContent = `${d.character.name} [${d.character.abilityName}]`;

    ui.resultOverlay.classList.remove('hidden');
  }

  function hideResultOverlay() {
    if (ui.resultOverlay) {
      ui.resultOverlay.classList.add('hidden');
    }
  }

  async function handleDownloadCard() {
    if (!state.lastResultData || !cardGen) return;
    try {
      const filename = await cardGen.downloadCard(state.lastResultData);
      showToast(`Kartu PNG disimpan (${filename})`, 'success');
    } catch {
      showToast('Gagal membuat gambar kartu hasil.', 'warn');
    }
  }

  async function handleShareCard() {
    if (!state.lastResultData || !cardGen) return;
    try {
      const res = await cardGen.shareCard(state.lastResultData);
      if (res.mode === 'shared') {
        showToast('Kartu hasil berhasil dibagikan!', 'success');
      } else if (res.mode === 'downloaded+copied') {
        showToast('Kartu PNG diunduh & ringkasan disalin ke clipboard!', 'success');
      } else if (res.mode === 'downloaded') {
        showToast('Kartu PNG diunduh!', 'warn');
      }
    } catch {
      showToast('Gagal menyiapkan kartu untuk dibagikan.', 'warn');
    }
  }

  // ==========================================================================
  // 6. RACE FLOW, HURDLE PHYSICS & MEDAL TIERS
  // ==========================================================================
  function createHurdles() {
    const list = [];
    for (let i = 0; i < HURDLE_COUNT; i++) {
      list.push({
        index: i + 1,
        x: START_X + FIRST_HURDLE_DIST + i * HURDLE_SPACING,
        status: 'standing', // 'standing' | 'cleared' | 'perfect' | 'knocked'
        angle: 0,
        angleVel: 0,
        offsetX: 0,
        offsetY: 0,
        vx: 0,
        vy: 0,
        flashTimer: 0,
      });
    }
    return list;
  }

  function getMaxSpeedForDistance(distMeters) {
    const stats = getCharStats();
    let maxS = BASE_MAX_SPEED;
    if (distMeters >= 95 && stats.finalMaxBonus) {
      maxS += stats.finalMaxBonus;
    }
    if (stats.cleanFlowBonus > 0 && state.cleanStreak >= 3) {
      maxS += 0.35;
    }
    return maxS;
  }

  function evaluateMedalTier(timeSec) {
    if (timeSec < 12.80) return 'WORLD RECORD!';
    if (timeSec < 13.60) return 'GOLD MEDAL';
    if (timeSec < 14.60) return 'SILVER MEDAL';
    if (timeSec < 15.80) return 'BRONZE MEDAL';
    return 'FINISHED';
  }

  function spawnParticles(wx, wy, count, color, vxBase = -1.5, vyBase = 2.5) {
    for (let i = 0; i < count; i++) {
      state.particles.push({
        x: wx + (Math.random() - 0.5) * 0.25,
        y: wy + Math.random() * 0.14,
        vx: vxBase + (Math.random() - 0.5) * 3.0,
        vy: vyBase * (0.4 + Math.random() * 0.9),
        life: 0.28 + Math.random() * 0.35,
        maxLife: 0.63,
        size: 3 + Math.floor(Math.random() * 3),
        color,
      });
    }
  }

  function spawnConfetti(wx) {
    const cols = ['#fde047', '#ef4444', '#4ade80', '#38bdf8', '#ffffff'];
    for (let i = 0; i < 24; i++) {
      state.particles.push({
        x: wx + (Math.random() - 0.5) * 1.4,
        y: 0.9 + Math.random() * 1.6,
        vx: (Math.random() - 0.3) * 5.2,
        vy: 2.0 + Math.random() * 4.5,
        life: 0.7 + Math.random() * 0.6,
        maxLife: 1.3,
        size: 4 + Math.floor(Math.random() * 3),
        color: cols[i % cols.length],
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
      p.vy -= 9.8 * dt;
      if (p.y < 0) {
        p.y = 0;
        p.vx *= 0.5;
        p.vy = 0;
      }
    }
  }

  function setCallout(text, color = '#fde047', duration = 0.85) {
    state.calloutText = text;
    state.calloutColor = color;
    state.calloutTimer = duration;
  }

  function resetRace() {
    state.phase = PHASE.READY;
    state.phaseTimer = 0;
    state.setDuration = 0.95 + Math.random() * 0.90;

    state.x = START_X;
    state.y = 0;
    state.vy = 0;
    state.isAirborne = false;
    state.jumpBufferTimer = 0;
    state.lastJumpX = null;
    state.pendingLandingBoost = 0;

    state.speed = 0;
    state.topSpeed = 0;
    state.strideDistance = 0;
    state.stepAudioAccum = 0;
    state.lastRunSide = null;
    state.tapFlashTimer = 0;

    state.fallTimer = 0;
    state.fallDuration = getCharStats().fallDuration || 0.60;
    state.hurdles = createHurdles();
    state.hurdlesCleared = 0;
    state.perfectClears = 0;
    state.hurdlesHit = 0;
    state.cleanStreak = 0;
    state.maxCleanStreak = 0;

    state.raceTime = 0;
    state.reactionTime = null;
    state.hasReacted = false;
    state.finishTime = null;

    state.calloutText = '';
    state.calloutTimer = 0;
    state.tapeBroken = false;
    state.tapeBreakTimer = 0;
    state.gunSmokeTimer = 0;
    state.shakeTimer = 0;
    state.flashTimer = 0;
    state.cheerTimer = 0;
    state.particles = [];

    state.cameraX = 0;
    state.isNewRecord = false;
    state.lastResultData = null;

    hideResultOverlay();
  }

  function startCountdown() {
    if (state.phase !== PHASE.READY) return;
    state.phase = PHASE.COUNTDOWN_MARKS;
    state.phaseTimer = 0;
    state.setDuration = 0.95 + Math.random() * 0.90;
    audio.playMarksBeep();
  }

  function triggerFalseStart() {
    state.phase = PHASE.FALSE_START;
    state.phaseTimer = 0;
    state.falseStartCount += 1;
    state.speed = 0;
    state.shakeTimer = 0.28;
    audio.playFalseStart();
    setCallout('FALSE START!', '#ef4444', FALSE_START_DURATION);
    spawnParticles(state.x + 0.3, 0.1, 8, '#ef4444', 1.2, 2.4);
  }

  function fireStartGun() {
    state.phase = PHASE.SPRINTING;
    state.phaseTimer = 0;
    state.raceTime = 0;
    state.hasReacted = false;
    state.reactionTime = null;
    state.gunSmokeTimer = 0.45;
    state.flashTimer = 0.12;
    audio.playStartGun();
    setCallout('GO!', '#4ade80', 0.65);
    spawnParticles(START_X - 0.4, 1.35, 10, '#f8fafc', 0.4, 1.8);
  }

  function executeJump() {
    state.isAirborne = true;
    state.vy = JUMP_VY;
    state.y = Math.max(0.01, state.y);
    state.lastJumpX = state.x;
    state.jumpBufferTimer = 0;
    state.speed = Math.max(state.speed, MIN_JUMP_SPEED);
    state.topSpeed = Math.max(state.topSpeed, state.speed);

    audio.playJump();
    spawnParticles(state.x, 0.04, 6, '#e5dec9', -1.8, 1.9);
  }

  function completeFinish(exactFinishTime) {
    state.finishTime = Math.round(exactFinishTime * 100) / 100;
    state.tapeBroken = true;
    state.tapeBreakTimer = 0;
    state.cheerTimer = 2.0;
    state.flashTimer = 0.16;

    audio.playFinishTape();
    spawnConfetti(FINISH_X);

    const isPB = state.bestTime === null || state.finishTime < state.bestTime;
    state.isNewRecord = isPB;
    if (isPB) {
      state.bestTime = state.finishTime;
      saveBestTime(state.finishTime);
    }

    const tier = evaluateMedalTier(state.finishTime);
    state.history.unshift(state.finishTime);
    if (state.history.length > 4) state.history.pop();

    state.lastResultData = {
      time: state.finishTime,
      tier,
      hurdlesCleared: state.hurdlesCleared,
      perfectClears: state.perfectClears,
      hurdlesHit: state.hurdlesHit,
      maxCleanStreak: state.maxCleanStreak,
      topSpeed: state.topSpeed,
      reactionTime: state.reactionTime,
      bestTime: state.bestTime || state.finishTime,
      isNewRecord: state.isNewRecord,
      character: selectedChar,
    };

    state.phase = PHASE.COASTING;
    state.phaseTimer = 0;
  }

  // ==========================================================================
  // 7. INPUT HANDLING (MASHING + JUMP + START + SHORTCUTS)
  // ==========================================================================
  function flashButton(btn, duration = 85) {
    if (!btn) return;
    btn.classList.add('is-pressed');
    clearTimeout(btn._pressTimer);
    btn._pressTimer = setTimeout(() => {
      btn.classList.remove('is-pressed');
    }, duration);
  }

  function registerFirstReaction() {
    if (state.hasReacted) return;
    const stats = getCharStats();
    state.hasReacted = true;
    state.reactionTime = Math.max(0.01, state.raceTime);
    if (state.reactionTime <= stats.perfectWindow) {
      state.speed += 2.5 + (stats.startBoostBonus || 0);
      audio.playPerfectStart();
      setCallout(`PERFECT START! ${state.reactionTime.toFixed(2)}s`, '#fde047', 1.1);
      spawnParticles(state.x, 0.08, 9, '#fde047', -2.4, 2.2);
    } else if (state.reactionTime <= 0.42) {
      state.speed += 1.3;
      setCallout(`GOOD START ${state.reactionTime.toFixed(2)}s`, '#4ade80', 0.85);
    }
  }

  function handleRunTap(side) {
    if (isCharModalOpen || isHelpOpen) return;
    audio.unlock();
    flashButton(side === 'L' ? ui.btnRunLeft : ui.btnRunRight);

    if (state.phase === PHASE.READY) {
      startCountdown();
      return;
    }

    if (state.phase === PHASE.COUNTDOWN_MARKS) {
      if (state.phaseTimer >= MARKS_GRACE) {
        triggerFalseStart();
      }
      return;
    }

    if (state.phase === PHASE.COUNTDOWN_SET) {
      triggerFalseStart();
      return;
    }

    if (state.phase !== PHASE.SPRINTING) return;

    registerFirstReaction();

    // While tumbled or mid-air, ignore ground run mashing
    if (state.fallTimer > 0 || state.isAirborne) return;

    const stats = getCharStats();
    const dist = Math.max(0, state.x - START_X);
    const isAlternating = state.lastRunSide !== side;

    let abilityMult = 1.0;
    if (dist <= 25 && stats.earlyAccelMult > 1) {
      abilityMult *= stats.earlyAccelMult;
    }
    if (dist >= 95 && stats.finalKickMult > 1) {
      abilityMult *= stats.finalKickMult;
    }
    if (stats.cleanFlowBonus > 0 && state.cleanStreak >= 3) {
      abilityMult *= 1 + stats.cleanFlowBonus;
    }

    const maxSpeed = getMaxSpeedForDistance(dist);
    const rawBoost = (isAlternating ? ALT_TAP_BOOST : SAME_TAP_BOOST) * abilityMult;
    const headroom = Math.max(0.28, 1 - (state.speed / maxSpeed) * 0.60);

    state.speed = Math.min(maxSpeed, state.speed + rawBoost * headroom);
    state.topSpeed = Math.max(state.topSpeed, state.speed);
    state.lastRunSide = side;
    state.tapFlashTimer = 0.13;

    audio.playStep(state.speed / maxSpeed, side);

    if (isAlternating && state.speed > 4.5) {
      spawnParticles(state.x - 0.15, 0.04, 2, '#d8b48a', -2.0, 1.6);
    }
  }

  function handleJumpInput() {
    if (isCharModalOpen || isHelpOpen) return;
    audio.unlock();
    flashButton(ui.btnJump, 110);

    if (state.phase === PHASE.READY) {
      startCountdown();
      return;
    }

    if (state.phase === PHASE.COUNTDOWN_MARKS) {
      if (state.phaseTimer >= MARKS_GRACE) {
        triggerFalseStart();
      }
      return;
    }

    if (state.phase === PHASE.COUNTDOWN_SET) {
      triggerFalseStart();
      return;
    }

    if (state.phase !== PHASE.SPRINTING) return;

    registerFirstReaction();

    if (state.fallTimer > 0) return;

    if (!state.isAirborne) {
      executeJump();
    } else {
      // Buffer slightly early jump presses before touching down
      state.jumpBufferTimer = JUMP_BUFFER_MAX;
    }
  }

  function openHelpModal() {
    isHelpOpen = true;
    ui.helpModal.classList.remove('hidden');
  }

  function closeHelpModal() {
    isHelpOpen = false;
    ui.helpModal.classList.add('hidden');
  }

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
    const muted = audio.toggleMute();
    saveMutePreference(muted);
    syncMuteUI(muted);
  }

  // Keyboard bindings (strictly ignore e.repeat for honest button mashing!)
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

    if (code === 'Space' || code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowRight') {
      e.preventDefault();
    }

    if (e.repeat) return;

    if (code === 'KeyZ' || code === 'KeyA' || code === 'ArrowLeft') {
      handleRunTap('L');
    } else if (code === 'KeyX' || code === 'KeyD' || code === 'ArrowRight') {
      handleRunTap('R');
    } else if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') {
      if (state.phase === PHASE.RESULT) {
        audio.unlock();
        resetRace();
      } else {
        handleJumpInput();
      }
    } else if (code === 'Enter') {
      if (state.phase === PHASE.READY) {
        audio.unlock();
        startCountdown();
      } else if (state.phase === PHASE.RESULT) {
        audio.unlock();
        resetRace();
      }
    } else if (code === 'KeyR') {
      audio.unlock();
      resetRace();
    } else if (code === 'KeyM') {
      toggleMuteUI();
    } else if (code === 'KeyC') {
      openCharModal();
    } else if (e.key === '?') {
      openHelpModal();
    }
  });

  // Multi-touch / pointer controls
  const supportsPointer = 'PointerEvent' in window;

  function preventLongPressMenu(el) {
    if (!el) return;
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  function bindActionButton(btn, handler) {
    preventLongPressMenu(btn);
    if (supportsPointer) {
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        btn.blur();
        handler();
      });
    } else {
      btn.addEventListener(
        'touchstart',
        (e) => {
          e.preventDefault();
          btn.blur();
          handler();
        },
        { passive: false }
      );
      btn.addEventListener('mousedown', (e) => {
        e.preventDefault();
        btn.blur();
        handler();
      });
    }
  }

  bindActionButton(ui.btnRunLeft, () => handleRunTap('L'));
  bindActionButton(ui.btnRunRight, () => handleRunTap('R'));
  bindActionButton(ui.btnJump, () => handleJumpInput());

  ui.btnRestart.addEventListener('click', () => {
    audio.unlock();
    resetRace();
    ui.btnRestart.blur();
  });

  ui.btnMute.addEventListener('click', () => {
    toggleMuteUI();
    ui.btnMute.blur();
  });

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
    if (e.target === ui.helpModal) closeHelpModal();
  });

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
    if (e.target === ui.charModal && hasSelectedOnce) closeCharModal();
  });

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
    resetRace();
    ui.btnResultRetry.blur();
  });

  ui.btnResultChar.addEventListener('click', () => {
    openCharModal();
    ui.btnResultChar.blur();
  });

  // ==========================================================================
  // 8. UPDATE LOOP (60 FPS DELTA)
  // ==========================================================================
  function updateHurdlesPhysics(dt) {
    for (let i = 0; i < state.hurdles.length; i++) {
      const h = state.hurdles[i];
      if (h.flashTimer > 0) {
        h.flashTimer = Math.max(0, h.flashTimer - dt);
      }
      if (h.status === 'knocked') {
        h.angle = Math.min(Math.PI / 2, h.angle + h.angleVel * dt);
        h.offsetX += h.vx * dt;
        h.vx = Math.max(0, h.vx - 6.5 * dt);
        if (h.offsetY > 0 || h.vy > 0) {
          h.offsetY += h.vy * dt;
          h.vy -= 18 * dt;
          if (h.offsetY < 0) {
            h.offsetY = 0;
            h.vy = 0;
          }
        }
      }
    }
  }

  function update(dt) {
    state.time += dt;
    state.phaseTimer += dt;

    if (state.tapFlashTimer > 0) state.tapFlashTimer = Math.max(0, state.tapFlashTimer - dt);
    if (state.calloutTimer > 0) state.calloutTimer = Math.max(0, state.calloutTimer - dt);
    if (state.gunSmokeTimer > 0) state.gunSmokeTimer = Math.max(0, state.gunSmokeTimer - dt);
    if (state.shakeTimer > 0) state.shakeTimer = Math.max(0, state.shakeTimer - dt);
    if (state.flashTimer > 0) state.flashTimer = Math.max(0, state.flashTimer - dt);
    if (state.cheerTimer > 0) state.cheerTimer = Math.max(0, state.cheerTimer - dt);
    if (state.tapeBroken) state.tapeBreakTimer += dt;

    updateParticles(dt);
    updateHurdlesPhysics(dt);

    switch (state.phase) {
      case PHASE.READY:
        break;

      case PHASE.COUNTDOWN_MARKS:
        if (state.phaseTimer >= MARKS_DURATION) {
          state.phase = PHASE.COUNTDOWN_SET;
          state.phaseTimer = 0;
          audio.playSetBeep();
        }
        break;

      case PHASE.COUNTDOWN_SET:
        if (state.phaseTimer >= state.setDuration) {
          fireStartGun();
        }
        break;

      case PHASE.FALSE_START:
        if (state.phaseTimer >= FALSE_START_DURATION) {
          resetRace();
        }
        break;

      case PHASE.SPRINTING: {
        const prevX = state.x;
        const prevTime = state.raceTime;
        state.raceTime += dt;

        const stats = getCharStats();
        const dist = Math.max(0, state.x - START_X);
        const maxSpeed = getMaxSpeedForDistance(dist);

        if (state.fallTimer > 0) {
          // Fallen athlete slides briefly, then scrambles up to recoverSpeed
          state.fallTimer = Math.max(0, state.fallTimer - dt);
          state.speed = Math.max(0.4, state.speed - 6.5 * dt);
          state.x += state.speed * dt;

          if (state.fallTimer === 0) {
            state.speed = Math.max(state.speed, stats.recoverSpeed || 1.8);
            spawnParticles(state.x, 0.06, 5, '#d8b48a', -1.2, 1.8);
          }
        } else {
          // Consume buffered jump immediately upon landing
          if (state.jumpBufferTimer > 0) {
            state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - dt);
            if (!state.isAirborne) {
              executeJump();
            }
          }

          if (state.isAirborne) {
            state.speed = Math.max(MIN_JUMP_SPEED * 0.85, state.speed - AIR_DRAG * dt);
          } else {
            const drag = RUN_DRAG_BASE + state.speed * RUN_DRAG_FACTOR;
            state.speed = Math.max(0, state.speed - drag * dt);
          }

          const dx = state.speed * dt;
          state.x += dx;

          if (state.isAirborne) {
            state.y += state.vy * dt;
            state.vy -= GRAVITY * dt;

            if (state.y <= 0) {
              state.y = 0;
              state.vy = 0;
              state.isAirborne = false;
              if (state.pendingLandingBoost > 0) {
                state.speed = Math.min(maxSpeed + 0.35, state.speed + state.pendingLandingBoost);
                state.topSpeed = Math.max(state.topSpeed, state.speed);
                state.pendingLandingBoost = 0;
              }
              spawnParticles(state.x, 0.04, 4, '#d8b48a', -1.8, 1.5);
              audio.playStep(state.speed / maxSpeed, state.lastRunSide || 'L');
            }
          } else {
            state.strideDistance += dx;
            state.stepAudioAccum += dx;
            const strideLen = 1.5;
            if (state.speed > 1.2 && state.stepAudioAccum >= strideLen) {
              state.stepAudioAccum -= strideLen;
              audio.playStep(state.speed / maxSpeed, state.lastRunSide || 'L');
            }
          }

          // Check collision or clean clearance against standing hurdles
          for (let i = 0; i < state.hurdles.length; i++) {
            const h = state.hurdles[i];
            if (h.status !== 'standing') continue;

            if (state.x >= h.x - 0.25 && state.x <= h.x + 0.22) {
              if (state.y < HURDLE_CLEAR_Y) {
                // Knocked hurdle down & athlete falls (ZERO artificial time penalty)
                h.status = 'knocked';
                h.vx = Math.max(2.6, state.speed * 0.65);
                h.vy = 1.2;
                h.angleVel = 7.5;

                state.fallDuration = stats.fallDuration || 0.60;
                state.fallTimer = state.fallDuration;
                state.y = 0;
                state.vy = 0;
                state.isAirborne = false;
                state.jumpBufferTimer = 0;
                state.pendingLandingBoost = 0;
                state.speed = Math.min(state.speed * 0.35, 3.2);
                state.cleanStreak = 0;
                state.hurdlesHit += 1;
                state.shakeTimer = 0.24;

                audio.playHurdleCrash();
                spawnParticles(h.x, 0.45, 10, '#ef4444', 1.8, 3.2);
                spawnParticles(state.x, 0.12, 8, '#d8b48a', -1.5, 2.2);
                setCallout('JATUH! BANGKIT!', '#fb923c', 0.72);
                break;
              }
            } else if (state.x > h.x + 0.22 && prevX <= h.x + 0.22) {
              const sweetNear = stats.sweetNear ?? 1.45;
              const sweetFar = stats.sweetFar ?? 2.75;
              const isPerfect =
                state.lastJumpX !== null &&
                state.lastJumpX >= h.x - sweetFar &&
                state.lastJumpX <= h.x - sweetNear;

              state.hurdlesCleared += 1;
              state.cleanStreak += 1;
              state.maxCleanStreak = Math.max(state.maxCleanStreak, state.cleanStreak);

              if (isPerfect) {
                h.status = 'perfect';
                h.flashTimer = 0.55;
                state.perfectClears += 1;
                state.pendingLandingBoost = stats.perfectBoost || 0.65;
                audio.playHurdlePerfect(state.cleanStreak);
                spawnParticles(h.x, HURDLE_HEIGHT, 10, '#fde047', -1.2, 2.8);
                setCallout('PERFECT!', '#fde047', 0.72);
                state.cheerTimer = Math.max(state.cheerTimer, 0.45);
              } else {
                h.status = 'cleared';
                audio.playHurdleClear();
                spawnParticles(h.x, HURDLE_HEIGHT, 6, '#38bdf8', -1.0, 2.0);
                setCallout(`CLEAN ${state.hurdlesCleared}/10`, '#4ade80', 0.62);
                state.cheerTimer = Math.max(state.cheerTimer, 0.28);
              }
            }
          }
        }

        // Cheering stadium in final 15m sprint
        if (dist >= 95 && state.cheerTimer < 0.2) {
          state.cheerTimer = 0.5;
        }

        // 110M Finish check (exact linear interpolation)
        if (state.x >= FINISH_X && prevX < FINISH_X && state.x > prevX) {
          const fracFin = (FINISH_X - prevX) / (state.x - prevX);
          const exactFinish = prevTime + fracFin * dt;
          completeFinish(exactFinish);
        }
        break;
      }

      case PHASE.COASTING: {
        state.speed = Math.max(0, state.speed - 7.5 * dt);
        const dx = state.speed * dt;
        state.x = Math.min(WORLD_END_X - 2, state.x + dx);
        state.strideDistance += dx;

        if (state.phaseTimer >= COASTING_DURATION) {
          state.phase = PHASE.RESULT;
          state.phaseTimer = 0;
          const tier = state.lastResultData ? state.lastResultData.tier : 'FINISHED';
          audio.playResultFanfare(tier, state.isNewRecord);
          showResultOverlay();
        }
        break;
      }

      case PHASE.RESULT:
        break;
    }

    // Lead-ahead camera tracking (~27% from left edge so upcoming hurdles are clearly visible)
    const maxCamX = WORLD_END_X - CANVAS_W / PPM;
    let targetCamX = state.x - 3.6;
    if (state.phase === PHASE.COASTING || state.phase === PHASE.RESULT) {
      targetCamX = Math.max(state.x - 5.6, FINISH_X - 7.5);
    }
    targetCamX = Math.max(0, Math.min(maxCamX, targetCamX));
    const camLerp = 1 - Math.exp(-11 * dt);
    state.cameraX += (targetCamX - state.cameraX) * camLerp;
  }

  // ==========================================================================
  // 9. RENDER PIPELINE (480x500 PORTRAIT 16-BIT PIXEL ART)
  // ==========================================================================
  function worldToScreenX(wx) {
    return Math.round((wx - state.cameraX) * PPM);
  }

  function worldToScreenY(wy) {
    return Math.round(GROUND_Y - wy * PPM);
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

  function drawSpeedLines() {
    if (state.phase !== PHASE.SPRINTING || state.fallTimer > 0 || state.speed < 8.4) return;
    const intensity = Math.min(1, (state.speed - 8.4) / 2.8);
    const runnerSX = worldToScreenX(state.x);
    const runnerTopY = worldToScreenY(state.y) - 44;

    ctx.save();
    ctx.strokeStyle = `rgba(255, 255, 255, ${(0.22 + intensity * 0.34).toFixed(2)})`;
    ctx.lineWidth = 2;

    for (let i = 0; i < 6; i++) {
      const ly = runnerTopY + i * 8 + ((Math.floor(state.time * 24 + i) % 3) - 1);
      const len = 16 + ((i * 19 + Math.floor(state.time * 90)) % 30);
      const lx = runnerSX - 18 - ((i * 17 + Math.floor(state.time * 120)) % 40);
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx - len, ly);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawParticles() {
    for (let i = 0; i < state.particles.length; i++) {
      const p = state.particles[i];
      const sx = worldToScreenX(p.x);
      const sy = worldToScreenY(p.y);
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(sx, sy - p.size, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawRunner() {
    const sx = worldToScreenX(state.x);
    const sy = worldToScreenY(state.y);

    // Ground shadow shrinks slightly when airborne
    const shadowScale = Math.max(0.45, 1 - state.y * 0.45);
    const shadowW = Math.round(24 * shadowScale);
    ctx.fillStyle = `rgba(20, 8, 4, ${(0.34 * shadowScale).toFixed(2)})`;
    ctx.fillRect(sx - Math.round(shadowW / 2), GROUND_Y - 3, shadowW, 5);

    const maxSpeed = getMaxSpeedForDistance(Math.max(0, state.x - START_X));
    const speedRatio = Math.min(1, state.speed / maxSpeed);

    let pose = {
      bodyLean: 1,
      crouch: 0,
      legFront: 3,
      legBack: -3,
      armFront: -3,
      armBack: 3,
      animTime: state.time,
    };

    if (state.phase === PHASE.READY || state.phase === PHASE.COUNTDOWN_MARKS) {
      pose.crouchStart = 'marks';
    } else if (state.phase === PHASE.COUNTDOWN_SET) {
      pose.crouchStart = 'set';
    } else if (state.phase === PHASE.FALSE_START) {
      pose.disappointed = true;
      pose.bodyLean = -2;
      pose.crouch = 2;
      pose.legFront = 5;
      pose.legBack = -5;
    } else if (state.phase === PHASE.COASTING || state.phase === PHASE.RESULT) {
      pose.celebrate = true;
      pose.bodyLean = 1;
      pose.legFront = Math.round(Math.sin(state.time * 8) * 5);
      pose.legBack = -pose.legFront;
    } else if (state.phase === PHASE.SPRINTING) {
      if (state.fallTimer > 0) {
        pose.tumbleFall = true;
        pose.fallProgress = 1 - state.fallTimer / Math.max(0.01, state.fallDuration);
      } else if (state.isAirborne) {
        // Hurdle jump pose normalized 0..1 across airtime
        const jumpNorm = Math.max(0.05, Math.min(1, 0.5 - state.vy / (2 * JUMP_VY)));
        pose.hurdleJump = jumpNorm;
      } else {
        const phaseAngle = state.strideDistance * 2.9;
        const swing = Math.sin(phaseAngle);
        const lift = Math.abs(Math.cos(phaseAngle));
        const dist = Math.max(0, state.x - START_X);
        const isFinishingDip = dist >= 106;

        pose.bodyLean = Math.round(speedRatio * 4);
        pose.sprintLean = isFinishingDip ? 1.0 : speedRatio * 0.55;
        pose.crouch = Math.round(lift * 2);
        pose.legFront = Math.round(swing * (9 + speedRatio * 5));
        pose.legBack = Math.round(-swing * (9 + speedRatio * 5));
        pose.armFront = Math.round(-swing * (8 + speedRatio * 4));
        pose.armBack = Math.round(swing * (8 + speedRatio * 4));
      }
    }

    ctx.save();
    ctx.translate(sx, sy);
    charLib.drawAthleteSprite(ctx, selectedChar, pose, 1.0);
    ctx.restore();
  }

  function drawBannerBox(text, bgColor, textColor, y = 84, fontSize = 16, subText = '') {
    ctx.save();
    ctx.font = `800 ${fontSize}px "Space Grotesk", "Plus Jakarta Sans", sans-serif`;
    const textW = ctx.measureText(text).width;
    let subW = 0;
    if (subText) {
      ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
      subW = ctx.measureText(subText).width;
    }
    const w = Math.min(CANVAS_W - 28, Math.max(200, Math.max(textW, subW) + 42));
    const h = subText ? 58 : 42;
    const x = Math.round((CANVAS_W - w) / 2);

    drawRoundedRect(x + 4, y + 4, w, h, 9);
    ctx.fillStyle = '#111111';
    ctx.fill();

    drawRoundedRect(x, y, w, h, 9);
    ctx.fillStyle = bgColor;
    ctx.fill();
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = textColor;
    ctx.font = `800 ${fontSize}px "Space Grotesk", "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(text, CANVAS_W / 2, y + (subText ? 26 : 27));

    if (subText) {
      ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = textColor === '#ffffff' ? '#fee2e2' : '#374151';
      ctx.fillText(subText, CANVAS_W / 2, y + 45);
    }
    ctx.restore();
  }

  function drawPhaseOverlays() {
    if (isCharModalOpen || isHelpOpen) return;

    if (state.phase === PHASE.READY) {
      drawBannerBox(
        'KETUK RUN L / RUN R UNTUK MULAI',
        '#fffdf5',
        '#111111',
        84,
        14.5,
        'Mash [Z]/[X] untuk lari · Tap [SPACE] di garis hijau!'
      );
    } else if (state.phase === PHASE.COUNTDOWN_MARKS) {
      drawBannerBox('ON YOUR MARKS...', '#fef9c3', '#111111', 88, 17, 'Jangan tekan sebelum pistol!');
    } else if (state.phase === PHASE.COUNTDOWN_SET) {
      drawBannerBox('SET...', '#fde047', '#111111', 88, 20, 'Siap-siap ledakan start!');
    } else if (state.calloutTimer > 0 && state.calloutText) {
      const isFalse = state.phase === PHASE.FALSE_START;
      drawBannerBox(
        state.calloutText,
        isFalse ? '#ef4444' : state.calloutColor,
        isFalse ? '#ffffff' : '#111111',
        82,
        17,
        isFalse ? 'Terlalu cepat sebelum pistol berbunyi!' : ''
      );
    }
  }

  function updateHUD() {
    const dist = Math.max(0, Math.min(RACE_DISTANCE, state.x - START_X));
    const maxSpeed = getMaxSpeedForDistance(dist);
    const speedRatio = Math.min(1, state.speed / maxSpeed);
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
      ui.btnRunLeft.classList.toggle('is-next-target', nextSide === 'L');
      ui.btnRunRight.classList.toggle('is-next-target', nextSide === 'R');
    }

    // Highlight Jump button when approaching a standing hurdle take-off zone
    let jumpZoneReady = false;
    if (state.phase === PHASE.SPRINTING && state.fallTimer === 0 && !state.isAirborne) {
      for (let i = 0; i < state.hurdles.length; i++) {
        const h = state.hurdles[i];
        if (h.status !== 'standing') continue;
        const d = h.x - state.x;
        if (d >= 0.4 && d <= 4.2) {
          jumpZoneReady = true;
          break;
        }
      }
    }
    if (hudCache.jumpZoneReady !== jumpZoneReady) {
      hudCache.jumpZoneReady = jumpZoneReady;
      ui.btnJump.classList.toggle('is-zone-ready', jumpZoneReady);
    }

    const passedCount = state.hurdlesCleared + state.hurdlesHit;

    // Center card (Stopwatch + Hurdles Counter)
    let centerLabel = `TIME · H ${passedCount}/10`;
    let centerVal = `${state.raceTime.toFixed(2)} s`;
    let centerTone = '';

    if (state.phase === PHASE.READY) {
      centerLabel = '110M HURDLES';
      centerVal = '0.00 s';
    } else if (state.phase === PHASE.COUNTDOWN_MARKS) {
      centerLabel = 'ON MARKS';
      centerVal = 'READY';
      centerTone = 'is-marks';
    } else if (state.phase === PHASE.COUNTDOWN_SET) {
      centerLabel = 'HOLD STEADY';
      centerVal = 'SET!';
      centerTone = 'is-set';
    } else if (state.phase === PHASE.FALSE_START) {
      centerLabel = 'PENALTY';
      centerVal = 'FALSE!';
      centerTone = 'is-false';
    } else if (state.phase === PHASE.SPRINTING) {
      centerLabel = `TIME · H ${passedCount}/10`;
      centerVal = `${state.raceTime.toFixed(2)} s`;
      if (state.fallTimer > 0) centerTone = 'is-fall';
      else if (state.phaseTimer < 0.7) centerTone = 'is-go';
    } else {
      centerLabel = `FINISH · ${state.hurdlesCleared}/10`;
      centerVal = `${(state.finishTime || state.raceTime).toFixed(2)} s`;
      centerTone = 'is-go';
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

    const distPct = Math.round((dist / RACE_DISTANCE) * 1000) / 10;
    if (hudCache.distPct !== distPct) {
      hudCache.distPct = distPct;
      ui.hudDistBar.style.width = `${distPct}%`;
    }

    // Best Time card
    const bestText = state.bestTime !== null ? `${state.bestTime.toFixed(2)} s` : '--.-- s';
    if (hudCache.bestText !== bestText) {
      hudCache.bestText = bestText;
      ui.hudBestVal.textContent = bestText;
    }

    const histText =
      state.history.length > 0
        ? state.history.slice(0, 2).map((t) => `${t.toFixed(2)}s`).join(' · ')
        : 'SOLO TIME';
    if (hudCache.histText !== histText) {
      hudCache.histText = histText;
      ui.hudHistory.textContent = histText;
    }
  }

  function render() {
    ctx.save();

    if (state.shakeTimer > 0) {
      const mag = state.shakeTimer * 18;
      const sx = Math.round((Math.random() - 0.5) * mag);
      const sy = Math.round((Math.random() - 0.5) * mag);
      ctx.translate(sx, sy);
    }

    const stats = getCharStats();
    const isCheering = state.cheerTimer > 0;
    pixel16.drawSkyAndClouds(ctx, state.cameraX, state.time);
    pixel16.drawStadium(ctx, state.cameraX, state.time, isCheering);
    pixel16.drawTexturedGrassStrip(ctx, state.cameraX, pixel16.topGrassY, pixel16.topGrassH, true);
    pixel16.drawStartSign(ctx, worldToScreenX(START_X) - 36, pixel16.trackTop);
    pixel16.drawTexturedTrack(ctx, state.cameraX);
    pixel16.drawTrackMarkers(ctx, START_X, FINISH_X, PPM, state.cameraX);
    pixel16.drawHurdleJumpZones(
      ctx,
      state.hurdles,
      stats.sweetNear ?? 1.45,
      stats.sweetFar ?? 2.75,
      state.x,
      PPM,
      state.cameraX,
      state.time
    );
    pixel16.drawStartingBlocks(ctx, worldToScreenX(START_X), GROUND_Y);
    pixel16.drawTexturedGrassStrip(
      ctx,
      state.cameraX,
      pixel16.botGrassY,
      CANVAS_H - pixel16.botGrassY,
      false
    );

    // Draw hurdles behind/around runner, then runner, then knocked hurdles if behind
    for (let i = 0; i < state.hurdles.length; i++) {
      const h = state.hurdles[i];
      if (h.x + h.offsetX >= state.x - 0.1) {
        pixel16.drawHurdle(ctx, h, PPM, state.cameraX, GROUND_Y, state.time);
      }
    }

    drawSpeedLines();
    drawParticles();
    drawRunner();

    for (let i = 0; i < state.hurdles.length; i++) {
      const h = state.hurdles[i];
      if (h.x + h.offsetX < state.x - 0.1) {
        pixel16.drawHurdle(ctx, h, PPM, state.cameraX, GROUND_Y, state.time);
      }
    }

    pixel16.drawFinishGateAndTape(
      ctx,
      worldToScreenX(FINISH_X),
      state.tapeBroken,
      state.tapeBreakTimer
    );

    if (state.flashTimer > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${(state.flashTimer * 2.2).toFixed(2)})`;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }

    drawPhaseOverlays();

    ctx.restore();
    updateHUD();
  }

  // ==========================================================================
  // 10. MAIN 60 FPS GAME LOOP
  // ==========================================================================
  let lastFrameTime = performance.now();

  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;

    update(dt);
    render();

    requestAnimationFrame(frame);
  }

  // Initialize
  const initialMuted = loadMutePreference();
  audio.setMuted(initialMuted);
  syncMuteUI(initialMuted);
  buildCharacterSelectUI();
  syncActiveCharHUD();
  resetRace();
  openCharModal();
  requestAnimationFrame(frame);
})();
