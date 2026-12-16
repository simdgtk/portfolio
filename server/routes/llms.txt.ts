import { profile, SITE_URL } from "../../app/data/profile";
import { projects } from "../../app/data/projects";

export default defineEventHandler((event) => {
  setHeader(event, "content-type", "text/plain; charset=utf-8");
  return `# ${profile.name}

> ${profile.summary}

- Métier : ${profile.jobTitle}
- Basé à : ${profile.locations.join(" et ")} (France)
- Stack : ${profile.skills.join(", ")}
- Langues : ${profile.languages.map((l) => `${l.name} (${l.level})`).join(", ")}
- Certification : ${profile.certifications.join(", ")}
- Contact : ${profile.email}, ${profile.phone}

## Liens

- [Portfolio](${SITE_URL}/)
- [CV (PDF)](${profile.cv})
- [GitHub](${profile.links.github})
- [Behance](${profile.links.behance})
- [LinkedIn](${profile.links.linkedin})

## Expérience

${profile.experience.map((e) => `- ${e.role}, ${e.company} (${e.period}) : ${e.stack.join(", ")}`).join("\n")}

## Formation

${profile.education.map((e) => `- ${e.program}, ${e.school} (${e.period})`).join("\n")}

## Projets

${projects.map((p) => `- [${p.title}](${p.link}): ${p.description} (${p.tags.join(", ")})`).join("\n")}
`;
});
