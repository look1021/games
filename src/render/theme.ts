/** 全局视觉主题：夜空深蓝 + 曦金 + 四时之色 */

export const LOGICAL_WIDTH = 720;
export const LOGICAL_HEIGHT = 1280;

export const COLORS = {
  bgTop: '#070b1c',
  bgMid: '#0f1533',
  bgBottom: '#1b1540',
  panel: 'rgba(18, 26, 56, 0.86)',
  panelLight: 'rgba(34, 46, 92, 0.9)',
  panelBorder: 'rgba(255, 214, 107, 0.22)',
  gold: '#ffd66b',
  goldSoft: '#f3e4b3',
  goldDeep: '#c79a3a',
  text: '#eef2ff',
  textMuted: '#96a3c9',
  textDim: '#5f6b90',
  danger: '#ff7a8a',
  ok: '#7ed9a0',
  white: '#ffffff',
  black: '#000000',
} as const;

export function font(size: number, weight: number | string = 400, serif = false): string {
  const family = serif
    ? "'Noto Serif CJK SC', 'Songti SC', 'STSong', serif"
    : "'Noto Sans CJK SC', 'PingFang SC', 'Microsoft YaHei', sans-serif";
  return `${weight} ${size}px ${family}`;
}

export function rgba(hex: string, alpha: number): string {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function easeOut(t: number): number {
  const c = clamp(t, 0, 1);
  return 1 - Math.pow(1 - c, 3);
}
