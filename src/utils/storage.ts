import type { Progress } from '@/types/game'

export const STORAGE_KEY = 'ffpg_progress'
export const PROGRESS_VERSION = 1
/** 初始花令值 */
export const INITIAL_FLOWER_POINTS = 5

export function createInitialProgress(): Progress {
  const now = Date.now()
  return {
    version: PROGRESS_VERSION,
    flowerPoints: INITIAL_FLOWER_POINTS,
    stars: {},
    ownedCards: [],
    totalClears: 0,
    createdAt: now,
    updatedAt: now,
  }
}

function finiteInt(value: unknown, fallback: number, min = 0): number {
  const num = Number(value)
  if (!Number.isFinite(num)) return fallback
  return Math.max(min, Math.floor(num))
}

/** 迁移 / 净化存档：任何异常字段都回落到默认值 */
export function migrateProgress(raw: unknown): Progress {
  const base = createInitialProgress()
  if (!raw || typeof raw !== 'object') return base

  const input = raw as Partial<Progress>
  const stars: Record<string, number> = {}
  if (input.stars && typeof input.stars === 'object') {
    Object.entries(input.stars).forEach(([key, value]) => {
      const star = Number(value)
      if (Number.isFinite(star) && star >= 1) {
        stars[key] = Math.min(3, Math.floor(star))
      }
    })
  }

  const ownedCards = Array.isArray(input.ownedCards)
    ? Array.from(new Set(input.ownedCards.filter((item): item is string => typeof item === 'string')))
    : []

  const totalClears = input.totalClears === undefined ? Object.keys(stars).length : finiteInt(input.totalClears, 0)

  return {
    version: PROGRESS_VERSION,
    flowerPoints: input.flowerPoints === undefined ? base.flowerPoints : finiteInt(input.flowerPoints, base.flowerPoints),
    stars,
    ownedCards,
    totalClears,
    createdAt: finiteInt(input.createdAt, base.createdAt),
    updatedAt: finiteInt(input.updatedAt, base.updatedAt),
  }
}

export function loadProgress(): Progress {
  try {
    if (typeof uni === 'undefined') return createInitialProgress()
    const raw = uni.getStorageSync(STORAGE_KEY)
    if (!raw) return createInitialProgress()
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    return migrateProgress(parsed)
  } catch {
    return createInitialProgress()
  }
}

export function saveProgress(progress: Progress): void {
  try {
    if (typeof uni === 'undefined') return
    uni.setStorageSync(STORAGE_KEY, progress)
  } catch {
    // 存储失败不阻断游戏
  }
}

export function resetProgress(): Progress {
  try {
    if (typeof uni !== 'undefined') uni.removeStorageSync(STORAGE_KEY)
  } catch {
    // 忽略
  }
  return createInitialProgress()
}
