/** 可存档的确定性随机数（mulberry32 单步推进），状态只依赖 rngSeed。 */
export interface RngHolder {
  rngSeed: number;
}

export function nextRandom(holder: RngHolder): number {
  holder.rngSeed = (holder.rngSeed + 0x6d2b79f5) >>> 0;
  let t = holder.rngSeed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function randomInt(holder: RngHolder, maxExclusive: number): number {
  if (maxExclusive <= 0) return 0;
  return Math.floor(nextRandom(holder) * maxExclusive);
}

export function randomSeed(): number {
  return (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
}
