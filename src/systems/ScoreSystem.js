/**
 * ScoreSystem tracks live points and computes end-of-level rank & breakdown.
 */

export class ScoreSystem {
  constructor() {
    this.score = 0;
    this.basePoints = 0;
    this.rhythmBonusPoints = 0;
  }

  reset() {
    this.score = 0;
    this.basePoints = 0;
    this.rhythmBonusPoints = 0;
  }

  addCharacterPoints(rhythmResult) {
    const base = 100;
    const mult = rhythmResult.scoreMultiplier;
    const rhythmFactor = rhythmResult.multiplierBonus;
    const totalGain = Math.round(base * mult * rhythmFactor);
    const rhythmPart = Math.max(0, totalGain - base);

    this.basePoints += base;
    this.rhythmBonusPoints += rhythmPart;
    this.score += totalGain;

    return totalGain;
  }

  addTaskCompleteBonus(taskIndex) {
    const bonus = 250 + taskIndex * 50;
    this.score += bonus;
    return bonus;
  }

  finalizeWin({ remainingTimeSec, accuracyPercent, maxCombo, levelConfig }) {
    const timeBonus = Math.round(Math.max(0, remainingTimeSec) * 35);
    const accuracyBonus = Math.round(accuracyPercent * 12);
    const comboBonus = Math.round(maxCombo * 25);
    const finalScore = this.score + timeBonus + accuracyBonus + comboBonus;

    const ranks = levelConfig.ranks || { S: 5000, A: 3500, B: 2200 };
    let rank = 'C';
    if (finalScore >= ranks.S && accuracyPercent >= 88) rank = 'S';
    else if (finalScore >= ranks.A && accuracyPercent >= 75) rank = 'A';
    else if (finalScore >= ranks.B) rank = 'B';

    return {
      score: finalScore,
      basePoints: this.basePoints,
      rhythmBonusPoints: this.rhythmBonusPoints,
      timeBonus,
      accuracyBonus,
      comboBonus,
      accuracy: accuracyPercent,
      maxCombo,
      rank,
    };
  }
}
