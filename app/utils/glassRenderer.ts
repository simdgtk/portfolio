import type { GlassPicture } from "./glassPictures";
import {
  GLINT_RADIUS,
  MAX_PANES,
  MAX_PEAKS,
  glassFragment,
  glassVertex,
  glintFragment,
  glintVertex,
  screenVertex,
} from "./glassShaders";
import { DELAY_STEP, HIGHLIGHT_MARGIN, createHighlightCells, drawGlyphs, highlightFragment } from "./highlightEffect";
import { INTRO_DURATION, createBlocks, gridOffset } from "./intro";

export type Vec3 = [number, number, number];

export interface GlassModel {
  picture: GlassPicture;
  // L'orientation dans laquelle l'image du verre a été prise.
  pose: Vec3;
  position: Vec3;
  rotation: Vec3;
  scale: Vec3;
}

const SAMPLES = 4;
const TARGET_STEP = 128;
const HEADER_BYTES = 32;
const VERTEX_VALUES = 8;

function createProgram(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);

  const locations = new Map<string, WebGLUniformLocation | null>();
  return {
    program,
    uniform(name: string) {
      if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name));
      return locations.get(name)!;
    },
    check() {
      if (gl.getProgramParameter(program, gl.LINK_STATUS) || gl.isContextLost()) return;
      throw new Error(gl.getAttachedShaders(program)?.map((s) => gl.getShaderInfoLog(s)).join("\n"));
    },
  };
}

// Avant 2023, les navigateurs ne savaient pas décompresser un fichier, et rarement lire l'AVIF :
// ils prennent un modèle non compressé et des textures en WebP, ou en PNG et JPG à défaut.
const IS_RECENT = typeof DecompressionStream !== "undefined";

async function loadImage(url: string) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

async function loadTexture(gl: WebGL2RenderingContext, name: string, density: number, oldFormat = "jpg") {
  const loadFallback = () =>
    loadImage(`/models/${name}-repli.webp`).catch(() => loadImage(`/models/${name}-repli.${oldFormat}`));
  const image = IS_RECENT
    ? await loadImage(`/models/${name}@${density}x.avif`).catch(loadFallback)
    : await loadFallback();
  const map = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, map);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const anisotropic = gl.getExtension("EXT_texture_filter_anisotropic");
  if (anisotropic) gl.texParameteri(gl.TEXTURE_2D, anisotropic.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  return map;
}

// Un maillage compressé : un en-tête, puis des plans d'octets que gzip réduit bien, que le navigateur
// sait lire seul. Chaque valeur est l'écart avec la précédente ; chaque indice, l'écart avec le plus
// grand déjà vu.
async function loadMesh(gl: WebGL2RenderingContext, name: string) {
  const url = `/models/${name}${IS_RECENT ? "" : "-repli"}.bin`;
  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error(`${url} : ${response.status}`);
  const buffer = IS_RECENT
    ? await new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()
    : await response.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const [vertexCount, indexCount] = new Uint32Array(buffer, 0, 2) as unknown as [number, number];
  const [x, y, z, step, normalStep] = new Float32Array(buffer, 8, 5);

  let plane = HEADER_BYTES;
  const readPlane = (length: number, write: (i: number, value: number) => void) => {
    for (let i = 0; i < length; i++) write(i, bytes[plane + i]! | (bytes[plane + length + i]! << 8));
    plane += length * 2;
  };

  const vertices = new Int16Array(vertexCount * VERTEX_VALUES);
  const largest = new Array<number>(VERTEX_VALUES).fill(0);
  for (let column = 0; column < VERTEX_VALUES; column++) {
    let value = 0;
    readPlane(vertexCount, (i, zigzag) => {
      value += (zigzag >>> 1) ^ -(zigzag & 1);
      vertices[i * VERTEX_VALUES + column] = value;
      largest[column] = Math.max(largest[column]!, value);
    });
  }
  const indices = new Uint16Array(indexCount);
  let next = 0;
  readPlane(indexCount, (i, back) => {
    indices[i] = next - back;
    if (back === 0) next++;
  });

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  // Position et numéro du morceau, normale, décalage dans l'image des arêtes.
  [[4, 0], [2, 8], [2, 12]].forEach(([size, offset], location) => {
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size!, gl.SHORT, false, VERTEX_VALUES * 2, offset!);
  });
  gl.bindVertexArray(null);

  const halfSize = largest.slice(0, 3).map((value) => (value * step!) / 2) as Vec3;
  return {
    vao,
    indexCount,
    bounds: [x!, y!, z!, step!],
    normalStep: normalStep!,
    halfSize,
    center: [x! + halfSize[0], y! + halfSize[1], z! + halfSize[2]] as Vec3,
  };
}

// Matrice de rotation, en lignes, pour des angles d'Euler dans l'ordre XYZ.
function rotationOf([x, y, z]: Vec3) {
  const [a, b, c, d, e, f] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y), Math.cos(z), Math.sin(z)];
  return [
    [c * e, -c * f, d],
    [a * f + b * e * d, a * e - b * f * d, -b * c],
    [b * f - a * e * d, b * e + a * f * d, a * c],
  ] as [Vec3, Vec3, Vec3];
}

const dot = (a: readonly number[], b: readonly number[]) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;

// Un rectangle du canvas, en pixels depuis le coin bas gauche.
interface Region {
  left: number;
  bottom: number;
  right: number;
  top: number;
}

const overlaps = (a: Region, b: Region) =>
  a.left < b.right && b.left < a.right && a.bottom < b.top && b.bottom < a.top;

const unionOf = (a: Region, b: Region): Region => ({
  left: Math.min(a.left, b.left),
  bottom: Math.min(a.bottom, b.bottom),
  right: Math.max(a.right, b.right),
  top: Math.max(a.top, b.top),
});

const pad = (values: readonly (readonly number[])[], count: number, size: number) => {
  const packed = new Float32Array(count * size);
  values.forEach((value, i) => packed.set(value, i * size));
  return packed;
};

// La plus petite définition des images qui suffit : au-delà d'un point par pixel, la carte graphique
// réduirait elle-même l'image, et le poids serait perdu. Un manque de 10 % ne se voit pas.
const DENSITIES = [0.5, 1, 2];
const TOLERANCE = 1.1;

export async function createGlassRenderer(
  canvas: HTMLCanvasElement,
  models: readonly GlassModel[],
  densityOf: (model: GlassModel) => number, // pixels de l'écran par pixel de l'image d'origine
) {
  const gl = canvas.getContext("webgl2", { antialias: false, depth: false });
  if (!gl) throw new Error("WebGL 2 n'est pas disponible");

  const glass = createProgram(gl, glassVertex, glassFragment);
  const glints = createProgram(gl, glintVertex, glintFragment);
  const screen = createProgram(gl, screenVertex, highlightFragment);

  const useNearest = () => {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  };

  // Un octet par case de la grille.
  const setCells = (texture: WebGLTexture, columns: number, rows: number, bytes: Uint8Array) => {
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, columns, rows, 0, gl.RED, gl.UNSIGNED_BYTE, bytes);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    useNearest();
  };

  const glyphs = gl.createTexture();
  const setGlyphs = (ratio: number) => {
    const { canvas, ramp, shapes } = drawGlyphs(ratio);
    gl.bindTexture(gl.TEXTURE_2D, glyphs);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, canvas);
    useNearest();
    gl.useProgram(screen.program);
    gl.uniform1fv(screen.uniform("uRamp"), ramp);
    gl.uniform3fv(screen.uniform("uShapes"), shapes);
  };

  const highlights = gl.createTexture();
  const highlightCells = createHighlightCells();

  const delays = gl.createTexture();
  const setDelays = (width: number, height: number) => {
    const { columns, rows, cells } = createBlocks(width, height);
    const bytes = Uint8Array.from(cells, ({ delay }) => Math.min(255, delay / DELAY_STEP));
    setCells(delays, columns, rows, bytes);
  };

  const loaded = await Promise.all(
    models.map(async (model) => {
      const { name } = model.picture;
      const density = DENSITIES.find((d) => d * TOLERANCE >= densityOf(model)) ?? 2;
      const [mesh, ...maps] = await Promise.all([
        loadMesh(gl, name),
        loadTexture(gl, `${name}-aretes`, density, "png"),
        loadTexture(gl, `${name}-fond`, Math.min(density, 1)),
        loadTexture(gl, `${name}-lumieres`, density),
      ]);
      const { panes, peaks } = model.picture;
      return {
        model,
        mesh,
        maps,
        pose: rotationOf(model.pose),
        // Le morceau 0 est réservé aux arêtes.
        places: pad([[], ...panes.map((p) => [...p.tile, ...p.depth])], MAX_PANES, 4),
        normals: pad([[], ...panes.map((p) => [...(p.flat?.normal ?? [0, 0, 1]), p.prism])], MAX_PANES, 4),
        bands: pad(
          [[0, 0, 1, 0], ...panes.map((p, i) => [...(p.flat?.center ?? [0, 0]), p.flat?.size ?? 1, 0.5 + i * 2.4])],
          MAX_PANES,
          4,
        ),
        peaks: pad(peaks.map((peak) => peak.slice(0, 4)), MAX_PEAKS, 4),
        sights: pad(peaks.map((peak) => peak.slice(4)), MAX_PEAKS, 3),
      };
    }),
  );
  [glass, glints, screen].forEach((program) => program.check());

  type Program = ReturnType<typeof createProgram>;
  type Item = (typeof loaded)[number];

  // La scène est dessinée en couleurs linéaires, anticrénelée, puis recopiée à l'écran par l'effet de survol.
  // Seules les zones occupées par le verre le sont : l'écran entier coûterait bien plus que le verre.
  const color = gl.createRenderbuffer();
  const depth = gl.createRenderbuffer();
  const smooth = gl.createFramebuffer();
  const resolved = gl.createFramebuffer();
  let scene: WebGLTexture | null = null;
  let target = [0, 0] as [width: number, height: number];
  let resolution = [1, 1] as [width: number, height: number];
  let pixelRatio = 0;
  let pixelsPerUnit = 1;

  gl.enable(gl.CULL_FACE);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const setSize = (width: number, height: number, ratio: number, unit: number) => {
    canvas.width = Math.floor(width * ratio);
    canvas.height = Math.floor(height * ratio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    resolution = [width, height];
    if (ratio !== pixelRatio) setGlyphs(ratio);
    pixelRatio = ratio;
    pixelsPerUnit = unit;
    target = [0, 0];
    setDelays(width, height);
    highlightCells.setSize(width, height);
  };

  const growTarget = (regions: Region[]) => {
    const needed = regions.reduce(
      ([w, h], { left, right, bottom, top }) => [Math.max(w, right - left), Math.max(h, top - bottom)] as const,
      target as readonly [number, number],
    );
    if (needed[0] <= target[0] && needed[1] <= target[1]) return;
    const [width, height] = (target = needed.map((v) => Math.ceil(v / TARGET_STEP) * TARGET_STEP) as typeof target);

    gl.deleteTexture(scene);
    scene = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, scene);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.SRGB8_ALPHA8, width, height);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, resolved);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, scene, 0);

    gl.bindFramebuffer(gl.FRAMEBUFFER, smooth);
    for (const [buffer, format, attachment] of [
      [color, gl.SRGB8_ALPHA8, gl.COLOR_ATTACHMENT0],
      [depth, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT],
    ] as const) {
      gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, SAMPLES, format, width, height);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, attachment, gl.RENDERBUFFER, buffer);
    }
  };

  // Rotation × échelle × inverse de la pose, en lignes : le modèle est enregistré dans la pose de son image.
  const turnOf = ({ model: { rotation, scale }, pose }: Item) => {
    const rows = rotationOf(rotation);
    return {
      turn: rows.map((row) => pose.map((axis) => dot(row.map((v, k) => v * scale[k]!), axis))),
      eye: pose.map((axis) => dot(axis.map((v, k) => v / scale[k]!), rows[2])),
    };
  };
  type Placed = Item & ReturnType<typeof turnOf>;

  const regionOf = ({ turn, mesh, model }: Placed): Region => {
    const margin = Math.hypot(...turn.map((row) => row[0]!)) * GLINT_RADIUS + HIGHLIGHT_MARGIN / pixelsPerUnit;
    const [x, y] = [0, 1].map((axis) => {
      const row = turn[axis]!;
      const middle = dot(row, mesh.center) + model.position[axis]!;
      const half = dot(row.map(Math.abs), mesh.halfSize) + margin;
      const toPixels = (v: number) => (v * pixelsPerUnit + resolution[axis]!) * 0.5 * pixelRatio;
      const limit = axis ? canvas.height : canvas.width;
      return [Math.max(0, Math.floor(toPixels(middle - half))), Math.min(limit, Math.ceil(toPixels(middle + half)))];
    }) as [[number, number], [number, number]];
    return { left: x[0], right: x[1], bottom: y[0], top: y[1] };
  };

  const bindTextures = (program: Program, textures: Record<string, WebGLTexture | null>) => {
    Object.entries(textures).forEach(([name, map], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, map);
      gl.uniform1i(program.uniform(name), unit);
    });
  };

  const placeModel = ({ uniform }: Program, { model, turn, eye }: Placed) => {
    const length = Math.hypot(...eye);
    gl.uniformMatrix3fv(uniform("uTurn"), true, turn.flat());
    gl.uniform3fv(uniform("uPlace"), model.position);
    gl.uniform3fv(uniform("uEye"), eye.map((v) => v / length));
    gl.uniform2fv(uniform("uView"), resolution.map((v) => v / pixelsPerUnit));
  };

  const drawGlass = (item: Placed) => {
    const { uniform } = glass;
    const { mesh, maps: [edges, ground, lights] } = item;
    const { panes, ...picture } = item.model.picture;
    placeModel(glass, item);
    bindTextures(glass, { uEdgesMap: edges!, uGroundMap: ground!, uLightsMap: lights! });
    gl.uniform4fv(uniform("uBounds"), mesh.bounds);
    gl.uniform1f(uniform("uNormalStep"), mesh.normalStep);
    gl.uniform2fv(uniform("uEdges"), picture.edges);
    gl.uniform2fv(uniform("uAtlas"), picture.atlas);
    gl.uniform1f(uniform("uScale"), picture.scale);
    gl.uniform1f(uniform("uMargin"), picture.margin);
    gl.uniform1i(uniform("uFlat"), Number(panes.some((pane) => pane.flat)));
    gl.uniform4fv(uniform("uPlaces"), item.places);
    gl.uniform4fv(uniform("uNormals"), item.normals);
    gl.uniform4fv(uniform("uBands"), item.bands);
    gl.bindVertexArray(mesh.vao);
    gl.drawElements(gl.TRIANGLES, mesh.indexCount, gl.UNSIGNED_SHORT, 0);
    gl.bindVertexArray(null);
  };

  const drawGlints = (item: Placed) => {
    placeModel(glints, item);
    gl.uniform4fv(glints.uniform("uPeaks"), item.peaks);
    gl.uniform3fv(glints.uniform("uSights"), item.sights);
    gl.uniform2fv(glints.uniform("uSway"), item.model.picture.sway);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, item.model.picture.peaks.length);
  };

  const drawRegion = ({ left, bottom, right, top }: Region, items: Placed[], elapsed: number) => {
    const [width, height] = target;
    gl.bindFramebuffer(gl.FRAMEBUFFER, smooth);
    gl.viewport(-left, -bottom, canvas.width, canvas.height);
    gl.enable(gl.DEPTH_TEST);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(glass.program);
    items.forEach(drawGlass);

    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.useProgram(glints.program);
    items.forEach(drawGlints);
    gl.disable(gl.BLEND);

    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, resolved);
    gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(left, bottom, right - left, top - bottom);
    gl.useProgram(screen.program);
    bindTextures(screen, { uScene: scene, uGlyphs: glyphs, uCells: highlights, uDelays: delays });
    gl.uniform2f(screen.uniform("uOrigin"), left, bottom);
    gl.uniform2f(screen.uniform("uPixels"), canvas.width, canvas.height);
    gl.uniform2fv(screen.uniform("uResolution"), resolution);
    gl.uniform2f(screen.uniform("uGrid"), gridOffset(resolution[0]), gridOffset(resolution[1]));
    gl.uniform1f(screen.uniform("uElapsed"), elapsed);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  // `pointer` : la souris en pixels, ou rien si elle n'est pas là. `elapsed` : l'avancement de l'entrée.
  const render = (pointer: { x: number; y: number } | null, now: number, elapsed: number) => {
    const { columns, rows, bytes } = highlightCells.update(elapsed < INTRO_DURATION ? null : pointer, now);
    setCells(highlights, columns, rows, bytes);

    const items = loaded.map((item) => ({ ...item, ...turnOf(item) }));
    let regions: Region[] = [];
    for (let region of items.map(regionOf)) {
      if (region.left >= region.right || region.bottom >= region.top) continue;
      for (const other of regions) if (overlaps(region, other)) region = unionOf(region, other);
      regions = [...regions.filter((other) => !overlaps(region, other)), region];
    }
    growTarget(regions);
    regions.forEach((region) => drawRegion(region, items, elapsed));
  };

  // Rend d'un coup toute la mémoire de la carte graphique.
  const dispose = () => gl.getExtension("WEBGL_lose_context")?.loseContext();

  return { setSize, render, dispose };
}
