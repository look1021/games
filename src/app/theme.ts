/** 主题、布局与场景常量。逻辑画布固定 390×844，等比缩放适配。 */
export const W = 390;
export const H = 844;

export const COLOR = {
  bgDeep: '#03050c',
  bg: '#050814',
  panel: 'rgba(10, 20, 40, 0.88)',
  panelSolid: '#0a1428',
  panelLight: 'rgba(28, 46, 82, 0.92)',
  stroke: 'rgba(96, 150, 230, 0.28)',
  strokeLight: 'rgba(130, 200, 255, 0.55)',
  text: '#eaf2ff',
  textDim: '#8ea6c8',
  textFaint: '#5a7096',
  cyan: '#4fd1ff',
  cyanDeep: '#1f8fe0',
  energy: '#5fe3ff',
  gold: '#ffd166',
  goldDeep: '#c78f22',
  gem: '#b98bff',
  green: '#5ee0a0',
  red: '#ff6b7a',
  orange: '#ff9d5c',
  purple: '#8b7bff',
  overlay: 'rgba(2, 4, 10, 0.72)',
} as const;

export const FONT = '"PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", system-ui, sans-serif';

export function font(size: number, bold = false): string {
  return `${bold ? 'bold ' : ''}${size}px ${FONT}`;
}

export const LAYOUT = {
  topH: 52,
  gridCols: 7,
  gridRows: 9,
  cell: 44,
  gap: 4,
  stride: 48,
  gridW: 7 * 48 - 4,
  gridX: (W - (7 * 48 - 4)) / 2,
  gridY: 300,
  treeX: 52,
  treeY: 112,
  treeR: 34,
  railX: 234,
  railW: 148,
  railY: 58,
  dockX: 46,
  dockY: H - 46,
  dockR: 26,
} as const;

export function gridCellRect(index: number): { x: number; y: number; w: number; h: number } {
  const col = index % LAYOUT.gridCols;
  const row = Math.floor(index / LAYOUT.gridCols);
  return {
    x: LAYOUT.gridX + col * LAYOUT.stride,
    y: LAYOUT.gridY + row * LAYOUT.stride,
    w: LAYOUT.cell,
    h: LAYOUT.cell,
  };
}

export function gridCellCenter(index: number): { x: number; y: number } {
  const r = gridCellRect(index);
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}

export function pointInRect(px: number, py: number, r: { x: number; y: number; w: number; h: number }): boolean {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

export function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}
