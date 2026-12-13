import Phaser from 'phaser';
import { generateClassroomTextures } from '../graphics/PixelArtFactory.js';

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  preload() {
    const { width, height } = this.scale;
    const cx = width / 2;
    const cy = height / 2;

    this.cameras.main.setBackgroundColor('#161826');

    const title = this.add
      .text(cx, cy - 42, 'OPERATION BRILLIANT', {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '18px',
        color: '#fde047',
      })
      .setOrigin(0.5);

    const subtitle = this.add
      .text(cx, cy - 12, 'Loading classroom supplies...', {
        fontFamily: 'monospace',
        fontSize: '13px',
        color: '#cbd5e1',
      })
      .setOrigin(0.5);

    const barBg = this.add.rectangle(cx, cy + 22, 260, 18, 0x262b44).setStrokeStyle(2, 0x94a3b8);
    const barFill = this.add.rectangle(cx - 126, cy + 22, 0, 12, 0x38bdf8).setOrigin(0, 0.5);

    this.load.on('progress', (val) => {
      barFill.width = 252 * val;
    });

    this.load.on('complete', () => {
      title.destroy();
      subtitle.destroy();
      barBg.destroy();
      barFill.destroy();
    });

    // Load custom sprites
    this.load.image('student', 'assets/sprites/student.png');
    this.load.image('teacher-left', 'assets/sprites/teacher-left.png');
    this.load.image('teacher-right', 'assets/sprites/teacher-right.png');
    this.load.image('teacher-front', 'assets/sprites/teacher-front.png');

    // Load audio assets
    this.load.audio('music1', 'assets/audio/game-music-1.mp3');
    this.load.audio('music2', 'assets/audio/game-music-2.mp3');
    this.load.audio('alert', 'assets/audio/teacher-turning-alert.mp3');
  }

  create() {
    generateClassroomTextures(this);
    this.scene.start('ClassroomScene');
  }
}
