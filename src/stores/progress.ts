import { defineStore } from 'pinia'
import type { Progress } from '@/types/game'
import { rewardForStars } from '@/game/judge'
import { loadProgress, resetProgress, saveProgress } from '@/utils/storage'

export interface ClearOutcome {
  firstClear: boolean
  earned: number
}

export const useProgressStore = defineStore('progress', {
  state: () => ({
    progress: loadProgress() as Progress,
  }),
  getters: {
    flowerPoints: (state) => state.progress.flowerPoints,
    stars: (state) => state.progress.stars,
    ownedCards: (state) => state.progress.ownedCards,
    clearedCount: (state) => Object.keys(state.progress.stars).length,
    totalStars: (state) => Object.values(state.progress.stars).reduce((sum, star) => sum + star, 0),
  },
  actions: {
    persist() {
      this.progress.updatedAt = Date.now()
      saveProgress(this.progress)
    },
    addPoints(points: number) {
      this.progress.flowerPoints = Math.max(0, this.progress.flowerPoints + points)
      this.persist()
    },
    spendPoints(points: number): boolean {
      if (this.progress.flowerPoints < points) return false
      this.progress.flowerPoints -= points
      this.persist()
      return true
    },
    /** 记录通关：首次通关才发花令值，重复通关只刷新最佳星级 */
    recordClear(levelId: string, stars: number, cardId?: string): ClearOutcome {
      const previous = this.progress.stars[levelId] ?? 0
      const firstClear = previous === 0
      this.progress.stars[levelId] = Math.max(previous, stars)

      let earned = 0
      if (firstClear) {
        earned = rewardForStars(stars)
        this.progress.flowerPoints += earned
        this.progress.totalClears += 1
      }

      if (cardId && !this.progress.ownedCards.includes(cardId)) {
        this.progress.ownedCards.push(cardId)
      }

      this.persist()
      return { firstClear, earned }
    },
    reset() {
      this.progress = resetProgress()
    },
  },
})
