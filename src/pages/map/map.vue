<template>
  <view class="map">
    <view class="map__intro">
      <text class="map__title">五卷诗册</text>
      <text class="map__desc">每卷四关，通关一句，集齐成卡</text>
    </view>

    <view
      v-for="row in rows"
      :key="row.poem.id"
      class="poem"
      :class="{ 'poem--done': row.completed }"
    >
      <view class="poem__head">
        <view class="poem__meta">
          <text class="poem__title">{{ row.poem.title }}</text>
          <text class="poem__author">〔{{ row.poem.dynasty }}〕{{ row.poem.author }}</text>
        </view>
        <text class="poem__badge">{{ row.completed ? '已集齐' : `${row.count}/4` }}</text>
      </view>

      <view class="poem__levels">
        <view
          v-for="(cleared, index) in row.cleared"
          :key="index"
          class="level"
          :class="{ 'level--cleared': cleared, 'level--locked': row.locked[index] }"
          @click="openLevel(row.poem.id, index + 1)"
        >
          <text class="level__index">{{ levelNames[index] }}</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { poems } from '@/data/poems'
import { DEFAULT_LEVEL_PLAN } from '@/game/levelGenerator'
import { useProgressStore } from '@/stores/progress'

const levelNames = ['壹', '贰', '叁', '肆']
const progressStore = useProgressStore()

const rows = computed(() =>
  poems.map(poem => {
    const cleared = DEFAULT_LEVEL_PLAN.map((_, index) =>
      progressStore.isLevelCleared(`${poem.id}-${index + 1}`),
    )
    return {
      poem,
      cleared,
      locked: cleared.map(
        (_, index) => index > 0 && !progressStore.isLevelCleared(`${poem.id}-${index}`),
      ),
      count: cleared.filter(Boolean).length,
      completed: progressStore.progress.completedPoems.includes(poem.id),
    }
  }),
)

function openLevel(poemId: string, order: number): void {
  if (order > 1 && !progressStore.isLevelCleared(`${poemId}-${order - 1}`)) {
    uni.showToast({ title: '先通过上一关', icon: 'none' })
    return
  }
  uni.navigateTo({ url: `/pages/game/game?poemId=${poemId}&order=${order}` })
}
</script>

<style lang="scss" scoped>
.map {
  min-height: 100vh;
  padding: 40rpx 32rpx 64rpx;
  box-sizing: border-box;
  background: $c-paper;

  &__intro {
    margin-bottom: 40rpx;
    display: flex;
    flex-direction: column;
  }

  &__title {
    font-family: $font-serif;
    font-size: 48rpx;
    letter-spacing: 8rpx;
    color: $c-ink;
  }

  &__desc {
    margin-top: 12rpx;
    font-size: 24rpx;
    color: $c-ink-light;
  }
}

.poem {
  margin-bottom: 28rpx;
  padding: 28rpx 32rpx;
  border-radius: $radius-card;
  border: $border-hairline;
  background: #fbf7ec;
  box-shadow: $shadow-card;

  &--done {
    border-color: rgba(201, 162, 39, 0.55);
  }

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  &__meta {
    display: flex;
    flex-direction: column;
  }

  &__title {
    font-family: $font-serif;
    font-size: 36rpx;
    color: $c-ink;
  }

  &__author {
    margin-top: 6rpx;
    font-size: 22rpx;
    color: $c-ink-light;
  }

  &__badge {
    padding: 4rpx 16rpx;
    border-radius: $radius-pill;
    background: rgba(47, 79, 91, 0.08);
    font-size: 22rpx;
    color: $c-dai;
  }

  &__levels {
    margin-top: 28rpx;
    display: flex;
    justify-content: space-between;
  }
}

.level {
  width: 96rpx;
  height: 96rpx;
  border-radius: 50%;
  border: 2rpx dashed rgba(43, 43, 43, 0.25);
  display: flex;
  align-items: center;
  justify-content: center;
  background: #fff;

  &__index {
    font-family: $font-serif;
    font-size: 32rpx;
    color: $c-ink-light;
  }

  &--cleared {
    border: 2rpx solid $c-seal;
    background: rgba(168, 53, 42, 0.08);

    .level__index {
      color: $c-seal;
    }
  }

  &--locked {
    opacity: 0.4;
    background: rgba(43, 43, 43, 0.04);
  }

  &--locked {
    opacity: 0.45;
    background: $c-paper-deep;
  }
}
</style>
