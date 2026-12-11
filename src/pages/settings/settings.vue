<template>
  <view class="settings">
    <view class="group">
      <view class="row">
        <view class="row__text">
          <text class="row__title">音效</text>
          <text class="row__desc">点击、判题与技能音效</text>
        </view>
        <switch :checked="settings.sound" color="#A8352A" @change="onSoundChange" />
      </view>

      <view class="row">
        <view class="row__text">
          <text class="row__title">震动反馈</text>
          <text class="row__desc">答错与技能释放时震动</text>
        </view>
        <switch :checked="settings.vibrate" color="#A8352A" @change="onVibrateChange" />
      </view>
    </view>

    <view class="group">
      <view class="row row--action" @click="confirmReset">
        <text class="row__title row__title--danger">重置进度</text>
        <text class="row__arrow">›</text>
      </view>
    </view>

    <text class="version">飞花令 v0.1.0</text>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useProgressStore } from '@/stores/progress'
import { setSoundEnabled } from '@/utils/audio'

const progressStore = useProgressStore()
const settings = computed(() => progressStore.progress.settings)

function onSoundChange(event: Event): void {
  const value = (event as unknown as { detail: { value: boolean } }).detail.value
  progressStore.updateSettings({ sound: value })
  setSoundEnabled(value)
}

function onVibrateChange(event: Event): void {
  progressStore.updateSettings({
    vibrate: (event as unknown as { detail: { value: boolean } }).detail.value,
  })
}

function confirmReset(): void {
  uni.showModal({
    title: '重置进度',
    content: '已通关记录、集句与卡牌将全部清空，且不可恢复。',
    confirmText: '重置',
    confirmColor: '#A8352A',
    success: result => {
      if (!result.confirm) return
      progressStore.resetAll()
      uni.showToast({ title: '进度已重置', icon: 'none' })
    },
  })
}
</script>

<style lang="scss" scoped>
.settings {
  min-height: 100vh;
  padding: 40rpx 32rpx;
  box-sizing: border-box;
  background: $c-paper;

  .group {
    margin-bottom: 32rpx;
    border-radius: $radius-card;
    border: $border-hairline;
    background: #fbf7ec;
    overflow: hidden;
  }

  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 32rpx;
    background: #fbf7ec;

    & + & {
      border-top: $border-hairline;
    }

    &--action {
      &:active {
        background: $c-paper-deep;
      }
    }

    &__text {
      display: flex;
      flex-direction: column;
    }

    &__title {
      font-size: 30rpx;
      color: $c-ink;

      &--danger {
        color: $c-seal;
      }
    }

    &__desc {
      margin-top: 8rpx;
      font-size: 22rpx;
      color: $c-ink-light;
    }

    &__arrow {
      font-size: 40rpx;
      color: $c-ink-light;
    }
  }

  .version {
    display: block;
    margin-top: 64rpx;
    text-align: center;
    font-size: 22rpx;
    color: rgba(107, 100, 89, 0.6);
  }
}
</style>
