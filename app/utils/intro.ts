// L'entrée du site : des blocs de cases s'allument depuis le centre, puis se découpent en cases.
// La grille, les modèles et les soulignements suivent tous les mêmes blocs.
export const GRID_CELL = 48;
export const INTRO_DURATION = 2000;
// Le temps que met un bloc à s'allumer, avant de laisser voir ce qu'il y a derrière.
export const BLOCK_FADE_IN = 150;

const SPREAD = 800;
const JITTER = 260;
const LARGEST_BLOCK = 4;

export interface Block {
  column: number;
  row: number;
  size: number;
  // Le moment où il s'allume, en millisecondes.
  delay: number;
  strength: number;
}

export interface BlockGrid {
  columns: number;
  rows: number;
  blocks: Block[];
  // Le bloc de chaque case, ligne par ligne.
  cells: Block[];
}

// Les blocs changent à chaque visite, mais restent les mêmes pour toute la page.
const seed = Math.random() * 1000;
const random = (a: number, b: number) => {
  const n = Math.sin((a + seed) * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

// La grille est centrée : une ligne passe toujours par le milieu de l'écran.
export const gridOffset = (size: number) => Math.round((size / 2) % GRID_CELL);

export function createBlocks(width: number, height: number): BlockGrid {
  // Une case de plus de chaque côté, pour celles que le bord de l'écran coupe.
  const columns = Math.ceil(width / GRID_CELL) + 2;
  const rows = Math.ceil(height / GRID_CELL) + 2;
  const blocks: Block[] = [];
  const cells = new Array<Block>(columns * rows);

  const isFree = (column: number, row: number, size: number) => {
    if (column + size > columns || row + size > rows) return false;
    for (let j = row; j < row + size; j++) {
      for (let i = column; i < column + size; i++) if (cells[j * columns + i]) return false;
    }
    return true;
  };

  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      if (cells[row * columns + column]) continue;
      let size = 1 + Math.floor(LARGEST_BLOCK * random(column, row + 60) ** 1.3);
      while (!isFree(column, row, size)) size--;

      const x = gridOffset(width) + (column - 1 + size / 2) * GRID_CELL - width / 2;
      const y = gridOffset(height) + (row - 1 + size / 2) * GRID_CELL - height / 2;
      const distance = Math.hypot(x, y) / (Math.hypot(width, height) / 2);
      const block: Block = {
        column,
        row,
        size,
        delay: SPREAD * distance + JITTER * random(column, row),
        strength: 0.4 + 0.6 * random(row, column),
      };
      blocks.push(block);
      for (let j = row; j < row + size; j++) {
        for (let i = column; i < column + size; i++) cells[j * columns + i] = block;
      }
    }
  }
  return { columns, rows, blocks, cells };
}

// Chaque lien se souligne avec le bloc sur lequel il est posé.
export function delayUnderlines() {
  const { innerWidth: width, innerHeight: height, scrollY } = window;
  const { columns, rows, cells } = createBlocks(width, height);
  const cellAt = (position: number, size: number, count: number) =>
    Math.min(count - 1, Math.max(0, Math.floor((position - gridOffset(size)) / GRID_CELL) + 1));

  for (const link of document.querySelectorAll<HTMLElement>("a, .links-list__mail")) {
    const { left, right, top, bottom } = link.getBoundingClientRect();
    const column = cellAt((left + right) / 2, width, columns);
    const row = cellAt((top + bottom) / 2 + scrollY, height, rows);
    const delay = cells[row * columns + column]!.delay + BLOCK_FADE_IN;
    link.style.setProperty("--intro-delay", `${Math.round(delay)}ms`);
  }
}
