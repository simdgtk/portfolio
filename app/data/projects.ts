export interface Project {
  link: string;
  image: string;
  imageAlt: string;
  title: string;
  description: string;
  tags: string[];
}

export const projects: Project[] = [
  {
    link: "https://bacchanight-room.vercel.app/",
    image: "/projects/project_bacchanight.webp",
    imageAlt: "Mosaïque isométrique de salles de musée colorées, avec tableaux, sculptures sous verre, bancs et plantes",
    title: "Fresque numérique collaborative",
    description:
      "Projet scolaire, les visiteurs du musée peuvent créer leur salle en 3D qui s'ajoute à une fresque collaborative",
    tags: ["React Three Fiber", "Front / Back"],
  },
  {
    link: "https://message-in-a-bottle.simondaguetkargl.fr/",
    image: "/projects/project_message_in_a_bottle.webp",
    imageAlt: "Île déserte en 3D avec un palmier et un tonneau « Écrire une lettre », entourée de bouteilles flottant sur la mer",
    title: "Message in a bottle",
    description:
      "Projet scolaire pour Gobelins. Nous étions en groupes de 3 : 1 dev, 2 créas. Il fallait inventer une messagerie originale : ici, l'utilisateur envoie une bouteille à la mer, et peut recevoir des messages d'autres personnes de manière aléatoire et anonyme",
    tags: ["Three.js", "TSL", "Blender"],
  },
  {
    link: "https://interactive-posters.simondaguetkargl.fr/",
    image: "/projects/project_interactive_posters.webp",
    imageAlt: "Affiche grise torsadée en 3D, à moitié pixélisée, sur un fond blanc parsemé de motifs en points",
    title: "Posters webgl interactifs - WIP",
    description:
      "Site pour m'entraîner au webgl, avec des shaders et du postprocessing, en Three.js",
    tags: ["Three.js", "Webgl", "Shaders"],
  },
  {
    link: "https://grand-budapest.vercel.app/",
    image: "/projects/project_budapest.webp",
    imageAlt: "Titre « The Grand Budapest » derrière une photo de l'hôtel rose du film de Wes Anderson",
    title: "Grand Budapest Hotel",
    description:
      "Site inspiré du film de Wes Anderson, avec des animations au scroll et autres effets JS",
    tags: ["Anime.js", "GSAP"],
  },
  {
    link: "https://3d-genealogy-tapestry.vercel.app/",
    image: "/projects/project_tapestry.webp",
    imageAlt: "Arbre généalogique en 3D de « La famille Daguet », avec un portrait et un nom au bout de chaque branche",
    title: "Fresque généalogique en 3D",
    description:
      "Projet scolaire, la consigne était de faire un arbre généalogique, pour un projet full-stack. J'ai utilisé la lib EZ-Tree, et les utilisateurs peuvent créer leur arbre généalogique et le visualiser en 3D.",
    tags: ["Mongo DB", "Nuxt", "Three.js"],
  },
  {
    link: "https://tsl-intro.vercel.app/",
    image: "/projects/project_tsl.webp",
    imageAlt: "Trois caméras de surveillance en 3D fixées à un poteau, sur un fond rouge vif",
    title: "Découverte du TSL / WebGPU",
    description:
      "TSL, Three.js Shading Language, pour découvrir le webGPU, avec du postprocessing avec un effet de motion blur. J'ai modélisé les caméras sur Blender.",
    tags: ["Three.js", "WebGPU", "Blender"],
  },
  {
    link: "https://www.youtube.com/watch?v=6LYfe4mrv_s",
    image: "/projects/project_motiondesign.webp",
    imageAlt: "Titre « Public actif » sur un ciel bleu, entouré de pictogrammes : influence mutuelle, hétérogénéité culturelle, modèle, opinion dissidente",
    title: "Motion design de théorie scientifique",
    description:
      "Motion design réalisé à deux (avec Tom Wainberg). Il nous fallait vulgariser une théorie scientifique",
    tags: ["After Effects", "Illustrator", "Premiere pro"],
  },
  {
    link: "https://github.com/simdgtk/befake",
    image: "/projects/project_befake.webp",
    imageAlt: "Galerie de l'application BeFake : fausses photos BeReal de Jeanne d'Arc, de Marie Curie ou prises devant les pyramides",
    title: "Application web avec Ruby on Rails",
    description:
      "Projet fullstack avec le framework Ruby on Rails, parodie du réseau social BeReal avec Midjourney",
    tags: ["Midjourney", "Front / Back", "Ruby"],
  },
  {
    link: "https://nousnavonspasnumerise.mmibordeaux.com/",
    image: "/projects/project_nousnavonspasnumerise.webp",
    imageAlt: "Titre « Nous n'avons pas numérisé. » en grandes lettres noires inclinées, avec un téléphone en trame de points",
    title: "Nous n'avons pas numérisé",
    description:
      "Site présentant une remise en question de la création d'une application web, pour des raisons éthiques et écologiques",
    tags: ["Print / web", "Retour d'expérience"],
  },
  {
    link: "https://airann.itch.io/rhumflow",
    image: "/projects/project_rumflow.webp",
    imageAlt: "Règles du jeu Rum Flow sur un parchemin : relier les îles par des routes maritimes pour livrer le rhum malgré la Royal Navy",
    title: "Rum Flow",
    description:
      "Un jeu vidéo 2D fait sur Unity en 2 semaines. Reliez des îles entre elles, empêchez les attaques pirates et récoltez le plus de rhum possible !",
    tags: ["Unity", "C#", "Jeu vidéo"],
  },
];
