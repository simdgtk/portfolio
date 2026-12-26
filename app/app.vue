<script setup lang="ts">
import garamond from "~/assets/fonts/eb-garamond.woff2?url";
import garamondItalic from "~/assets/fonts/eb-garamond-italic.woff2?url";
import { profile, SITE_URL } from "~/data/profile";
import { projects } from "~/data/projects";

const route = useRoute();
const { createdAt, updatedAt } = useRuntimeConfig().public;
const { description } = profile;
const shareImage = `${SITE_URL}/images/partage-verre.jpg`;

useSeoMeta({
  title: "Simon Daguet-Kargl | Développeur web front-end Paris et Nantes",
  description,
  author: "Simon Daguet-Kargl",
  ogTitle: "Simon Daguet-Kargl | Développeur front-end Paris",
  ogType: "website",
  ogDescription: description,
  ogSiteName: "Simon Daguet-Kargl",
  ogUrl: () => `${SITE_URL}${route.path}`,
  ogLocale: "fr_FR",
  ogImage: shareImage,
  ogImageWidth: 1200,
  ogImageHeight: 630,
  ogImageAlt: "Simon Daguet-Kargl, développeur front-end créatif, à côté d'un vieil ordinateur en verre",
  twitterCard: "summary_large_image",
  twitterTitle: "Simon Daguet-Kargl | Développeur Front-end Paris",
  twitterDescription: description,
  twitterImage: shareImage,
  mobileWebAppCapable: "yes",
  appleMobileWebAppTitle: "Simon Daguet-Kargl | Développeur Front-end Paris",
  appleMobileWebAppStatusBarStyle: "black",
  themeColor: "#0C0C0D",
});

const toSchool = ({ school, url }: { school: string; url: string }) => ({ "@type": "CollegeOrUniversity", name: school, url });
const person = { "@id": `${SITE_URL}/#person` };
const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebSite", url: `${SITE_URL}/`, name: profile.name, publisher: person },
    {
      "@type": "ProfilePage",
      url: `${SITE_URL}/`,
      dateCreated: createdAt,
      dateModified: updatedAt,
      mainEntity: {
        ...person,
        "@type": "Person",
        name: profile.name,
        url: `${SITE_URL}/`,
        description: profile.summary,
        jobTitle: profile.jobTitle,
        email: `mailto:${profile.email}`,
        telephone: profile.phone,
        address: profile.locations.map((addressLocality) => ({ "@type": "PostalAddress", addressLocality, addressCountry: "FR" })),
        worksFor: { "@type": "Organization", name: "WAWWW", url: "https://www.wawww.studio/fr" },
        affiliation: profile.education.filter((e) => e.current).map(toSchool),
        alumniOf: profile.education.filter((e) => !e.current).map(toSchool),
        hasCredential: profile.certifications.map((name) => ({ "@type": "EducationalOccupationalCredential", name })),
        knowsLanguage: profile.languages.map((l) => l.name),
        knowsAbout: profile.skills,
        sameAs: Object.values(profile.links),
      },
      hasPart: projects.map((p) => ({
        "@type": "CreativeWork",
        name: p.title,
        description: p.description,
        url: p.link,
        image: `${SITE_URL}${p.image}`,
        keywords: p.tags.join(", "),
        creator: person,
      })),
    },
  ],
};

useHead({
  link: [
    { rel: "alternate", type: "text/plain", href: "/llms.txt" },
    ...[garamondItalic, garamond].map((href) => ({
      rel: "preload" as const,
      as: "font" as const,
      type: "font/woff2" as const,
      crossorigin: "anonymous" as const,
      href,
    })),
  ],
  script: [{ type: "application/ld+json", innerHTML: JSON.stringify(structuredData) }],
});

const modelsLoaded = useModelsLoaded();
useHead({
  link: [{ rel: "canonical", href: () => `${SITE_URL}${route.path}` }],
  bodyAttrs: {
    class: () =>
      route.name !== "index" || modelsLoaded.value ? "models-loaded" : "",
  },
});

// Avant que la classe n'arrive sur la page, pour que chaque soulignement connaisse son délai.
watch(modelsLoaded, (loaded) => {
  if (loaded) delayUnderlines();
});

const reducedMotion = ref(false);
const lenisOptions = computed(() => ({ infinite: true, smoothWheel: !reducedMotion.value }));

onMounted(() => {
  reducedMotion.value = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
});
</script>

<template>
  <VueLenis root :options="lenisOptions" />
  <div class="main-container">
    <NuxtPage />
  </div>
</template>

<style lang="scss">
.main-container {
  height: 100%;
}
</style>
