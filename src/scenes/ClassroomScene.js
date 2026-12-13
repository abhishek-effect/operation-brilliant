import Phaser from 'phaser';
import { getLevelById } from '../config/levels.js';
import { TeacherAI, TEACHER_STATES } from '../systems/TeacherAI.js';
import { HomeworkManager } from '../systems/HomeworkManager.js';
import { RhythmSystem } from '../systems/RhythmSystem.js';
import { ScoreSystem } from '../systems/ScoreSystem.js';

export class ClassroomScene extends Phaser.Scene {
  constructor() {
    super({ key: 'ClassroomScene' });
    this.gameState = 'MENU'; // 'MENU' | 'PLAYING' | 'PAUSED' | 'ENDED'
    this.levelConfig = getLevelById(1);
    this.remainingTimeSec = 75;
    this.suspicion = 0;
    this.pencilScratchTimer = 0;
    this.lastDisplayTime = '';
    this.teacherBaseScale = 0.22;
    this.studentBaseScale = 0.72;
    this.teacherPaceX = 0;
    this.teacherCenterX = 0;
    this.teacherBaseY = 0;
    this.studentBaseX = 0;
    this.studentBaseY = 0;
    this.notebookBaseX = 0;
    this.notebookBaseY = 0;
    this.pencilRestX = 0;
    this.pencilRestY = 0;
    this.lastInputTimeMs = 0;
    this.hudSyncAccum = 0;
  }

  create() {
    this.services = this.registry.get('services');
    this.audio = this.services.audio;
    this.inputMgr = this.services.input;
    this.storage = this.services.storage;
    this.ui = this.services.ui;

    this.audio.attachScene(this);

    this.homework = new HomeworkManager();
    this.rhythm = new RhythmSystem(112);
    this.scoreSystem = new ScoreSystem();
    this.teacherAI = new TeacherAI(this.levelConfig, {
      onStateChange: (next, prev, meta) => this.handleTeacherStateChange(next, prev, meta),
      onChalkTick: () => {
        if (this.gameState === 'PLAYING') {
          this.audio.playChalkTick();
          this.spawnChalkDust();
        }
      },
    });

    this.rhythm.onBeatCallback = () => {
      this.onMusicalBeat();
    };

    this.buildClassroomEnvironment();
    this.layoutClassroom(this.scale.width, this.scale.height);

    // Wire external input & UI callbacks
    this.unsubInput = this.inputMgr.onInput((payload) => this.onPlayerAction(payload));
    this.unsubPause = this.inputMgr.onPause(() => this.togglePauseFromInput());
    this.unsubMode = this.inputMgr.onModeChange(() => {
      requestAnimationFrame(() => this.layoutClassroom(this.scale.width, this.scale.height));
    });
    this.unsubResize = (gameSize) => {
      this.layoutClassroom(gameSize.width, gameSize.height);
    };
    this.scale.on('resize', this.unsubResize);

    // Register scene API for UIManager
    this.services.sceneApi = {
      startLevel: (levelId) => this.startLevel(levelId),
      pauseGame: () => this.pauseGame(),
      resumeGame: () => this.resumeGame(),
      restartLevel: () => this.startLevel(this.levelConfig.id),
      returnToMenu: () => this.returnToMenu(),
    };

    this.events.once('shutdown', () => this.cleanup());
    this.events.once('destroy', () => this.cleanup());

    // Notify UI that engine is ready
    this.ui.onEngineReady();
  }

  cleanup() {
    this.unsubInput?.();
    this.unsubPause?.();
    this.unsubMode?.();
    if (this.unsubResize) {
      this.scale.off('resize', this.unsubResize);
    }
  }

  buildClassroomEnvironment() {
    // Background wall & floor graphics
    this.bgGraphics = this.add.graphics();

    // Windows, Door, Posters, Chalkboard, Clock, Speakers
    this.windowLeft = this.add.image(0, 0, 'px-window');
    this.doorRight = this.add.image(0, 0, 'px-door');
    this.posterLeft = this.add.image(0, 0, 'px-poster-chart');
    this.posterRight = this.add.image(0, 0, 'px-poster-rules');
    this.chalkboard = this.add.image(0, 0, 'px-chalkboard');
    this.clockFace = this.add.image(0, 0, 'px-clock');
    this.clockHands = this.add.graphics();
    this.speakerLeft = this.add.image(0, 0, 'px-speaker');
    this.speakerRight = this.add.image(0, 0, 'px-speaker');

    // Sunbeams & teacher gaze cone
    this.gazeCone = this.add.graphics();
    this.gazeCone.setAlpha(0);

    // Classmate background desks
    this.bgDesks = [
      this.add.image(0, 0, 'px-desk-small').setAlpha(0.88),
      this.add.image(0, 0, 'px-desk-small').setAlpha(0.88),
      this.add.image(0, 0, 'px-desk-small').setAlpha(0.88),
      this.add.image(0, 0, 'px-desk-small').setAlpha(0.88),
    ];

    // Teacher sprite + state FX
    this.teacherShadow = this.add.ellipse(0, 0, 74, 16, 0x000000, 0.25);
    this.teacherSprite = this.add.image(0, 0, 'teacher-left').setOrigin(0.5, 1);

    // Glasses glint & Warning exclamation bubble
    this.glintGraphics = this.add.graphics();
    this.warningBubble = this.add.container(0, 0).setVisible(false);
    const wbBg = this.add.circle(0, 0, 20, 0xfef08a).setStrokeStyle(3, 0xdc2626);
    const wbText = this.add
      .text(0, 1, '!', {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '20px',
        color: '#dc2626',
      })
      .setOrigin(0.5);
    this.warningBubble.add([wbBg, wbText]);

    // Player Student & Desk foreground
    this.studentShadow = this.add.ellipse(0, 0, 78, 18, 0x000000, 0.24);
    this.studentSprite = this.add.image(0, 0, 'student').setOrigin(0.5, 1);
    this.studentDesk = this.add.image(0, 0, 'px-desk').setOrigin(0.5, 0.5);
    this.notebook = this.add.image(0, 0, 'px-notebook').setOrigin(0.5, 0.5);
    this.inkGraphics = this.add.graphics();
    this.pencil = this.add.image(0, 0, 'px-pencil').setOrigin(0.15, 0.85).setAngle(-32);

    // Student status sweat / bubble
    this.sweatSprite = this.add.image(0, 0, 'px-sweat').setVisible(false);

    // Screen red alert vignette overlay
    this.alertOverlay = this.add.rectangle(0, 0, 100, 100, 0xef4444, 0).setDepth(40);
  }

  layoutClassroom(width, height) {
    const w = Math.max(320, width);
    const h = Math.max(420, height);
    const isPortrait = h > w * 1.05;

    // Determine unobstructed vertical playfield bounds below HUD prompt & above touch pads
    let safeTop = isPortrait ? 245 : 178;
    let safeBottom = h;
    if (this.gameState === 'PLAYING' && typeof document !== 'undefined') {
      const promptDock = document.querySelector('.prompt-dock');
      if (promptDock) {
        const rect = promptDock.getBoundingClientRect();
        if (rect.bottom > 40 && rect.bottom < h * 0.55) {
          safeTop = rect.bottom + 8;
        }
      }
      const touchGrid = document.getElementById('touch-pad-grid');
      if (touchGrid && !touchGrid.classList.contains('hidden')) {
        const rect = touchGrid.getBoundingClientRect();
        if (rect.top > h * 0.5) {
          safeBottom = rect.top - 8;
        }
      }
    }

    const stageH = Math.max(240, safeBottom - safeTop);
    const scaleUnit = Math.min(w / (isPortrait ? 410 : 940), stageH / (isPortrait ? 430 : 440));

    // Wall & Floor split inside the unobstructed stage
    const horizonY = safeTop + stageH * (isPortrait ? 0.48 : 0.48);
    this.bgGraphics.clear();

    // Wall
    this.bgGraphics.fillStyle(0xf7e6c4, 1);
    this.bgGraphics.fillRect(0, 0, w, horizonY);
    // Subtle wainscot / trim
    this.bgGraphics.fillStyle(0xe8cfa0, 1);
    this.bgGraphics.fillRect(0, horizonY - 24 * scaleUnit, w, 24 * scaleUnit);
    this.bgGraphics.fillStyle(0x9a5b32, 1);
    this.bgGraphics.fillRect(0, horizonY - 4 * scaleUnit, w, 5 * scaleUnit);

    // Floor
    this.bgGraphics.fillStyle(0xd99b66, 1);
    this.bgGraphics.fillRect(0, horizonY, w, h - horizonY);
    // Floor planks
    this.bgGraphics.lineStyle(2, 0xc4834e, 0.45);
    for (let y = horizonY + 24 * scaleUnit; y < h; y += 32 * scaleUnit) {
      this.bgGraphics.lineBetween(0, y, w, y);
    }

    // Teacher raised wooden dais near blackboard
    const daisW = Math.min(w * 0.72, 440 * scaleUnit);
    const daisH = 22 * scaleUnit;
    this.bgGraphics.fillStyle(0x8d552e, 1);
    this.bgGraphics.fillRect(w / 2 - daisW / 2, horizonY - 2 * scaleUnit, daisW, daisH);
    this.bgGraphics.fillStyle(0x693d1f, 1);
    this.bgGraphics.fillRect(w / 2 - daisW / 2, horizonY + daisH - 5 * scaleUnit, daisW, 6 * scaleUnit);

    // Chalkboard centered on back wall below safeTop
    const boardScale = Math.max(1.25, 2.05 * scaleUnit);
    const boardHalfH = (74 * boardScale) / 2;
    this.chalkboard.setScale(boardScale);
    this.chalkboard.setPosition(w / 2, Math.max(safeTop + boardHalfH + 28 * scaleUnit, horizonY - boardHalfH - 18 * scaleUnit));

    // Clock neatly above chalkboard inside safeTop..boardTop
    const clockScale = Math.max(1.05, 1.45 * scaleUnit);
    this.clockFace.setScale(clockScale);
    const clockY = Math.max(safeTop + 18 * scaleUnit, this.chalkboard.y - boardHalfH - 20 * scaleUnit);
    this.clockFace.setPosition(w / 2, clockY);

    // Speakers flanking chalkboard (pulsing to FNF beat!)
    const spkScale = Math.max(1.05, 1.65 * scaleUnit);
    this.speakerBaseScale = spkScale;
    this.speakerLeft.setScale(spkScale);
    this.speakerRight.setScale(spkScale);
    this.speakerLeft.setPosition(
      this.chalkboard.x - (160 * boardScale) / 2 - 22 * scaleUnit,
      this.chalkboard.y - 24 * scaleUnit
    );
    this.speakerRight.setPosition(
      this.chalkboard.x + (160 * boardScale) / 2 + 22 * scaleUnit,
      this.chalkboard.y - 24 * scaleUnit
    );

    // Posters & Windows/Door if horizontal room allows
    const wallSideOffset = (160 * boardScale) / 2 + 70 * scaleUnit;
    const posterScale = Math.max(1.0, 1.4 * scaleUnit);
    this.posterLeft.setScale(posterScale);
    this.posterRight.setScale(posterScale);

    if (w > 640) {
      this.posterLeft.setVisible(true).setPosition(w / 2 - wallSideOffset, this.chalkboard.y + 8 * scaleUnit);
      this.posterRight.setVisible(true).setPosition(w / 2 + wallSideOffset, this.chalkboard.y + 8 * scaleUnit);
      this.windowLeft
        .setVisible(true)
        .setScale(1.7 * scaleUnit)
        .setPosition(Math.max(44 * scaleUnit, w * 0.08), horizonY - 76 * scaleUnit);
      this.doorRight
        .setVisible(true)
        .setScale(1.7 * scaleUnit)
        .setPosition(Math.min(w - 44 * scaleUnit, w * 0.92), horizonY - 68 * scaleUnit);
    } else {
      this.posterLeft.setVisible(false);
      this.posterRight.setVisible(false);
      this.windowLeft.setVisible(false);
      this.doorRight.setVisible(false);
    }

    // Background classmate desks
    const bgDeskScale = Math.max(1.2, 1.7 * scaleUnit);
    const deskRowY = horizonY + stageH * 0.16;
    const deskOffsets = isPortrait ? [-0.31, 0.31, -0.34, 0.34] : [-0.28, 0.28, -0.15, 0.15];
    const deskRows = [deskRowY, deskRowY, deskRowY + 48 * scaleUnit, deskRowY + 48 * scaleUnit];
    this.bgDesks.forEach((d, idx) => {
      d.setScale(bgDeskScale);
      d.setPosition(w / 2 + w * deskOffsets[idx], deskRows[idx]);
      d.setVisible(!isPortrait || idx < 2);
    });

    // Teacher positioning
    this.teacherCenterX = w / 2;
    this.teacherBaseY = horizonY + 15 * scaleUnit;
    this.teacherBaseScale = Math.max(0.1, 0.15 * scaleUnit);
    this.teacherSprite.setScale(this.teacherBaseScale);
    this.teacherSprite.setPosition(this.teacherCenterX + this.teacherPaceX, this.teacherBaseY);
    this.teacherShadow
      .setPosition(this.teacherSprite.x, this.teacherBaseY - 2)
      .setScale(scaleUnit);

    // Student & foreground desk positioning cleanly above safeBottom
    this.studentBaseX = w / 2;
    this.studentBaseY = safeBottom - 26 * scaleUnit;
    this.studentBaseScale = Math.max(0.52, 0.78 * scaleUnit);

    this.studentSprite.setScale(this.studentBaseScale);
    this.studentSprite.setPosition(this.studentBaseX, this.studentBaseY);
    this.studentShadow
      .setPosition(this.studentBaseX, this.studentBaseY - 3)
      .setScale(scaleUnit);

    // Desk right in front of student's lower torso
    const deskScale = Math.max(1.55, 2.2 * scaleUnit);
    this.studentDesk.setScale(deskScale);
    this.studentDesk.setPosition(this.studentBaseX, this.studentBaseY - 8 * scaleUnit);

    // Open notebook & pencil on student's desk
    const nbScale = Math.max(1.2, 1.7 * scaleUnit);
    this.notebookBaseX = this.studentDesk.x;
    this.notebookBaseY = this.studentDesk.y - 11 * scaleUnit;
    this.notebook.setScale(nbScale);
    this.notebook.setPosition(this.notebookBaseX, this.notebookBaseY);

    this.pencilRestX = this.notebookBaseX + 11 * scaleUnit;
    this.pencilRestY = this.notebookBaseY - 4 * scaleUnit;
    this.pencil.setScale(nbScale * 0.85);
    this.pencil.setPosition(this.pencilRestX, this.pencilRestY);

    this.sweatSprite.setScale(Math.max(1.4, 2.0 * scaleUnit));
    this.sweatSprite.setPosition(this.studentBaseX + 40 * scaleUnit, this.studentBaseY - 102 * scaleUnit);

    // Alert overlay covers viewport
    this.alertOverlay.setPosition(w / 2, h / 2).setSize(w, h);

    this.redrawNotebookInk();
  }

  startLevel(levelId) {
    this.audio.unlock();
    this.levelConfig = getLevelById(levelId);
    this.gameState = 'PLAYING';
    this.remainingTimeSec = this.levelConfig.timeLimit;
    this.suspicion = 0;
    this.teacherPaceX = 0;

    this.homework.generateForLevel(this.levelConfig);
    this.rhythm.reset(this.levelConfig.bpm);
    this.scoreSystem.reset();
    this.teacherAI.reset(this.levelConfig);
    this.inputMgr.enabled = true;

    this.applyTeacherVisuals(true);
    this.sweatSprite.setVisible(false);
    this.warningBubble.setVisible(false);
    this.gazeCone.clear();
    this.alertOverlay.setAlpha(0);
    this.redrawNotebookInk();
    this.audio.playMusic(this.levelConfig.musicKey);
    this.syncHUD(true);
    requestAnimationFrame(() => this.layoutClassroom(this.scale.width, this.scale.height));
  }

  returnToMenu() {
    this.gameState = 'MENU';
    this.inputMgr.enabled = false;
    this.audio.stopMusic();
    this.gazeCone.clear();
    this.warningBubble.setVisible(false);
    this.sweatSprite.setVisible(false);
    this.alertOverlay.setAlpha(0);
    this.teacherAI.reset(getLevelById(1));
    this.applyTeacherVisuals(true);
  }

  togglePauseFromInput() {
    if (this.gameState === 'PLAYING') {
      this.pauseGame();
      this.ui.showPauseModal();
    } else if (this.gameState === 'PAUSED') {
      this.resumeGame();
      this.ui.hidePauseModal();
    }
  }

  pauseGame() {
    if (this.gameState !== 'PLAYING') return;
    this.gameState = 'PAUSED';
    this.inputMgr.enabled = false;
    this.audio.pauseMusic();
  }

  resumeGame() {
    if (this.gameState !== 'PAUSED') return;
    this.gameState = 'PLAYING';
    this.inputMgr.enabled = true;
    this.audio.resumeMusic();
  }

  handleTeacherStateChange(nextState, prevState, meta) {
    if (this.gameState !== 'PLAYING') return;

    if (nextState === TEACHER_STATES.WARNING_TURN) {
      this.audio.playAlert();
      this.warningBubble.setVisible(true);
      this.warningBubble.setScale(0.3);
      this.tweens.add({
        targets: this.warningBubble,
        scaleX: 1.15,
        scaleY: 1.15,
        duration: 180,
        ease: 'Back.easeOut',
        yoyo: false,
      });
      if (meta?.isFakeOut) {
        this.ui.showFloatingBanner('SHE HEARD SOMETHING!', 'warn');
      }
    } else if (nextState === TEACHER_STATES.LOOKING_AT_PLAYER) {
      this.warningBubble.setVisible(false);
      this.audio.playTeacherTurn();
      this.animateTeacherTurnToFront();
      this.sweatSprite.setVisible(true);
    } else if (nextState === TEACHER_STATES.TURNING_BACK) {
      this.audio.playTeacherTurnBack();
      this.animateTeacherTurnToBoard();
      this.sweatSprite.setVisible(false);
    } else if (nextState === TEACHER_STATES.LOOKING_AWAY) {
      this.gazeCone.clear();
      this.glintGraphics.clear();
      this.applyTeacherVisuals(true);
    }
  }

  animateTeacherTurnToFront() {
    this.tweens.killTweensOf(this.teacherSprite);
    this.tweens.add({
      targets: this.teacherSprite,
      scaleX: this.teacherBaseScale * 0.14,
      duration: 95,
      ease: 'Quad.easeIn',
      onComplete: () => {
        this.teacherSprite.setTexture('teacher-front');
        this.teacherSprite.setTint(0xffffff);
        this.tweens.add({
          targets: this.teacherSprite,
          scaleX: this.teacherBaseScale * 1.06,
          duration: 130,
          ease: 'Back.easeOut',
          onComplete: () => {
            this.teacherSprite.setScale(this.teacherBaseScale);
            this.flashGlassesGlint();
          },
        });
      },
    });
  }

  animateTeacherTurnToBoard() {
    this.tweens.killTweensOf(this.teacherSprite);
    const sideKey = this.teacherAI.lookingDir < 0 ? 'teacher-left' : 'teacher-right';
    this.tweens.add({
      targets: this.teacherSprite,
      scaleX: this.teacherBaseScale * 0.16,
      duration: 120,
      ease: 'Quad.easeIn',
      onComplete: () => {
        this.teacherSprite.setTexture(sideKey);
        this.teacherSprite.setTint(0xe8eef5);
        this.tweens.add({
          targets: this.teacherSprite,
          scaleX: this.teacherBaseScale,
          duration: 140,
          ease: 'Quad.easeOut',
        });
      },
    });
  }

  flashGlassesGlint() {
    if (this.gameState !== 'PLAYING') return;
    const gx = this.teacherSprite.x;
    const gy = this.teacherSprite.y - this.teacherSprite.displayHeight * 0.68;
    this.glintGraphics.clear();
    this.glintGraphics.fillStyle(0xffffff, 0.95);
    this.glintGraphics.fillRect(gx - 22, gy - 2, 44, 4);
    this.glintGraphics.fillRect(gx - 2, gy - 14, 4, 28);
    this.tweens.add({
      targets: this.glintGraphics,
      alpha: 0,
      duration: 280,
      onComplete: () => {
        this.glintGraphics.clear();
        this.glintGraphics.setAlpha(1);
      },
    });
  }

  applyTeacherVisuals(immediate = false) {
    const state = this.teacherAI.state;
    if (state === TEACHER_STATES.LOOKING_AWAY) {
      const sideKey = this.teacherAI.lookingDir < 0 ? 'teacher-left' : 'teacher-right';
      if (this.teacherSprite.texture.key !== sideKey) {
        this.teacherSprite.setTexture(sideKey);
      }
      this.teacherSprite.setTint(0xe8eef5);
      if (immediate) {
        this.teacherSprite.setScale(this.teacherBaseScale);
      }
    } else if (state === TEACHER_STATES.LOOKING_AT_PLAYER) {
      if (this.teacherSprite.texture.key !== 'teacher-front' && immediate) {
        this.teacherSprite.setTexture('teacher-front');
      }
      this.teacherSprite.setTint(0xffffff);
    }
  }

  onMusicalBeat() {
    if (this.gameState !== 'PLAYING' && this.gameState !== 'MENU') return;

    // FNF beat bop on speakers and student!
    [this.speakerLeft, this.speakerRight].forEach((spk) => {
      if (!spk || !this.speakerBaseScale) return;
      spk.setScale(this.speakerBaseScale * 1.14);
      this.tweens.add({
        targets: spk,
        scaleX: this.speakerBaseScale,
        scaleY: this.speakerBaseScale,
        duration: 180,
        ease: 'Quad.easeOut',
      });
    });

    if (this.teacherAI.state !== TEACHER_STATES.LOOKING_AT_PLAYER || this.gameState === 'MENU') {
      this.studentSprite.setScale(this.studentBaseScale * 1.04, this.studentBaseScale * 0.95);
      this.tweens.add({
        targets: this.studentSprite,
        scaleX: this.studentBaseScale,
        scaleY: this.studentBaseScale,
        duration: 160,
        ease: 'Quad.easeOut',
      });
    }
  }

  onPlayerAction(payload) {
    if (this.gameState !== 'PLAYING') return;

    this.audio.unlock();
    this.lastInputTimeMs = performance.now();

    // Check if teacher catches the player typing/pressing/tapping!
    if (this.teacherAI.isCatching()) {
      this.triggerSuspicionPenalty(this.levelConfig.suspicion.caughtInput);
      return;
    }

    const res = this.homework.handleInput(payload, this.lastInputTimeMs);
    if (res.matched) {
      const assist = this.storage.getSettings().rhythmAssist;
      const rhythmRes = this.rhythm.judgeInput(assist);
      const gained = this.scoreSystem.addCharacterPoints(rhythmRes);

      if (res.completedTask) {
        this.scoreSystem.addTaskCompleteBonus(this.homework.currentTaskIndex);
      }

      this.audio.playKeystroke(rhythmRes.judgement);
      this.animatePencilWrite(rhythmRes.judgement);
      this.redrawNotebookInk();

      // Fever bonus character!
      if (rhythmRes.bonusInk && !this.homework.isAllComplete()) {
        this.homework.grantBonusCharacter();
        this.audio.playBeatBonus();
        this.redrawNotebookInk();
        this.ui.showJudgement('FEVER +1!', 'fever', gained);
      } else {
        this.ui.showJudgement(rhythmRes.judgement, rhythmRes.judgement.toLowerCase(), gained);
      }

      if (this.homework.isAllComplete()) {
        this.handleVictory();
        return;
      }
    } else {
      // Wrong key/button/spot
      this.rhythm.breakCombo();
      this.audio.playError();
      this.suspicion = Math.min(100, this.suspicion + this.levelConfig.suspicion.wrongInput * 0.35);
      this.cameras.main.shake(90, 0.003);
      this.ui.showJudgement('MISS!', 'miss', 0);
    }

    this.syncHUD(true);
  }

  triggerSuspicionPenalty(amount) {
    this.suspicion = Math.min(100, this.suspicion + amount);
    this.rhythm.breakCombo();
    this.audio.playSuspicionTick(this.suspicion / 100);

    // Visual feedback
    this.cameras.main.shake(150, 0.008);
    this.alertOverlay.setAlpha(0.36);
    this.tweens.add({
      targets: this.alertOverlay,
      alpha: 0,
      duration: 260,
    });
    this.ui.showJudgement('STOP!!', 'caught', 0);

    if (this.suspicion >= 100) {
      this.handleGameOver('CAUGHT');
    } else {
      this.syncHUD(true);
    }
  }

  animatePencilWrite(judgement) {
    this.pencilScratchTimer = 220;
    const jitterX = (Math.random() - 0.5) * 14;
    const jitterY = (Math.random() - 0.5) * 6;
    this.pencil.setPosition(this.pencilRestX + jitterX, this.pencilRestY + jitterY);
    this.pencil.setAngle(judgement === 'PERFECT' ? -18 : -38);

    if (judgement === 'PERFECT' || judgement === 'GOOD') {
      this.spawnWriteSpark(this.notebookBaseX + jitterX, this.notebookBaseY - 6, judgement === 'PERFECT');
    }
  }

  spawnWriteSpark(x, y, isGold) {
    const spark = this.add.image(x, y, 'px-spark').setScale(isGold ? 2.2 : 1.5);
    if (!isGold) spark.setTint(0x4ade80);
    this.tweens.add({
      targets: spark,
      y: y - 28 - Math.random() * 14,
      x: x + (Math.random() - 0.5) * 26,
      alpha: 0,
      scale: 0.4,
      duration: 320,
      onComplete: () => spark.destroy(),
    });
  }

  spawnChalkDust() {
    const dust = this.add
      .image(this.teacherSprite.x + this.teacherAI.lookingDir * 14, this.teacherSprite.y - 60, 'px-chalk-dust')
      .setScale(1.6)
      .setAlpha(0.75);
    this.tweens.add({
      targets: dust,
      y: dust.y + 18,
      x: dust.x + (Math.random() - 0.5) * 18,
      alpha: 0,
      duration: 420,
      onComplete: () => dust.destroy(),
    });
  }

  redrawNotebookInk() {
    if (!this.inkGraphics) return;
    this.inkGraphics.clear();
    const pct = this.homework ? this.homework.getCompletionPercent() : 0;
    if (pct <= 0) return;

    const nbW = this.notebook.displayWidth;
    const nbH = this.notebook.displayHeight;
    const leftX = this.notebook.x - nbW * 0.36;
    const rightX = this.notebook.x + nbW * 0.08;
    const topY = this.notebook.y - nbH * 0.3;

    const totalLines = 10;
    const filledLines = Math.ceil((pct / 100) * totalLines);
    this.inkGraphics.fillStyle(0x1d4ed8, 0.85);

    for (let i = 0; i < filledLines; i++) {
      const isRightPage = i >= 5;
      const row = i % 5;
      const lx = isRightPage ? rightX : leftX;
      const ly = topY + row * (nbH * 0.13);
      const lineW = nbW * (i === filledLines - 1 ? 0.18 : 0.28);
      this.inkGraphics.fillRect(lx, ly, lineW, Math.max(2, nbH * 0.045));
    }
  }

  handleVictory() {
    this.gameState = 'ENDED';
    this.inputMgr.enabled = false;
    this.audio.stopMusic();
    this.audio.playVictory();
    this.gazeCone.clear();

    const result = this.scoreSystem.finalizeWin({
      remainingTimeSec: this.remainingTimeSec,
      accuracyPercent: this.homework.getAccuracyPercent(),
      maxCombo: this.rhythm.maxCombo,
      levelConfig: this.levelConfig,
    });

    this.storage.recordLevelWin(this.levelConfig.id, result);
    this.syncHUD(true);
    this.ui.showVictoryModal(this.levelConfig, result);
  }

  handleGameOver(reason) {
    this.gameState = 'ENDED';
    this.inputMgr.enabled = false;
    this.audio.stopMusic();

    if (reason === 'CAUGHT') {
      this.audio.playCaught();
      this.teacherSprite.setTexture('teacher-front');
      this.tweens.add({
        targets: this.teacherSprite,
        scaleX: this.teacherBaseScale * 1.28,
        scaleY: this.teacherBaseScale * 1.28,
        duration: 240,
        ease: 'Back.easeOut',
      });
    } else {
      this.audio.playDefeat();
    }

    this.syncHUD(true);
    this.ui.showGameOverModal(reason, {
      score: this.scoreSystem.score,
      completion: Math.round(this.homework.getCompletionPercent()),
      accuracy: this.homework.getAccuracyPercent(),
      maxCombo: this.rhythm.maxCombo,
      level: this.levelConfig,
    });
  }

  update(time, delta) {
    // Always poll gamepads so pressing any button switches to controller even in menus
    this.inputMgr.pollGamepads();

    if (this.gameState === 'MENU') {
      this.rhythm.update(delta, null);
      this.updateClockHands(0.15);
      return;
    }

    if (this.gameState !== 'PLAYING') return;

    // 1. Timer countdown
    this.remainingTimeSec = Math.max(0, this.remainingTimeSec - delta / 1000);
    if (this.remainingTimeSec <= 0) {
      this.handleGameOver('TIME');
      return;
    }

    // 2. Rhythm clock synced with music
    this.rhythm.update(delta, this.audio.getMusicTimeMs());

    // 3. Teacher state machine & pacing
    this.teacherAI.update(delta);
    this.updateTeacherMotion(delta);

    // 4. Suspicion natural recovery when safe/behaving
    if (this.suspicion > 0 && !this.teacherAI.isCatching()) {
      this.suspicion = Math.max(0, this.suspicion - (this.levelConfig.suspicion.decayPerSec * delta) / 1000);
    } else if (this.suspicion > 0 && this.teacherAI.isCatching()) {
      // Slower recovery while teacher is staring
      this.suspicion = Math.max(0, this.suspicion - (this.levelConfig.suspicion.decayPerSec * 0.35 * delta) / 1000);
    }

    // 5. Pencil return to rest
    if (this.pencilScratchTimer > 0) {
      this.pencilScratchTimer -= delta;
      if (this.pencilScratchTimer <= 0) {
        this.pencil.setPosition(this.pencilRestX, this.pencilRestY);
        this.pencil.setAngle(-32);
      }
    }

    // 6. Clock hands tick toward deadline
    const progressElapsed = 1 - this.remainingTimeSec / this.levelConfig.timeLimit;
    this.updateClockHands(progressElapsed);

    // 7. Update HUD smoothly (~30fps for FNF beat bar + stats)
    this.hudSyncAccum += delta;
    if (this.hudSyncAccum >= 32) {
      this.hudSyncAccum = 0;
      this.syncHUD(false);
    }
  }

  updateTeacherMotion(delta) {
    const state = this.teacherAI.state;

    if (state === TEACHER_STATES.LOOKING_AWAY) {
      // Gentle pacing near the blackboard
      const paceSpeed = 0.032;
      this.teacherPaceX += this.teacherAI.lookingDir * paceSpeed * delta;
      const maxPace = Math.min(70, this.scale.width * 0.09);
      if (Math.abs(this.teacherPaceX) > maxPace) {
        this.teacherPaceX = Math.sign(this.teacherPaceX) * maxPace;
        this.teacherAI.lookingDir *= -1;
      }
      this.applyTeacherVisuals(false);
    }

    const bob =
      state === TEACHER_STATES.LOOKING_AWAY
        ? Math.sin(performance.now() * 0.008) * 2.2
        : state === TEACHER_STATES.WARNING_TURN
          ? Math.sin(performance.now() * 0.05) * 2.5
          : 0;

    this.teacherSprite.setPosition(this.teacherCenterX + this.teacherPaceX, this.teacherBaseY + bob);
    this.teacherShadow.setPosition(this.teacherSprite.x, this.teacherBaseY - 2);

    // Position warning bubble beside teacher's head so it stays cleanly below HUD
    if (this.warningBubble.visible) {
      this.warningBubble.setPosition(
        this.teacherSprite.x + Math.max(36, this.teacherSprite.displayWidth * 0.65),
        this.teacherSprite.y - this.teacherSprite.displayHeight * 0.82
      );
    }

    // Draw menacing red/amber vision cone when teacher is staring
    this.gazeCone.clear();
    if (state === TEACHER_STATES.LOOKING_AT_PLAYER) {
      const originX = this.teacherSprite.x;
      const originY = this.teacherSprite.y - this.teacherSprite.displayHeight * 0.62;
      const spread = this.scale.width * 0.28;
      const pulseAlpha = 0.14 + Math.sin(performance.now() * 0.015) * 0.04;
      this.gazeCone.fillStyle(0xef4444, pulseAlpha);
      this.gazeCone.fillTriangle(
        originX,
        originY,
        this.studentBaseX - spread,
        this.studentBaseY + 25,
        this.studentBaseX + spread,
        this.studentBaseY + 25
      );
    }
  }

  updateClockHands(progress01) {
    if (!this.clockFace || !this.clockHands) return;
    this.clockHands.clear();
    const cx = this.clockFace.x;
    const cy = this.clockFace.y;
    const r = this.clockFace.displayWidth * 0.32;

    const minuteAngle = -Math.PI / 2 + progress01 * Math.PI * 2;
    const hourAngle = -Math.PI / 2 + progress01 * Math.PI * 0.5;

    this.clockHands.lineStyle(2, 0x1e293b, 1);
    this.clockHands.lineBetween(cx, cy, cx + Math.cos(hourAngle) * r * 0.58, cy + Math.sin(hourAngle) * r * 0.58);
    this.clockHands.lineStyle(2, 0xdc2626, 1);
    this.clockHands.lineBetween(cx, cy, cx + Math.cos(minuteAngle) * r * 0.9, cy + Math.sin(minuteAngle) * r * 0.9);
  }

  syncHUD(force) {
    this.ui.updateGameplayHUD(
      {
        level: this.levelConfig,
        remainingTimeSec: this.remainingTimeSec,
        completionPercent: this.homework.getCompletionPercent(),
        suspicion: this.suspicion,
        score: this.scoreSystem.score,
        accuracy: this.homework.getAccuracyPercent(),
        combo: this.rhythm.combo,
        multiplier: this.rhythm.getScoreMultiplier(),
        feverCharge: this.rhythm.feverCharge,
        teacherState: this.teacherAI.state,
        isCatching: this.teacherAI.isCatching(),
        homework: this.homework,
        upcomingBeats: this.rhythm.getUpcomingBeats(4),
        beatPhase: this.rhythm.getBeatPhase(),
        beatPulse: this.rhythm.beatPulse,
        inputMode: this.inputMgr.activeMode,
      },
      force
    );
  }
}
