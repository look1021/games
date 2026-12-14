import { defineStore } from 'pinia'
import type { HintKind, HintState, Level } from '@/types/game'
import { buildLevels } from '@/game/levelGenerator'
import { POEMS } from '@/data/poems'

interface GameState {
  poemId: string
  levels: Level[]
  currentIndex: number
  wrongCount: number
  usedHint: boolean
  hintKinds: HintKind[]
  hintState: HintState | null
  skillUses: Record<string, number>
  startedAt: number
}

export const useGameStore = defineStore('game', {
  state: (): GameState => ({
    poemId: '',
    levels: [],
    currentIndex: 0,
    wrongCount: 0,
    usedHint: false,
    hintKinds: [],
    hintState: null,
    skillUses: {},
    startedAt: 0,
  }),
  getters: {
    currentLevel: (state): Level | undefined => state.levels[state.currentIndex],
    total: (state) => state.levels.length,
    isLast: (state) => state.currentIndex >= state.levels.length - 1,
  },
  actions: {
    startPoem(poemId: string) {
      const poem = POEMS.find((item) => item.id === poemId)
      if (!poem) return
      this.poemId = poemId
      this.levels = buildLevels(poem, POEMS)
      this.currentIndex = 0
      this.startedAt = Date.now()
      this.resetLevelState()
    },
    goLevel(index: number) {
      if (index < 0 || index >= this.levels.length) return
      this.currentIndex = index
      this.resetLevelState()
    },
    resetLevelState() {
      this.wrongCount = 0
      this.usedHint = false
      this.hintKinds = []
      this.hintState = null
      this.skillUses = {}
      this.startedAt = Date.now()
    },
    registerWrong() {
      this.wrongCount += 1
    },
    markHintUsed(kind: HintKind, hint: HintState) {
      this.usedHint = true
      if (!this.hintKinds.includes(kind)) this.hintKinds.push(kind)
      this.hintState = hint
    },
    skillUsedCount(skillId: string): number {
      return this.skillUses[skillId] ?? 0
    },
    useSkill(skillId: string) {
      this.skillUses[skillId] = (this.skillUses[skillId] ?? 0) + 1
    },
    reset() {
      this.poemId = ''
      this.levels = []
      this.currentIndex = 0
      this.resetLevelState()
    },
  },
})
