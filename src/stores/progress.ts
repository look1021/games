import { defineStore } from 'pinia'
import { computed, reactive, watch } from 'vue'
import type { Progress } from '@/types/game'
import { clearProgress, createDefaultProgress, loadProgress, saveProgress } from '@/utils/storage'

export const useProgressStore = defineStore('progress', () => {
  const progress = reactive<Progress>(loadProgress())

  // 任何进度变更立即落盘
  watch(progress, snapshot => saveProgress(snapshot as Progress), { deep: true })

  const clearedCount = computed(() => progress.clearedLevels.length)
  const cardCount = computed(() => progress.completedPoems.length)

  function isLevelCleared(levelId: string): boolean {
    return progress.clearedLevels.includes(levelId)
  }

  function hasCollectedLine(poemId: string, lineIndex: number): boolean {
    return (progress.collectedLines[poemId] ?? []).includes(lineIndex)
  }

  /** 通关：记录关卡、收集诗句、发放花令值（重复通关不重复计） */
  function markLevelCleared(
    levelId: string,
    poemId: string,
    lineIndex: number,
    earnedFlower: number,
  ): void {
    if (!progress.clearedLevels.includes(levelId)) {
      progress.clearedLevels.push(levelId)
      const lines = progress.collectedLines[poemId] ?? []
      if (!lines.includes(lineIndex)) lines.push(lineIndex)
      progress.collectedLines[poemId] = lines
      progress.flowerPoints += earnedFlower
    }
  }

  function completePoem(poemId: string): void {
    if (!progress.completedPoems.includes(poemId)) progress.completedPoems.push(poemId)
  }

  function addFlower(points: number): void {
    progress.flowerPoints += points
  }

  function spendFlower(points: number): boolean {
    if (progress.flowerPoints < points) return false
    progress.flowerPoints -= points
    return true
  }

  function updateSettings(patch: Partial<Progress['settings']>): void {
    Object.assign(progress.settings, patch)
  }

  function resetAll(): void {
    Object.assign(progress, createDefaultProgress())
    clearProgress()
  }

  return {
    progress,
    clearedCount,
    cardCount,
    isLevelCleared,
    hasCollectedLine,
    markLevelCleared,
    completePoem,
    addFlower,
    spendFlower,
    updateSettings,
    resetAll,
  }
})
