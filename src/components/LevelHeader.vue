<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  title: string
  order: number
  total: number
  wrongCount: number
  elapsed: number
  limit: number
}>()

const remaining = computed(() => Math.max(0, props.limit - props.elapsed))
const urgent = computed(() => remaining.value <= 20)
const clock = computed(() => {
  const minutes = Math.floor(remaining.value / 60)
  const seconds = remaining.value % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
})
</script>

<template>
  <view class="header">
    <view class="header__row">
      <text class="header__title">{{ title }}</text>
      <text class="header__progress">{{ order + 1 }} / {{ total }}</text>
    </view>
    <view class="header__row header__row--meta">
      <text class="header__meta" :class="{ 'header__meta--urgent': urgent }">余时 {{ clock }}</text>
      <text class="header__meta">错误 {{ wrongCount }} 次</text>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.header {
  padding: 24rpx 32rpx 16rpx;
  border-bottom: $border-hairline solid rgba(43, 43, 43, 0.12);

  &__row {
    display: flex;
    align-items: baseline;
    justify-content: space-between;

    &--meta {
      margin-top: 8rpx;
    }
  }

  &__title {
    font-size: 36rpx;
    font-weight: 600;
    letter-spacing: 4rpx;
  }

  &__progress {
    font-size: 24rpx;
    color: $c-ink-light;
  }

  &__meta {
    font-size: 24rpx;
    color: $c-ink-light;

    &--urgent {
      color: $c-seal;
      font-weight: 600;
    }
  }
}
</style>
