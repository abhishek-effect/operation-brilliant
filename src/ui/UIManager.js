import { LEVELS } from '../config/levels.js';
import { TEACHER_STATES } from '../systems/TeacherAI.js';

const DIR_ARROWS = {
  LEFT: '←',
  DOWN: '↓',
  UP: '↑',
  RIGHT: '→',
};

const SPOT_LABELS = ['TOP LEFT', 'TOP RIGHT', 'BOT LEFT', 'BOT RIGHT'];

export class UIManager {
  constructor({ storage, audio, input }) {
    this.storage = storage;
    this.audio = audio;
    this.input = input;
    this.sceneApi = null;
    this.currentScreen = 'menu';
    this.lastPromptRenderKey = '';
    this.judgementTimeout = null;
    this.bannerTimeout = null;
    this.toastTimeout = null;

    this.root = document.getElementById('ui-root');
    this.buildDOM();
    this.bindEvents();

    this.input.onModeChange((mode) => {
      this.updateModeBadges(mode);
      if (mode === 'controller') {
        this.showToast('Controller Detected: XInput (X / A / Y / B)');
      } else if (mode === 'touch') {
        this.showToast('Touch Mode Active: Tap Highlighted Spots');
      } else {
        this.showToast('Keyboard Mode Active: Type A–Z Keys');
      }
    });
  }

  setSceneApi(api) {
    this.sceneApi = api;
  }

  onEngineReady() {
    this.showScreen('menu');
    this.updateModeBadges(this.input.activeMode);
  }

  buildDOM() {
    this.root.innerHTML = `
      <!-- GAMEPLAY HUD -->
      <div id="hud" class="hud hidden">
        <div class="hud-top">
          <div class="hud-group hud-left">
            <div class="pill badge-level" id="hud-level-badge">DPP #1 • ALGEBRA</div>
            <div class="stat-box timer-box" id="hud-timer-box">
              <span class="stat-label">TIME</span>
              <span class="stat-value" id="hud-timer">01:15</span>
            </div>
          </div>

          <div class="hud-group hud-center">
            <div class="meter-card">
              <div class="meter-head">
                <span>HOMEWORK</span>
                <span id="hud-progress-pct">0%</span>
              </div>
              <div class="meter-track">
                <div class="meter-fill progress-fill" id="hud-progress-bar"></div>
              </div>
            </div>

            <div class="meter-card">
              <div class="meter-head">
                <span>SUSPICION</span>
                <span id="hud-suspicion-pct">0%</span>
              </div>
              <div class="meter-track">
                <div class="meter-fill suspicion-fill" id="hud-suspicion-bar"></div>
              </div>
            </div>
          </div>

          <div class="hud-group hud-right">
            <div class="stat-box">
              <span class="stat-label">SCORE</span>
              <span class="stat-value" id="hud-score">0</span>
            </div>
            <div class="stat-box">
              <span class="stat-label">ACC</span>
              <span class="stat-value" id="hud-accuracy">100%</span>
            </div>
            <div class="stat-box combo-box">
              <span class="stat-label">COMBO</span>
              <span class="stat-value" id="hud-combo">0 <small id="hud-mult">x1</small></span>
            </div>
            <button id="btn-pause" class="icon-btn" aria-label="Pause Game" title="Pause (Esc)">❚❚</button>
          </div>
        </div>

        <!-- TEACHER STATUS & FLOATING BANNER -->
        <div class="status-row">
          <div class="teacher-pill state-away" id="hud-teacher-pill">
            <span class="status-dot"></span>
            <span id="hud-teacher-text">TEACHER FACING BOARD — WRITE!</span>
          </div>
          <div class="mode-pill" id="hud-mode-pill" title="Click to switch input display">
            INPUT: <strong id="hud-mode-label">KEYBOARD</strong>
          </div>
        </div>

        <div id="hud-banner" class="floating-banner hidden"></div>

        <!-- HOMEWORK PROMPT & FNF BEAT BAR -->
        <div class="prompt-dock">
          <div class="homework-card" id="homework-card">
            <div class="hw-header">
              <span id="hw-assignment-name">HOMEWORK #1</span>
              <span id="hw-task-counter">Q1/4</span>
            </div>
            <div class="hw-line" id="hw-line"></div>
            <div class="hw-target-row">
              <span class="target-caption" id="hw-target-caption">PRESS KEY:</span>
              <div class="target-badge mode-keyboard" id="hw-target-badge">A</div>
              <div class="judgement-slot" id="hud-judgement"></div>
            </div>
          </div>

          <!-- FNF RHYTHM BEAT HIGHWAY -->
          <div class="fnf-bar" id="fnf-bar">
            <div class="fnf-label">BEAT</div>
            <div class="fnf-track" id="fnf-track">
              <div class="fnf-receptor" id="fnf-receptor">♪</div>
              <div class="fnf-notes" id="fnf-notes"></div>
            </div>
            <div class="fever-box">
              <span class="fever-label">FEVER</span>
              <div class="fever-track"><div class="fever-fill" id="fnf-fever-fill"></div></div>
            </div>
          </div>
        </div>

        <!-- MOBILE / TOUCH HIGHLIGHTED TAPPING SPOTS -->
        <div class="touch-pad-grid hidden" id="touch-pad-grid">
          <button class="touch-spot" data-spot="0" type="button">
            <span class="spot-num">1</span>
            <span class="spot-tag">${SPOT_LABELS[0]}</span>
          </button>
          <button class="touch-spot" data-spot="1" type="button">
            <span class="spot-num">2</span>
            <span class="spot-tag">${SPOT_LABELS[1]}</span>
          </button>
          <button class="touch-spot" data-spot="2" type="button">
            <span class="spot-num">3</span>
            <span class="spot-tag">${SPOT_LABELS[2]}</span>
          </button>
          <button class="touch-spot" data-spot="3" type="button">
            <span class="spot-num">4</span>
            <span class="spot-tag">${SPOT_LABELS[3]}</span>
          </button>
        </div>
      </div>

      <!-- MAIN MENU -->
      <div id="screen-menu" class="overlay-screen">
        <div class="panel menu-panel">
          <div class="game-logo-tag">IIT CHANTHAVILA COMPUTER ENTERTAINMENT</div>
          <h1 class="game-title">OPERATION<br/><span>BRILLIANT</span></h1>
          <p class="game-tagline">Finish your forgotten Homework / DPP on the beat before the teacher catches you!</p>

          <div class="menu-actions">
            <button class="pixel-btn primary" id="btn-play-now">▶ PLAY</button>
            <button class="pixel-btn" id="btn-level-select">LEVEL SELECT</button>
            <button class="pixel-btn" id="btn-instructions">INSTRUCTIONS</button>
            <button class="pixel-btn" id="btn-settings">SETTINGS</button>
            <button class="pixel-btn ghost" id="btn-credits">CREDITS</button>
          </div>

          <div class="menu-footer">
            <span class="mode-chip" id="menu-mode-chip">INPUT: KEYBOARD (A–Z)</span>
            <span class="hint-chip">Press any Gamepad button for XInput • Tap for Mobile</span>
          </div>
        </div>
      </div>

      <!-- LEVEL SELECT -->
      <div id="screen-levels" class="overlay-screen hidden">
        <div class="panel wide-panel">
          <div class="panel-header">
            <h2>SELECT PERIOD</h2>
            <button class="pixel-btn small" id="btn-levels-back">← BACK</button>
          </div>
          <div class="levels-grid" id="levels-grid"></div>
          <div class="panel-footer">
            <button class="pixel-btn small ghost" id="btn-unlock-all">UNLOCK ALL PERIODS</button>
          </div>
        </div>
      </div>

      <!-- INSTRUCTIONS -->
      <div id="screen-instructions" class="overlay-screen hidden">
        <div class="panel wide-panel">
          <div class="panel-header">
            <h2>HOW TO SURVIVE CLASS</h2>
            <button class="pixel-btn small" id="btn-inst-back">← BACK</button>
          </div>
          <div class="inst-grid">
            <div class="inst-card">
              <h3>1. RED LIGHT, GREEN LIGHT</h3>
              <p><strong>Teacher facing board:</strong> Write as fast as you can!</p>
              <p><strong>Yellow ! Warning:</strong> Get ready to freeze immediately.</p>
              <p><strong>Teacher staring:</strong> STOP all inputs until she turns back, or suspicion spikes!</p>
            </div>
            <div class="inst-card">
              <h3>2. THREE INPUT MODES</h3>
              <p><strong>Keyboard:</strong> Press the highlighted <code>A–Z</code> keys.</p>
              <p><strong>Controller:</strong> Press any button to switch to <code>X A Y B</code> (XInput).</p>
              <p><strong>Mobile / Touch:</strong> Tap the glowing highlighted desk spots!</p>
            </div>
            <div class="inst-card">
              <h3>3. FNF RHYTHM GROOVE</h3>
              <p>Type or tap in sync with the pulsing beat bar for <strong>PERFECT</strong> &amp; <strong>GOOD</strong> combos up to <strong>x8</strong>.</p>
              <p>Fill <strong>FEVER</strong> to 100% and hit a PERFECT beat to auto-complete an extra bonus letter!</p>
            </div>
            <div class="inst-card">
              <h3>4. BEAT THE BELL</h3>
              <p>Reach <strong>100% Homework</strong> before the classroom clock hits zero and before Suspicion hits 100%.</p>
            </div>
          </div>
        </div>
      </div>

      <!-- SETTINGS -->
      <div id="screen-settings" class="overlay-screen hidden">
        <div class="panel">
          <div class="panel-header">
            <h2>SETTINGS</h2>
            <button class="pixel-btn small" id="btn-settings-back">← BACK</button>
          </div>

          <div class="settings-list">
            <label class="setting-row">
              <span>Master Volume (<strong id="val-master">85%</strong>)</span>
              <input type="range" id="set-master" min="0" max="100" value="85" />
            </label>
            <label class="setting-row">
              <span>Music Volume (<strong id="val-music">65%</strong>)</span>
              <input type="range" id="set-music" min="0" max="100" value="65" />
            </label>
            <label class="setting-row">
              <span>SFX Volume (<strong id="val-sfx">90%</strong>)</span>
              <input type="range" id="set-sfx" min="0" max="100" value="90" />
            </label>
            <label class="setting-row inline">
              <span>Mute All Audio</span>
              <input type="checkbox" id="set-mute" />
            </label>
            <label class="setting-row inline">
              <span>Generous Rhythm Timing</span>
              <input type="checkbox" id="set-rhythm-assist" checked />
            </label>
            <label class="setting-row">
              <span>Input Mode</span>
              <select id="set-input-mode">
                <option value="auto">Auto-Detect (Recommended)</option>
                <option value="keyboard">Keyboard (A–Z)</option>
                <option value="controller">Controller (XInput X/A/Y/B)</option>
                <option value="touch">Touch / On-Screen Spots</option>
              </select>
            </label>
          </div>

          <div class="panel-footer space-between">
            <button class="pixel-btn small danger" id="btn-reset-save">RESET SAVE</button>
            <button class="pixel-btn small primary" id="btn-settings-done">DONE</button>
          </div>
        </div>
      </div>

      <!-- CREDITS -->
      <div id="screen-credits" class="overlay-screen hidden">
        <div class="panel">
          <div class="panel-header">
            <h2>CREDITS</h2>
            <button class="pixel-btn small" id="btn-credits-back">← BACK</button>
          </div>
          <div class="credits-body">
            <p><strong>Chanthavila Computer Entertainment</strong></p>
            <p>Created by <strong>Abhishek U</strong> and <strong>Devkrishna Dipu</strong></p>
            <p>Coded by Gemini 4 Hydrogen using Antigravity</p>
            <hr />
            <p class="small-credit">Teacher Alert SFX by Universfield (Pixabay)</p>
            <p class="small-credit">Music by AtlasAudio &amp; Mykola Sosin / MFCC (Pixabay)</p>
            <p class="small-credit">Powered by Phaser 3 &amp; Vite</p>
          </div>
        </div>
      </div>

      <!-- PAUSE MODAL -->
      <div id="modal-pause" class="overlay-screen hidden">
        <div class="panel modal-panel">
          <h2>CLASS PAUSED</h2>
          <p class="modal-sub">Catch your breath. Keep that pencil ready.</p>
          <div class="menu-actions">
            <button class="pixel-btn primary" id="btn-resume">▶ RESUME</button>
            <button class="pixel-btn" id="btn-pause-restart">↻ RESTART PERIOD</button>
            <button class="pixel-btn" id="btn-pause-settings">SETTINGS</button>
            <button class="pixel-btn danger" id="btn-pause-quit">QUIT TO MENU</button>
          </div>
        </div>
      </div>

      <!-- GAME OVER MODAL -->
      <div id="modal-gameover" class="overlay-screen hidden">
        <div class="panel modal-panel danger-panel">
          <div class="stamp-tag" id="go-stamp">BUSTED!</div>
          <h2 id="go-title">CAUGHT BY TEACHER!</h2>
          <p id="go-subtitle">She saw your pencil moving during inspection.</p>
          <div class="result-stats" id="go-stats"></div>
          <div class="menu-actions">
            <button class="pixel-btn primary" id="btn-go-retry">↻ TRY AGAIN</button>
            <button class="pixel-btn" id="btn-go-levels">LEVEL SELECT</button>
            <button class="pixel-btn ghost" id="btn-go-menu">MAIN MENU</button>
          </div>
        </div>
      </div>

      <!-- VICTORY MODAL -->
      <div id="modal-victory" class="overlay-screen hidden">
        <div class="panel modal-panel victory-panel">
          <div class="rank-seal" id="vic-rank">S</div>
          <h2>HOMEWORK COMPLETE!</h2>
          <p id="vic-subtitle">Turned it in right on time without raising suspicion!</p>
          <div class="result-stats" id="vic-stats"></div>
          <div class="menu-actions">
            <button class="pixel-btn primary" id="btn-vic-next">NEXT PERIOD ▶</button>
            <button class="pixel-btn" id="btn-vic-replay">↻ REPLAY</button>
            <button class="pixel-btn ghost" id="btn-vic-levels">LEVEL SELECT</button>
          </div>
        </div>
      </div>

      <div id="toast-bar" class="toast-bar hidden"></div>
    `;
  }

  bindEvents() {
    const click = (id, handler) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('click', () => {
        this.audio.unlock();
        this.audio.playUiClick();
        handler();
      });
    };

    click('btn-play-now', () => {
      const unlocked = this.storage.getProgression().unlockedLevel;
      this.startLevel(unlocked);
    });
    click('btn-level-select', () => this.showScreen('levels'));
    click('btn-instructions', () => this.showScreen('instructions'));
    click('btn-settings', () => {
      this.settingsReturnTo = 'menu';
      this.showScreen('settings');
    });
    click('btn-credits', () => this.showScreen('credits'));

    click('btn-levels-back', () => this.showScreen('menu'));
    click('btn-inst-back', () => this.showScreen('menu'));
    click('btn-credits-back', () => this.showScreen('menu'));
    click('btn-settings-back', () => this.closeSettings());
    click('btn-settings-done', () => this.closeSettings());

    click('btn-unlock-all', () => {
      this.storage.unlockAllLevels(LEVELS.length);
      this.renderLevels();
      this.showToast('All 5 Periods Unlocked!');
    });

    click('btn-pause', () => {
      this.sceneApi?.pauseGame();
      this.showPauseModal();
    });
    click('btn-resume', () => {
      this.hidePauseModal();
      this.sceneApi?.resumeGame();
    });
    click('btn-pause-restart', () => {
      this.hidePauseModal();
      this.sceneApi?.restartLevel();
    });
    click('btn-pause-settings', () => {
      this.settingsReturnTo = 'pause';
      this.hidePauseModal();
      this.showScreen('settings');
    });
    click('btn-pause-quit', () => {
      this.hidePauseModal();
      this.sceneApi?.returnToMenu();
      this.showScreen('menu');
    });

    click('btn-go-retry', () => {
      this.hideEndModals();
      this.sceneApi?.restartLevel();
    });
    click('btn-go-levels', () => {
      this.hideEndModals();
      this.sceneApi?.returnToMenu();
      this.showScreen('levels');
    });
    click('btn-go-menu', () => {
      this.hideEndModals();
      this.sceneApi?.returnToMenu();
      this.showScreen('menu');
    });

    click('btn-vic-next', () => {
      const nextId = Math.min(LEVELS.length, (this.lastCompletedLevelId || 1) + 1);
      this.hideEndModals();
      this.startLevel(nextId);
    });
    click('btn-vic-replay', () => {
      this.hideEndModals();
      this.sceneApi?.restartLevel();
    });
    click('btn-vic-levels', () => {
      this.hideEndModals();
      this.sceneApi?.returnToMenu();
      this.showScreen('levels');
    });

    // Mode pill allows quick cycling if testing touch on desktop
    click('hud-mode-pill', () => {
      const order = ['keyboard', 'touch', 'controller'];
      const next = order[(order.indexOf(this.input.activeMode) + 1) % order.length];
      this.input.setPreferredMode('auto');
      this.input.setMode(next);
    });

    // Touch Spot Buttons (pointerdown for crisp zero-delay response on phones & mouse)
    const touchGrid = document.getElementById('touch-pad-grid');
    touchGrid.querySelectorAll('.touch-spot').forEach((btn) => {
      const fire = (e) => {
        e.preventDefault();
        this.audio.unlock();
        const idx = Number(btn.dataset.spot);
        this.input.triggerTouchSpot(idx);
        btn.classList.add('pressed');
        setTimeout(() => btn.classList.remove('pressed'), 110);
      };
      btn.addEventListener('pointerdown', fire);
    });

    // Settings controls
    const syncSettings = () => {
      const master = Number(document.getElementById('set-master').value) / 100;
      const music = Number(document.getElementById('set-music').value) / 100;
      const sfx = Number(document.getElementById('set-sfx').value) / 100;
      const muted = document.getElementById('set-mute').checked;
      const rhythmAssist = document.getElementById('set-rhythm-assist').checked;
      const preferredInput = document.getElementById('set-input-mode').value;

      document.getElementById('val-master').textContent = `${Math.round(master * 100)}%`;
      document.getElementById('val-music').textContent = `${Math.round(music * 100)}%`;
      document.getElementById('val-sfx').textContent = `${Math.round(sfx * 100)}%`;

      this.storage.updateSettings({
        masterVolume: master,
        musicVolume: music,
        sfxVolume: sfx,
        muted,
        rhythmAssist,
        preferredInput,
      });
      this.audio.applyVolumes();
      this.input.setPreferredMode(preferredInput);
    };

    ['set-master', 'set-music', 'set-sfx', 'set-mute', 'set-rhythm-assist', 'set-input-mode'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', syncSettings);
      document.getElementById(id)?.addEventListener('change', syncSettings);
    });

    click('btn-reset-save', () => {
      this.storage.resetAll();
      this.populateSettingsUI();
      this.renderLevels();
      this.showToast('Save data reset.');
    });

    this.populateSettingsUI();
  }

  populateSettingsUI() {
    const s = this.storage.getSettings();
    document.getElementById('set-master').value = Math.round(s.masterVolume * 100);
    document.getElementById('set-music').value = Math.round(s.musicVolume * 100);
    document.getElementById('set-sfx').value = Math.round(s.sfxVolume * 100);
    document.getElementById('val-master').textContent = `${Math.round(s.masterVolume * 100)}%`;
    document.getElementById('val-music').textContent = `${Math.round(s.musicVolume * 100)}%`;
    document.getElementById('val-sfx').textContent = `${Math.round(s.sfxVolume * 100)}%`;
    document.getElementById('set-mute').checked = Boolean(s.muted);
    document.getElementById('set-rhythm-assist').checked = Boolean(s.rhythmAssist);
    document.getElementById('set-input-mode').value = s.preferredInput || 'auto';
  }

  closeSettings() {
    document.getElementById('screen-settings').classList.add('hidden');
    if (this.settingsReturnTo === 'pause') {
      this.showPauseModal();
    } else {
      this.showScreen('menu');
    }
  }

  showScreen(name) {
    this.currentScreen = name;
    ['screen-menu', 'screen-levels', 'screen-instructions', 'screen-settings', 'screen-credits'].forEach((id) => {
      document.getElementById(id).classList.add('hidden');
    });
    this.hidePauseModal();
    this.hideEndModals();

    if (name === 'gameplay') {
      document.getElementById('hud').classList.remove('hidden');
      return;
    }

    document.getElementById('hud').classList.add('hidden');
    if (name === 'levels') this.renderLevels();
    if (name === 'settings') this.populateSettingsUI();

    const map = {
      menu: 'screen-menu',
      levels: 'screen-levels',
      instructions: 'screen-instructions',
      settings: 'screen-settings',
      credits: 'screen-credits',
    };
    if (map[name]) {
      document.getElementById(map[name]).classList.remove('hidden');
    }
  }

  renderLevels() {
    const grid = document.getElementById('levels-grid');
    const prog = this.storage.getProgression();
    grid.innerHTML = '';

    LEVELS.forEach((lvl) => {
      const unlocked = lvl.id <= prog.unlockedLevel;
      const stats = prog.levels[lvl.id];

      const card = document.createElement('button');
      card.type = 'button';
      card.className = `level-card ${unlocked ? '' : 'locked'}`;
      card.disabled = !unlocked;
      card.innerHTML = `
        <div class="lvl-top">
          <span class="lvl-num">PERIOD ${lvl.id}</span>
          <span class="lvl-rank ${stats?.bestRank ? `rank-${stats.bestRank}` : ''}">
            ${stats?.bestRank || (unlocked ? 'NEW' : '🔒')}
          </span>
        </div>
        <div class="lvl-title">${lvl.subject}</div>
        <div class="lvl-type">${lvl.assignmentType} • ${lvl.taskCount} TASKS • ${lvl.timeLimit}s</div>
        <p class="lvl-desc">${lvl.description}</p>
        <div class="lvl-score">${stats ? `BEST: ${stats.bestScore} (${stats.bestAccuracy}%)` : unlocked ? 'READY TO PLAY' : 'COMPLETE PREVIOUS PERIOD'}</div>
      `;
      if (unlocked) {
        card.addEventListener('click', () => {
          this.audio.unlock();
          this.audio.playUiClick();
          this.startLevel(lvl.id);
        });
      }
      grid.appendChild(card);
    });
  }

  startLevel(levelId) {
    this.lastPromptRenderKey = '';
    this.showScreen('gameplay');
    this.sceneApi?.startLevel(levelId);
  }

  showPauseModal() {
    document.getElementById('modal-pause').classList.remove('hidden');
  }

  hidePauseModal() {
    document.getElementById('modal-pause').classList.add('hidden');
  }

  hideEndModals() {
    document.getElementById('modal-gameover').classList.add('hidden');
    document.getElementById('modal-victory').classList.add('hidden');
  }

  showGameOverModal(reason, summary) {
    const isCaught = reason === 'CAUGHT';
    document.getElementById('go-stamp').textContent = isCaught ? 'BUSTED!' : "TIME'S UP!";
    document.getElementById('go-title').textContent = isCaught ? 'CAUGHT BY TEACHER!' : 'THE BELL RANG!';
    document.getElementById('go-subtitle').textContent = isCaught
      ? 'Mrs. Iyer caught you writing when you should have been paying attention!'
      : 'You ran out of time before finishing your assignment.';

    document.getElementById('go-stats').innerHTML = `
      <div><span>SCORE</span><strong>${summary.score}</strong></div>
      <div><span>COMPLETED</span><strong>${summary.completion}%</strong></div>
      <div><span>ACCURACY</span><strong>${summary.accuracy}%</strong></div>
      <div><span>MAX COMBO</span><strong>${summary.maxCombo}</strong></div>
    `;
    document.getElementById('modal-gameover').classList.remove('hidden');
  }

  showVictoryModal(levelConfig, result) {
    this.lastCompletedLevelId = levelConfig.id;
    const rankEl = document.getElementById('vic-rank');
    rankEl.textContent = result.rank;
    rankEl.className = `rank-seal rank-${result.rank}`;

    const nextBtn = document.getElementById('btn-vic-next');
    if (levelConfig.id >= LEVELS.length) {
      nextBtn.classList.add('hidden');
      document.getElementById('vic-subtitle').textContent = 'You conquered every period in Operation Brilliant!';
    } else {
      nextBtn.classList.remove('hidden');
      document.getElementById('vic-subtitle').textContent = `${levelConfig.subject} submitted cleanly before the bell!`;
    }

    document.getElementById('vic-stats').innerHTML = `
      <div><span>FINAL SCORE</span><strong>${result.score}</strong></div>
      <div><span>ACCURACY</span><strong>${result.accuracy}%</strong></div>
      <div><span>MAX COMBO</span><strong>${result.maxCombo}</strong></div>
      <div><span>TIME + RHYTHM BONUS</span><strong>+${result.timeBonus + result.rhythmBonusPoints}</strong></div>
    `;
    document.getElementById('modal-victory').classList.remove('hidden');
  }

  updateModeBadges(mode) {
    const labelMap = {
      keyboard: 'KEYBOARD (A–Z)',
      controller: 'XINPUT (X/A/Y/B)',
      touch: 'TOUCH SPOTS',
    };
    const menuChip = document.getElementById('menu-mode-chip');
    const hudLabel = document.getElementById('hud-mode-label');
    if (menuChip) menuChip.textContent = `INPUT: ${labelMap[mode] || 'KEYBOARD'}`;
    if (hudLabel) hudLabel.textContent = mode.toUpperCase();

    const touchGrid = document.getElementById('touch-pad-grid');
    if (touchGrid) {
      touchGrid.classList.toggle('hidden', mode !== 'touch');
    }
  }

  updateGameplayHUD(state, force) {
    const {
      level,
      remainingTimeSec,
      completionPercent,
      suspicion,
      score,
      accuracy,
      combo,
      multiplier,
      feverCharge,
      teacherState,
      isCatching,
      homework,
      upcomingBeats,
      beatPulse,
      inputMode,
    } = state;

    // Timer
    const totalSec = Math.ceil(remainingTimeSec);
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    const timerEl = document.getElementById('hud-timer');
    if (timerEl.textContent !== timeStr) timerEl.textContent = timeStr;
    document.getElementById('hud-timer-box').classList.toggle('urgent', totalSec <= 15);

    document.getElementById('hud-level-badge').textContent = `${homework.assignmentLabel} • ${level.subject}`;
    document.getElementById('hud-progress-pct').textContent = `${Math.round(completionPercent)}%`;
    document.getElementById('hud-progress-bar').style.width = `${completionPercent}%`;

    const suspRound = Math.round(suspicion);
    document.getElementById('hud-suspicion-pct').textContent = `${suspRound}%`;
    const suspBar = document.getElementById('hud-suspicion-bar');
    suspBar.style.width = `${suspRound}%`;
    suspBar.classList.toggle('danger', suspRound >= 65);
    suspBar.classList.toggle('warn', suspRound >= 30 && suspRound < 65);

    document.getElementById('hud-score').textContent = String(score);
    document.getElementById('hud-accuracy').textContent = `${accuracy}%`;
    document.getElementById('hud-combo').innerHTML = `${combo} <small id="hud-mult">x${multiplier}</small>`;

    // Teacher Status Pill
    const pill = document.getElementById('hud-teacher-pill');
    const pillText = document.getElementById('hud-teacher-text');
    pill.className = 'teacher-pill';
    if (teacherState === TEACHER_STATES.LOOKING_AWAY) {
      pill.classList.add('state-away');
      pillText.textContent = 'FACING BOARD — WRITE!';
    } else if (teacherState === TEACHER_STATES.WARNING_TURN) {
      pill.classList.add('state-warn');
      pillText.textContent = 'TURNING AROUND! GET READY!';
    } else if (teacherState === TEACHER_STATES.LOOKING_AT_PLAYER) {
      pill.classList.add('state-watch');
      pillText.textContent = isCatching ? 'WATCHING YOU — HANDS OFF!' : 'LOOKING! FREEZE!';
    } else {
      pill.classList.add('state-back');
      pillText.textContent = 'TURNING BACK...';
    }

    // Touch grid visibility
    const touchGrid = document.getElementById('touch-pad-grid');
    touchGrid.classList.toggle('hidden', inputMode !== 'touch');

    // Homework Prompt & Target Action (only rebuild DOM when state changes)
    const task = homework.getCurrentTask();
    const step = homework.getCurrentStep();
    const isErrorFlash = performance.now() < homework.errorFlashUntil;
    const renderKey = `${homework.currentTaskIndex}:${homework.currentCharIndex}:${inputMode}:${isErrorFlash ? 1 : 0}`;

    if (force || renderKey !== this.lastPromptRenderKey) {
      this.lastPromptRenderKey = renderKey;
      document.getElementById('hw-assignment-name').textContent = homework.assignmentLabel;
      document.getElementById('hw-task-counter').textContent = task ? task.label : 'DONE';

      const card = document.getElementById('homework-card');
      card.classList.toggle('error-shake', isErrorFlash);

      const lineEl = document.getElementById('hw-line');
      if (task) {
        const words = [];
        let currentWord = [];
        task.steps.forEach((s, idx) => {
          if (s.isSpace) {
            if (currentWord.length) {
              words.push(currentWord);
              currentWord = [];
            }
          } else {
            let cls = 'hw-ch';
            if (s.done) cls += ' done';
            else if (idx === homework.currentCharIndex) cls += isErrorFlash ? ' active error' : ' active';
            currentWord.push(`<span class="${cls}">${s.char}</span>`);
          }
        });
        if (currentWord.length) words.push(currentWord);
        lineEl.innerHTML = words.map((w) => `<span class="hw-word">${w.join('')}</span>`).join('');
      } else {
        lineEl.textContent = 'COMPLETE!';
      }

      const caption = document.getElementById('hw-target-caption');
      const badge = document.getElementById('hw-target-badge');
      badge.className = 'target-badge';

      if (step) {
        if (inputMode === 'controller') {
          caption.textContent = 'PRESS XINPUT:';
          badge.textContent = step.button;
          badge.classList.add(`btn-${step.button.toLowerCase()}`);
        } else if (inputMode === 'touch') {
          caption.textContent = 'TAP SPOT:';
          badge.textContent = `#${step.spot + 1}`;
          badge.classList.add('mode-touch');
        } else {
          caption.textContent = 'PRESS KEY:';
          badge.textContent = step.key;
          badge.classList.add('mode-keyboard');
        }
      }

      // Highlight the matching mobile/touch spot
      touchGrid.querySelectorAll('.touch-spot').forEach((btn) => {
        const idx = Number(btn.dataset.spot);
        const isActive = step && inputMode === 'touch' && idx === step.spot;
        btn.classList.toggle('target-active', Boolean(isActive));
        btn.classList.toggle('danger-locked', Boolean(isCatching));
      });
    }

    // FNF Beat Highway rendering
    const receptor = document.getElementById('fnf-receptor');
    const pulseScale = 1 + beatPulse * 0.28;
    receptor.style.transform = `translate(-50%, -50%) scale(${pulseScale.toFixed(3)})`;
    receptor.classList.toggle('beat-lit', beatPulse > 0.55);

    const notesEl = document.getElementById('fnf-notes');
    notesEl.innerHTML = upcomingBeats
      .map((m) => {
        // Center receptor is at 22% from left; notes scroll right-to-left
        const leftPct = 22 + m.beatsAway * 42;
        if (leftPct < 2 || leftPct > 98) return '';
        const arrow = DIR_ARROWS[m.direction] || '♪';
        return `<span class="fnf-note ${m.isGolden ? 'golden' : ''}" style="left:${leftPct.toFixed(1)}%">${arrow}</span>`;
      })
      .join('');

    document.getElementById('fnf-fever-fill').style.width = `${Math.round(feverCharge)}%`;
  }

  showJudgement(label, type, points) {
    const slot = document.getElementById('hud-judgement');
    if (!slot) return;
    slot.className = `judgement-slot show j-${type}`;
    slot.textContent = points > 0 ? `${label} +${points}` : label;
    clearTimeout(this.judgementTimeout);
    this.judgementTimeout = setTimeout(() => {
      slot.classList.remove('show');
    }, 450);
  }

  showFloatingBanner(text, variant = 'warn') {
    const el = document.getElementById('hud-banner');
    if (!el) return;
    el.textContent = text;
    el.className = `floating-banner ${variant}`;
    clearTimeout(this.bannerTimeout);
    this.bannerTimeout = setTimeout(() => {
      el.classList.add('hidden');
    }, 1100);
  }

  showToast(text) {
    const el = document.getElementById('toast-bar');
    if (!el) return;
    el.textContent = text;
    el.classList.remove('hidden');
    clearTimeout(this.toastTimeout);
    this.toastTimeout = setTimeout(() => {
      el.classList.add('hidden');
    }, 2400);
  }
}
