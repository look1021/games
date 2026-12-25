import type { BoardState, Cell, ItemDef, VolumeDef } from './types';

export function cellIndex(cols: number, col: number, row: number): number {
  return row * cols + col;
}

export function cellPosition(cols: number, index: number): { col: number; row: number } {
  return { col: index % cols, row: Math.floor(index / cols) };
}

export function inBounds(cols: number, rows: number, col: number, row: number): boolean {
  return col >= 0 && col < cols && row >= 0 && row < rows;
}

/** 按卷配置构建初始棋盘：冰冻格 + 冻结/解冻母体 + 其余空格。 */
export function buildBoard(volume: VolumeDef, cols: number, rows: number): BoardState {
  const cells: Cell[] = Array.from({ length: cols * rows }, () => ({ kind: 'empty' as const }));
  for (const group of volume.frozenLayout) {
    for (const [col, row] of group.positions) {
      if (inBounds(cols, rows, col, row)) {
        cells[cellIndex(cols, col, row)] = { kind: 'frozenItem', itemId: group.itemId };
      }
    }
  }
  const mCol = volume.motherPos.col;
  const mRow = volume.motherPos.row;
  if (inBounds(cols, rows, mCol, mRow)) {
    cells[cellIndex(cols, mCol, mRow)] = {
      kind: 'mother',
      itemId: volume.mother.spawnItemId,
      frozen: !!volume.tutorial?.awakenMotherViaTree,
    };
  }
  return { cols, rows, cells };
}

/** 以母体为中心 BFS 寻找最近的 count 个空格（上、右、下、左）。 */
export function findSpawnCells(board: BoardState, motherIndex: number, count: number): number[] {
  const { cols, rows, cells } = board;
  if (count <= 0) return [];
  const start = cellPosition(cols, motherIndex);
  const visited = new Set<number>([motherIndex]);
  const queue: Array<{ col: number; row: number }> = [start];
  const result: number[] = [];
  const dirs: Array<[number, number]> = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ];
  while (queue.length > 0 && result.length < count) {
    const cur = queue.shift()!;
    for (const [dc, dr] of dirs) {
      const nc = cur.col + dc;
      const nr = cur.row + dr;
      if (!inBounds(cols, rows, nc, nr)) continue;
      const ni = cellIndex(cols, nc, nr);
      if (visited.has(ni)) continue;
      visited.add(ni);
      queue.push({ col: nc, row: nr });
      if (cells[ni].kind === 'empty') {
        result.push(ni);
        if (result.length >= count) break;
      }
    }
    if (result.length >= count) break;
  }
  return result;
}

export type MergeResolution =
  | { ok: false; reason: 'unknownCell' | 'sameCell' | 'empty' | 'notItem' | 'frozenSource' | 'mismatch' | 'maxLevel' }
  | {
      ok: true;
      from: number;
      to: number;
      sourceItemId: string;
      result: ItemDef;
      thawed: boolean;
      /** 结果是否达到本链最高级。 */
      synthesized: boolean;
    };

/** 校验一次合并：同物品同等级，源必须是普通 item，目标可以是普通 item 或 frozenItem。 */
export function resolveMerge(board: BoardState, from: number, to: number, volume: VolumeDef): MergeResolution {
  const { cells } = board;
  if (from < 0 || from >= cells.length || to < 0 || to >= cells.length) return { ok: false, reason: 'unknownCell' };
  if (from === to) return { ok: false, reason: 'sameCell' };
  const source = cells[from];
  const target = cells[to];
  if (source.kind === 'empty') return { ok: false, reason: 'empty' };
  if (source.kind === 'frozenItem') return { ok: false, reason: 'frozenSource' };
  if (source.kind !== 'item') return { ok: false, reason: 'notItem' };
  if (target.kind === 'empty') return { ok: false, reason: 'empty' };
  if (target.kind === 'mother') return { ok: false, reason: 'notItem' };
  if (target.itemId !== source.itemId) return { ok: false, reason: 'mismatch' };
  const curIndex = volume.chain.findIndex((it) => it.id === source.itemId);
  if (curIndex < 0) return { ok: false, reason: 'mismatch' };
  const next = volume.chain[curIndex + 1];
  if (!next) return { ok: false, reason: 'maxLevel' };
  return {
    ok: true,
    from,
    to,
    sourceItemId: source.itemId,
    result: next,
    thawed: target.kind === 'frozenItem',
    synthesized: curIndex + 1 === volume.chain.length - 1,
  };
}

/** 应用合并到棋盘（先调用 resolveMerge 校验）。 */
export function applyMerge(board: BoardState, resolution: Extract<MergeResolution, { ok: true }>): void {
  board.cells[resolution.from] = { kind: 'empty' };
  board.cells[resolution.to] = { kind: 'item', itemId: resolution.result.id };
}

/**
 * 死局检测：没有空格，且不存在任何可合并的一对（普通-普通 或 普通-冰冻，同物品且可升级）。
 */
export function detectDeadlock(board: BoardState, volume: VolumeDef): boolean {
  const cells = board.cells;
  if (cells.some((c) => c.kind === 'empty')) return false;
  const movable = new Map<string, number>();
  const frozen = new Map<string, number>();
  for (const c of cells) {
    if (c.kind === 'item') movable.set(c.itemId, (movable.get(c.itemId) ?? 0) + 1);
    if (c.kind === 'frozenItem') frozen.set(c.itemId, (frozen.get(c.itemId) ?? 0) + 1);
  }
  for (const [itemId, n] of movable) {
    const idx = volume.chain.findIndex((it) => it.id === itemId);
    if (idx < 0 || !volume.chain[idx + 1]) continue;
    if (n >= 2) return false;
    if ((frozen.get(itemId) ?? 0) > 0) return false;
  }
  return true;
}

/** 统计当前棋盘上某物品的普通/冰冻数量。 */
export function countOnBoard(board: BoardState, itemId: string): { movable: number; frozen: number } {
  let movable = 0;
  let frozen = 0;
  for (const c of board.cells) {
    if (c.kind === 'item' && c.itemId === itemId) movable++;
    if (c.kind === 'frozenItem' && c.itemId === itemId) frozen++;
  }
  return { movable, frozen };
}
