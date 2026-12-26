// Les cases de la grille allumées par la souris. Le fond les dessine, et le verre s'y change en texte.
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
