<script setup lang="ts">
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { profile, SITE_URL } from "~/data/profile";
import { projects } from "~/data/projects";

const description =
  "Portfolio de Simon Daguet-Kargl, je suis un développeur front-end basé sur Paris et Nantes. Découvrez mon portfolio de développeur frontend. Étudiant à Gobelins Paris.";

useSeoMeta({
  title: "Simon Daguet-Kargl | Développeur web front-end Paris et Nantes",
  description,
  author: "Simon Daguet-Kargl",
  ogTitle: "Simon Daguet-Kargl | Développeur front-end Paris",
  ogType: "website",
  ogDescription: description,
  ogSiteName: "Simon Daguet-Kargl",
  ogUrl: `${SITE_URL}/`,
  ogLocale: "fr_FR",
  ogImage: `${SITE_URL}/favicon.jpg`,
  ogImageAlt: "Simon Daguet-Kargl, développeur front-end",
  twitterCard: "summary",
  twitterTitle: "Simon Daguet-Kargl | Développeur Front-end Paris",
  twitterDescription: description,
  twitterImage: `${SITE_URL}/favicon.jpg`,
  mobileWebAppCapable: "yes",
  appleMobileWebAppTitle: "Simon Daguet-Kargl | Développeur Front-end Paris",
  appleMobileWebAppStatusBarStyle: "black",
  themeColor: "#1A1A1A",
});

const person = { "@id": `${SITE_URL}/#person` };
const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebSite", url: `${SITE_URL}/`, name: profile.name, publisher: person },
    {
      "@type": "ProfilePage",
      url: `${SITE_URL}/`,
      mainEntity: {
        ...person,
        "@type": "Person",
        name: profile.name,
        url: `${SITE_URL}/`,
        image: `${SITE_URL}/favicon.jpg`,
        description: profile.summary,
        jobTitle: profile.jobTitle,
        email: `mailto:${profile.email}`,
        telephone: profile.phone,
        address: profile.locations.map((addressLocality) => ({ "@type": "PostalAddress", addressLocality, addressCountry: "FR" })),
        worksFor: { "@type": "Organization", name: "WAWWW", url: "https://www.wawww.studio/fr" },
        alumniOf: profile.education.map(({ school, url }) => ({ "@type": "CollegeOrUniversity", name: school, url })),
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
  link: [{ rel: "alternate", type: "text/plain", href: "/llms.txt" }],
  script: [{ type: "application/ld+json", innerHTML: JSON.stringify(structuredData) }],
});

const route = useRoute();
const modelsLoaded = useModelsLoaded();
useHead({
  link: [{ rel: "canonical", href: () => `${SITE_URL}${route.path}` }],
  bodyAttrs: {
    class: () =>
      route.name !== "index" || modelsLoaded.value ? "models-loaded" : "",
  },
});

const lenis = useLenis(ScrollTrigger.update);
const reducedMotion = ref(false);
const lenisOptions = computed(() => ({ infinite: true, smoothWheel: !reducedMotion.value }));
const update = (time: number) => lenis.value?.raf(time * 1000);

onMounted(() => {
  reducedMotion.value = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  gsap.ticker.add(update);
  gsap.ticker.lagSmoothing(0);
});
onBeforeUnmount(() => gsap.ticker.remove(update));
</script>

<template>
  <VueLenis root :auto-raf="false" :options="lenisOptions" />
  <div class="main-container">
    <NuxtPage />
  </div>
</template>

<style lang="scss">
.main-container {
  height: 100%;
}
</style>
