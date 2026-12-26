<script setup lang="ts">
import { createGlassRenderer } from "~/utils/glassRenderer";
import type { Vec3 } from "~/utils/glassRenderer";

const emit = defineEmits<{ loaded: [] }>();

const canvasRef = useTemplateRef("canvas");
const isLoaded = ref(false);

interface FloatingModel {
  picture: GlassPicture;
  rotation: Vec3;
  // L'orientation dans laquelle l'image du verre a été prise.
  pose: Vec3;
  parallax: 1 | -1;
  layout: (width: number, height: number) => { position: Vec3; scale: Vec3 };
}

const MODELS: FloatingModel[] = [
  {
    picture: ROSE,
    rotation: [1.43, 1.02, -0.89],
    pose: [1.3441, 1.1384, -0.8029],
    parallax: 1,
    layout: (w, h) => ({
      position: [(-w * 0.9) / 300, (-h * 0.8) / 300, 1],
      scale:
        w > h
          ? [(w * 0.6) / 400, (w * 0.6) / 400, (w * 0.6) / 400]
          : [(h * 0.5) / 300, (h * 0.6) / 300, (h * 0.5) / 300],
    }),
  },
  {
    picture: COMPUTER,
    rotation: [0.34, 0.61, -0.2],
    pose: [0.34, 0.61, -0.2],
    parallax: -1,
    layout: (w, h) => ({
      position: [(w * 0.9) / 300 - 1, (h * 0.7) / 300 - 1, 1],
      scale:
        w > h
          ? [(w * 0.57) / 400, (w * 0.57) / 400, (w * 0.57) / 400]
          : [(h * 0.5) / 300, (h * 0.5) / 300, (h * 0.5) / 300],
    }),
  },
];

const MAX_PIXEL_RATIO = 2;
const PX_PER_UNIT = 300;
// Au repos, le verre tourne si lentement qu'une image sur deux suffit.
const REST_INTERVAL = 30;

const lerp = (start: number, end: number, t: number) => start + (end - start) * t;

let cleanup: (() => void) | undefined;
let unmounted = false;

onMounted(async () => {
  await nextTick();
  const canvas = canvasRef.value;
  if (!canvas || unmounted) return;
  let width = window.innerWidth;
  let height = window.innerHeight;
  let frame = 0;
  let revealStart: number | undefined;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let renderer: Awaited<ReturnType<typeof createGlassRenderer>> | undefined;

  const objects = MODELS.map(({ picture, pose, rotation, layout }) => ({
    picture,
    pose,
    rotation: [...rotation] as Vec3,
    ...layout(width, height),
  }));

  const parallaxTarget = { x: 0, y: 0 };
  const parallaxCurrent = { x: 0, y: 0 };
  let lastRender = 0;
  let pointer: { x: number; y: number } | null = null;
  const canHover = window.matchMedia("(hover: hover)").matches;

  const pixelRatio = () => Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO);
  const fitCanvas = () => renderer?.setSize(width, height, pixelRatio(), PX_PER_UNIT);

  const onResize = () => {
    width = window.innerWidth;
    height = window.innerHeight;
    fitCanvas();
    lastRender = 0;

    MODELS.forEach(({ layout }, i) => Object.assign(objects[i]!, layout(width, height)));
    parallaxTarget.x = parallaxTarget.y = 0;
    parallaxCurrent.x = parallaxCurrent.y = 0;
  };

  const onVisibilityChange = () => {
    if (!document.hidden) onResize();
  };

  const onMouseMove = (event: MouseEvent) => {
    parallaxTarget.x = (event.clientX / width) * 2 - 1;
    parallaxTarget.y = -(event.clientY / height) * 2 + 1;
    if (canHover) pointer = { x: event.clientX, y: event.clientY };
  };

  const onMouseLeave = () => {
    pointer = null;
  };

  const animate = (time: number) => {
    frame = requestAnimationFrame(animate);

    const oldX = parallaxCurrent.x;
    const oldY = parallaxCurrent.y;
    parallaxCurrent.x = lerp(parallaxCurrent.x, parallaxTarget.x, 0.05);
    parallaxCurrent.y = lerp(parallaxCurrent.y, parallaxTarget.y, 0.05);
    const deltaX = parallaxCurrent.x - oldX;
    const deltaY = parallaxCurrent.y - oldY;

    const elapsed = still ? INTRO_DURATION : time - (revealStart ?? time);
    const isMoving = Math.abs(deltaX) + Math.abs(deltaY) > 0.0001 || trail.size > 0 || elapsed < INTRO_DURATION;
    if (!isMoving && time - lastRender < REST_INTERVAL) return;
    lastRender = time;

    const t = time * 0.001 * 0.25;
    MODELS.forEach((config, i) => {
      const object = objects[i]!;
      object.position[1] += deltaX * 0.05 * config.parallax;
      object.position[0] += deltaY * 0.05 * config.parallax;

      const [rx, ry, rz] = config.rotation;
      object.rotation = [
        rx + Math.cos(t) / 8,
        ry + Math.sin(t) / 8,
        rz + Math.sin(t) / 20,
      ];
    });

    renderer?.render(pointer, time, elapsed);
  };

  const stop = () => {
    cancelAnimationFrame(frame);
    renderer = undefined;
  };

  // La fenêtre peut s'agrandir : on compte sur la taille qu'aurait le verre en plein écran.
  const densityOf = ({ picture }: { picture: GlassPicture }) => {
    const { layout } = MODELS.find((model) => model.picture === picture)!;
    const sizes = [layout(width, height), layout(screen.width, screen.height)].flatMap(({ scale }) => scale);
    return (Math.max(...sizes) * PX_PER_UNIT * pixelRatio()) / 2 / picture.scale;
  };

  const start = async () => {
    try {
      renderer = await createGlassRenderer(canvas, objects, densityOf);
      if (unmounted) return renderer.dispose();
      fitCanvas();
      frame = requestAnimationFrame(animate);
      isLoaded.value = true;
      revealStart ??= performance.now();
    } catch (error) {
      console.error("[FloatingModels]", error);
    } finally {
      if (!unmounted) emit("loaded");
    }
  };

  // Le navigateur peut reprendre la carte graphique, puis la rendre : on recharge alors la scène.
  const onContextLost = (event: Event) => {
    event.preventDefault();
    stop();
  };

  window.addEventListener("resize", onResize);
  window.addEventListener("mousemove", onMouseMove);
  document.documentElement.addEventListener("mouseleave", onMouseLeave);
  document.addEventListener("visibilitychange", onVisibilityChange);
  canvas.addEventListener("webglcontextlost", onContextLost);
  canvas.addEventListener("webglcontextrestored", start);

  cleanup = () => {
    window.removeEventListener("resize", onResize);
    window.removeEventListener("mousemove", onMouseMove);
    document.documentElement.removeEventListener("mouseleave", onMouseLeave);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    canvas.removeEventListener("webglcontextlost", onContextLost);
    canvas.removeEventListener("webglcontextrestored", start);

    renderer?.dispose();
    stop();
  };

  await start();
});

onBeforeUnmount(() => {
  unmounted = true;
  cleanup?.();
  cleanup = undefined;
});
</script>

<template>
  <div class="floating-models" aria-hidden="true">
    <canvas ref="canvas" :class="{ 'is-loaded': isLoaded }" />
  </div>
</template>

<style lang="scss" scoped>
canvas {
  position: absolute;
  top: 0;
  left: 0;
  display: block;
  width: 100%;
  height: 100%;
  opacity: 0;

  &.is-loaded {
    opacity: 1;
  }
}
</style>
