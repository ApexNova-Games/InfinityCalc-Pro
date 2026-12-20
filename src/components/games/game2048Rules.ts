export type Direction = 'up' | 'down' | 'left' | 'right';
export type Grid2048 = number[][];

export interface MoveResult {
  grid: Grid2048;
  scoreGained: number;
  moved: boolean;
  maxTile: number;
  mergedValues: number[];
}

export function createEmptyGrid(): Grid2048 {
  return [
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ];
}

export function cloneGrid(grid: Grid2048): Grid2048 {
  return grid.map((row) => [...row]);
}

export function getEmptyCells(grid: Grid2048): Array<[number, number]> {
  const cells: Array<[number, number]> = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (grid[r][c] === 0) cells.push([r, c]);
    }
  }
  return cells;
}

export function spawnRandomTile(grid: Grid2048, rng = Math.random): Grid2048 {
  const next = cloneGrid(grid);
  const empty = getEmptyCells(next);
  if (empty.length === 0) return next;
  const [r, c] = empty[Math.floor(rng() * empty.length)];
  next[r][c] = rng() < 0.9 ? 2 : 4;
  return next;
}

function slideAndMergeRow(row: number[]): { row: number[]; gained: number; merged: number[] } {
  const compact = row.filter((v) => v !== 0);
  const out: number[] = [];
  const merged: number[] = [];
  let gained = 0;
  for (let i = 0; i < compact.length; i++) {
    if (i + 1 < compact.length && compact[i] === compact[i + 1]) {
      const val = compact[i] * 2;
      out.push(val);
      merged.push(val);
      gained += val;
      i++;
    } else {
      out.push(compact[i]);
    }
  }
  while (out.length < 4) out.push(0);
  return { row: out, gained, merged };
}

function rotateCW(grid: Grid2048): Grid2048 {
  const out = createEmptyGrid();
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      out[c][3 - r] = grid[r][c];
    }
  }
  return out;
}

export function applyMove(grid: Grid2048, dir: Direction): MoveResult {
  const rotations = dir === 'left' ? 0 : dir === 'down' ? 1 : dir === 'right' ? 2 : 3;
  let working = cloneGrid(grid);
  for (let i = 0; i < rotations; i++) working = rotateCW(working);

  let scoreGained = 0;
  let moved = false;
  const mergedValues: number[] = [];
  const next = createEmptyGrid();

  for (let r = 0; r < 4; r++) {
    const res = slideAndMergeRow(working[r]);
    next[r] = res.row;
    scoreGained += res.gained;
    mergedValues.push(...res.merged);
    if (res.row.some((v, idx) => v !== working[r][idx])) moved = true;
  }

  let restored = next;
  const back = (4 - rotations) % 4;
  for (let i = 0; i < back; i++) restored = rotateCW(restored);

  let maxTile = 0;
  for (const row of restored) {
    for (const v of row) if (v > maxTile) maxTile = v;
  }

  return { grid: restored, scoreGained, moved, maxTile, mergedValues };
}

export function canMoveAny(grid: Grid2048): boolean {
  if (getEmptyCells(grid).length > 0) return true;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const v = grid[r][c];
      if (c + 1 < 4 && grid[r][c + 1] === v) return true;
      if (r + 1 < 4 && grid[r + 1][c] === v) return true;
    }
  }
  return false;
}
