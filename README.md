# Operation Brilliant

## Write notes quickly without getting caught by your teacher!

### Premise:
You have forgotten to write your notes, homework, or something (you don't even remember what it was!) If the teacher finds out, you're cooked. So you are forced to sneakily write them without getting caught by the teacher who is in the class, because she wants you to pay attention!

### Gameplay:
- **Red Light, Green Light**: Write only when Mrs. Iyer is facing the blackboard. Freeze immediately when you hear the `!` alert and see her turn around!
- **Three Seamless Input Modes**:
  - **Keyboard (Desktop)**: Type the highlighted `A–Z` letters in your Homework / DPP / Assignment.
  - **Controller (XInput)**: Press any button on a connected gamepad to auto-switch to `X / A / Y / B`.
  - **Mobile / Touch**: Tap the glowing highlighted desk spots.
- **Friday Night Funkin' Rhythm Groove**: Hit inputs on the beat pulse for `PERFECT` / `GOOD` combo multipliers (up to `x8`) and fill the **Fever** bar to auto-complete bonus letters.

### Tech Stack & Architecture:
- **Phaser 3**, **ES6 Modules**, **Vite**, and **HTML/CSS** overlays.
- Modular architecture under `src/`: `config/levels.js`, `graphics/PixelArtFactory.js`, `scenes/BootScene.js`, `scenes/ClassroomScene.js`, `systems/` (`AudioManager`, `HomeworkManager`, `InputManager`, `RhythmSystem`, `ScoreSystem`, `StorageManager`, `TeacherAI`), and `ui/UIManager.js`.

```bash
npm install
npm run dev      # local dev server
npm run build    # production build -> dist/
npm run deploy   # publish dist/ to gh-pages
```

# With <3

# IIT Chanthavila Computer Entertainment
