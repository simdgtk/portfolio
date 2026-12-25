// Les objets en verre : pour chacun, une image découpée en morceaux, et de quoi les faire bouger.
// Fichiers : /models/<name>.bin et /models/<name>-{aretes,fond,lumieres}@{0.5,1,2}x.avif,
// plus les versions « -repli » pour les navigateurs d'avant 2023.

export interface GlassPane {
  // Profondeur du fond et des lumières, en unités du modèle.
  depth: readonly [ground: number, lights: number];
  // Écart entre le rouge et le bleu quand les lumières glissent.
  prism: number;
  // Où trouver l'intérieur du morceau dans son image, depuis sa place dans celle des arêtes.
  tile: readonly [number, number];
  // Une vitre plate a sa normale, son centre et sa demi-taille en pixels.
  // Sans elles, le morceau est courbe et suit les normales du modèle.
  flat?: {
    normal: readonly [number, number, number];
    center: readonly [number, number];
    size: number;
  };
}

// Un pic de lumière : x, y, z dans le repère du modèle, force, puis de quoi savoir si le verre le cache :
// visible = a * regard.x + b * regard.y + c, entre 0 et 1.
export type GlassPeak = readonly [
  x: number, y: number, z: number, strength: number, a: number, b: number, c: number,
];

export interface GlassPicture {
  name: string;
  edges: readonly [width: number, height: number]; // l'image des arêtes, en pixels de l'image d'origine
  atlas: readonly [width: number, height: number]; // l'intérieur des morceaux, de même
  scale: number; // pixels par unité du modèle
  margin: number; // de combien de pixels l'intérieur est prolongé autour de chaque morceau
  panes: readonly GlassPane[];
  sway: readonly [x: number, y: number]; // de combien le regard se déplace pendant le balancement
  peaks: readonly GlassPeak[];
}

export const COMPUTER: GlassPicture = {
  name: "pc-cristal",
  edges: [758, 1292],
  atlas: [1536, 1376],
  scale: 1000 / 1.04,
  margin: 58,
  panes: [
    { depth: [0.34, 0.6], prism: 0.055, tile: [22, 7], flat: { normal: [-0.884, 0.121, 0.452], center: [127, 249], size: 196 } }, // flanc
    { depth: [0.22, 0.42], prism: 0.055, tile: [212, -59], flat: { normal: [0.451, -0.371, 0.812], center: [380, 313], size: 233 } }, // cadre
    { depth: [0.36, 0.8], prism: 0, tile: [751, -105], flat: { normal: [0.451, -0.371, 0.812], center: [357, 299], size: 161 } }, // ecran
    { depth: [0.22, 0.42], prism: 0.055, tile: [-408, 382], flat: { normal: [-0.799, 0.05, 0.599], center: [516, 325], size: 133 } }, // biseau_d
    { depth: [0.22, 0.42], prism: 0.055, tile: [-133, 832], flat: { normal: [0.389, 0.787, 0.478], center: [336, 444], size: 143 } }, // biseau_b
    { depth: [0.4, 0.66], prism: 0.055, tile: [820, 932], flat: { normal: [0.25, 0.938, 0.24], center: [378, 85], size: 217 } }, // toit
    { depth: [0.34, 0.6], prism: 0.055, tile: [264, 526], flat: { normal: [-0.93, 0.18, 0.32], center: [58, 174], size: 126 } }, // arriere
    { depth: [0.34, 0.6], prism: 0.055, tile: [473, -255], flat: { normal: [-0.854, 0.09, 0.512], center: [132, 953], size: 124 } }, // socle_g
    { depth: [0.22, 0.4], prism: 0.055, tile: [574, 23], flat: { normal: [-0.853, 0.1, 0.512], center: [257, 1017], size: 78 } }, // coin
    { depth: [0.34, 0.6], prism: 0.055, tile: [578, -391], flat: { normal: [0.479, -0.26, 0.838], center: [503, 1057], size: 237 } }, // facade
    { depth: [0.34, 0.6], prism: 0.055, tile: [-30, 143], flat: { normal: [0.22, 0.959, 0.18], center: [401, 902], size: 311 } }, // dessus
  ],
  sway: [0.125, 0.125],
  peaks: [
    [0.326, 0.139, 0.127, 1, 0, 0, 1],
    [-0.092, 0.655, 0.115, 0.75, -4.24, 4.24, 1.33],
    [0.048, 0.556, 0.459, 0.7, 0, 0, 1],
    [0.17, 0.632, -0.08, 0.6, 0.78, 5.95, 0.5],
    [-0.188, 0.398, 0.056, 0.55, -5.95, 0.78, 1.67],
    [-0.172, 0.286, 0.147, 0.6, 0, 0, 1],
    [-0.06, 0.178, 0.351, 0.45, 0, 0, 1],
    [-0.321, 0.262, -0.042, 0.5, 0, 0, 1],
    [-0.356, 0.1, -0.063, 0.45, 0, 0, 1],
    [0.267, -0.114, 0.328, 0.45, 0, 0, 1],
    [0.369, -0.147, 0.377, 0.6, 0, 0, 1],
    [0.485, -0.128, 0.145, 0.5, 0, 0, 1],
    [0.404, 0.066, 0.122, 0.5, 0, 0, 1],
    [0.439, 0.498, 0.227, 0.45, 0, 0, 1],
    [-0.092, 0.134, 0.364, 0.5, 0, 0, 1],
  ],
};

export const ROSE: GlassPicture = {
  name: "rose-cristal",
  edges: [1024, 1232],
  atlas: [1408, 1248],
  scale: 1030.95,
  margin: 38,
  panes: [
    { depth: [0.19, 0.33], prism: 0.05, tile: [4, 4] }, // fleur
    { depth: [0.1, 0.17], prism: 0.05, tile: [12, 12] }, // dessous
    { depth: [0.1, 0.17], prism: 0.05, tile: [36, 12] }, // coeur
    { depth: [0.11, 0.2], prism: 0.05, tile: [933, -366] }, // feuille_1
    { depth: [0.08, 0.15], prism: 0.05, tile: [21, 13] }, // feuille_2
    { depth: [0.08, 0.15], prism: 0.05, tile: [-310, 37] }, // feuille_3
    { depth: [0.09, 0.16], prism: 0.05, tile: [58, 10] }, // feuille_4
    { depth: [0.04, 0.07], prism: 0.05, tile: [339, 1] }, // sepale_1
    { depth: [0.04, 0.07], prism: 0.05, tile: [1039, -377] }, // sepale_2
    { depth: [0.05, 0.09], prism: 0.05, tile: [-290, 27] }, // sepale_3
    { depth: [0.07, 0.12], prism: 0.05, tile: [-295, 26] }, // calice
    { depth: [0.035, 0.06], prism: 0.05, tile: [0, 0] }, // tige
  ],
  sway: [0.03, 0.125],
  peaks: [
    [0.046, 0.548, -0.123, 0.45, 0, 0, 1],
    [0.574, 0.262, -0.112, 0.45, 0, 0, 1],
    [0.304, 0.446, -0.022, 0.4, 0, 0, 1],
    [0.329, 0.551, 0.092, 0.45, 0, 0, 1],
    [0.455, 0.748, -0.005, 0.45, 0, 0, 1],
    [0.632, 0.738, -0.174, 0.45, 0, 0, 1],
    [0.726, 0.654, -0.116, 0.5, 5.95, 0.78, 1.5],
    [0.666, 0.413, -0.084, 0.45, 0, 0, 1],
    [0.467, 0.546, -0.097, 0.6, 11.31, 11.31, 3.67],
    [0.301, 0.701, -0.386, 0.4, -3.65, 4.76, 1.17],
  ],
};
