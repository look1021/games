<script setup lang="ts">
import { computed } from 'vue'
import { POEMS } from '@/data/poems'
import { planFor } from '@/game/levelGenerator'
import { useProgressStore } from '@/stores/progress'
import { useCollectionStore } from '@/stores/collection'

const progressStore = useProgressStore()
const collection = useCollectionStore()

const totalLevels = computed(() => POEMS.reduce((sum, poem) => sum + planFor(poem).length, 0))
const hasProgress = computed(() => progressStore.clearedCount > 0)

function enterMap() {
  uni.navigateTo({ url: '/pages/map/map' })
}

function enterCollection() {
  uni.navigateTo({ url: '/pages/collection/collection' })
}

function enterSettings() {
  uni.navigateTo({ url: '/pages/settings/settings' })
}
</script>

<template>
  <view class="home">
    <view class="home__seal">
      <text class="home__seal-text">令</text>
    </view>

    <text class="home__title">飞花令</text>
    <text class="home__subtitle">集四句 · 成一卡 · 闯诗卷</text>

    <view class="home__keywords">
      <text v-for="poem in POEMS" :key="poem.id" class="home__keyword">{{ poem.keyword }}</text>
    </view>

    <view class="home__stats">
      <view class="home__stat">
        <text class="home__stat-value">{{ progressStore.clearedCount }}/{{ totalLevels }}</text>
        <text class="home__stat-label">已通关</text>
      </view>
      <view class="home__stat">
        <text class="home__stat-value">{{ collection.ownedCount }}/{{ collection.totalCount }}</text>
        <text class="home__stat-label">卡牌</text>
      </view>
      <view class="home__stat">
        <text class="home__stat-value">{{ progressStore.totalStars }}</text>
        <text class="home__stat-label">总星</text>
      </view>
    </view>

    <view class="home__points">
      <text class="home__points-label">花令值</text>
      <text class="home__points-value">{{ progressStore.flowerPoints }}</text>
    </view>

    <view class="home__actions">
      <view class="ff-btn ff-btn--seal" @tap="enterMap">
        <text>{{ hasProgress ? '继续闯关' : '开始闯关' }}</text>
      </view>
      <view class="ff-btn ff-btn--ghost" @tap="enterCollection">
        <text>卡册</text>
      </view>
      <view class="ff-btn ff-btn--ghost" @tap="enterSettings">
        <text>设置</text>
      </view>
    </view>

    <text class="home__hint">每关三颗星，星星化作花令值，可换提示。</text>
  </view>
</template>

<style lang="scss" scoped>
.home {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-height: 100vh;
  padding: 80rpx 48rpx 64rpx;

  &__seal {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 128rpx;
    height: 128rpx;
    border: 4rpx solid $c-seal;
    border-radius: 16rpx;
    transform: rotate(-6deg);
  }

  &__seal-text {
    font-size: 72rpx;
    color: $c-seal;
    line-height: 1;
  }

  &__title {
    margin-top: 40rpx;
    font-size: 76rpx;
    letter-spacing: 16rpx;
    font-weight: 600;
  }

  &__subtitle {
    margin-top: 12rpx;
    font-size: 26rpx;
    color: $c-ink-light;
    letter-spacing: 4rpx;
  }

  &__keywords {
    display: flex;
    gap: 20rpx;
    margin: 32rpx 0 16rpx;
  }

  &__keyword {
    padding: 6rpx 24rpx;
    border: $border-hairline solid rgba(184, 137, 59, 0.6);
    border-radius: $radius-pill;
    color: $c-gold;
    font-size: 24rpx;
  }

  &__stats {
    display: flex;
    width: 100%;
    margin-top: 48rpx;
    padding: 28rpx 0;
    background-color: $c-paper-deep;
    border-radius: $radius-card;
  }

  &__stat {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  &__stat-value {
    font-size: 40rpx;
    font-weight: 600;
  }

  &__stat-label {
    margin-top: 4rpx;
    font-size: 22rpx;
    color: $c-ink-light;
  }

  &__points {
    display: flex;
    align-items: baseline;
    gap: 16rpx;
    margin-top: 32rpx;
  }

  &__points-label {
    font-size: 26rpx;
    color: $c-ink-light;
    letter-spacing: 3rpx;
  }

  &__points-value {
    font-size: 48rpx;
    color: $c-seal;
    font-weight: 600;
  }

  &__actions {
    display: flex;
    flex-direction: column;
    gap: 20rpx;
    width: 100%;
    margin-top: 48rpx;
  }

  &__hint {
    margin-top: 32rpx;
    font-size: 22rpx;
    color: $c-ink-light;
    text-align: center;
  }
}
</style>
