<script setup lang="ts">
const props = defineProps<{
  animated?: boolean;
  revealed?: boolean;
  // Un nombre à écrire dans les cases, comme avec la souris.
  written?: string;
}>();

const CELL_SIZE = GRID_CELL;
// Des lignes à peine posées sur un écran aux noirs profonds. Ailleurs, le noir tire vers le gris et reflète
// la pièce : il faut environ deux fois plus d'opacité pour le même effet.
const LINE_OPACITY = 0.16;
const LINE_OPACITY_DEEP_BLACK = 0.075;
const DEEP_BLACK =
  "(color-gamut: p3) and (-webkit-min-device-pixel-ratio: 1.5), (color-gamut: p3) and (dynamic-range: high)";
const HALO_OPACITY = 0.25;
const HALO_RADIUS = 260;
const HALO_DELAY = 175;

// La traînée : un pinceau un peu en retard sur la souris allume les cases qu'il touche.
const BRUSH_DELAY = 63;
const BRUSH_RADIUS = 69;
const BRUSH_CENTER = 0.93;
const CELL_DURATION = 675;
const CELL_FADE_IN = 120;
const CELL_FADE_OUT = 1250;

// Au doigt, il n'y a pas de souris : ce sont les projets qui laissent la traînée, plus vive en son milieu.
const CARD_CENTER = 0.93;
const CARD_EDGE = 0.25;
const CARD_VARIATION = 0.55;

// La trame : chaque case est remplie de pixels, jusqu'à un sur deux.
const DOT_SIZE = 2;
const DOTS = CELL_SIZE / DOT_SIZE;
const DOT_DENSITY = 0.5;
const DOT_OPACITY = 0.35;
const COLORS = [
  [255, 255, 255],
  [185, 220, 255],
  [143, 180, 255],
  [255, 255, 255],
  [255, 195, 160],
] as const;
const COLOR_STEPS = 64;
const COLOR_SPREAD = 1.05;

// Le nombre écrit reste affiché : ensuite, seules ses couleurs dérivent, bien assez lentement pour ce rythme.
const WRITE_DELAY = 300;
const WRITTEN_REFRESH = 200;

// L'entrée : chaque bloc s'allume, trace son contour, puis ses cases, et s'éteint.
const BLOCK_HOLD = 130;
const BLOCK_FADE_OUT = 520;
const BLOCK_GLINT = 0.1;
const MAX_PIXEL_RATIO = 2;

// Matrice de Bayer 8 × 8 : l'ordre dans lequel les pixels d'une case s'allument, entre 0 et 1.
const THRESHOLDS = Float32Array.from({ length: 64 }, (_, index) => {
  const x = index % 8;
  const y = index >> 3;
  let rank = 0;
  for (let bit = 0; bit < 3; bit++) {
    const right = (x >> bit) & 1;
    const bottom = (y >> bit) & 1;
    rank = rank * 4 + (right ? 3 - 2 * bottom : 2 * bottom);
  }
  return (rank + 0.5) / 64;
});

// Le dégradé, prêt à être écrit dans une image : un entier par couleur, opacité comprise.
const PALETTE = Uint32Array.from({ length: COLOR_STEPS }, (_, index) => {
  const position = (index / (COLOR_STEPS - 1)) * (COLORS.length - 1);
  const from = Math.min(COLORS.length - 2, Math.floor(position));
  const channel = (c: 0 | 1 | 2) =>
    Math.round(COLORS[from]![c] + (COLORS[from + 1]![c] - COLORS[from]![c]) * (position - from));
  return ((Math.floor(DOT_OPACITY * 255) << 24) | (channel(2) << 16) | (channel(1) << 8) | channel(0)) >>> 0;
});

const canvasRef = useTemplateRef("canvas");
const dotsRef = useTemplateRef("dotsCanvas");

let ctx: CanvasRenderingContext2D | null = null;
// Les pixels ont leur propre petit canvas, agrandi par le navigateur. Ils sont écrits dans une image,
// envoyée d'un coup : des envois case par case mettaient Firefox à genoux sur téléphone.
let dots: CanvasRenderingContext2D | null = null;
let dotsImage: ImageData;
let dotsPixels: Uint32Array;
let stride = 0;
let columns = 0;
let rows = 0;
let gridPath: Path2D;
let width = 0;
let height = 0;
let offsetX = 0;
let offsetY = 0;
let revealStart: number | null = null;
let still = false;
let lineOpacity = LINE_OPACITY;
let deepBlack: MediaQueryList;
let blockGrid: BlockGrid | null = null;
let writtenCells: WrittenCell[] = [];
let writeStart = 0;
let refresh = 0;
let frame = 0;
let lastFrame = 0;
let areLinesPlain = false;

const mouse = { x: 0, y: 0, opacity: 0 };
const halo = { x: 0, y: 0, opacity: 0 };

const brush = { x: 0, y: 0, active: false };

let isTouch = false;
// La hauteur de chaque projet au dernier dessin.
const cardHeights = new Map<number, number>();

const around = (value: number, spread: number) => value * (1 + spread * (Math.random() * 2 - 1));
const white = (opacity: number) => `rgb(255 255 255 / ${opacity})`;

const strokeHalo = () => {
  if (!ctx) return;
  const light = ctx.createRadialGradient(halo.x, halo.y, 0, halo.x, halo.y, HALO_RADIUS);
  light.addColorStop(0, white(halo.opacity));
  // Un palier intermédiaire adoucit le bord.
  light.addColorStop(0.5, white(halo.opacity * 0.35));
  light.addColorStop(1, white(0));
  ctx.strokeStyle = light;
  ctx.stroke(gridPath);
};

const highlight = (i: number, j: number, strength: number, now: number) => {
  if (i < -1 || j < -1 || i > columns - 2 || j > rows - 2) return;
  const key = `${i},${j}`;
  const cell = trail.get(key);
  if (!cell) {
    const duration = around(CELL_DURATION, 0.4);
    const fadeOut = around(CELL_FADE_OUT, 0.34);
    trail.set(key, { i, j, level: 0, strength, litAt: now, duration, fadeOut });
    return;
  }
  // Déjà allumée, une case ne remonte que si le pinceau y est plus fort, et sans saut de lumière.
  const light = cell.level * cell.strength;
  if (strength < light - 0.02) return;
  cell.level = Math.min(1, light / strength);
  cell.strength = strength;
  cell.litAt = now;
};

const brushStrength = (distance: number) => {
  const near = Math.max(0, 1 - distance / BRUSH_RADIUS);
  return near * near * (3 - 2 * near);
};

const moveBrush = (now: number, elapsed: number) => {
  if (!mouse.opacity) {
    brush.active = false;
    return;
  }
  if (!brush.active) Object.assign(brush, { x: mouse.x, y: mouse.y, active: true });

  const step = 1 - Math.exp(-elapsed / BRUSH_DELAY);
  const moveX = (mouse.x - brush.x) * step;
  const moveY = (mouse.y - brush.y) * step;
  const distance = Math.hypot(moveX, moveY);
  if (distance < 0.25) return;

  const stops = Math.ceil(distance / (CELL_SIZE / 2));
  for (let stop = 0; stop < stops; stop++) {
    brush.x += moveX / stops;
    brush.y += moveY / stops;
    const i = Math.floor((brush.x - offsetX) / CELL_SIZE);
    const j = Math.floor((brush.y - offsetY) / CELL_SIZE);
    for (let v = -1; v <= 1; v++) {
      for (let u = -1; u <= 1; u++) {
        const centerX = offsetX + (i + u + 0.5) * CELL_SIZE;
        const centerY = offsetY + (j + v + 0.5) * CELL_SIZE;
        const touch = brushStrength(Math.hypot(centerX - brush.x, centerY - brush.y));
        const strength = Math.max(touch, u || v ? 0 : BRUSH_CENTER);
        if (strength > 0.06) highlight(i + u, j + v, strength, now);
      }
    }
  }
};

// Toujours la même valeur pour une case, entre 0 et 1.
const noiseAt = (i: number, j: number) => {
  const value = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453;
  return value - Math.floor(value);
};

// Allume les cases que chaque projet vient de quitter, et celles qu'il s'apprête à découvrir.
const dragCards = (now: number) => {
  for (const [index, { x, y, width: cardWidth, height: cardHeight, angle }] of cards) {
    const move = y - (cardHeights.get(index) ?? y);
    cardHeights.set(index, y);
    // Un saut de plus d'un écran : la page vient de reboucler.
    if (Math.abs(move) < 0.5 || Math.abs(move) > height) continue;
    const tilt = (angle * Math.PI) / 180;
    const behind = -Math.sign(move);
    const half = (cardWidth / 2) * Math.cos(tilt);
    const edge = y + (behind * cardHeight) / 2 / Math.cos(tilt);
    if (edge < -height || edge > height * 2) continue;

    for (let i = Math.floor((x - half - offsetX) / CELL_SIZE); i <= (x + half - offsetX) / CELL_SIZE; i++) {
      const across = offsetX + (i + 0.5) * CELL_SIZE - x;
      const side = across / half;
      if (Math.abs(side) > 1) continue;
      const strength = CARD_EDGE + (CARD_CENTER - CARD_EDGE) * smooth(1 - Math.abs(side));
      const from = edge + across * Math.tan(tilt) - behind * CELL_SIZE;
      const to = from + behind * CELL_SIZE - move;
      const first = Math.floor((Math.min(from, to) - offsetY) / CELL_SIZE);
      const last = Math.floor((Math.max(from, to) - offsetY) / CELL_SIZE);
      for (let j = first; j <= last; j++) highlight(i, j, strength * (1 - CARD_VARIATION * noiseAt(i, j)), now);
    }
  }
};

// Le dégradé est parcouru dans un sens puis dans l'autre, en ondulant et en dérivant lentement.
const colorAt = (x: number, y: number, now: number) => {
  const a = x / COLOR_SPREAD;
  const b = y / COLOR_SPREAD;
  const wave = 26 * Math.sin(a * 0.011 - b * 0.017 + now * 0.0004);
  const position = (((a * 0.5 + b * 0.35 + now * 0.02 + wave) / 360) % 2 + 2) % 2;
  return PALETTE[Math.round((position < 1 ? position : 2 - position) * (COLOR_STEPS - 1))]!;
};

const smooth = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

const cornerOf = (i: number, j: number) => [offsetX + i * CELL_SIZE, offsetY + j * CELL_SIZE] as const;

// Écrit une case, ou un quart de case, dans l'image. Le dégradé est très étalé : une couleur suffit
// pour un carré de `colorStep` pixels de côté.
const writeCell = (
  i: number,
  j: number,
  density: number,
  colorStep: number,
  now: number,
  fromX = 0,
  fromY = 0,
  size = DOTS,
) => {
  const [left, top] = cornerOf(i, j);
  const start = ((j + 1) * stride + i + 1) * DOTS;
  for (let y = fromY; y < fromY + size; y += colorStep) {
    for (let x = fromX; x < fromX + size; x += colorStep) {
      const color = colorAt(left + x * DOT_SIZE, top + y * DOT_SIZE, now);
      for (let dotY = y; dotY < y + colorStep; dotY++) {
        for (let dotX = x; dotX < x + colorStep; dotX++) {
          const isLit = density >= THRESHOLDS[(dotY & 7) * 8 + (dotX & 7)]!;
          dotsPixels[start + dotY * stride + dotX] = isLit ? color : 0;
        }
      }
    }
  }
};

// La traînée passe devant le nombre écrit quand elle est plus lumineuse que lui.
const drawWritten = (now: number) => {
  for (const { i, j, x, y, size, strength, delay } of writtenCells) {
    const light = strength * (still ? 1 : smooth((now - writeStart - delay) / CELL_FADE_IN));
    const over = trail.get(`${i},${j}`);
    if (light <= (over ? over.level * over.strength : 0)) continue;
    writeCell(i, j, light * DOT_DENSITY, 2, still ? 0 : now, x, y, size);
  }
};

const drawCells = (now: number, elapsed: number) => {
  if (!dots || !(trail.size || writtenCells.length)) return;
  for (const [key, cell] of trail) {
    const change = now - cell.litAt < cell.duration ? elapsed / CELL_FADE_IN : -elapsed / cell.fadeOut;
    cell.level = Math.min(1, cell.level + change);
    if (cell.level <= 0) {
      trail.delete(key);
      cell.level = 0;
    }
    // Au doigt, la traînée est bien plus large : ses couleurs sont calculées un peu moins finement.
    writeCell(cell.i, cell.j, cell.level * cell.strength * DOT_DENSITY, isTouch ? 4 : 2, now);
  }
  drawWritten(now);
  dots.putImageData(dotsImage, 0, 0);
};

const drawBlockLights = ({ blocks }: BlockGrid, elapsed: number, now: number) => {
  if (!dots) return;
  dotsPixels.fill(0);
  for (const { column, row, size, delay, strength } of blocks) {
    const age = elapsed - delay;
    const light = smooth(age / BLOCK_FADE_IN) * (1 - smooth((age - BLOCK_FADE_IN - BLOCK_HOLD) / BLOCK_FADE_OUT));
    const density = light * strength * DOT_DENSITY;
    if (density < THRESHOLDS[0]!) continue;
    for (let j = row; j < row + size; j++) {
      for (let i = column; i < column + size; i++) {
        writeCell(i - 1, j - 1, density, 4, now);
      }
    }
  }
  dots.putImageData(dotsImage, 0, 0);
};

const strokeBlocks = ({ blocks }: BlockGrid, elapsed: number) => {
  // Les traits de même opacité sont dessinés ensemble.
  const paths = new Map<number, Path2D>();
  const pathFor = (shown: number, age: number) => {
    const opacity = shown * (lineOpacity + BLOCK_GLINT * (1 - smooth((age - 300) / 500)));
    const step = Math.round(opacity * 400);
    if (!paths.has(step)) paths.set(step, new Path2D());
    return paths.get(step)!;
  };
  for (const { column, row, size, delay } of blocks) {
    const age = elapsed - delay;
    if (age <= 0) continue;
    const outline = pathFor(smooth(age / BLOCK_FADE_IN), age);
    const inside = pathFor(smooth((age - 320) / 380), age);
    const [left, top] = cornerOf(column - 1, row - 1);
    const length = size * CELL_SIZE;
    for (let line = 0; line < size; line++) {
      const path = line ? inside : outline;
      const across = line * CELL_SIZE + 0.5;
      path.moveTo(left + across, top);
      path.lineTo(left + across, top + length);
      path.moveTo(left, top + across);
      path.lineTo(left + length, top + across);
    }
  }
  for (const [step, path] of paths) {
    ctx!.strokeStyle = white(step / 400);
    ctx!.stroke(path);
  }
};

// Vrai tant que la grille n'est pas entièrement en place.
const isIntroRunning = (now: number) =>
  props.animated && !still && (revealStart === null || now - revealStart < INTRO_DURATION);

const drawIntro = (now: number) => {
  if (revealStart === null) return;
  const elapsed = Math.max(0, now - revealStart);
  blockGrid ??= createBlocks(width, height);
  drawBlockLights(blockGrid, elapsed, now);
  strokeBlocks(blockGrid, elapsed);
};

const endIntro = () => {
  if (!blockGrid) return;
  blockGrid = null;
  dotsPixels.fill(0);
  dots?.putImageData(dotsImage, 0, 0);
};

// Sans halo, les lignes ne changent pas : elles ne sont dessinées qu'une fois.
const drawLines = () => {
  const hasHalo = halo.opacity > 0.002;
  if (areLinesPlain && !hasHalo) return;
  ctx!.clearRect(0, 0, width, height);
  ctx!.strokeStyle = white(lineOpacity);
  ctx!.stroke(gridPath);
  if (hasHalo) strokeHalo();
  areLinesPlain = !hasHalo;
};

const draw = (now: number) => {
  frame = 0;
  if (!ctx) return;

  if (isIntroRunning(now)) {
    ctx.clearRect(0, 0, width, height);
    drawIntro(now);
    // La souris n'agit qu'une fois la grille en place.
    lastFrame = now;
    if (revealStart !== null) requestDraw();
    return;
  }
  endIntro();

  const elapsed = Math.min(now - lastFrame, 50);
  const step = 1 - Math.exp(-elapsed / HALO_DELAY);
  lastFrame = now;
  halo.x += (mouse.x - halo.x) * step;
  halo.y += (mouse.y - halo.y) * step;
  halo.opacity += (mouse.opacity - halo.opacity) * step;

  moveBrush(now, elapsed);
  if (isTouch) dragCards(now);
  drawCells(now, elapsed);
  drawLines();

  const moving =
    Math.abs(mouse.opacity - halo.opacity) > 0.002 || Math.hypot(mouse.x - halo.x, mouse.y - halo.y) > 0.2;
  const last = writtenCells.at(-1);
  const writing = !still && last && now - writeStart < last.delay + CELL_FADE_IN;
  if (moving || trail.size || writing) requestDraw();
  else if (last && !still) {
    clearTimeout(refresh);
    refresh = window.setTimeout(requestDraw, WRITTEN_REFRESH);
  }
};

const requestDraw = () => {
  if (!frame) frame = requestAnimationFrame(draw);
};

useLenis(() => {
  if (isTouch) requestDraw();
});

const createGrid = () => {
  const canvas = canvasRef.value;
  if (!canvas) return;
  width = window.innerWidth;
  height = window.innerHeight;
  offsetX = gridOffset(width);
  offsetY = gridOffset(height);
  lineOpacity = deepBlack.matches ? LINE_OPACITY_DEEP_BLACK : LINE_OPACITY;
  const ratio = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO);

  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  ctx = canvas.getContext("2d");
  ctx?.setTransform(ratio, 0, 0, ratio, 0, 0);

  // Une case de plus de chaque côté, pour celles que le bord de l'écran coupe.
  columns = Math.ceil(width / CELL_SIZE) + 2;
  rows = Math.ceil(height / CELL_SIZE) + 2;
  stride = columns * DOTS;
  dots = dotsRef.value?.getContext("2d") ?? null;
  if (dots) {
    dots.canvas.width = stride;
    dots.canvas.height = rows * DOTS;
    dots.canvas.style.cssText = `
      display: block;
      left: ${offsetX - CELL_SIZE}px;
      top: ${offsetY - CELL_SIZE}px;
      width: ${columns * CELL_SIZE}px;
      height: ${rows * CELL_SIZE}px;
    `;
    dotsImage = dots.createImageData(stride, rows * DOTS);
    dotsPixels = new Uint32Array(dotsImage.data.buffer);
  }
  trail.clear();
  cardHeights.clear();
  blockGrid = null;
  areLinesPlain = false;
  writtenCells = props.written ? writeNumber(props.written, width, height, brushStrength) : [];

  gridPath = new Path2D();
  for (let x = offsetX + 0.5; x < width; x += CELL_SIZE) {
    gridPath.moveTo(x, 0);
    gridPath.lineTo(x, height);
  }
  for (let y = offsetY + 0.5; y < height; y += CELL_SIZE) {
    gridPath.moveTo(0, y);
    gridPath.lineTo(width, y);
  }
  requestDraw();
};

const onMouseMove = ({ clientX, clientY }: MouseEvent) => {
  mouse.x = clientX;
  mouse.y = clientY;
  mouse.opacity = HALO_OPACITY;
  // Éteint, le halo se rallume là où la souris arrive.
  if (halo.opacity < 0.01) Object.assign(halo, { x: clientX, y: clientY });
  requestDraw();
};

const onMouseLeave = () => {
  mouse.opacity = 0;
  requestDraw();
};

watch(
  () => props.revealed,
  (revealed) => {
    if (!revealed || revealStart !== null) return;
    revealStart = performance.now();
    requestDraw();
  },
);

onMounted(() => {
  still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (props.revealed) revealStart = performance.now();
  writeStart = performance.now() + WRITE_DELAY;
  deepBlack = window.matchMedia(DEEP_BLACK);
  createGrid();
  window.addEventListener("resize", createGrid);
  // La fenêtre peut passer d'un écran à l'autre.
  deepBlack.addEventListener("change", createGrid);

  isTouch = !window.matchMedia("(hover: hover)").matches;
  if (!isTouch) {
    window.addEventListener("mousemove", onMouseMove, { passive: true });
    document.documentElement.addEventListener("mouseleave", onMouseLeave);
  }
});

onBeforeUnmount(() => {
  window.removeEventListener("resize", createGrid);
  deepBlack.removeEventListener("change", createGrid);
  window.removeEventListener("mousemove", onMouseMove);
  document.documentElement.removeEventListener("mouseleave", onMouseLeave);
  cancelAnimationFrame(frame);
  clearTimeout(refresh);
});
</script>

<template>
  <div class="background-grid" aria-hidden="true">
    <canvas ref="dotsCanvas" class="dots" />
    <canvas ref="canvas" class="grid" />
  </div>
</template>

<style lang="scss" scoped>
.grid {
  pointer-events: all;
  z-index: -10;
  position: absolute;
  top: 0;
  left: 0;
  display: block;
  width: 100vw;
  height: 100dvh;
}

// Affiché une fois à sa taille : sinon, son agrandissement compte comme un saut de mise en page.
.dots {
  display: none;
  z-index: -11;
  position: absolute;
  image-rendering: pixelated;
}
</style>
