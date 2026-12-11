import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { HintLevel, Level } from '@/types/game'

/**
 * 关卡内的临时状态：不持久化，退出关卡即丢弃。
 */
export const useGameStore = defineStore('game', () => {
  const level = ref<Level | null>(null)
  const wrongCount = ref(0)
  const usedHint = ref(false)
  const hintKinds = ref<HintLevel[]>([])
  const skillUses = ref<Record<string, number>>({})
  const startedAt = ref(0)

  const snapshot = computed(() => ({ wrongCount: wrongCount.value, usedHint: usedHint.value }))

  function startLevel(next: Level): void {
    level.value = next
    wrongCount.value = 0
    usedHint.value = false
    hintKinds.value = []
    skillUses.value = {}
    startedAt.value = Date.now()
  }

  function registerWrong(): void {
    wrongCount.value += 1
  }

  function markHintUsed(kind: HintLevel): void {
    usedHint.value = true
    if (!hintKinds.value.includes(kind)) hintKinds.value.push(kind)
  }

  function useSkill(skillId: string): void {
    skillUses.value[skillId] = (skillUses.value[skillId] ?? 0) + 1
  }

  function skillUsedCount(skillId: string): number {
    return skillUses.value[skillId] ?? 0
  }

  function reset(): void {
    level.value = null
    wrongCount.value = 0
    usedHint.value = false
    hintKinds.value = []
    skillUses.value = {}
    startedAt.value = 0
  }

  return {
    level,
    wrongCount,
    usedHint,
    hintKinds,
    skillUses,
    startedAt,
    snapshot,
    startLevel,
    registerWrong,
    markHintUsed,
    useSkill,
    skillUsedCount,
    reset,
  }
})
