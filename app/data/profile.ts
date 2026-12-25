export const SITE_URL = "https://simondaguetkargl.fr";

export const profile = {
  name: "Simon Daguet-Kargl",
  jobTitle: "Développeur front-end créatif",
  summary:
    "Simon Daguet-Kargl est un développeur front-end et web créatif basé à Paris et Nantes, spécialisé en 3D temps réel pour le web (Three.js, WebGPU, TSL, shaders GLSL) et en interfaces animées (Vue.js, Nuxt, React, GSAP). Il est alternant au studio WAWWW depuis mai 2025 et étudiant à Gobelins Paris.",
  // Le texte sous le titre dans Google et dans les aperçus de liens : 160 signes au plus.
  description:
    "Développeur front-end créatif à Paris et Nantes, alternant chez WAWWW et étudiant à Gobelins. Sites 3D et interactifs avec Three.js, WebGPU, Vue.js et Nuxt.",
  locations: ["Paris", "Nantes"],
  email: "simondaguetkargl@gmail.com",
  phone: "+33768442459",
  cv: `${SITE_URL}/simon_daguet_kargl_cv.pdf`,
  links: {
    github: "https://github.com/simdgtk/",
    behance: "https://www.behance.net/simdgtk",
    linkedin: "https://www.linkedin.com/in/simon-daguet-kargl/",
  },
  skills: [
    "Three.js",
    "WebGPU",
    "TSL (Three.js Shading Language)",
    "GLSL",
    "OGL",
    "React Three Fiber",
    "TypeScript",
    "Vue.js",
    "Nuxt",
    "React",
    "Next.js",
    "GSAP",
    "Anime.js",
    "Sass",
    "Blender",
    "Figma",
    "After Effects",
  ],
  languages: [
    { name: "Français", level: "langue maternelle" },
    { name: "Anglais", level: "C1" },
    { name: "Allemand", level: "B2" },
  ],
  certifications: ["Opquast, qualité web : niveau expert (900/1000)"],
  experience: [
    {
      role: "Développeur front-end créatif (stage puis alternance)",
      company: "WAWWW",
      period: "depuis mai 2025",
      stack: ["Three.js", "Nuxt", "Next.js", "GLSL", "OGL"],
    },
    {
      role: "Stage développeur front-end",
      company: "Kairos Agency",
      period: "mai à juillet 2024",
      stack: ["React", "Next.js", "GSAP"],
    },
    {
      role: "Stage",
      company: "Social Club Paris (agence de branding)",
      period: "2019",
      stack: ["Snapchat Lens Studio", "After Effects"],
    },
  ],
  education: [
    {
      school: "Gobelins Paris",
      url: "https://www.gobelins.fr/",
      program: "Expert en création numérique interactive, parcours Lead Développeur",
      period: "2026-2028",
      current: true,
    },
    {
      school: "IUT Bordeaux Montaigne (MMI Bordeaux)",
      url: "https://www.mmibordeaux.com/",
      program: "BUT Métiers du Multimédia et de l'Internet",
      period: "2023-2026",
      current: false,
    },
  ],
} as const;
