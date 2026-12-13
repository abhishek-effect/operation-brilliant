/**
 * TeacherAI state machine controlling the teacher's inspection loop:
 * LOOKING_AWAY -> WARNING_TURN -> LOOKING_AT_PLAYER -> TURNING_BACK -> LOOKING_AWAY
 * Durations vary randomly each cycle so patterns cannot be memorized.
 */

export const TEACHER_STATES = {
  LOOKING_AWAY: 'LOOKING_AWAY',
  WARNING_TURN: 'WARNING_TURN',
  LOOKING_AT_PLAYER: 'LOOKING_AT_PLAYER',
  TURNING_BACK: 'TURNING_BACK',
};

function randomRange(min, max) {
  return min + Math.random() * (max - min);
}

export class TeacherAI {
  constructor(levelConfig, callbacks = {}) {
    this.config = levelConfig.teacher;
    this.callbacks = callbacks;
    this.state = TEACHER_STATES.LOOKING_AWAY;
    this.stateElapsedMs = 0;
    this.stateDurationMs = 2600; // Initial safe grace window on level start
    this.turnProgress = 0; // 0 = facing board, 1 = facing player
    this.lookingDir = -1; // -1 left, +1 right while writing on board
    this.paceTimerMs = 0;
    this.paceChangeMs = 1300;
    this.didFakeOut = false;
    this.cyclesCompleted = 0;
  }

  reset(levelConfig) {
    this.config = levelConfig.teacher;
    this.state = TEACHER_STATES.LOOKING_AWAY;
    this.stateElapsedMs = 0;
    this.stateDurationMs = randomRange(
      Math.max(2200, this.config.awayMinMs),
      Math.max(3200, this.config.awayMaxMs)
    );
    this.turnProgress = 0;
    this.lookingDir = Math.random() < 0.5 ? -1 : 1;
    this.paceTimerMs = 0;
    this.paceChangeMs = randomRange(900, 1700);
    this.didFakeOut = false;
    this.cyclesCompleted = 0;
  }

  /**
   * Returns true if the teacher will catch player actions right now
   * (respecting a fair human-reaction grace window at the start of LOOKING_AT_PLAYER).
   */
  isCatching() {
    if (this.state !== TEACHER_STATES.LOOKING_AT_PLAYER) return false;
    return this.stateElapsedMs >= this.config.graceMs;
  }

  update(deltaMs) {
    this.stateElapsedMs += deltaMs;

    switch (this.state) {
      case TEACHER_STATES.LOOKING_AWAY: {
        this.turnProgress = 0;
        this.paceTimerMs += deltaMs;
        if (this.paceTimerMs >= this.paceChangeMs) {
          this.paceTimerMs = 0;
          this.paceChangeMs = randomRange(850, 1800);
          if (Math.random() < 0.65) {
            this.lookingDir *= -1;
          }
          this.callbacks.onChalkTick?.();
        }
        if (this.stateElapsedMs >= this.stateDurationMs) {
          this.transitionTo(TEACHER_STATES.WARNING_TURN);
        }
        break;
      }

      case TEACHER_STATES.WARNING_TURN: {
        // Subtle head/shoulder twitch before committing to the turn
        const ratio = Math.min(1, this.stateElapsedMs / this.stateDurationMs);
        this.turnProgress = ratio * 0.22;
        if (this.stateElapsedMs >= this.stateDurationMs) {
          this.transitionTo(TEACHER_STATES.LOOKING_AT_PLAYER);
        }
        break;
      }

      case TEACHER_STATES.LOOKING_AT_PLAYER: {
        const turnInMs = 220;
        this.turnProgress = Math.min(1, 0.22 + (this.stateElapsedMs / turnInMs) * 0.78);
        if (this.stateElapsedMs >= this.stateDurationMs) {
          this.transitionTo(TEACHER_STATES.TURNING_BACK);
        }
        break;
      }

      case TEACHER_STATES.TURNING_BACK: {
        const ratio = Math.min(1, this.stateElapsedMs / this.stateDurationMs);
        this.turnProgress = Math.max(0, 1 - ratio);

        // Fair fake-out: halfway through turning back, she pauses and snaps back with a short alert!
        if (
          !this.didFakeOut &&
          ratio >= 0.45 &&
          this.cyclesCompleted > 0 &&
          Math.random() < this.config.fakeOutChance
        ) {
          this.didFakeOut = true;
          this.transitionTo(TEACHER_STATES.WARNING_TURN, { isFakeOut: true });
          break;
        }

        if (this.stateElapsedMs >= this.stateDurationMs) {
          this.cyclesCompleted += 1;
          this.didFakeOut = false;
          this.transitionTo(TEACHER_STATES.LOOKING_AWAY);
        }
        break;
      }
    }
  }

  transitionTo(nextState, meta = {}) {
    const prevState = this.state;
    this.state = nextState;
    this.stateElapsedMs = 0;

    if (nextState === TEACHER_STATES.LOOKING_AWAY) {
      this.stateDurationMs = randomRange(this.config.awayMinMs, this.config.awayMaxMs);
    } else if (nextState === TEACHER_STATES.WARNING_TURN) {
      const baseWarn = meta.isFakeOut ? this.config.warningMs * 0.78 : this.config.warningMs;
      this.stateDurationMs = randomRange(baseWarn * 0.85, baseWarn * 1.15);
    } else if (nextState === TEACHER_STATES.LOOKING_AT_PLAYER) {
      this.stateDurationMs = randomRange(this.config.watchMinMs, this.config.watchMaxMs);
    } else if (nextState === TEACHER_STATES.TURNING_BACK) {
      this.stateDurationMs = this.config.turnBackMs;
    }

    this.callbacks.onStateChange?.(nextState, prevState, meta);
  }
}
