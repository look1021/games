import type { Component } from 'vue'
import type { LevelType } from '@/types/game'
import FillBlank from './FillBlank.vue'
import PairBoard from './PairBoard.vue'
import PickLine from './PickLine.vue'

/** 题型 → 界面组件；判题与提示仍由 game/registry.ts 负责 */
export const levelComponentMap: Record<LevelType, Component> = {
  'pick-line': PickLine,
  'fill-blank': FillBlank,
  'match-pair': PairBoard,
  'image-link': PairBoard,
}
