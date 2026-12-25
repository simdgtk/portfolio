// Du verre peint d'après une image découpée en arêtes et en morceaux de verre.
// Les arêtes sont collées au modèle. Derrière elles, l'intérieur de chaque morceau glisse par
// réfraction, sur deux profondeurs, et disparaît sous le bord. Dans la pose de l'image, on la retrouve.

export const MAX_PANES = 13;
export const MAX_PEAKS = 16;
export const GLINT_RADIUS = 0.16; // en unités du modèle

const HEADER = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
`;

// La caméra est orthographique et regarde droit devant.
const MODEL = /* glsl */ `
uniform mat3 uTurn; // du modèle à l'écran : rotation et échelle
uniform vec3 uPlace;
uniform vec2 uView; // demi-taille de l'écran
uniform vec3 uEye; // la direction de l'œil, vue depuis le modèle

vec4 project(vec3 world) {
  return vec4(world.xy / uView, -world.z * 0.01, 1.0);
}
`;

export const glassVertex = /* glsl */ `${HEADER}${MODEL}
layout(location = 0) in vec4 aPosition; // w : le morceau de verre, 0 pour une arête
layout(location = 1) in vec2 aNormal;
layout(location = 2) in vec2 aOffset;

uniform vec4 uBounds;
uniform float uNormalStep;
uniform vec2 uEdges;
uniform vec2 uAtlas;
uniform float uScale;
uniform float uMargin;
uniform bool uFlat;
uniform vec4 uPlaces[${MAX_PANES}];
uniform vec4 uNormals[${MAX_PANES}];
uniform vec4 uBands[${MAX_PANES}];

out vec2 vEdgesUV;
out vec2 vGroundUV;
out vec2 vLightsUV;
out vec2 vSpread;
out vec3 vNormal;
out vec3 vTurnedNormal;
out float vIsPane;
out float vSweep;
out float vWindow;

const float REFRACTION = 1.0 / 1.5;

vec3 unfold(vec2 p) {
  vec3 n = vec3(p, 1.0 - abs(p.x) - abs(p.y));
  float t = max(-n.z, 0.0);
  n.xy += vec2(n.x < 0.0 ? t : -t, n.y < 0.0 ? t : -t);
  return normalize(n);
}

// Où le regard touche le fond du verre, par unité de profondeur.
vec2 slipOf(vec3 eye, vec3 normal) {
  float facing = max(dot(eye, normal), 0.04);
  float inside = sqrt(1.0 - (1.0 - facing * facing) * REFRACTION * REFRACTION);
  return ((normal * (facing * REFRACTION - inside) - eye * REFRACTION) / inside).xy;
}

vec2 slide(vec2 slip, float depth) {
  vec2 pixels = slip * depth * vec2(uScale, -uScale);
  return pixels / sqrt(dot(pixels, pixels) / (uMargin * uMargin) + 1.0);
}

void main() {
  vec3 position = uBounds.xyz + aPosition.xyz * uBounds.w;
  vec2 pixel = position.xy * vec2(uScale, -uScale) + aOffset / 16.0;
  int pane = int(aPosition.w);
  vec4 place = uPlaces[pane];
  vec4 band = uBands[pane];

  vNormal = unfold(aNormal * uNormalStep);
  vTurnedNormal = uTurn * vNormal;
  vIsPane = pane > 0 ? 1.0 : 0.0;

  vec3 normal = uFlat ? uNormals[pane].xyz : vNormal;
  vec2 slip = slipOf(uEye, normal) - slipOf(vec3(0.0, 0.0, 1.0), normal);
  vec2 lights = slide(slip, place.w);
  vEdgesUV = pixel / uEdges;
  vGroundUV = (pixel + place.xy + slide(slip, place.z)) / uAtlas;
  vLightsUV = (pixel + place.xy + lights) / uAtlas;
  vSpread = lights / uAtlas * uNormals[pane].w;

  // Le reflet d'une fenêtre traverse chaque vitre, dans une direction et à un moment qui lui sont propres.
  vec3 turned = normalize(uTurn * normal);
  vec2 across = vec2(cos(band.w), sin(band.w));
  float tilt = dot(turned.xy - normal.xy, across);
  vec2 spot = (pixel - band.xy) / band.z * vec2(1.0, -1.0);
  float rim = 1.4 * pow(1.0 - max(turned.z, 0.0), 2.0) + 0.55;
  vSweep = dot(spot, across) + sign(tilt) * 1.55 - tilt * 26.0;
  vWindow = rim * clamp(dot(spot, vec2(-across.y, across.x)) * 0.3 + 0.7, 0.0, 1.0);

  gl_Position = project(uTurn * position + uPlace);
}
`;

export const glassFragment = /* glsl */ `${HEADER}
uniform sampler2D uEdgesMap; // les arêtes, qui ne bougent pas ; la transparence dit où elles laissent voir le verre
uniform sampler2D uGroundMap; // l'intérieur de chaque morceau, prolongé au-delà de son bord
uniform sampler2D uLightsMap; // les traits de lumière, plus loin que le fond
uniform bool uFlat;

in vec2 vEdgesUV;
in vec2 vGroundUV;
in vec2 vLightsUV;
in vec2 vSpread;
in vec3 vNormal;
in vec3 vTurnedNormal;
in float vIsPane;
in float vSweep;
in float vWindow;
out vec4 outColor;

// Les lampes du studio, qui font briller les arêtes : direction et finesse, puis force.
const vec4 LAMPS[4] = vec4[4](
  vec4(-0.55, 0.65, 0.52, 14.0),
  vec4(0.7, 0.35, 0.62, 18.0),
  vec4(0.15, -0.75, 0.64, 12.0),
  vec4(-0.85, -0.2, 0.48, 16.0)
);
const float STRENGTHS[4] = float[4](1.0, 0.9, 0.6, 0.7);

// Un chanfrein plus fin qu'un pixel renvoie toute une gerbe de reflets : on étale les lampes
// d'autant, sinon la brillance saute d'un pixel à l'autre et l'arête paraît dentelée.
float glow(vec3 direction) {
  vec3 normal = normalize(direction);
  vec3 dx = dFdx(normal);
  vec3 dy = dFdy(normal);
  float blur = 2.0 * (dot(dx, dx) + dot(dy, dy));
  vec3 reflected = vec3(normal.xy * normal.z * 2.0, normal.z * normal.z * 2.0 - 1.0);
  float sum = 0.22;
  for (int i = 0; i < 4; i++) {
    float width = blur * LAMPS[i].w + 1.0;
    sum += STRENGTHS[i] * exp((dot(reflected, LAMPS[i].xyz) - 1.0) * LAMPS[i].w / width) / sqrt(width);
  }
  return sum;
}

void main() {
  float turnedGlow = glow(vTurnedNormal);
  float restGlow = glow(vNormal);

  vec4 frame = texture(uEdgesMap, vEdgesUV);
  float hold = mix(1.0, frame.a, vIsPane);
  vec3 edge = frame.rgb * clamp(turnedGlow / restGlow, 0.6, 2.0);

  vec3 inside = texture(uGroundMap, vGroundUV).rgb + vec3(
    texture(uLightsMap, vLightsUV - vSpread).r,
    texture(uLightsMap, vLightsUV).g,
    texture(uLightsMap, vLightsUV + vSpread).b
  );
  vec3 at = vSweep + vec3(-0.012, 0.0, 0.012);
  vec3 window = smoothstep(-0.42, -0.36, at) * (1.0 - smoothstep(0.05, 0.4, at)) * vWindow;
  vec3 reflection = uFlat ? window : vec3(max(turnedGlow - restGlow, 0.0));
  inside += reflection * vec3(0.07, 0.08, 0.092);

  // Borné au blanc, sinon l'anticrénelage laisse des points brillants sur les arêtes.
  outColor = vec4(min(edge + inside * (1.0 - hold), 1.0), 1.0);
}
`;

export const glintVertex = /* glsl */ `${HEADER}${MODEL}
uniform vec4 uPeaks[${MAX_PEAKS}];
uniform vec3 uSights[${MAX_PEAKS}];
uniform vec2 uSway;

out vec2 vCorner;
out float vTwinkle;

const float GOLDEN_ANGLE = 2.39996;

void main() {
  vec4 peak = uPeaks[gl_InstanceID];
  vCorner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;

  // L'inclinaison à laquelle ce pic brille le plus.
  float angle = float(gl_InstanceID) * GOLDEN_ANGLE;
  float away = length(uEye.xy - vec2(cos(angle), sin(angle)) * uSway) / max(uSway.x, uSway.y);
  float isSeen = clamp(dot(uSights[gl_InstanceID], vec3(uEye.xy, 1.0)), 0.0, 1.0);
  vTwinkle = mix(0.25, 1.0, exp(-1.4 * away * away)) * peak.w * isSeen;

  // Toujours face à l'écran, comme une étoile née dans l'objectif.
  vec3 center = uTurn * peak.xyz + uPlace;
  gl_Position = project(center + vec3(vCorner * length(uTurn[0]) * ${GLINT_RADIUS}, 0.0));
}
`;

export const glintFragment = /* glsl */ `${HEADER}
in vec2 vCorner;
in float vTwinkle;
out vec4 outColor;

const float INTENSITY = 0.3;

// Les branches de l'étoile, les mêmes pour tous les pics : angle en degrés, longueur, force.
const vec3 RAYS[8] = vec3[8](
  vec3(48.0, 1.0, 1.0),
  vec3(96.0, 0.62, 0.7),
  vec3(128.0, 0.8, 0.8),
  vec3(163.0, 0.95, 0.75),
  vec3(221.0, 0.7, 0.65),
  vec3(272.0, 0.6, 0.7),
  vec3(306.0, 0.85, 0.7),
  vec3(343.0, 1.0, 0.95)
);

void main() {
  float r = length(vCorner);
  vec3 light = vec3(exp(-1800.0 * r * r) + 0.4 * exp(-22.0 * r));

  for (int i = 0; i < 8; i++) {
    float angle = radians(RAYS[i].x);
    vec2 ray = vec2(cos(angle), sin(angle));
    float along = dot(vCorner, ray);
    float across = dot(vCorner, vec2(-ray.y, ray.x));
    // Le rouge, le vert et le bleu s'écartent un peu en s'éloignant du centre.
    vec3 spread = (across + vec3(-0.055, 0.0, 0.055) * along) / (along * 0.045 + 0.004);
    float fade = exp(-4.2 * along / RAYS[i].y) * smoothstep(0.0, 0.02, along);
    light += exp(-spread * spread) * fade * RAYS[i].z * 1.5;
  }

  float edge = clamp(1.0 - r, 0.0, 1.0);
  vec3 color = light * vTwinkle * INTENSITY * edge * edge;
  outColor = vec4(color, min(max(color.r, max(color.g, color.b)), 1.0));
}
`;

// Un seul triangle qui couvre tout l'écran.
export const screenVertex = /* glsl */ `${HEADER}
void main() {
  gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0);
}
`;
