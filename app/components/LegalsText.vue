<template>
  <section class="legal" data-lenis-prevent>
    <div class="legal__container">
      <h1 class="legal__title">Mentions légales</h1>

      <NuxtLink to="/" class="legal__link legal__back" title="retour au portfolio">Retour au portfolio</NuxtLink>

      <div class="legal__block legal__editor">
        <h2 class="legal__subtitle">Éditeur</h2>
        <p class="legal__text">
          Simon Daguet-Kargl<br>
          mail : <a
href="mailto:simondaguetkargl@gmail.com" class="legal__link"
            title="ouverture d'un service de mail">simondaguetkargl@gmail.com</a>
        </p>
      </div>

      <div class="legal__block legal__hosting">
        <h2 class="legal__subtitle">Hébergeur</h2>
        <p class="legal__text">
          Netlify, Inc.<br>
          44 Montgomery Street, Suite 300, San Francisco, CA 94104
        </p>
      </div>

      <div class="legal__block">
        <p class="legal__text">
          Dernière mise à jour : avril 2025
        </p>
      </div>
    </div>
  </section>

</template>
<style lang="scss" scoped>
.legal {
  display: flex;
  height: 100dvh;
  overflow: auto;

  // Des marges automatiques plutôt qu'un alignement : sur un petit écran, le haut reste accessible.
  &__container {
    max-width: 750px;
    margin: auto;
    padding: 6rem 2rem;
    // Le négatif des liens ne se mélange qu'au texte, pas à la grille derrière.
    isolation: isolate;
  }

  &__title {
    font-size: 3rem;
    margin-bottom: 1rem;
  }

  &__block:not(:last-child) {
    margin-bottom: 1.5rem;
  }

  &__subtitle {
    font-size: 2rem;
  }

  &__text {
    margin: 0;
  }

  &__back {
    display: inline-block;
    margin-bottom: 1rem;
  }
}
</style>
