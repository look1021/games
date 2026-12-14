<script setup lang="ts">
import { useProgressStore } from '@/stores/progress'
import { useCollectionStore } from '@/stores/collection'

const progressStore = useProgressStore()
const collection = useCollectionStore()

function confirmReset() {
  uni.showModal({
    title: '重置存档',
    content: '将清空通关记录、卡牌与花令值，且无法恢复。确定继续吗？',
    confirmText: '重置',
    cancelText: '取消',
    success: (res) => {
      if (!res.confirm) return
      progressStore.reset()
      uni.showToast({ title: '存档已重置', icon: 'none' })
    },
  })
}

function goMap() {
  uni.navigateTo({ url: '/pages/map/map' })
}
</script>

<template>
  <view class="settings">
    <text class="settings__title">设置</text>

    <view class="settings__panel ff-card">
      <view class="settings__row">
        <text class="settings__label">已通关</text>
        <text class="settings__value">{{ progressStore.clearedCount }}</text>
      </view>
      <view class="settings__row">
        <text class="settings__label">卡牌</text>
        <text class="settings__value">{{ collection.ownedCount }} / {{ collection.totalCount }}</text>
      </view>
      <view class="settings__row">
        <text class="settings__label">花令值</text>
        <text class="settings__value settings__value--seal">{{ progressStore.flowerPoints }}</text>
      </view>
      <view class="settings__row">
        <text class="settings__label">总星数</text>
        <text class="settings__value">{{ progressStore.totalStars }}</text>
      </view>
    </view>

    <view class="settings__panel ff-card">
      <text class="settings__subtitle">玩法</text>
      <text class="settings__text">· 每首诗四关，分别考选句、填空、配对与画面联想。</text>
      <text class="settings__text">· 每关限时 120 秒，零错三颗星，超时封顶一星。</text>
      <text class="settings__text">· 星级化作花令值，可用于释义、排除、揭示三种提示。</text>
      <text class="settings__text">· 卡牌技能每关各限一次，不消耗花令值，也不降低星级。</text>
    </view>

    <view class="settings__panel ff-card">
      <text class="settings__subtitle">存档</text>
      <text class="settings__text">进度保存在本地，卸载应用会一并清除。</text>
      <view class="settings__danger" @tap="confirmReset">
        <text>重置存档</text>
      </view>
    </view>

    <view class="settings__actions">
      <view class="ff-btn ff-btn--ghost" @tap="goMap">
        <text>返回诗卷</text>
      </view>
    </view>

    <text class="settings__version">飞花令 v0.1.0</text>
  </view>
</template>

<style lang="scss" scoped>
.settings {
  min-height: 100vh;
  padding: 32rpx;

  &__title {
    display: block;
    font-size: 44rpx;
    letter-spacing: 8rpx;
    font-weight: 600;
  }

  &__panel {
    margin-top: 28rpx;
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

  &__subtitle {
    display: block;
    margin-bottom: 12rpx;
    font-size: 28rpx;
    letter-spacing: 3rpx;
    font-weight: 600;
  }

  &__text {
    display: block;
    margin-top: 6rpx;
    font-size: 22rpx;
    color: $c-ink-light;
    line-height: 1.7;
  }

  &__danger {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 80rpx;
    margin-top: 20rpx;
    border: $border-hairline solid $c-seal;
    border-radius: $radius-pill;
    color: $c-seal;
    font-size: 28rpx;
    letter-spacing: 3rpx;
  }

  &__actions {
    margin-top: 40rpx;
  }

  &__version {
    display: block;
    margin-top: 40rpx;
    font-size: 20rpx;
    color: $c-ink-light;
    text-align: center;
    letter-spacing: 2rpx;
  }
}
</style>
