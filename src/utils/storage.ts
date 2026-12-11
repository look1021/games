import type { Progress } from '@/types/game'

export const STORAGE_KEY = 'ffpg_progress'
export const PROGRESS_VERSION = 1

const INITIAL_FLOWER_POINTS = 5

export function createDefaultProgress(): Progress {
  return {
    version: PROGRESS_VERSION,
    clearedLevels: [],
    collectedLines: {},
    completedPoems: [],
    flowerPoints: INITIAL_FLOWER_POINTS,
    settings: { sound: true, vibrate: true },
  }
}

function sanitizeLines(raw: unknown): Record<string, number[]> {
  if (!raw || typeof raw !== 'object') return {}
  const result: Record<string, number[]> = {}
  Object.entries(raw as Record<string, unknown>).forEach(([poemId, value]) => {
    if (!Array.isArray(value)) return
    const indexes = value.filter(
      (item): item is number => typeof item === 'number' && Number.isInteger(item) && item >= 0,
    )
    if (indexes.length) result[poemId] = Array.from(new Set(indexes))
  })
  return result
}

function sanitizeIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  return Array.from(new Set(raw.filter((item): item is string => typeof item === 'string')))
}

/**
 * 把任意来源的存档收敛成当前版本结构。
 * 新增字段时在 createDefaultProgress 里补默认值即可，老存档自动补齐。
 */
export function migrateProgress(raw: unknown): Progress {
  const base = createDefaultProgress()
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base

  const data = raw as Partial<Progress> & { version?: number }
  const settings = (data.settings ?? {}) as Partial<Progress['settings']>

  return {
    version: PROGRESS_VERSION,
    clearedLevels: sanitizeIds(data.clearedLevels),
    collectedLines: sanitizeLines(data.collectedLines),
    completedPoems: sanitizeIds(data.completedPoems),
    flowerPoints:
      typeof data.flowerPoints === 'number' && Number.isFinite(data.flowerPoints) && data.flowerPoints >= 0
        ? data.flowerPoints
        : base.flowerPoints,
    settings: {
      sound: typeof settings.sound === 'boolean' ? settings.sound : base.settings.sound,
      vibrate: typeof settings.vibrate === 'boolean' ? settings.vibrate : base.settings.vibrate,
    },
  }
}

export function loadProgress(): Progress {
  try {
    return migrateProgress(uni.getStorageSync(STORAGE_KEY))
  } catch {
    return createDefaultProgress()
  }
}

export function saveProgress(progress: Progress): void {
  try {
    const snapshot: Progress = { ...progress, version: PROGRESS_VERSION }
    uni.setStorageSync(STORAGE_KEY, snapshot)
  } catch {
    // 存储不可用时静默降级，不影响游戏进行
  }
}

export function clearProgress(): void {
  try {
    uni.removeStorageSync(STORAGE_KEY)
  } catch {
    // ignore
  }
}
