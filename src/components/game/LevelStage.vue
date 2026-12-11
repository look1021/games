<template>
  <PickLine
    v-if="level.type === 'pick-line'"
    :level="level"
    :wrong-index="wrongIndex"
    :hint="hint"
    @submit="answer => emit('submit', answer)"
  />

  <FillBlank
    v-else-if="level.type === 'fill-blank'"
    :level="level"
    :attempt="attempt"
    :hint="hint"
    @submit="answer => emit('submit', answer)"
  />

  <PairBoard
    v-else
    :level="level"
    :hint="hint"
    @submit="answer => emit('submit', answer)"
    @wrong="emit('wrong')"
  />
</template>

<script setup lang="ts">
import type { Level } from '@/types/game'
import type { LevelHintState } from './hintState'
import FillBlank from './FillBlank.vue'
import PairBoard from './PairBoard.vue'
import PickLine from './PickLine.vue'

/**
 * 小程序端不支持 `<component :is>`，故用静态分支集中收口题型渲染；
 * game.vue 不感知具体题型，新增题型只需改这里与 registry。
 */
defineProps<{
  level: Level
  attempt: number
  wrongIndex?: number
  hint: LevelHintState
}>()

const emit = defineEmits<{
  (e: 'submit', answer: unknown): void
  (e: 'wrong'): void
}>()
</script>
