/**
 * AudioManager handles Phaser-loaded music & alert tracks plus low-latency
 * synthesized retro pixel-art SFX using Web Audio API.
 */
export class AudioManager {
  constructor(storage) {
    this.storage = storage;
    this.scene = null;
    this.currentMusic = null;
    this.currentMusicKey = null;
    this.alertSound = null;
    this.sfxCtx = null;
    this.musicPaused = false;
  }

  attachScene(scene) {
    this.scene = scene;
    if (this.scene?.sound && !this.alertSound && this.scene.cache.audio.exists('alert')) {
      this.alertSound = this.scene.sound.add('alert');
    }
    this.applyVolumes();
  }

  ensureSfxContext() {
    if (!this.sfxCtx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.sfxCtx = new AudioCtx();
      }
    }
    if (this.sfxCtx && this.sfxCtx.state === 'suspended') {
      this.sfxCtx.resume().catch(() => {});
    }
    return this.sfxCtx;
  }

  unlock() {
    this.ensureSfxContext();
    if (this.scene?.sound?.context && this.scene.sound.context.state === 'suspended') {
      this.scene.sound.context.resume().catch(() => {});
    }
  }

  getEffectiveMusicVol() {
    const s = this.storage.getSettings();
    return s.muted ? 0 : s.masterVolume * s.musicVolume;
  }

  getEffectiveSfxVol() {
    const s = this.storage.getSettings();
    return s.muted ? 0 : s.masterVolume * s.sfxVolume;
  }

  applyVolumes() {
    const musicVol = this.getEffectiveMusicVol();
    if (this.currentMusic && this.currentMusic.setVolume) {
      this.currentMusic.setVolume(musicVol);
    }
    if (this.scene?.sound) {
      this.scene.sound.mute = this.storage.getSettings().muted;
    }
  }

  playMusic(key) {
    if (!this.scene || !this.scene.cache.audio.exists(key)) return;
    if (this.currentMusicKey === key && this.currentMusic) {
      if (!this.currentMusic.isPlaying && !this.musicPaused) {
        this.currentMusic.play({ loop: true, volume: this.getEffectiveMusicVol() });
      }
      this.applyVolumes();
      return;
    }

    this.stopMusic();
    this.currentMusicKey = key;
    this.musicPaused = false;
    this.currentMusic = this.scene.sound.add(key, {
      loop: true,
      volume: this.getEffectiveMusicVol(),
    });
    this.currentMusic.play();
  }

  pauseMusic() {
    if (this.currentMusic && this.currentMusic.isPlaying) {
      this.currentMusic.pause();
      this.musicPaused = true;
    }
  }

  resumeMusic() {
    if (this.currentMusic && this.musicPaused) {
      this.currentMusic.resume();
      this.musicPaused = false;
      this.applyVolumes();
    }
  }

  stopMusic() {
    if (this.currentMusic) {
      this.currentMusic.stop();
      this.currentMusic.destroy();
      this.currentMusic = null;
      this.currentMusicKey = null;
      this.musicPaused = false;
    }
  }

  /**
   * Returns current music playback position in milliseconds for tight beat sync.
   */
  getMusicTimeMs() {
    if (this.currentMusic && this.currentMusic.isPlaying) {
      return (this.currentMusic.seek || 0) * 1000;
    }
    return null;
  }

  playAlert() {
    const vol = this.getEffectiveSfxVol();
    if (vol <= 0) return;

    if (this.scene?.cache.audio.exists('alert')) {
      if (!this.alertSound) {
        this.alertSound = this.scene.sound.add('alert');
      }
      this.alertSound.play({ volume: Math.min(1, vol * 0.9) });
    } else {
      this.playTone(880, 0.14, 'square', 0.22);
    }
  }

  playTone(freq, duration, type = 'square', gainScale = 0.18, endFreq = null, delay = 0) {
    const vol = this.getEffectiveSfxVol();
    if (vol <= 0) return;
    const ctx = this.ensureSfxContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    const peak = Math.max(0.001, vol * gainScale);
    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playKeystroke(judgement = 'OK') {
    if (judgement === 'PERFECT') {
      this.playTone(660, 0.07, 'triangle', 0.24, 990);
      this.playTone(1320, 0.06, 'sine', 0.12, 1560, 0.02);
    } else if (judgement === 'GOOD') {
      this.playTone(540, 0.065, 'triangle', 0.2, 740);
    } else {
      this.playTone(390, 0.05, 'square', 0.11, 460);
    }
  }

  playError() {
    this.playTone(190, 0.11, 'sawtooth', 0.22, 110);
  }

  playChalkTick() {
    this.playTone(1150, 0.025, 'sine', 0.05, 850);
  }

  playTeacherTurn() {
    this.playTone(320, 0.16, 'triangle', 0.18, 170);
  }

  playTeacherTurnBack() {
    this.playTone(210, 0.15, 'triangle', 0.15, 340);
  }

  playSuspicionTick(suspicionRatio = 0.5) {
    const base = 360 + suspicionRatio * 340;
    this.playTone(base, 0.14, 'sawtooth', 0.26, base * 0.72);
  }

  playBeatBonus() {
    this.playTone(587.33, 0.08, 'triangle', 0.22);
    this.playTone(880, 0.1, 'triangle', 0.22, null, 0.06);
    this.playTone(1174.66, 0.16, 'sine', 0.22, null, 0.12);
  }

  playCaught() {
    this.playTone(440, 0.18, 'sawtooth', 0.28, 310);
    this.playTone(311, 0.22, 'sawtooth', 0.28, 180, 0.16);
    this.playTone(185, 0.45, 'square', 0.28, 95, 0.34);
  }

  playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, idx === notes.length - 1 ? 0.35 : 0.12, 'triangle', 0.24, null, idx * 0.09);
    });
  }

  playDefeat() {
    const notes = [392, 349.23, 311.13, 261.63];
    notes.forEach((n, idx) => {
      this.playTone(n, idx === notes.length - 1 ? 0.4 : 0.15, 'sawtooth', 0.2, null, idx * 0.13);
    });
  }

  playUiClick() {
    this.playTone(720, 0.045, 'triangle', 0.14, 920);
  }
}
