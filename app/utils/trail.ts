// Les cases de la grille allumées par la souris ou, au doigt, par les projets. Le fond les dessine, et le verre s'y change en texte.
export interface TrailCell {
  i: number;
  j: number;
  level: number;
  strength: number;
  litAt: number;
  // Chaque case a son propre rythme, pour que la traînée ne s'éteigne pas d'un bloc.
  duration: number;
  fadeOut: number;
}

export const trail = new Map<string, TrailCell>();

// La place des projets à l'écran, tenue à jour pendant le défilement.
export interface CardPlace {
  // Son centre.
  x: number;
  y: number;
  width: number;
  height: number;
  // En degrés.
  angle: number;
}

export const cards = new Map<number, CardPlace>();
