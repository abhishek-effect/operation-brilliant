/**
 * PixelArtFactory generates crisp pixel-art textures on offscreen canvases
 * and registers them into Phaser's TextureManager so the classroom matches
 * the custom pixel-art character sprites.
 */

function createPixelCanvas(scene, key, width, height, drawFn) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, width, height);
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  drawFn(ctx, width, height);
  tex.refresh();
}

function px(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
}

export function generateClassroomTextures(scene) {
  // 1. Chalkboard (160x74 pixel grid)
  createPixelCanvas(scene, 'px-chalkboard', 160, 74, (ctx, w, h) => {
    // Outer wood frame
    px(ctx, 0, 0, w, h, '#5a3821');
    px(ctx, 2, 2, w - 4, h - 4, '#8b5a36');
    px(ctx, 4, 4, w - 8, h - 8, '#3b2414');
    // Dark green slate
    px(ctx, 5, 5, w - 10, h - 13, '#174d3c');
    px(ctx, 6, 6, w - 12, h - 15, '#1d5e49');
    // Subtle chalk smudges
    px(ctx, 16, 14, 24, 6, 'rgba(255,255,255,0.06)');
    px(ctx, 90, 22, 34, 8, 'rgba(255,255,255,0.05)');
    // Chalk equations (pixel doodles)
    px(ctx, 12, 12, 16, 2, '#d9f2e6');
    px(ctx, 12, 17, 10, 2, '#d9f2e6');
    px(ctx, 12, 22, 20, 2, '#d9f2e6');
    px(ctx, 44, 14, 18, 2, '#fde68a');
    px(ctx, 48, 20, 14, 2, '#fde68a');
    px(ctx, 106, 12, 28, 2, '#d9f2e6');
    px(ctx, 106, 18, 22, 2, '#bae6fd');
    px(ctx, 110, 25, 16, 2, '#d9f2e6');
    // Triangle geometry sketch
    px(ctx, 74, 34, 18, 2, '#fbcfe8');
    px(ctx, 74, 20, 2, 14, '#fbcfe8');
    px(ctx, 76, 22, 2, 2, '#fbcfe8');
    px(ctx, 78, 24, 2, 2, '#fbcfe8');
    px(ctx, 80, 26, 2, 2, '#fbcfe8');
    px(ctx, 82, 28, 2, 2, '#fbcfe8');
    px(ctx, 84, 30, 2, 2, '#fbcfe8');
    px(ctx, 86, 32, 4, 2, '#fbcfe8');

    // Bottom chalk ledge
    px(ctx, 3, h - 8, w - 6, 6, '#9b673f');
    px(ctx, 3, h - 3, w - 6, 2, '#5a3821');
    // Chalk sticks + duster on ledge
    px(ctx, 22, h - 10, 8, 2, '#ffffff');
    px(ctx, 33, h - 10, 6, 2, '#fef08a');
    px(ctx, 118, h - 11, 14, 3, '#78350f');
    px(ctx, 118, h - 9, 14, 1, '#e5e7eb');
  });

  // 2. Wall Clock Face (32x32)
  createPixelCanvas(scene, 'px-clock', 32, 32, (ctx) => {
    px(ctx, 4, 2, 24, 28, '#473024');
    px(ctx, 2, 4, 28, 24, '#473024');
    px(ctx, 5, 4, 22, 24, '#fef9ef');
    px(ctx, 4, 5, 24, 22, '#fef9ef');
    // Hour marks
    px(ctx, 15, 5, 2, 3, '#334155');
    px(ctx, 15, 24, 2, 3, '#334155');
    px(ctx, 5, 15, 3, 2, '#334155');
    px(ctx, 24, 15, 3, 2, '#334155');
    px(ctx, 15, 15, 2, 2, '#dc2626');
  });

  // 3. Classroom Window (48x56)
  createPixelCanvas(scene, 'px-window', 48, 56, (ctx, w, h) => {
    px(ctx, 0, 0, w, h, '#7c4a2d');
    px(ctx, 3, 3, w - 6, h - 6, '#38bdf8');
    // Sky gradient + pixel cloud
    px(ctx, 3, 3, w - 6, 18, '#7dd3fc');
    px(ctx, 8, 10, 12, 4, '#f8fafc');
    px(ctx, 10, 8, 8, 2, '#f8fafc');
    px(ctx, 28, 16, 10, 3, '#f8fafc');
    // Diagonal shine
    px(ctx, 8, 26, 6, 20, 'rgba(255,255,255,0.22)');
    px(ctx, 28, 24, 5, 18, 'rgba(255,255,255,0.18)');
    // Frame bars
    px(ctx, w / 2 - 2, 2, 4, h - 4, '#9a5b38');
    px(ctx, 2, h / 2 - 2, w - 4, 4, '#9a5b38');
    // Sill
    px(ctx, -2, h - 4, w + 4, 4, '#5c341d');
  });

  // 4. Classroom Door (42x80)
  createPixelCanvas(scene, 'px-door', 42, 80, (ctx, w, h) => {
    px(ctx, 0, 0, w, h, '#6b3e26');
    px(ctx, 3, 3, w - 6, h - 3, '#b45349');
    px(ctx, 6, 6, w - 12, 30, '#d9e8f5');
    px(ctx, 8, 8, w - 16, 26, '#e0f2fe');
    px(ctx, 6, 42, w - 12, 32, '#9f3f36');
    px(ctx, 8, 44, w - 16, 28, '#be4c41');
    // Handle
    px(ctx, w - 9, 44, 3, 4, '#fbbf24');
  });

  // 5. Classroom Posters (36x44)
  createPixelCanvas(scene, 'px-poster-rules', 36, 44, (ctx, w, h) => {
    px(ctx, 0, 0, w, h, '#e2e8f0');
    px(ctx, 2, 2, w - 4, 8, '#ef4444');
    px(ctx, 5, 5, 26, 2, '#ffffff');
    for (let y = 14; y < 38; y += 6) {
      px(ctx, 5, y, 4, 3, '#3b82f6');
      px(ctx, 11, y + 1, 20, 2, '#475569');
    }
  });

  createPixelCanvas(scene, 'px-poster-chart', 36, 44, (ctx, w, h) => {
    px(ctx, 0, 0, w, h, '#fef3c7');
    px(ctx, 2, 2, w - 4, 7, '#0f766e');
    // Color grid (periodic table / calendar look)
    const cols = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#a78bfa'];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 5; c++) {
        px(ctx, 4 + c * 6, 13 + r * 6, 5, 5, cols[(r + c) % cols.length]);
      }
    }
  });

  // 6. Beat Speaker (20x26)
  createPixelCanvas(scene, 'px-speaker', 20, 26, (ctx) => {
    px(ctx, 0, 0, 20, 26, '#1e293b');
    px(ctx, 2, 2, 16, 22, '#334155');
    px(ctx, 6, 4, 8, 6, '#0f172a');
    px(ctx, 8, 6, 4, 2, '#38bdf8');
    px(ctx, 4, 12, 12, 10, '#0f172a');
    px(ctx, 6, 14, 8, 6, '#475569');
    px(ctx, 8, 16, 4, 2, '#f43f5e');
  });

  // 7. Student Desk (96x44)
  createPixelCanvas(scene, 'px-desk', 96, 44, (ctx, w) => {
    // Desk legs
    px(ctx, 8, 22, 5, 22, '#334155');
    px(ctx, w - 13, 22, 5, 22, '#334155');
    // Desk cubby / front apron
    px(ctx, 6, 10, w - 12, 14, '#7c4a21');
    px(ctx, 8, 12, w - 16, 10, '#5c3416');
    // Wooden top
    px(ctx, 0, 0, w, 12, '#d49456');
    px(ctx, 2, 2, w - 4, 7, '#e5aa6f');
    px(ctx, 0, 10, w, 3, '#9a5b2c');
  });

  // 8. Classmate background desk (52x28)
  createPixelCanvas(scene, 'px-desk-small', 52, 28, (ctx, w) => {
    px(ctx, 5, 13, 3, 15, '#475569');
    px(ctx, w - 8, 13, 3, 15, '#475569');
    px(ctx, 4, 7, w - 8, 7, '#854d27');
    px(ctx, 0, 0, w, 8, '#c28145');
    px(ctx, 2, 1, w - 4, 4, '#d99b5e');
    // Little closed book on desk
    px(ctx, 18, 2, 14, 5, '#3b82f6');
    px(ctx, 19, 3, 12, 3, '#f8fafc');
  });

  // 9. Open Notebook (48x30)
  createPixelCanvas(scene, 'px-notebook', 48, 30, (ctx) => {
    // Cover shadow
    px(ctx, 0, 2, 48, 27, '#1e3a8a');
    // Left & right pages
    px(ctx, 2, 1, 21, 26, '#f8fafc');
    px(ctx, 25, 1, 21, 26, '#f1f5f9');
    // Spine
    px(ctx, 23, 1, 2, 26, '#94a3b8');
    // Red margin & ruled lines
    px(ctx, 6, 2, 1, 24, '#fca5a5');
    px(ctx, 29, 2, 1, 24, '#fca5a5');
    for (let y = 6; y < 25; y += 4) {
      px(ctx, 3, y, 19, 1, '#cbd5e1');
      px(ctx, 26, y, 19, 1, '#cbd5e1');
    }
  });

  // 10. Pencil (24x8)
  createPixelCanvas(scene, 'px-pencil', 24, 8, (ctx) => {
    px(ctx, 0, 2, 4, 4, '#f472b6'); // Eraser
    px(ctx, 4, 2, 2, 4, '#cbd5e1'); // Ferrule
    px(ctx, 6, 2, 13, 4, '#facc15'); // Wood body
    px(ctx, 6, 4, 13, 2, '#eab308');
    px(ctx, 19, 2, 3, 4, '#fde68a'); // Tip wood
    px(ctx, 22, 3, 2, 2, '#1e293b'); // Lead
  });

  // 11. Pixel particles
  createPixelCanvas(scene, 'px-spark', 6, 6, (ctx) => {
    px(ctx, 2, 0, 2, 6, '#fde047');
    px(ctx, 0, 2, 6, 2, '#fde047');
    px(ctx, 2, 2, 2, 2, '#ffffff');
  });

  createPixelCanvas(scene, 'px-chalk-dust', 4, 4, (ctx) => {
    px(ctx, 0, 0, 4, 4, '#f8fafc');
  });

  createPixelCanvas(scene, 'px-sweat', 6, 8, (ctx) => {
    px(ctx, 2, 0, 2, 2, '#38bdf8');
    px(ctx, 1, 2, 4, 4, '#38bdf8');
    px(ctx, 2, 6, 2, 2, '#0284c7');
    px(ctx, 2, 3, 1, 2, '#e0f2fe');
  });
}
