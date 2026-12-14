<script setup lang="ts">
import { computed } from 'vue'
import type { AnswerPayload, HintState, Level } from '@/types/game'
import PickLine from './PickLine.vue'
import FillBlank from './FillBlank.vue'
import PairBoard from './PairBoard.vue'

const props = defineProps<{
  level: Level
  attempt: number
  wrongIds: string[]
  hint: HintState | null
}>()

const emit = defineEmits<{
  (e: 'answer', payload: AnswerPayload): void
}>()

const single = computed(() => {
  if (props.level.type === 'pick-line') {
    return {
      prompt: props.level.payload.prompt,
      options: props.level.payload.options,
      scene: null as { scene: string; caption: string } | null,
    }
  }
  if (props.level.type === 'image-link') {
    return {
      prompt: '',
      options: props.level.payload.options,
      scene: { scene: props.level.payload.scene, caption: props.level.payload.caption },
    }
  }
  return null
})

const blank = computed(() => (props.level.type === 'fill-blank' ? props.level.payload : null))
const pairs = computed(() => (props.level.type === 'match-pair' ? props.level.payload : null))

const disabledIds = computed(() => props.hint?.disabledOptions ?? [])
const revealedIds = computed(() => props.hint?.revealedOptions ?? [])
const lockedPairs = computed(() => props.hint?.lockedPairs ?? [])

function onAnswer(payload: AnswerPayload) {
  emit('answer', payload)
}
</script>

<template>
  <view class="stage">
    <text class="stage__instruction">{{ level.instruction }}</text>

    <view v-if="single" class="stage__single">
      <view v-if="single.scene" class="stage__scene">
        <text class="stage__scene-emoji">{{ single.scene.scene }}</text>
        <text class="stage__scene-caption">{{ single.scene.caption }}</text>
      </view>
      <PickLine
        :prompt="single.prompt"
        :options="single.options"
        :wrong-ids="wrongIds"
        :disabled-ids="disabledIds"
        :revealed-ids="revealedIds"
        @answer="onAnswer"
      />
    </view>

    <FillBlank
      v-else-if="blank"
      :template="blank.template"
      :options="blank.options"
      :wrong-ids="wrongIds"
      :disabled-ids="disabledIds"
      :revealed-ids="revealedIds"
      @answer="onAnswer"
    />

    <PairBoard
      v-else-if="pairs"
      :left="pairs.left"
      :right="pairs.right"
      :wrong-pairs="wrongIds"
      :locked-pairs="lockedPairs"
      :attempt="attempt"
      @answer="onAnswer"
    />
  </view>
</template>

<style lang="scss" scoped>
.stage {
  padding: 32rpx 0;

  &__instruction {
    display: block;
    margin-bottom: 28rpx;
    font-size: 28rpx;
    color: $c-ink-light;
    letter-spacing: 2rpx;
  }

  &__scene {
    display: flex;
    flex-direction: column;
    align-items: center;
    margin-bottom: 36rpx;
    padding: 40rpx 24rpx;
    background-color: $c-paper-deep;
    border-radius: $radius-card;
  }

  &__scene-emoji {
    font-size: 120rpx;
    line-height: 1.2;
  }

  &__scene-caption {
    margin-top: 16rpx;
    font-size: 28rpx;
    color: $c-ink-light;
    letter-spacing: 3rpx;
  }
}
</style>
