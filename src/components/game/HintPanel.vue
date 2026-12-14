<script setup lang="ts">
import type { HintKind } from '@/types/game'
import { HINT_COSTS } from '@/game/hint'

const props = defineProps<{
  points: number
  usedKinds: HintKind[]
}>()

const emit = defineEmits<{
  (e: 'hint', kind: HintKind): void
}>()

const items: Array<{ kind: HintKind; label: string; desc: string }> = [
  { kind: 'meaning', label: '释义', desc: '看这句诗的意思' },
  { kind: 'eliminate', label: '排除', desc: '抹去错误选项' },
  { kind: 'reveal', label: '揭示', desc: '直接圈出答案' },
]

function disabled(kind: HintKind): boolean {
  return props.usedKinds.includes(kind) || props.points < HINT_COSTS[kind]
}

function use(kind: HintKind) {
  if (disabled(kind)) return
  emit('hint', kind)
}
</script>

<template>
  <view class="hint">
    <view class="hint__head">
      <text class="hint__title">花令值</text>
      <text class="hint__points">{{ points }}</text>
    </view>
    <view class="hint__list">
      <view
        v-for="item in items"
        :key="item.kind"
        class="hint__item"
        :class="{ 'hint__item--disabled': disabled(item.kind) }"
        @tap="use(item.kind)"
      >
        <text class="hint__label">{{ item.label }}</text>
        <text class="hint__cost">耗 {{ HINT_COSTS[item.kind] }}</text>
      </view>
    </view>
    <text class="hint__tip">用提示后本关最高 2 星</text>
  </view>
</template>

<style lang="scss" scoped>
.hint {
  margin-top: 32rpx;
  padding-top: 24rpx;
  border-top: $border-hairline dashed rgba(43, 43, 43, 0.2);

  &__head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
  }

  &__title {
    font-size: 26rpx;
    color: $c-ink-light;
    letter-spacing: 3rpx;
  }

  &__points {
    font-size: 32rpx;
    color: $c-seal;
    font-weight: 600;
  }

  &__list {
    display: flex;
    gap: 20rpx;
    margin-top: 16rpx;
  }

  &__item {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 16rpx 0;
    border: $border-hairline solid rgba(43, 43, 43, 0.2);
    border-radius: $radius-card;
    background-color: $c-paper;

    &--disabled {
      opacity: 0.32;
    }
  }

  &__label {
    font-size: 28rpx;
    letter-spacing: 2rpx;
  }

  &__cost {
    margin-top: 4rpx;
    font-size: 20rpx;
    color: $c-ink-light;
  }

  &__tip {
    display: block;
    margin-top: 12rpx;
    font-size: 20rpx;
    color: $c-ink-light;
  }
}
</style>
