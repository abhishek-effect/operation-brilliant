/**
 * RhythmSystem implements Friday Night Funkin'-inspired beat synchronization,
 * timing judgements (PERFECT / GOOD / OK), combo multipliers, and bonus beat notes.
 */

export const RHYTHM_DIRECTIONS = ['LEFT', 'DOWN', 'UP', 'RIGHT'];

export class RhythmSystem {
  constructor(bpm = 120) {
    this.setBpm(bpm);
    this.elapsedMs = 0;
    this.lastBeatIndex = -1;
    this.beatPulse = 0; // 1.0 on beat, decays smoothly to 0
    this.combo = 0;
    this.maxCombo = 0;
    this.perfectCount = 0;
    this.goodCount = 0;
    this.okCount = 0;
    this.feverCharge = 0; // 0..100
    this.onBeatCallback = null;
  }

  setBpm(bpm) {
    this.bpm = Math.max(60, bpm || 120);
    this.beatMs = 60000 / this.bpm;
  }

  reset(bpm) {
    this.setBpm(bpm);
    this.elapsedMs = 0;
    this.lastBeatIndex = -1;
    this.beatPulse = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.perfectCount = 0;
    this.goodCount = 0;
    this.okCount = 0;
    this.feverCharge = 0;
  }

  update(deltaMs, musicTimeMs = null) {
    if (musicTimeMs !== null && Number.isFinite(musicTimeMs) && musicTimeMs > 0) {
      // Smoothly track music playback clock, handling loops cleanly
      if (musicTimeMs + 500 < this.elapsedMs) {
        this.lastBeatIndex = Math.floor(musicTimeMs / this.beatMs) - 1;
      }
      this.elapsedMs = musicTimeMs;
    } else {
      this.elapsedMs += deltaMs;
    }

    const currentBeat = Math.floor(this.elapsedMs / this.beatMs);
    if (currentBeat > this.lastBeatIndex) {
      this.lastBeatIndex = currentBeat;
      this.beatPulse = 1;
      this.onBeatCallback?.(currentBeat, this.getBeatDirection(currentBeat));
    } else {
      this.beatPulse = Math.max(0, this.beatPulse - deltaMs / 240);
    }
  }

  getBeatPhase() {
    return (this.elapsedMs % this.beatMs) / this.beatMs;
  }

  getBeatDirection(beatIdx = this.lastBeatIndex) {
    const safeIdx = Math.max(0, beatIdx);
    return RHYTHM_DIRECTIONS[safeIdx % RHYTHM_DIRECTIONS.length];
  }

  /**
   * Returns upcoming beat offsets in [-0.25, +1.5] beats for the FNF note highway UI.
   */
  getUpcomingBeats(count = 4) {
    const exactBeat = this.elapsedMs / this.beatMs;
    const base = Math.floor(exactBeat);
    const markers = [];
    for (let i = 0; i <= count; i++) {
      const idx = base + i;
      const beatsAway = idx - exactBeat;
      markers.push({
        beatIndex: idx,
        beatsAway,
        direction: this.getBeatDirection(idx),
        isGolden: idx > 0 && idx % 4 === 0,
      });
    }
    return markers;
  }

  /**
   * Evaluates how close the player's input is to the nearest beat.
   */
  judgeInput(assistEnabled = true) {
    const mod = this.elapsedMs % this.beatMs;
    const distMs = Math.min(mod, this.beatMs - mod);

    const perfectWindow = assistEnabled ? 115 : 85;
    const goodWindow = assistEnabled ? 195 : 155;

    let judgement = 'OK';
    let multiplierBonus = 1.0;

    if (distMs <= perfectWindow) {
      judgement = 'PERFECT';
      multiplierBonus = 2.0;
      this.combo += 2;
      this.perfectCount += 1;
      this.feverCharge = Math.min(100, this.feverCharge + 22);
    } else if (distMs <= goodWindow) {
      judgement = 'GOOD';
      multiplierBonus = 1.45;
      this.combo += 1;
      this.goodCount += 1;
      this.feverCharge = Math.min(100, this.feverCharge + 12);
    } else {
      this.okCount += 1;
      // Normal typing still succeeds cleanly and gently keeps combo at >= 1
      this.combo = Math.max(1, this.combo);
      this.feverCharge = Math.max(0, this.feverCharge - 4);
    }

    this.maxCombo = Math.max(this.maxCombo, this.combo);

    let bonusInk = false;
    if (judgement === 'PERFECT' && this.feverCharge >= 100) {
      this.feverCharge = 0;
      bonusInk = true;
    }

    return {
      judgement,
      distMs: Math.round(distMs),
      multiplierBonus,
      combo: this.combo,
      scoreMultiplier: this.getScoreMultiplier(),
      bonusInk,
      direction: this.getBeatDirection(Math.round(this.elapsedMs / this.beatMs)),
    };
  }

  breakCombo() {
    this.combo = 0;
    this.feverCharge = Math.max(0, this.feverCharge - 25);
  }

  getScoreMultiplier() {
    if (this.combo >= 30) return 8;
    if (this.combo >= 20) return 6;
    if (this.combo >= 12) return 4;
    if (this.combo >= 6) return 3;
    if (this.combo >= 2) return 2;
    return 1;
  }
}
