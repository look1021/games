<template>
  <view class="pick">
    <text class="pick__tip">接令 · 选出含「{{ level.payload.keyword }}」的一句</text>

    <view class="pick__options">
      <view
        v-for="(option, index) in level.payload.options"
        :key="index"
        class="option"
        :class="{
          'option--wrong': wrongIndex === index,
          'option--disabled': hint?.disabledOptions.includes(index),
          'option--revealed': hint?.revealedOptions.includes(index),
        }"
        @click="pick(index)"
      >
        <text class="option__text">{{ option }}</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import type { PickLineLevel } from '@/types/game'
import type { LevelHintState } from './hintState'

const props = defineProps<{
  level: PickLineLevel
  wrongIndex?: number
  hint?: LevelHintState
}>()

const emit = defineEmits<{ (e: 'submit', answer: number): void }>()

function pick(index: number): void {
  if (props.hint?.disabledOptions.includes(index)) return
  emit('submit', index)
}
</script>

<style lang="scss" scoped>
.pick {
  &__tip {
    display: block;
    margin-bottom: 40rpx;
    text-align: center;
    font-size: 26rpx;
    letter-spacing: 2rpx;
    color: $c-ink-light;
  }

  &__options {
    display: flex;
    flex-direction: column;
  }
}

.option {
  margin-bottom: 24rpx;
  padding: 32rpx 28rpx;
  border-radius: $radius-card;
  border: $border-hairline;
  background: #fbf7ec;
  box-shadow: $shadow-card;
  transition: transform 0.15s ease;

  &:active {
    transform: scale(0.98);
  }

  &--wrong {
    border-color: $c-seal;
    animation: shake 0.3s ease;
  }

  &--disabled {
    opacity: 0.35;
    text-decoration: line-through;
  }

  &--revealed {
    border-color: $c-gold;
    background: rgba(201, 162, 39, 0.14);
    box-shadow: 0 0 0 2rpx rgba(201, 162, 39, 0.35);
  }

  &__text {
    font-family: $font-serif;
    font-size: 34rpx;
    line-height: 1.5;
    color: $c-ink;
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
