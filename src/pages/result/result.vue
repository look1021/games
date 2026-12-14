<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { findPoem } from '@/data/poems'
import { findCard, RARITY_LABEL } from '@/data/cards'

const stars = ref(0)
const wrong = ref(0)
const usedHint = ref(false)
const firstClear = ref(false)
const earned = ref(0)
const cardId = ref('')
const poemId = ref('')
const isLast = ref(false)
const index = ref(0)

const poem = computed(() => findPoem(poemId.value))
const card = computed(() => (cardId.value ? findCard(cardId.value) : undefined))

const starLine = computed(() => `${'★'.repeat(stars.value)}${'☆'.repeat(Math.max(0, 3 - stars.value))}`)

const title = computed(() => {
  if (stars.value >= 3) return '满星通卷'
  if (stars.value === 2) return '过关斩将'
  return '过关'
})

function nextLevel() {
  uni.redirectTo({ url: `/pages/game/game?poemId=${poemId.value}&index=${index.value + 1}` })
}

function backToMap() {
  uni.redirectTo({ url: '/pages/map/map' })
}

function openCollection() {
  uni.navigateTo({ url: '/pages/collection/collection' })
}

onLoad((query) => {
  const params = (query ?? {}) as Record<string, string | undefined>
  poemId.value = params.poemId ?? ''
  index.value = Number(params.index ?? 0)
  stars.value = Number(params.stars ?? 1)
  wrong.value = Number(params.wrong ?? 0)
  usedHint.value = params.hint === '1'
  firstClear.value = params.first === '1'
  earned.value = Number(params.earned ?? 0)
  cardId.value = params.cardId ?? ''
  isLast.value = params.isLast === '1'
})
</script>

<template>
  <view class="result">
    <text class="result__title">{{ title }}</text>
    <text v-if="poem" class="result__poem">《{{ poem.title }}》 · 第 {{ index + 1 }} 关</text>

    <text class="result__stars">{{ starLine }}</text>

    <view class="result__panel ff-card">
      <view class="result__row">
        <text class="result__label">错误次数</text>
        <text class="result__value">{{ wrong }}</text>
      </view>
      <view class="result__row">
        <text class="result__label">是否用提示</text>
        <text class="result__value">{{ usedHint ? '用了' : '未用' }}</text>
      </view>
      <view class="result__row">
        <text class="result__label">花令值</text>
        <text class="result__value result__value--seal">
          {{ firstClear ? `+${earned}` : '重复通关，不计奖励' }}
        </text>
      </view>
    </view>

    <view v-if="firstClear && card" class="result__card ff-card">
      <text class="result__card-tag">{{ RARITY_LABEL[card.rarity] }} · 卡牌</text>
      <text class="result__card-name">{{ card.name }}</text>
      <text class="result__card-poetry">{{ card.poetry }}</text>
      <text class="result__card-desc">{{ card.desc }}</text>
    </view>

    <view class="result__actions">
      <view v-if="!isLast" class="ff-btn ff-btn--seal" @tap="nextLevel">
        <text>下一关</text>
      </view>
      <view class="ff-btn ff-btn--ghost" @tap="backToMap">
        <text>返回诗卷</text>
      </view>
      <view v-if="firstClear && card" class="ff-btn ff-btn--ghost" @tap="openCollection">
        <text>去卡册看看</text>
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.result {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-height: 100vh;
  padding: 80rpx 40rpx 64rpx;

  &__title {
    font-size: 56rpx;
    letter-spacing: 10rpx;
    font-weight: 600;
  }

  &__poem {
    margin-top: 12rpx;
    font-size: 24rpx;
    color: $c-ink-light;
    letter-spacing: 2rpx;
  }

  &__stars {
    margin-top: 36rpx;
    font-size: 72rpx;
    color: $c-gold;
    letter-spacing: 12rpx;
  }

  &__panel {
    width: 100%;
    margin-top: 44rpx;
    padding: 28rpx 32rpx;
  }

  &__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12rpx 0;
  }

  &__label {
    font-size: 26rpx;
    color: $c-ink-light;
  }

  &__value {
    font-size: 28rpx;

    &--seal {
      color: $c-seal;
      font-weight: 600;
    }
  }

  &__card {
    display: flex;
    flex-direction: column;
    width: 100%;
    margin-top: 28rpx;
    padding: 28rpx 32rpx;
    border-color: rgba(184, 137, 59, 0.5);
  }

  &__card-tag {
    font-size: 22rpx;
    color: $c-gold;
    letter-spacing: 2rpx;
  }

  &__card-name {
    margin-top: 8rpx;
    font-size: 40rpx;
    letter-spacing: 4rpx;
    font-weight: 600;
  }

  &__card-poetry {
    margin-top: 8rpx;
    font-size: 26rpx;
    color: $c-ink-light;
    letter-spacing: 2rpx;
  }

  &__card-desc {
    margin-top: 12rpx;
    font-size: 22rpx;
    color: $c-ink-light;
  }

  &__actions {
    display: flex;
    flex-direction: column;
    gap: 20rpx;
    width: 100%;
    margin-top: 48rpx;
  }
}
</style>
