import { GRID_CELL } from "./intro";

// Écrit un nombre dans les cases de la grille, comme si la souris l'avait tracé d'un geste.
export interface WrittenCell {
  i: number;
  j: number;
  // La partie de la case à remplir, en pixels depuis son coin : tout, ou un quart sur les petits écrans.
  x: number;
  y: number;
  size: number;
  strength: number;
  // Le moment où le pinceau l'atteint, en millisecondes.
  delay: number;
}

type Point = readonly [x: number, y: number];

const DURATION = 1700;
const PEN_LIFT = 110;
const WIDTH_USED = 0.75;
const HEIGHT_USED = 0.6;
const LARGEST = 8;

// Les traits de chaque chiffre, dans une boîte de `w` cases sur `h`.
const STROKES: Record<string, (w: number, h: number) => Point[][]> = {
  4: (w, h) => {
    const bar = Math.ceil(h * 0.6);
    return [[[0, 0], [0, bar], [w - 1, bar]], [[w - 1, 0], [w - 1, h - 1]]];
  },
  0: (w, h) => [[
    [w - 2, 0], [1, 0], [0, 1], [0, h - 2], [1, h - 1], [w - 2, h - 1], [w - 1, h - 2], [w - 1, 1], [w - 2, 0],
  ]],
};

const lengthOf = (stroke: Point[]) =>
  stroke.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - stroke[i]![0], y - stroke[i]![1]), 0);

export function writeNumber(text: string, width: number, height: number, strengthAt: (distance: number) => number) {
  // Sur un petit écran, le pinceau est deux fois plus fin que les cases.
  const isSmall = width < GRID_CELL * 16 || height < GRID_CELL * 10;
  const unit = isSmall ? GRID_CELL / 2 : GRID_CELL;
  const used = isSmall ? 0.95 : WIDTH_USED;
  const gapFor = (w: number) => (w < 6 ? 1 : 2);
  const spanOf = (w: number) => text.length * w + (text.length - 1) * gapFor(w);

  // Des tailles paires : une ligne de la grille passe par le milieu de l'écran, le nombre est donc centré.
  const fits = (w: number) =>
    w <= LARGEST && spanOf(w) * unit <= width * used && w * 1.4 * unit <= height * HEIGHT_USED;
  let w = fits(4) ? 4 : 3;
  while (w > 3 && fits(w + 2)) w += 2;
  const h = 2 * Math.max(3, Math.min(Math.round(w * 0.8), Math.floor((height * HEIGHT_USED) / unit / 2)));

  const middle = [width, height].map((size) => (Math.floor(size / 2 / GRID_CELL) * GRID_CELL) / unit) as [number, number];
  const strokes = [...text].flatMap((digit, index) => {
    const left = middle[0] - Math.ceil(spanOf(w) / 2) + index * (w + gapFor(w));
    const top = middle[1] - h / 2;
    return STROKES[digit]!(w, h).map((stroke) => stroke.map(([x, y]) => [left + x, top + y] as const));
  });

  const cells = new Map<string, WrittenCell>();
  const perCell = GRID_CELL / unit;
  const size = unit / 2;
  const touch = (x: number, y: number, strength: number, delay: number) => {
    const key = `${x},${y}`;
    const cell = cells.get(key);
    if (cell) {
      cell.strength = Math.max(cell.strength, strength);
      return;
    }
    const [i, j] = [Math.floor(x / perCell), Math.floor(y / perCell)];
    cells.set(key, { i, j, x: (x - i * perCell) * size, y: (y - j * perCell) * size, size, strength, delay });
  };

  const pace = (DURATION - PEN_LIFT * (strokes.length - 1)) / strokes.reduce((sum, stroke) => sum + lengthOf(stroke), 0);
  let delay = 0;
  for (const stroke of strokes) {
    stroke.slice(1).forEach(([toX, toY], index) => {
      const [fromX, fromY] = stroke[index]!;
      const length = Math.hypot(toX - fromX, toY - fromY);
      const steps = Math.max(1, Math.ceil(length * 4));
      for (let step = 0; step <= steps; step++) {
        const x = fromX + ((toX - fromX) * step) / steps;
        const y = fromY + ((toY - fromY) * step) / steps;
        const now = delay + (length * pace * step) / steps;
        for (let v = Math.round(y) - 1; v <= Math.round(y) + 1; v++) {
          for (let u = Math.round(x) - 1; u <= Math.round(x) + 1; u++) {
            const strength = strengthAt(Math.hypot(u - x, v - y) * GRID_CELL);
            if (strength > 0.06) touch(u, v, strength, now);
          }
        }
      }
      delay += length * pace;
    });
    delay += PEN_LIFT;
  }
  return [...cells.values()];
}
