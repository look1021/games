<script setup lang="ts">
import type { AnswerPayload, LevelOption } from '@/types/game'

const props = defineProps<{
  prompt?: string
  options: LevelOption[]
  wrongIds: string[]
  disabledIds: string[]
  revealedIds: string[]
}>()

const emit = defineEmits<{
  (e: 'answer', payload: AnswerPayload): void
}>()

const labels = ['一', '二', '三', '四', '五', '六']

function choose(option: LevelOption) {
  if (props.disabledIds.includes(option.id)) return
  emit('answer', { selectedIds: [option.id] })
}
</script>

<template>
  <view class="pick">
    <text v-if="prompt" class="pick__prompt">{{ prompt }}</text>
    <view class="pick__list">
      <view
        v-for="(option, index) in options"
        :key="option.id"
        class="pick__item"
        :class="{
          'pick__item--wrong': wrongIds.includes(option.id),
          'pick__item--disabled': disabledIds.includes(option.id),
          'pick__item--revealed': revealedIds.includes(option.id),
        }"
        @tap="choose(option)"
      >
        <text class="pick__index">{{ labels[index] || index + 1 }}</text>
        <text class="pick__text">{{ option.text }}</text>
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.pick {
  &__prompt {
    display: block;
    margin-bottom: 24rpx;
    font-size: 32rpx;
    color: $c-ink-light;
    letter-spacing: 2rpx;
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: 20rpx;
  }

  &__item {
    display: flex;
    align-items: center;
    min-height: 104rpx;
    padding: 20rpx 28rpx;
    background-color: $c-paper;
    border: $border-hairline solid rgba(43, 43, 43, 0.2);
    border-radius: $radius-card;
    box-shadow: $shadow-card;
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

  &__index {
    width: 56rpx;
    height: 56rpx;
    margin-right: 20rpx;
    border: $border-hairline solid $c-ink-light;
    border-radius: 50%;
    color: $c-ink-light;
    font-size: 24rpx;
    text-align: center;
    line-height: 56rpx;
    flex-shrink: 0;
  }

  &__text {
    font-size: 34rpx;
    letter-spacing: 4rpx;
    color: $c-ink;
  }
}

@keyframes shake {
  0%,
  100% {
    transform: translateX(0);
  }
  25% {
    transform: translateX(-10rpx);
  }
  75% {
    transform: translateX(10rpx);
  }
}
</style>
