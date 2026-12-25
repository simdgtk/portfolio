<script setup lang="ts">
import type { Project } from "~/data/projects";

const props = defineProps<Project & { index: number }>();

const cardRef = useTemplateRef("card");

// La carte arrive penchée et se redresse : du moment où elle entre par le bas de l'écran
// jusqu'à ce que son centre soit à 20 % du haut.
const [tilted, straight] = props.index % 2 ? [20, 3] : [-13, -2];
let start = 0;
let end = 1;

const easeInOut = (t: number) => (t < 0.5 ? 2 * t ** 2 : 1 - 2 * (1 - t) ** 2);

const turn = () => {
  if (!cardRef.value) return;
  const progress = Math.min(1, Math.max(0, (window.scrollY - start) / (end - start)));
  cardRef.value.style.transform = `rotate(${tilted + (straight - tilted) * easeInOut(progress)}deg)`;
};

const measure = () => {
  if (!cardRef.value) return;
  cardRef.value.style.transform = `rotate(${tilted}deg)`;
  const { top, height } = cardRef.value.getBoundingClientRect();
  // Contrairement à innerHeight, ne change pas quand la barre d'adresse d'un téléphone se replie.
  const screenHeight = document.documentElement.clientHeight;
  start = window.scrollY + top - screenHeight;
  end = window.scrollY + top + height / 2 - screenHeight * 0.2;
  turn();
};

useLenis(turn);

onMounted(() => {
  measure();
  // Les polices changent la hauteur des cartes, donc la place des suivantes.
  document.fonts.ready.then(measure);
  window.addEventListener("resize", measure);
});

onBeforeUnmount(() => window.removeEventListener("resize", measure));

// L'image est montrée en 300 × 225. Le navigateur prend le premier format qu'il sait lire.
const img = useImage();
const cropped = (format: string, quality: number, density: number) =>
  img(props.image, { format, quality, fit: "cover", width: 300 * density, height: 225 * density });
const srcset = (format: string, quality: number) =>
  `${cropped(format, quality, 1)} 1x, ${cropped(format, quality, 2)} 2x`;
</script>

<template>
  <a
    ref="card"
    :href="link"
    target="_blank"
    rel="noopener"
    class="project-card"
  >
    <div class="project-card__background" aria-hidden="true">
      <picture>
        <source type="image/avif" srcset="/images/holographic_texture.avif">
        <source type="image/webp" srcset="/images/holographic_texture.webp">
        <img class="project-card__background__image" src="/images/holographic_texture.jpg" alt="" loading="lazy">
      </picture>
    </div>
    <div class="project-card__else">
      <div class="project-card__image-container">
        <picture>
          <source type="image/avif" :srcset="srcset('avif', 50)">
          <source type="image/webp" :srcset="srcset('webp', 75)">
          <img
            class="project-card__image"
            :src="cropped('jpeg', 75, 1)"
            :srcset="srcset('jpeg', 75)"
            :alt="imageAlt"
            loading="lazy"
            width="300"
            height="225"
          >
        </picture>
      </div>
      <div class="project-card__separator" />
      <div class="project-card__text">
        <h2 class="project-card__text__title">
          {{ title }}<span class="sr-only"> (nouvelle fenêtre)</span>
        </h2>
        <p class="project-card__text__description">
          {{ description }}
        </p>
        <ul class="project-card__text__tags">
          <li
            v-for="tag in tags"
            :key="tag"
            class="project-card__text__tags__tag"
          >
            {{ `${tag} ` }}
          </li>
        </ul>
      </div>
    </div>
  </a>
</template>
<style lang="scss" scoped>
@use "~/assets/styles/utils" as *;
@use "~/assets/styles/variables" as *;

.project-card {
  text-decoration: none;
  width: fit-content;
  height: fit-content;
  padding: 16px;
  background: #fff;
  color: $black;
  display: flex;
  gap: 1rem;
  overflow: hidden;
  position: relative;
  pointer-events: all;
  will-change: transform;
  transform: translateZ(0);

  &::after {
    display: none;
  }

  &::before {
    content: "";
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: repeat url("/images/grain.png");
    z-index: 20;
    opacity: 0.38;
    image-rendering: pixelated;
  }

  &__background {
    position: absolute;
    user-select: none;
    top: -10%;
    left: -10%;
    width: 110%;
    height: 110%;
    z-index: 2;
    overflow: hidden;
  }

  &__background__image {
    position: absolute;
    content: "";
    top: 0;
    left: 0;
    user-select: none;
    pointer-events: none;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: 0 0;
    opacity: 0.2;
  }

  &__else {
    z-index: 3;
    display: flex;
    align-items: center;
    position: relative;
    overflow: hidden;

    @media screen and (max-width: 930px) {
      flex-direction: column;
    }
  }

  &__image-container {
    max-width: toRem(300);
    width: 300px;
    aspect-ratio: 4/3;
    flex-shrink: 0;

    @media screen and (max-width: 930px) {
      width: 100vw;
    }

    picture {
      display: contents;
    }

    .project-card__image {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__text {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    max-width: toRem(300);
    height: 100%;
    padding: 16px 12px;

    &__title {
      font-weight: 500;
      font-size: toRem(20);
      text-decoration: underline;
      text-decoration-thickness: 1px;
      text-underline-offset: 0.2rem;
      line-height: 130%;
    }

    &__description {
      font-weight: 400;
      font-size: toRem(16);
      line-height: 95.3%;
      text-align: left;
      margin-top: 0.5rem;
    }

    &__tags {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 0.5rem;

      &__tag {
        font-weight: 400;
        font-size: toRem(14);
        line-height: 95.3%;
        padding: 6px 12px;
        background: $white;
        border: 1px solid $black;
        border-radius: 9000px;
        color: $black;
        filter: drop-shadow(2px 2px 0px rgba(0, 0, 0, 1));
      }
    }
  }

  &__separator {
    width: 1px;
    height: 100%;
    margin-left: 12px;
    border-left: 1px dashed $gray-border;
  }
}
</style>
