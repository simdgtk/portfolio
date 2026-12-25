const ATLAS_SIZE = 1024;
const ATLAS_PER_ROW = 16;

const CHARACTERS = [...` ░▒Ǿ▄Δab[/><±Σ∑$§▌ABCWXgjkstyz2359¢"',:~\\|*`];
const FONT = "70px arial";
export const CELL_SIZE = 8; // en pixels CSS
const RADIUS = 0.15;

export function drawCharacters() {
  const canvas = document.createElement("canvas");
  const cell = ATLAS_SIZE / ATLAS_PER_ROW;
  canvas.width = canvas.height = ATLAS_SIZE;

  const context = canvas.getContext("2d")!;
  context.font = FONT;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = "#fff";

  CHARACTERS.forEach((char, i) => {
    const x = i % ATLAS_PER_ROW;
    const y = Math.floor(i / ATLAS_PER_ROW);
    context.fillText(char, x * cell + cell / 2, y * cell + cell / 2);
  });
  return canvas;
}

// Autour de la souris, l'image devient des lettres. Partout, elle passe des couleurs linéaires à l'écran.
export const asciiFragment = /* glsl */ `#version 300 es
precision highp float;

uniform sampler2D uScene;
uniform sampler2D uCharacters;
uniform vec2 uOrigin; // coin bas gauche de la zone dessinée, en pixels du canvas
uniform vec2 uPixels; // taille du canvas
uniform vec2 uResolution; // la même, en pixels CSS
uniform vec2 uMouse;
out vec4 outColor;

const float PIXEL_SIZE = 0.01;
const float PER_ROW = ${ATLAS_PER_ROW}.0;

vec4 ascii(vec2 uv) {
  vec2 cells = uResolution / ${CELL_SIZE}.0;
  vec2 center = (floor(uv * cells) + 0.5) / cells;
  vec2 pixel = vec2(center.x, 1.0 - center.y) * uPixels - uOrigin;
  vec4 pixelized = texture(uScene, pixel / vec2(textureSize(uScene, 0)));
  float grey = dot(pixelized.rgb, vec3(0.299, 0.587, 0.114));

  float index = floor(${CHARACTERS.length - 1}.0 * grey);
  vec2 glyph = vec2(mod(index, PER_ROW), floor(index / PER_ROW));
  return vec4(vec3(texture(uCharacters, (glyph + fract(uv * cells)) / PER_ROW).r), pixelized.a);
}

void main() {
  vec2 uv = gl_FragCoord.xy / uPixels;
  float aspect = uResolution.x / uResolution.y;
  vec2 p = floor(vec2(uv.x * aspect, uv.y) / PIXEL_SIZE) * PIXEL_SIZE;
  vec2 m = floor(vec2(uMouse.x * aspect, uMouse.y) / PIXEL_SIZE) * PIXEL_SIZE;
  float noise = sin(p.x * 50.0) * cos(p.y * 30.0) * 0.02
    + sin(p.x * 80.0 + p.y * 60.0) * 0.015
    + cos(p.x * 120.0) * sin(p.y * 90.0) * 0.01;

  vec4 color = distance(p, m) <= ${RADIUS} + noise ? ascii(vec2(uv.x, 1.0 - uv.y)) : texelFetch(uScene, ivec2(gl_FragCoord.xy - uOrigin), 0);
  if (color.a <= 0.0) {
    outColor = vec4(0.0);
    return;
  }
  vec3 linear = color.rgb / color.a;
  vec3 srgb = mix(pow(linear, vec3(0.41666)) * 1.055 - 0.055, linear * 12.92, lessThanEqual(linear, vec3(0.0031308)));
  outColor = vec4(srgb * color.a, color.a);
}
`;
