<template>
  <view class="header">
    <view class="header__top">
      <text class="header__back" @click="$emit('back')">‹</text>
      <text class="header__title">{{ title }}</text>
      <text class="header__timer" :class="{ 'header__timer--danger': isUrgent }">{{ timeText }}</text>
    </view>

    <view class="header__sub">
      <text class="header__progress">第 {{ order }} 关 · 共 {{ total }} 关</text>
      <text class="header__wrong">失误 {{ wrongCount }}</text>
    </view>

    <view class="header__bar">
      <view class="header__bar-fill" :style="{ width: percent }" />
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  title: string
  order: number
  total: number
  wrongCount: number
  elapsed: number
  limit?: number
}>()

defineEmits<{ (e: 'back'): void }>()

const percent = computed(() => `${Math.min(100, Math.round((props.order / props.total) * 100))}%`)

const remaining = computed(() =>
  typeof props.limit === 'number' ? Math.max(0, props.limit - props.elapsed) : props.elapsed,
)

const isUrgent = computed(() => typeof props.limit === 'number' && remaining.value <= 20)

const timeText = computed(() => {
  const minutes = Math.floor(remaining.value / 60)
  const seconds = remaining.value % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
})
</script>

<style lang="scss" scoped>
.header {
  padding: 24rpx 32rpx 20rpx;

  &__top {
    display: flex;
    align-items: center;
  }

  &__back {
    width: 56rpx;
    font-size: 48rpx;
    line-height: 1;
    color: $c-ink-light;
  }

  &__title {
    flex: 1;
    font-family: $font-serif;
    font-size: 34rpx;
    color: $c-ink;
  }

  &__timer {
    font-size: 26rpx;
    letter-spacing: 2rpx;
    color: $c-ink-light;
    font-variant-numeric: tabular-nums;

    &--danger {
      color: $c-seal;
      font-weight: 600;
    }
  }

  &__sub {
    margin-top: 14rpx;
    display: flex;
    justify-content: space-between;
  }

  &__progress,
  &__wrong {
    font-size: 22rpx;
    color: $c-ink-light;
  }

  &__bar {
    margin-top: 16rpx;
    height: 6rpx;
    border-radius: $radius-pill;
    background: rgba(43, 43, 43, 0.08);
    overflow: hidden;
  }

  &__bar-fill {
    height: 100%;
    border-radius: $radius-pill;
    background: linear-gradient(90deg, $c-seal, $c-seal-light);
    transition: width 0.3s ease;
  }
}
</style>
