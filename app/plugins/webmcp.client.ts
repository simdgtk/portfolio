import { profile, SITE_URL } from "~/data/profile";
import { projects } from "~/data/projects";

const tools = [
  {
    name: "get_profile",
    description:
      "Profil de Simon Daguet-Kargl, développeur front-end créatif (Paris, Nantes) : compétences, expérience, formation, langues, contact (mail, téléphone, LinkedIn, GitHub, Behance) et CV en PDF.",
    inputSchema: { type: "object", properties: {} },
    annotations: { readOnlyHint: true },
    execute: () => ({ ...profile, url: `${SITE_URL}/` }),
  },
  {
    name: "list_projects",
    description:
      "Projets du portfolio (titre, description, technologies, lien). Filtre optionnel par technologie, par exemple « Three.js » ou « WebGPU ».",
    inputSchema: {
      type: "object",
      properties: { technology: { type: "string", description: "Technologie à chercher, insensible à la casse." } },
    },
    annotations: { readOnlyHint: true },
    execute: ({ technology = "" }: { technology?: string }) =>
      projects.filter((p) =>
        [...p.tags, p.title, p.description].some((s) => s.toLowerCase().includes(technology.toLowerCase())),
      ),
  },
];

export default defineNuxtPlugin(() => {
  const modelContext = (document as { modelContext?: { registerTool: (tool: object) => void } }).modelContext;
  tools.forEach((tool) => modelContext?.registerTool(tool));
});
