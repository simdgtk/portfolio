import { execFileSync } from "node:child_process";

// Date du dernier commit qui touche ces fichiers, ou celle du jour si git n'en sait rien.
const lastChange = (...paths: string[]) => {
  try {
    const date = execFileSync("git", ["log", "-1", "--format=%cI", "--", ...paths], { encoding: "utf8", stdio: "pipe" });
    if (date) return date.trim();
  } catch {
    // Pas de dépôt git.
  }
  return new Date().toISOString();
};

const immutable = {
  headers: { "cache-control": "public, max-age=31536000, immutable" },
};

export default defineNuxtConfig({
  compatibilityDate: "2026-10-01",
  devtools: { enabled: true },
  // Sans ça, Vite vise Safari 16.4 : avant, ni les règles pour téléphone ni les scripts ne seraient lus.
  vite: { build: { target: ["chrome87", "edge88", "firefox78", "safari15.4"] } },
  modules: ["lenis/nuxt", "@nuxt/image", "@nuxt/eslint"],
  css: ["~/assets/styles/main.scss"],

  routeRules: {
    "/_ipx/**": immutable,
    "/images/**": immutable,
    "/projects/**": immutable,
    "/models/**": immutable,
  },

  runtimeConfig: {
    public: {
      createdAt: "2025-04-20T14:16:10+02:00",
      updatedAt: lastChange("app/data", "app/components", "app/pages"),
      cvUpdatedAt: lastChange("public/simon_daguet_kargl_cv.pdf"),
    },
  },

  nitro: {
    prerender: { routes: ["/", "/mentions-legales", "/llms.txt", "/sitemap.xml"] },
  },

  app: {
    head: {
      htmlAttrs: { lang: "fr", prefix: "og: http://ogp.me/ns#" },
      link: [{ rel: "icon", type: "image/png", href: "/favicon.png" }],
    },
  },
});
