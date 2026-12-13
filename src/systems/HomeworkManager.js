/**
 * HomeworkManager generates randomized Homework / DPP / Assignment tasks
 * and tracks per-character progress across all three input modes:
 * - Keyboard: A-Z letters matching the homework prompt
 * - Controller: XInput X / A / Y / B buttons
 * - Touch/Mobile: 4 highlighted desk tapping zones (0..3)
 */

import { ASSIGNMENT_TYPES } from '../config/levels.js';

const XINPUT_BUTTONS = ['X', 'A', 'Y', 'B'];
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function randomLetter(exclude = null) {
  let ch = ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  if (exclude && ch === exclude) {
    ch = ALPHABET[(ALPHABET.indexOf(ch) + 5) % ALPHABET.length];
  }
  return ch;
}

function randomButton(prev = null) {
  let btn = XINPUT_BUTTONS[Math.floor(Math.random() * XINPUT_BUTTONS.length)];
  if (prev && Math.random() < 0.35 && btn === prev) {
    btn = XINPUT_BUTTONS[(XINPUT_BUTTONS.indexOf(btn) + 1) % XINPUT_BUTTONS.length];
  }
  return btn;
}

function randomSpot(prev = null) {
  let spot = Math.floor(Math.random() * 4);
  if (prev !== null && spot === prev && Math.random() < 0.7) {
    spot = (spot + 1 + Math.floor(Math.random() * 3)) % 4;
  }
  return spot;
}

export class HomeworkManager {
  constructor() {
    this.tasks = [];
    this.currentTaskIndex = 0;
    this.currentCharIndex = 0;
    this.totalChars = 0;
    this.completedChars = 0;
    this.correctPresses = 0;
    this.wrongPresses = 0;
    this.assignmentLabel = 'HOMEWORK';
    this.subjectLabel = 'MATH';
    this.errorFlashUntil = 0;
  }

  generateForLevel(levelConfig) {
    const typePool = ASSIGNMENT_TYPES;
    const assignedType =
      Math.random() < 0.55
        ? levelConfig.assignmentType
        : typePool[Math.floor(Math.random() * typePool.length)];

    this.assignmentLabel = `${assignedType} #${Math.floor(1 + Math.random() * 12)}`;
    this.subjectLabel = levelConfig.subject;

    const chosenPhrases = shuffle(levelConfig.promptWords);
    this.tasks = [];
    this.totalChars = 0;

    for (let i = 0; i < levelConfig.taskCount; i++) {
      const basePhrase = chosenPhrases[i % chosenPhrases.length];
      // Append a short randomized drill tag on higher tasks so every run feels distinct
      const drillCode =
        levelConfig.id >= 2
          ? ` ${randomLetter()}${randomLetter()}${randomLetter()}`
          : '';
      const rawText = `${basePhrase}${drillCode}`.toUpperCase();

      const steps = [];
      let prevBtn = null;
      let prevSpot = null;

      for (const ch of rawText) {
        if (ch === ' ') {
          steps.push({ char: ' ', isSpace: true, done: true, key: null, button: null, spot: null });
          continue;
        }
        const btn = randomButton(prevBtn);
        const spot = randomSpot(prevSpot);
        prevBtn = btn;
        prevSpot = spot;

        steps.push({
          char: ch,
          isSpace: false,
          done: false,
          key: ch, // exact A-Z letter
          button: btn, // X / A / Y / B
          spot, // 0..3 highlighted tap target
        });
        this.totalChars += 1;
      }

      this.tasks.push({
        id: i + 1,
        label: `Q${i + 1}/${levelConfig.taskCount}`,
        steps,
      });
    }

    this.currentTaskIndex = 0;
    this.currentCharIndex = 0;
    this.completedChars = 0;
    this.correctPresses = 0;
    this.wrongPresses = 0;
    this.errorFlashUntil = 0;
    this.advancePastSpaces();
  }

  getCurrentTask() {
    return this.tasks[this.currentTaskIndex] || null;
  }

  getCurrentStep() {
    const task = this.getCurrentTask();
    if (!task) return null;
    return task.steps[this.currentCharIndex] || null;
  }

  advancePastSpaces() {
    while (this.currentTaskIndex < this.tasks.length) {
      const task = this.tasks[this.currentTaskIndex];
      while (
        this.currentCharIndex < task.steps.length &&
        task.steps[this.currentCharIndex].isSpace
      ) {
        this.currentCharIndex += 1;
      }
      if (this.currentCharIndex < task.steps.length) {
        return;
      }
      this.currentTaskIndex += 1;
      this.currentCharIndex = 0;
    }
  }

  isAllComplete() {
    return this.completedChars >= this.totalChars && this.totalChars > 0;
  }

  getCompletionPercent() {
    if (this.totalChars === 0) return 0;
    return Math.min(100, (this.completedChars / this.totalChars) * 100);
  }

  getAccuracyPercent() {
    const total = this.correctPresses + this.wrongPresses;
    if (total === 0) return 100;
    return Math.round((this.correctPresses / total) * 100);
  }

  /**
   * Evaluates a normalized input payload: { mode: 'keyboard'|'controller'|'touch', value: string|number }
   * Returns { matched: boolean, completedTask: boolean, allDone: boolean, step }
   */
  handleInput(payload, nowMs = performance.now()) {
    const step = this.getCurrentStep();
    if (!step) {
      return { matched: false, completedTask: false, allDone: true, step: null };
    }

    let matched = false;
    if (payload.mode === 'keyboard') {
      matched = String(payload.value).toUpperCase() === step.key;
    } else if (payload.mode === 'controller') {
      matched = String(payload.value).toUpperCase() === step.button;
    } else if (payload.mode === 'touch') {
      matched = Number(payload.value) === step.spot;
    }

    if (matched) {
      step.done = true;
      this.correctPresses += 1;
      this.completedChars += 1;
      const prevTask = this.currentTaskIndex;
      this.currentCharIndex += 1;
      this.advancePastSpaces();

      return {
        matched: true,
        completedTask: this.currentTaskIndex > prevTask,
        allDone: this.isAllComplete(),
        step,
      };
    }

    this.wrongPresses += 1;
    this.errorFlashUntil = nowMs + 280;
    return {
      matched: false,
      completedTask: false,
      allDone: false,
      step,
    };
  }

  /**
   * Grants one bonus character completion (e.g., on FNF Fever Beat Note hit!).
   */
  grantBonusCharacter() {
    const step = this.getCurrentStep();
    if (!step) return false;
    step.done = true;
    this.completedChars += 1;
    this.currentCharIndex += 1;
    this.advancePastSpaces();
    return true;
  }
}
