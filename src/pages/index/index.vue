<template>
  <view class="home">
    <view class="home__seal">令</view>
    <text class="home__title">飞花令</text>
    <text class="home__subtitle">一关一句 · 集句成诗</text>

    <view class="home__stats">
      <view class="stat">
        <text class="stat__value">{{ stats.cleared }}/{{ stats.total }}</text>
        <text class="stat__label">已通关</text>
      </view>
      <view class="stat">
        <text class="stat__value">{{ stats.cards }}/{{ poemCount }}</text>
        <text class="stat__label">已集诗</text>
      </view>
      <view class="stat">
        <text class="stat__value">{{ stats.flower }}</text>
        <text class="stat__label">花令值</text>
      </view>
    </view>

    <button class="btn btn--primary" @click="goMap">
      {{ hasProgress ? '继续闯关' : '开始闯关' }}
    </button>
    <button class="btn" @click="goCollection">卡册</button>
    <button class="btn" @click="goSettings">设置</button>

    <text class="home__hint">飞花令起，句句成章</text>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { poems } from '@/data/poems'
import { DEFAULT_LEVEL_PLAN } from '@/game/levelGenerator'
import { useProgressStore } from '@/stores/progress'

const progressStore = useProgressStore()
const poemCount = poems.length

const stats = computed(() => ({
  cleared: progressStore.clearedCount,
  total: poems.length * DEFAULT_LEVEL_PLAN.length,
  cards: progressStore.cardCount,
  flower: progressStore.progress.flowerPoints,
}))

const hasProgress = computed(() => progressStore.clearedCount > 0)

function goMap(): void {
  uni.navigateTo({ url: '/pages/map/map' })
}

function goCollection(): void {
  uni.navigateTo({ url: '/pages/collection/collection' })
}

function goSettings(): void {
  uni.navigateTo({ url: '/pages/settings/settings' })
}
</script>

<style lang="scss" scoped>
.home {
  min-height: 100vh;
  padding: 120rpx 48rpx 64rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  box-sizing: border-box;
  background:
    radial-gradient(ellipse at 50% 0%, rgba(201, 162, 39, 0.12), transparent 60%),
    $c-paper;

  &__seal {
    width: 96rpx;
    height: 96rpx;
    border-radius: 12rpx;
    background: $c-seal;
    color: #fff;
    font-family: $font-serif;
    font-size: 56rpx;
    line-height: 96rpx;
    text-align: center;
    box-shadow: 0 6rpx 16rpx rgba(168, 53, 42, 0.28);
  }

  &__title {
    margin-top: 28rpx;
    font-family: $font-serif;
    font-size: 88rpx;
    letter-spacing: 16rpx;
    color: $c-ink;
  }

  &__subtitle {
    margin-top: 16rpx;
    font-size: 26rpx;
    letter-spacing: 4rpx;
    color: $c-ink-light;
  }

  &__stats {
    width: 100%;
    margin: 72rpx 0 64rpx;
    padding: 32rpx 0;
    display: flex;
    border-top: $border-hairline;
    border-bottom: $border-hairline;
  }

  &__hint {
    margin-top: auto;
    padding-top: 48rpx;
    font-family: $font-serif;
    font-size: 24rpx;
    letter-spacing: 6rpx;
    color: rgba(107, 100, 89, 0.7);
  }
}

.stat {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;

  & + & {
    border-left: $border-hairline;
  }

  &__value {
    font-family: $font-serif;
    font-size: 44rpx;
    color: $c-seal;
  }

  &__label {
    margin-top: 10rpx;
    font-size: 22rpx;
    color: $c-ink-light;
  }
}

.btn {
  width: 100%;
  height: 96rpx;
  margin-bottom: 28rpx;
  border-radius: $radius-pill;
  border: $border-hairline;
  background: transparent;
  font-family: $font-serif;
  font-size: 32rpx;
  letter-spacing: 8rpx;
  color: $c-ink;
  line-height: 96rpx;

  &::after {
    border: none;
  }

  &--primary {
    background: $c-seal;
    border-color: $c-seal;
    color: #fff;
    box-shadow: 0 10rpx 24rpx rgba(168, 53, 42, 0.24);
  }
}
</style>
