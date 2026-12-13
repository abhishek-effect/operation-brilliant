/**
 * InputManager unifies Desktop Keyboard (A-Z), XInput Gamepad (X/A/Y/B),
 * and Mobile/Mouse Touch Spots (0..3).
 *
 * Pressing ANY button on a connected controller immediately switches active mode
 * to 'controller'. Pressing A-Z switches to 'keyboard'. Tapping a touch spot
 * switches to 'touch'.
 */

// Standard XInput Gamepad API mapping
const GAMEPAD_BUTTON_MAP = {
  0: 'A',
  1: 'B',
  2: 'X',
  3: 'Y',
};

export class InputManager {
  constructor() {
    this.activeMode = this.detectInitialMode();
    this.listeners = new Set();
    this.modeListeners = new Set();
    this.pauseListeners = new Set();
    this.prevGamepadButtons = new Map();
    this.enabled = true;
    this.preferredMode = 'auto';

    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundGamepadConnected = this.handleGamepadConnected.bind(this);
    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('gamepadconnected', this.boundGamepadConnected);
  }

  detectInitialMode() {
    if (typeof window === 'undefined') return 'keyboard';
    const isCoarse = window.matchMedia?.('(pointer: coarse)').matches;
    const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    return isCoarse && hasTouch && window.innerWidth <= 920 ? 'touch' : 'keyboard';
  }

  setPreferredMode(pref) {
    this.preferredMode = pref || 'auto';
    if (pref && pref !== 'auto') {
      this.setMode(pref);
    }
  }

  setMode(nextMode) {
    if (this.activeMode === nextMode) return;
    this.activeMode = nextMode;
    for (const cb of this.modeListeners) {
      cb(nextMode);
    }
  }

  onInput(cb) {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  onModeChange(cb) {
    this.modeListeners.add(cb);
    return () => this.modeListeners.delete(cb);
  }

  onPause(cb) {
    this.pauseListeners.add(cb);
    return () => this.pauseListeners.delete(cb);
  }

  emitInput(mode, value) {
    if (!this.enabled) return;
    if (this.preferredMode === 'auto') {
      this.setMode(mode);
    }
    for (const cb of this.listeners) {
      cb({ mode, value });
    }
  }

  emitPause() {
    for (const cb of this.pauseListeners) {
      cb();
    }
  }

  handleKeyDown(e) {
    if (e.repeat) return;

    // Ignore shortcuts when typing inside inputs if any exist
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (e.key === 'Escape') {
      this.emitPause();
      return;
    }

    const upper = e.key.length === 1 ? e.key.toUpperCase() : '';
    if (upper >= 'A' && upper <= 'Z') {
      if (this.preferredMode === 'auto') {
        this.setMode('keyboard');
      }
      this.emitInput('keyboard', upper);
    }
  }

  handleGamepadConnected() {
    if (this.preferredMode === 'auto') {
      this.setMode('controller');
    }
  }

  /**
   * Called by gameplay touch pads or clickable notebook zones.
   */
  triggerTouchSpot(spotIndex) {
    if (!this.enabled) return;
    if (this.preferredMode === 'auto') {
      this.setMode('touch');
    }
    this.emitInput('touch', Number(spotIndex));
  }

  /**
   * Polls connected Gamepads every frame (XInput standard mapping).
   * Pressing ANY button switches the active mode to 'controller'.
   */
  pollGamepads() {
    if (!navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    if (!pads) return;

    for (const pad of pads) {
      if (!pad || !pad.connected) continue;
      const prev = this.prevGamepadButtons.get(pad.index) || [];

      for (let i = 0; i < pad.buttons.length; i++) {
        const pressed = Boolean(pad.buttons[i]?.pressed);
        const wasPressed = Boolean(prev[i]);

        if (pressed && !wasPressed) {
          // Pressing ANY button switches game to controller!
          this.setMode('controller');

          if (i === 9) {
            this.emitPause();
          } else if (GAMEPAD_BUTTON_MAP[i]) {
            this.emitInput('controller', GAMEPAD_BUTTON_MAP[i]);
          }
        }
        prev[i] = pressed;
      }

      this.prevGamepadButtons.set(pad.index, prev);
    }
  }

  destroy() {
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('gamepadconnected', this.boundGamepadConnected);
  }
}
