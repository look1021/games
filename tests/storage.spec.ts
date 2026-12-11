import { beforeEach, describe, expect, it } from 'vitest'
import {
  PROGRESS_VERSION,
  STORAGE_KEY,
  clearProgress,
  createDefaultProgress,
  loadProgress,
  migrateProgress,
  saveProgress,
} from '@/utils/storage'

const memory = new Map<string, unknown>()

beforeEach(() => {
  memory.clear()
  Object.assign(globalThis, {
    uni: {
      getStorageSync: (key: string) => (memory.has(key) ? memory.get(key) : ''),
      setStorageSync: (key: string, value: unknown) => memory.set(key, value),
      removeStorageSync: (key: string) => memory.delete(key),
    },
  })
})

describe('storage', () => {
  it('默认进度包含初始花令值与开关', () => {
    const progress = createDefaultProgress()
    expect(progress.version).toBe(PROGRESS_VERSION)
    expect(progress.flowerPoints).toBe(5)
    expect(progress.clearedLevels).toEqual([])
    expect(progress.completedPoems).toEqual([])
    expect(progress.settings).toEqual({ sound: true, vibrate: true })
  })

  it('存档可原样读回', () => {
    const progress = createDefaultProgress()
    progress.clearedLevels.push('jingyesi-1')
    progress.collectedLines.jingyesi = [0, 1]
    progress.completedPoems.push('jingyesi')
    progress.flowerPoints = 9
    saveProgress(progress)

    expect(loadProgress()).toEqual(progress)
  })

  it('缺失字段的老存档按默认值补齐', () => {
    const migrated = migrateProgress({ clearedLevels: ['jingyesi-1'], flowerPoints: 7 })
    expect(migrated.version).toBe(PROGRESS_VERSION)
    expect(migrated.clearedLevels).toEqual(['jingyesi-1'])
    expect(migrated.flowerPoints).toBe(7)
    expect(migrated.collectedLines).toEqual({})
    expect(migrated.completedPoems).toEqual([])
    expect(migrated.settings).toEqual({ sound: true, vibrate: true })
  })

  it('非法字段被过滤或回退到默认值', () => {
    const migrated = migrateProgress({
      clearedLevels: ['ok', 3, null],
      flowerPoints: -2,
      collectedLines: { jingyesi: [0, -1, 'x', 0], broken: 'nope' },
      settings: { sound: false },
    })
    expect(migrated.clearedLevels).toEqual(['ok'])
    expect(migrated.flowerPoints).toBe(5)
    expect(migrated.collectedLines).toEqual({ jingyesi: [0] })
    expect(migrated.settings).toEqual({ sound: false, vibrate: true })
  })

  it('损坏的存档内容回退到默认进度', () => {
    expect(migrateProgress('broken')).toEqual(createDefaultProgress())
    expect(migrateProgress(null)).toEqual(createDefaultProgress())
  })

  it('清空存档后读到默认进度', () => {
    saveProgress({ ...createDefaultProgress(), flowerPoints: 11 })
    clearProgress()
    expect(memory.has(STORAGE_KEY)).toBe(false)
    expect(loadProgress()).toEqual(createDefaultProgress())
  })
})
