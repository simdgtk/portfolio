import { BLOCK_FADE_IN, GRID_CELL, INTRO_DURATION, gridOffset } from "./intro";
import { trail } from "./trail";

// Sous la souris, le verre devient un texte dont les passages clairs sont surlignés.
// Chaque trait de surligneur arrive et repart d'un bloc : le clair tombe, puis les lettres s'allègent jusqu'au point.
const GLYPHS = [..." .,:;'\"`-_=+~^|/\\()[]<>ilrLTJYvx7*%#"];
const FONT = '"SF Mono", ui-monospace, Menlo, Consolas, monospace';
const GLYPH_WIDTH = 6; // en pixels CSS, toujours un diviseur de la case de la grille
const GLYPH_HEIGHT = 12;

const LENGTH = 9; // longueur moyenne d'un trait, en lettres
const LONGEST = Math.round(LENGTH * 1.4);
const BRIGHTNESS = 0.32; // lumière à partir de laquelle un passage est surligné
const DISORDER = 0.8; // écart entre les premiers traits partis et les derniers

const FADE_IN = 160;
const HOLD = 450;
const FADE_OUT = 1000;
const TRAIL_MIN = 0.16;
const POINTER_RADIUS = 1.08; // en cases

const PAPER = "#e8ebf1";
const INKS = { shadow: "#8d94a3", middle: "#3b4150", light: "#0c0c0d" };
const INK_FORCE = 1.35;

// Un trait peut dépasser du modèle, au plus de sa longueur.
export const HIGHLIGHT_MARGIN = LONGEST * GLYPH_WIDTH;
export const GLYPH_COUNT = GLYPHS.length;
const RAMP_STEPS = 64;

// Dessine les lettres à leur taille exacte à l'écran, et mesure leur encre.
export function drawGlyphs(pixelRatio: number) {
  const width = Math.round(GLYPH_WIDTH * pixelRatio);
  const height = Math.round(GLYPH_HEIGHT * pixelRatio);
  const canvas = document.createElement("canvas");
  canvas.width = width * GLYPH_COUNT;
  canvas.height = height;

  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.fillStyle = "#000";
  context.fillRect(0, 0, canvas.width, height);
  context.fillStyle = "#fff";
  context.textAlign = "center";
  context.font = `300 100px ${FONT}`;
  const size = Math.min((width / context.measureText("0").width) * 104, height * 0.92);
  context.font = `300 ${size.toFixed(2)}px ${FONT}`;
  GLYPHS.forEach((glyph, i) => {
    context.save();
    context.beginPath();
    context.rect(i * width, 0, width, height);
    context.clip();
    context.fillText(glyph, (i + 0.5) * width, height * 0.74);
    context.restore();
  });

  // L'encre de chaque lettre dans six zones, trois à gauche puis trois à droite.
  const { data } = context.getImageData(0, 0, canvas.width, height);
  const shapes = new Float32Array(GLYPH_COUNT * 6);
  const totals = new Float32Array(GLYPH_COUNT);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const ink = data[(y * canvas.width + x) * 4]! / 255;
      const glyph = Math.floor(x / width);
      const side = (x % width) * 2 < width ? 0 : 3;
      shapes[glyph * 6 + side + Math.min(2, Math.floor((y * 3) / height))]! += ink;
      totals[glyph]! += ink;
    }
  }
  const fullest = Math.max(...shapes);
  const densest = Math.max(...totals);

  // La lettre dont la densité est la plus proche de chaque niveau de lumière.
  const ramp = Float32Array.from({ length: RAMP_STEPS + 1 }, (_, step) => {
    const gaps = [...totals].map((total) => Math.abs(total / densest - step / RAMP_STEPS));
    return gaps.indexOf(Math.min(...gaps));
  });
  return { canvas, ramp, shapes: shapes.map((ink) => ink / fullest) };
}

// L'avancement de chaque case de la grille : elle s'allume vite, attend, puis s'éteint lentement.
export function createHighlightCells() {
  const levels = new Map<number, number>();
  let columns = 0;
  let rows = 0;
  let offset = [0, 0] as [x: number, y: number];
  let bytes = new Uint8Array();
  let last = 0;

  const setSize = (width: number, height: number) => {
    columns = Math.ceil(width / GRID_CELL) + 2;
    rows = Math.ceil(height / GRID_CELL) + 2;
    offset = [gridOffset(width), gridOffset(height)];
    bytes = new Uint8Array(columns * rows);
    levels.clear();
  };

  const findLit = (pointer: { x: number; y: number } | null, now: number) => {
    const lit = new Set<number>();
    const add = (i: number, j: number) => {
      if (i >= -1 && j >= -1 && i < columns - 1 && j < rows - 1) lit.add((j + 1) * columns + i + 1);
    };
    for (const { i, j, strength, litAt } of trail.values()) {
      if (strength > TRAIL_MIN && now - litAt < HOLD) add(i, j);
    }
    // La traînée s'éteint sous une souris immobile, mais le texte y reste.
    if (pointer) {
      const x = (pointer.x - offset[0]) / GRID_CELL;
      const y = (pointer.y - offset[1]) / GRID_CELL;
      for (let j = Math.floor(y) - 1; j <= y + 1; j++) {
        for (let i = Math.floor(x) - 1; i <= x + 1; i++) {
          if (Math.hypot(i + 0.5 - x, j + 0.5 - y) < POINTER_RADIUS) add(i, j);
        }
      }
    }
    return lit;
  };

  const update = (pointer: { x: number; y: number } | null, now: number) => {
    const elapsed = Math.min(60, now - last);
    last = now;
    const lit = findLit(pointer, now);
    for (const cell of lit) if (!levels.has(cell)) levels.set(cell, 0);
    bytes.fill(0);
    for (const [cell, level] of levels) {
      const next = Math.min(1, level + (lit.has(cell) ? elapsed / FADE_IN : -elapsed / FADE_OUT));
      if (next <= 0) levels.delete(cell);
      else levels.set(cell, next);
      bytes[cell] = Math.round(255 * Math.max(0, next));
    }
    return { columns, rows, bytes };
  };

  return { setSize, update };
}

// Les retards de l'entrée tiennent sur un octet, au pas de 5 ms.
export const DELAY_STEP = 5;

const toVec3 = (hex: string) => {
  const channels = [1, 3, 5].map((at) => (parseInt(hex.slice(at, at + 2), 16) / 255).toFixed(4));
  return `vec3(${channels.join(", ")})`;
};

// Recopie le verre à l'écran, des couleurs linéaires à celles de l'écran, avec le texte là où passe la souris.
export const highlightFragment = /* glsl */ `#version 300 es
precision highp float;

uniform sampler2D uScene;
uniform sampler2D uGlyphs;
uniform sampler2D uCells; // l'avancement de chaque case de la grille
uniform sampler2D uDelays; // le moment où s'allume chaque case de la grille
uniform vec2 uOrigin; // coin bas gauche de la zone dessinée, en pixels du canvas
uniform vec2 uPixels; // taille du canvas
uniform vec2 uResolution; // la même, en pixels CSS
uniform vec2 uGrid; // coin de la grille, en pixels CSS
uniform float uElapsed; // temps écoulé depuis le début de l'entrée, en millisecondes
uniform float uRamp[${RAMP_STEPS + 1}];
uniform vec3 uShapes[${GLYPH_COUNT * 2}];
out vec4 outColor;

const float GRID_CELL = ${GRID_CELL}.0;
const vec2 GLYPH = vec2(${GLYPH_WIDTH}.0, ${GLYPH_HEIGHT}.0);
const vec3 PAPER = ${toVec3(PAPER)};

// Pendant l'entrée, le verre arrive case par case, en pixels tramés, quand la lumière de son bloc retombe.
bool isRevealed(vec2 position) {
  if (uElapsed >= ${INTRO_DURATION}.0) return true;
  ivec2 cell = ivec2(floor(position / GRID_CELL)) + 1;
  float age = uElapsed - texelFetch(uDelays, cell, 0).r * 255.0 * ${DELAY_STEP}.0;
  float shown = smoothstep(${BLOCK_FADE_IN}.0, ${BLOCK_FADE_IN + 500}.0, age);

  ivec2 dot = ivec2(floor(position / 2.0));
  float rank = 0.0;
  for (int bit = 0; bit < 3; bit++) {
    int right = (dot.x >> bit) & 1;
    int bottom = (dot.y >> bit) & 1;
    rank = rank * 4.0 + float(right == 1 ? 3 - 2 * bottom : 2 * bottom);
  }
  return shown >= (rank + 0.5) / 64.0;
}

vec4 toScreen(vec4 color) {
  if (color.a <= 0.001) return vec4(0.0);
  vec3 linear = color.rgb / color.a;
  vec3 srgb = mix(pow(linear, vec3(0.41666)) * 1.055 - 0.055, linear * 12.92, lessThanEqual(linear, vec3(0.0031308)));
  return vec4(srgb * color.a, color.a);
}

float random(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float lightAt(vec2 position) {
  float ratio = uPixels.x / uResolution.x;
  vec2 css = position + uGrid;
  vec2 pixel = vec2(css.x * ratio, uPixels.y - css.y * ratio) - uOrigin;
  return dot(toScreen(texture(uScene, pixel / vec2(textureSize(uScene, 0)))).rgb, vec3(0.299, 0.587, 0.114));
}

float softLightAt(vec2 p, float r) {
  float around = lightAt(p + vec2(r, 0)) + lightAt(p - vec2(r, 0)) + lightAt(p + vec2(0, r)) + lightAt(p - vec2(0, r));
  return (lightAt(p) * 2.0 + around) / 6.0;
}

// La lumière moyenne sous une lettre, relevée dans les ombres.
float glyphLight(vec2 id) {
  vec2 center = (id + 0.5) * GLYPH;
  vec2 e = GLYPH * 0.27;
  float light = lightAt(center) + lightAt(center + e) + lightAt(center - e)
    + lightAt(center + vec2(e.x, -e.y)) + lightAt(center + vec2(-e.x, e.y));
  return 1.12 * pow(light / 5.0, 0.78);
}

float barLight(vec2 corner, vec2 size) {
  float light = 0.0;
  for (int i = 0; i < 9; i++) light += lightAt(corner + size * (vec2(i % 3, i / 3) + 0.5) / 3.0);
  return light / 9.0;
}

// La lettre dont la forme ressemble le plus au verre qu'elle cache.
int closestGlyph(vec2 corner) {
  vec3 left, right;
  vec2 k = GLYPH / vec2(4.0, 6.0);
  for (int i = 0; i < 3; i++) {
    float y = float(i) * 2.0 + 1.0;
    left[i] = softLightAt(corner + k * vec2(1.0, y), k.x * 0.6);
    right[i] = softLightAt(corner + k * vec2(3.0, y), k.x * 0.6);
  }
  float top = max(max(max(left.x, left.y), left.z), max(max(right.x, right.y), right.z)) + 0.001;
  float force = min(1.0, 1.35 * pow(top, 0.6));
  left = pow(left / top, vec3(2.2)) * force;
  right = pow(right / top, vec3(2.2)) * force;

  int closest = 0;
  float smallest = 1e9;
  for (int i = 0; i < ${GLYPH_COUNT}; i++) {
    vec3 a = uShapes[i * 2] - left;
    vec3 b = uShapes[i * 2 + 1] - right;
    float gap = dot(a, a) + dot(b, b);
    if (gap < smallest) {
      smallest = gap;
      closest = i;
    }
  }
  return closest;
}

float drawGlyph(int glyph, vec2 position) {
  float ratio = uPixels.x / uResolution.x;
  ivec2 size = ivec2(GLYPH * ratio + 0.5);
  ivec2 pixel = clamp(ivec2(floor(position * ratio)), ivec2(0), size - 1);
  return texelFetch(uGlyphs, ivec2(glyph * size.x, 0) + pixel, 0).r;
}

vec3 inkOnPaper(float light) {
  light *= ${INK_FORCE};
  vec3 ink = mix(${toVec3(INKS.shadow)}, ${toVec3(INKS.middle)}, smoothstep(0.05, 0.6, light));
  return mix(ink, ${toVec3(INKS.light)}, smoothstep(0.58, 0.85, light));
}

vec4 highlight(vec2 position, vec4 glass) {
  vec2 id = floor(position / GLYPH);
  vec2 inside = position - id * GLYPH;

  // Le trait auquel appartient cette lettre : chaque ligne a sa longueur et son décalage.
  float count = floor(${LENGTH}.0 * (0.6 + 0.8 * random(vec2(id.y, 4.0))) + 0.5);
  float shift = floor(40.0 * random(vec2(id.y, 9.0)));
  float bar = floor((id.x + shift) / count);
  float start = bar * count - shift;

  // Il suit la plus allumée des cases qu'il traverse.
  float level = 0.0;
  for (int i = 0; i < 5; i++) {
    vec2 point = vec2(start + 0.5 + float(i) / 4.0 * (count - 1.0), id.y + 0.5) * GLYPH;
    level = max(level, texelFetch(uCells, ivec2(floor(max(point, 0.0) / GRID_CELL)) + 1, 0).r);
  }
  float shown = level * ${1 + DISORDER} - ${DISORDER} * random(vec2(bar, id.y) + 0.5);
  if (shown <= 0.0) return glass;

  float light = glyphLight(id);
  float paper = 0.0;
  float faded = 0.0;
  int glyph;
  if (shown < 0.7) {
    faded = 1.0 - shown / 0.7;
    light *= shown / 0.7;
    glyph = int(uRamp[int(clamp(light * 0.8, 0.0, 1.0) * ${RAMP_STEPS}.0)] + 0.5);
  } else {
    float limit = ${BRIGHTNESS} + 0.16 * (random(vec2(bar, id.y)) - 0.5);
    paper = step(limit, barLight(vec2(start, id.y) * GLYPH, vec2(count, 1.0) * GLYPH)) * step(1.0, inside.y);
    glyph = closestGlyph(id * GLYPH);
  }

  float ink = light > 0.045 ? min(1.0, drawGlyph(glyph, inside) * ${0.6 + 0.4 * INK_FORCE}) : 0.0;
  vec3 color = paper > 0.5 ? inkOnPaper(light) : PAPER * mix(0.5, 1.0, smoothstep(0.05, 0.5, light * ${INK_FORCE}));
  vec4 text = vec4(color, 1.0) * ink + vec4(PAPER, 1.0) * paper * (1.0 - ink);
  return text + glass * faded * (1.0 - text.a);
}

void main() {
  vec2 position = vec2(gl_FragCoord.x, uPixels.y - gl_FragCoord.y) * uResolution.x / uPixels.x - uGrid;
  if (!isRevealed(position)) {
    outColor = vec4(0.0);
    return;
  }
  outColor = highlight(position, toScreen(texelFetch(uScene, ivec2(gl_FragCoord.xy - uOrigin), 0)));
}
`;
