<script setup lang="ts">
const title = "Mentions légales - Simon Daguet-Kargl";
const description = "Éditeur, hébergeur et crédits du portfolio de Simon Daguet-Kargl.";

useSeoMeta({
  title,
  description,
  ogTitle: title,
  ogDescription: description,
  twitterTitle: title,
  twitterDescription: description,
  robots: "noindex, nofollow",
});
</script>

<template>
  <main class="legals">
    <GrainFixed />
    <HeaderText />
    <LegalsText />
    <GridBackground />
  </main>
</template>

<style scoped>
.legals {
  width: 100%;
}
</style>
