<template>
  <view v-if="visible" class="hint">
    <view class="hint__mask" @click="$emit('close')" />
    <view class="hint__sheet">
      <view class="hint__head">
        <text class="hint__title">花令提示</text>
        <text class="hint__points">花令值 {{ points }}</text>
      </view>

      <view
        v-for="item in items"
        :key="item.kind"
        class="hint__item"
        :class="{ 'hint__item--disabled': isDisabled(item) }"
        @click="pick(item)"
      >
        <view class="hint__item-main">
          <text class="hint__item-name">{{ item.name }}</text>
          <text class="hint__item-desc">{{ item.desc }}</text>
        </view>
        <text class="hint__item-cost">
          {{ used.includes(item.kind) ? '已用' : `${item.cost} 点` }}
        </text>
      </view>

      <text class="hint__tip">使用任意提示后，本关最高两星</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import type { HintLevel } from '@/types/game'
import { HINT_COSTS } from '@/game/hint'

interface HintOption {
  kind: HintLevel
  name: string
  desc: string
  cost: number
}

const props = defineProps<{
  visible: boolean
  points: number
  used: HintLevel[]
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'use', kind: HintLevel): void
}>()

const items: HintOption[] = [
  { kind: 'meaning', name: '释义', desc: '看本句的白话解释', cost: HINT_COSTS.meaning },
  { kind: 'eliminate', name: '排除', desc: '去掉两个错误选项', cost: HINT_COSTS.eliminate },
  { kind: 'reveal', name: '揭示', desc: '直接给出答案', cost: HINT_COSTS.reveal },
]

function isDisabled(item: HintOption): boolean {
  return props.used.includes(item.kind) || props.points < item.cost
}

function pick(item: HintOption): void {
  if (isDisabled(item)) return
  emit('use', item.kind)
}
</script>

<style lang="scss" scoped>
.hint {
  position: fixed;
  inset: 0;
  z-index: 99;

  &__mask {
    position: absolute;
    inset: 0;
    background: rgba(27, 25, 22, 0.45);
  }

  &__sheet {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    padding: 40rpx 32rpx 56rpx;
    border-radius: 32rpx 32rpx 0 0;
    background: $c-paper;
    box-shadow: 0 -8rpx 32rpx rgba(27, 25, 22, 0.16);
  }

  &__head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: 24rpx;
  }

  &__title {
    font-family: $font-serif;
    font-size: 34rpx;
    letter-spacing: 4rpx;
    color: $c-ink;
  }

  &__points {
    font-size: 24rpx;
    color: $c-seal;
  }

  &__item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 28rpx 24rpx;
    border-radius: $radius-card;
    border: $border-hairline;
    background: #fbf7ec;

    & + & {
      margin-top: 16rpx;
    }

    &--disabled {
      opacity: 0.45;
    }

    &-main {
      display: flex;
      flex-direction: column;
    }

    &-name {
      font-family: $font-serif;
      font-size: 30rpx;
      color: $c-ink;
    }

    &-desc {
      margin-top: 8rpx;
      font-size: 22rpx;
      color: $c-ink-light;
    }

    &-cost {
      font-size: 24rpx;
      color: $c-dai;
    }
  }

  &__tip {
    display: block;
    margin-top: 24rpx;
    text-align: center;
    font-size: 22rpx;
    color: rgba(107, 100, 89, 0.7);
  }
}
</style>
