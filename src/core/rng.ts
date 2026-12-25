/** 可注入种子的确定性随机数（mulberry32），核心逻辑与测试共用。 */
export interface Rng {
  next(): number;
  int(minInclusive: number, maxExclusive: number): number;
  pick<T>(list: T[]): T;
}

export function createRng(seed = 20261225): Rng {
  let a = seed >>> 0;
  const next = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min, max) => min + Math.floor(next() * Math.max(0, max - min)),
    pick: <T>(list: T[]) => list[Math.min(list.length - 1, Math.floor(next() * list.length))],
  };
}
