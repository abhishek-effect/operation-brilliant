import Phaser from 'phaser';
import './styles/main.css';
import { StorageManager } from './systems/StorageManager.js';
import { AudioManager } from './systems/AudioManager.js';
import { InputManager } from './systems/InputManager.js';
import { UIManager } from './ui/UIManager.js';
import { BootScene } from './scenes/BootScene.js';
import { ClassroomScene } from './scenes/ClassroomScene.js';

function initGame() {
  const storage = new StorageManager();
  const audio = new AudioManager(storage);
  const input = new InputManager();

  input.setPreferredMode(storage.getSettings().preferredInput);

  const ui = new UIManager({ storage, audio, input });

  const services = {
    storage,
    audio,
    input,
    ui,
    set sceneApi(api) {
      ui.setSceneApi(api);
    },
  };

  const config = {
    type: Phaser.AUTO,
    parent: 'game-container',
    width: window.innerWidth,
    height: window.innerHeight,
    backgroundColor: '#161826',
    pixelArt: true,
    roundPixels: true,
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    scene: [BootScene, ClassroomScene],
  };

  const game = new Phaser.Game(config);
  game.registry.set('services', services);
}

initGame();
