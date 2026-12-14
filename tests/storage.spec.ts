import { describe, expect, it } from 'vitest'
import {
  INITIAL_FLOWER_POINTS,
  PROGRESS_VERSION,
  createInitialProgress,
  migrateProgress,
} from '@/utils/storage'

describe('本地存档', () => {
  it('初始存档拥有基础花令值且无进度', () => {
    const progress = createInitialProgress()
    expect(progress.version).toBe(PROGRESS_VERSION)
    expect(progress.flowerPoints).toBe(INITIAL_FLOWER_POINTS)
    expect(progress.stars).toEqual({})
    expect(progress.ownedCards).toEqual([])
  })

  it('异常输入回落到初始存档', () => {
    expect(migrateProgress(null).flowerPoints).toBe(INITIAL_FLOWER_POINTS)
    expect(migrateProgress('broken').stars).toEqual({})
  })

  it('星级只保留 1 到 3 的合法值', () => {
    const progress = migrateProgress({ stars: { a: 0, b: 2, c: 9, d: 'x' } })
    expect(progress.stars).toEqual({ b: 2, c: 3 })
  })

  it('卡牌去重并剔除非法值', () => {
    const progress = migrateProgress({ ownedCards: ['a', 'a', 3, 'b'] })
    expect(progress.ownedCards).toEqual(['a', 'b'])
  })

  it('花令值不会被迁移成负数', () => {
    const progress = migrateProgress({ flowerPoints: -5 })
    expect(progress.flowerPoints).toBe(0)
  })

  it('缺失字段补齐并升级版本号', () => {
    const progress = migrateProgress({ version: 0, totalClears: 3 })
    expect(progress.version).toBe(PROGRESS_VERSION)
    expect(progress.totalClears).toBe(3)
    expect(progress.ownedCards).toEqual([])
  })
})
