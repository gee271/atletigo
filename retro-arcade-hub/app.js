(function () {
  'use strict';

  const STORAGE_KEY_MUTE = 'atletica_hub_mute_v1';

  const GAMES = [
    {
      id: 'long-jump',
      num: '01',
      title: 'One Step Go!',
      sport: 'Lompat Jauh',
      category: 'jump',
      catLabel: 'LOMPAT',
      accent: 'accent-sky',
      storageKey: 'retro_long_jump_85_best_v1',
      href: '../retro-long-jump/index.html',
      image: 'assets/Long Jump.jpg',
    },
    {
      id: 'triple-jump',
      num: '02',
      title: 'Three Step Go!',
      sport: 'Lompat Jangkit',
      category: 'jump',
      catLabel: 'LOMPAT',
      accent: 'accent-green',
      storageKey: 'retro_triple_jump_85_best_v1',
      href: '../retro-triple-jump/index.html',
      image: 'assets/Triple Jump.jpg',
    },
    {
      id: 'javelin-throw',
      num: '03',
      title: 'Javellin Go!',
      sport: 'Lempar Lembing',
      category: 'throw',
      catLabel: 'LEMPAR',
      accent: 'accent-red',
      storageKey: 'javellin_go_85_best_v1',
      href: '../retro-javelin-throw/index.html',
      image: 'assets/Javelin Throw.jpg',
    },
    {
      id: 'shot-put',
      num: '04',
      title: 'Shot Put Go!',
      sport: 'Tolak Peluru',
      category: 'throw',
      catLabel: 'LEMPAR',
      accent: 'accent-orange',
      storageKey: 'shot_put_go_85_best_v1',
      href: '../retro-shot-put/index.html',
      image: 'assets/Shot Put.jpg',
    },
    {
      id: 'discus-throw',
      num: '05',
      title: 'Discus Go!',
      sport: 'Lempar Cakram',
      category: 'throw',
      catLabel: 'LEMPAR',
      accent: 'accent-purple',
      storageKey: 'discus_go_85_best_v1',
      href: '../retro-discus-throw/index.html',
      image: 'assets/Discus Throw.jpg',
    },
    {
      id: 'high-jump',
      num: '06',
      title: 'High Jump Go!',
      sport: 'Lompat Tinggi',
      category: 'jump',
      catLabel: 'LOMPAT',
      accent: 'accent-teal',
      storageKey: 'high_jump_go_85_best_v1',
      href: '../retro-high-jump/index.html',
      image: 'assets/High Jump.jpg',
    },
    {
      id: 'sprint-100m',
      num: '07',
      title: 'Sprint Go! 100M',
      sport: 'Lari 100M',
      category: 'run',
      catLabel: 'LARI',
      accent: 'accent-yellow',
      storageKey: 'sprint_go_100m_best_v1',
      unit: 's',
      href: '../retro-100m-sprint/index.html',
      image: 'assets/Sprint.jpg',
    },
    {
      id: 'hurdles-110m',
      num: '08',
      title: 'Hurdles Go! 110M',
      sport: 'Lari Gawang 110M',
      category: 'run',
      catLabel: 'LARI',
      accent: 'accent-red',
      storageKey: 'hurdles_go_110m_best_v1',
      unit: 's',
      href: '../retro-110m-hurdles/index.html',
      image: 'assets/Hurdles.jpg',
    },
  ];

  const gameListEl = document.getElementById('game-list');
  const hudRecordsEl = document.getElementById('hud-records-val');
  const hudSelectedNumEl = document.getElementById('hud-selected-num');
  const hudSelectedCatEl = document.getElementById('hud-selected-cat');
  const bottomStatusEl = document.getElementById('bottom-status');
  const filterTabs = Array.from(document.querySelectorAll('.filter-tab'));

  const btnMute = document.getElementById('btn-mute');
  const iconSoundOn = document.getElementById('icon-sound-on');
  const iconSoundOff = document.getElementById('icon-sound-off');
  const muteLabel = document.getElementById('mute-label');

  const btnHelp = document.getElementById('btn-help');
  const modalHelp = document.getElementById('modal-help');
  const btnCloseHelp = document.getElementById('btn-close-help');
  const btnHelpOk = document.getElementById('btn-help-ok');

  const btnTentang = document.getElementById('btn-tentang');
  const modalTentang = document.getElementById('modal-tentang');
  const btnCloseTentang = document.getElementById('btn-close-tentang');
  const btnTentangOk = document.getElementById('btn-tentang-ok');

  let activeFilter = 'all';
  let selectedIndex = 0;

  function readBest(storageKey) {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return null;
      const num = parseFloat(raw);
      return Number.isFinite(num) && num > 0 ? num.toFixed(2) : null;
    } catch {
      return null;
    }
  }

  function loadMute() {
    try {
      return localStorage.getItem(STORAGE_KEY_MUTE) === '1';
    } catch {
      return false;
    }
  }

  function saveMute(muted) {
    try {
      localStorage.setItem(STORAGE_KEY_MUTE, muted ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
  }

  function applyMuteUI(muted) {
    window.AtleticaSFX.setMuted(muted);
    btnMute.classList.toggle('is-muted', muted);
    iconSoundOn.classList.toggle('hidden', muted);
    iconSoundOff.classList.toggle('hidden', !muted);
    muteLabel.textContent = muted ? 'SFX Off' : 'SFX On';
  }

  function getFilteredGames() {
    if (activeFilter === 'all') return GAMES;
    return GAMES.filter((g) => g.category === activeFilter);
  }

  function updateRecordsHUD() {
    const recorded = GAMES.filter((g) => readBest(g.storageKey) !== null).length;
    hudRecordsEl.textContent = `${recorded} / ${GAMES.length}`;
  }

  function updateSelectedHUD(filtered) {
    const current = filtered[selectedIndex];
    if (!current) return;
    hudSelectedNumEl.textContent = `#${current.num}`;
    hudSelectedCatEl.textContent = current.catLabel;
    bottomStatusEl.textContent = current.title.toUpperCase();
  }

  function launchGame(game) {
    if (!game) return;
    window.AtleticaSFX.launch();
    setTimeout(() => {
      window.location.href = game.href;
    }, 110);
  }

  function renderGames() {
    const filtered = getFilteredGames();
    if (selectedIndex >= filtered.length) {
      selectedIndex = 0;
    }

    gameListEl.innerHTML = '';

    filtered.forEach((game, idx) => {
      const best = readBest(game.storageKey);
      const card = document.createElement('a');
      card.href = game.href;
      card.className = `game-card${idx === selectedIndex ? ' is-selected' : ''}`;
      card.dataset.index = String(idx);
      card.setAttribute('aria-label', `${game.title} — ${game.sport}`);

      card.innerHTML = `
        <div class="game-card-top">
          <div class="game-illus-box ${game.accent}">
            <img class="game-illus-img" src="${game.image}" alt="${game.title} — ${game.sport}" loading="lazy" />
          </div>
        </div>
        <div class="game-info">
          <h2 class="game-title">${game.title}</h2>
          <div class="game-sub">${game.sport}</div>
          <div class="game-meta-row">
            <span class="meta-chip meta-best${best ? '' : ' is-empty'}">
              ${best ? `Personal Best: ${best} ${game.unit || 'm'}` : 'Personal Best: -'}
            </span>
          </div>
        </div>
        <span class="play-pill">Mainkan!</span>
      `;

      card.addEventListener('mouseenter', () => {
        if (selectedIndex !== idx) {
          selectedIndex = idx;
          syncSelectionUI(filtered);
        }
      });

      card.addEventListener('click', (e) => {
        e.preventDefault();
        selectedIndex = idx;
        syncSelectionUI(filtered);
        launchGame(game);
      });

      gameListEl.appendChild(card);
    });

    updateSelectedHUD(filtered);
  }

  function syncSelectionUI(filtered) {
    const cards = Array.from(gameListEl.querySelectorAll('.game-card'));
    cards.forEach((c, idx) => {
      c.classList.toggle('is-selected', idx === selectedIndex);
    });
    const activeCard = cards[selectedIndex];
    if (activeCard) {
      activeCard.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    updateSelectedHUD(filtered);
  }

  function openHelp() {
    modalHelp.classList.remove('hidden');
  }

  function closeHelp() {
    modalHelp.classList.add('hidden');
  }

  function openTentang() {
    modalTentang.classList.remove('hidden');
  }

  function closeTentang() {
    modalTentang.classList.add('hidden');
  }

  // Filter tab listeners
  filterTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const nextFilter = tab.dataset.filter || 'all';
      if (nextFilter === activeFilter) return;
      activeFilter = nextFilter;
      selectedIndex = 0;
      filterTabs.forEach((t) => {
        const active = t === tab;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      window.AtleticaSFX.filter();
      renderGames();
    });
  });

  // Mute button
  btnMute.addEventListener('click', () => {
    const nextMuted = !window.AtleticaSFX.isMuted();
    applyMuteUI(nextMuted);
    saveMute(nextMuted);
    if (!nextMuted) window.AtleticaSFX.filter();
  });

  // Help modal
  btnHelp.addEventListener('click', openHelp);
  btnCloseHelp.addEventListener('click', closeHelp);
  btnHelpOk.addEventListener('click', closeHelp);
  modalHelp.addEventListener('click', (e) => {
    if (e.target === modalHelp) closeHelp();
  });

  // Tentang modal
  btnTentang.addEventListener('click', openTentang);
  btnCloseTentang.addEventListener('click', closeTentang);
  btnTentangOk.addEventListener('click', closeTentang);
  modalTentang.addEventListener('click', (e) => {
    if (e.target === modalTentang) closeTentang();
  });

  // Keyboard navigation
  document.addEventListener('keydown', (e) => {
    if (!modalHelp.classList.contains('hidden')) {
      if (e.key === 'Escape') closeHelp();
      return;
    }
    if (!modalTentang.classList.contains('hidden')) {
      if (e.key === 'Escape') closeTentang();
      return;
    }

    const filtered = getFilteredGames();
    if (!filtered.length) return;

    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      e.preventDefault();
      selectedIndex = (selectedIndex + 1) % filtered.length;
      window.AtleticaSFX.move();
      syncSelectionUI(filtered);
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault();
      selectedIndex = (selectedIndex - 1 + filtered.length) % filtered.length;
      window.AtleticaSFX.move();
      syncSelectionUI(filtered);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      launchGame(filtered[selectedIndex]);
    } else if (e.key === 'm' || e.key === 'M') {
      btnMute.click();
    } else if (e.key === '?') {
      openHelp();
    } else if (/^[1-8]$/.test(e.key)) {
      const target = GAMES[Number(e.key) - 1];
      if (target) launchGame(target);
    }
  });

  // Init
  applyMuteUI(loadMute());
  updateRecordsHUD();
  renderGames();
})();
