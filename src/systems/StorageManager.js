/**
 * Persistent save data for settings and level progression using localStorage.
 */

const STORAGE_KEY = 'operation_brilliant_save_v1';

const DEFAULT_SAVE = {
  settings: {
    masterVolume: 0.85,
    musicVolume: 0.65,
    sfxVolume: 0.9,
    muted: false,
    rhythmAssist: true,
    preferredInput: 'auto', // 'auto' | 'keyboard' | 'controller' | 'touch'
  },
  progression: {
    unlockedLevel: 1,
    levels: {}, // { [levelId]: { completed, bestScore, bestRank, bestAccuracy } }
  },
};

export class StorageManager {
  constructor() {
    this.data = this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_SAVE);
      const parsed = JSON.parse(raw);
      return {
        settings: { ...DEFAULT_SAVE.settings, ...(parsed.settings || {}) },
        progression: {
          unlockedLevel: Math.max(1, parsed.progression?.unlockedLevel || 1),
          levels: parsed.progression?.levels || {},
        },
      };
    } catch {
      return structuredClone(DEFAULT_SAVE);
    }
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore storage quota errors in restricted/incognito browsers.
    }
  }

  getSettings() {
    return this.data.settings;
  }

  updateSettings(partial) {
    this.data.settings = { ...this.data.settings, ...partial };
    this.save();
    return this.data.settings;
  }

  getProgression() {
    return this.data.progression;
  }

  recordLevelWin(levelId, result, totalLevels = 5) {
    const prev = this.data.progression.levels[levelId] || {
      completed: false,
      bestScore: 0,
      bestRank: 'C',
      bestAccuracy: 0,
    };

    const rankOrder = { S: 4, A: 3, B: 2, C: 1 };
    const betterRank =
      (rankOrder[result.rank] || 0) >= (rankOrder[prev.bestRank] || 0)
        ? result.rank
        : prev.bestRank;

    this.data.progression.levels[levelId] = {
      completed: true,
      bestScore: Math.max(prev.bestScore, result.score),
      bestRank: betterRank,
      bestAccuracy: Math.max(prev.bestAccuracy, result.accuracy),
    };

    if (levelId >= this.data.progression.unlockedLevel && levelId < totalLevels) {
      this.data.progression.unlockedLevel = levelId + 1;
    }

    this.save();
  }

  unlockAllLevels(totalLevels = 5) {
    this.data.progression.unlockedLevel = totalLevels;
    this.save();
  }

  resetAll() {
    this.data = structuredClone(DEFAULT_SAVE);
    this.save();
  }
}
