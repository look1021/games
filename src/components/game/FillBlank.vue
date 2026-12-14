<script setup lang="ts">
import type { AnswerPayload, LevelOption } from '@/types/game'

const props = defineProps<{
  template: string
  options: LevelOption[]
  wrongIds: string[]
  disabledIds: string[]
  revealedIds: string[]
}>()

const emit = defineEmits<{
  (e: 'answer', payload: AnswerPayload): void
}>()

function choose(option: LevelOption) {
  if (props.disabledIds.includes(option.id)) return
  emit('answer', { selectedIds: [option.id] })
}
</script>

<template>
  <view class="blank">
    <view class="blank__verse">
      <text class="blank__text">{{ template }}</text>
    </view>
    <view class="blank__options">
      <view
        v-for="option in options"
        :key="option.id"
        class="blank__chip"
        :class="{
          'blank__chip--wrong': wrongIds.includes(option.id),
          'blank__chip--disabled': disabledIds.includes(option.id),
          'blank__chip--revealed': revealedIds.includes(option.id),
        }"
        @tap="choose(option)"
      >
        <text class="blank__chip-text">{{ option.text }}</text>
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.blank {
  &__verse {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 180rpx;
    margin-bottom: 48rpx;
    padding: 24rpx;
    background-color: $c-paper-deep;
    border-radius: $radius-card;
  }

  &__text {
    font-size: 48rpx;
    letter-spacing: 8rpx;
    color: $c-ink;
    text-align: center;
  }

  &__options {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 24rpx;
  }

  &__chip {
    min-width: 160rpx;
    padding: 24rpx 40rpx;
    background-color: $c-paper;
    border: $border-hairline solid rgba(43, 43, 43, 0.24);
    border-radius: $radius-pill;
    box-shadow: $shadow-card;
    text-align: center;
    transition: all 0.2s ease;

    &--wrong {
      border-color: $c-seal;
      background-color: rgba(176, 58, 46, 0.08);
      animation: shake 0.3s ease;
    }

    &--disabled {
      opacity: 0.32;
      box-shadow: none;
    }

    &--revealed {
      border-color: $c-seal;
      border-width: 2rpx;
    }
  }

  &__chip-text {
    font-size: 34rpx;
    letter-spacing: 4rpx;
  }
}

@keyframes shake {
  0%,
  100% {
    transform: translateX(0);
  }
  25% {
    transform: translateX(-8rpx);
  }
  75% {
    transform: translateX(8rpx);
  }
}
</style>
