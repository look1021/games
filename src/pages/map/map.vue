<script setup lang="ts">
import { computed } from 'vue'
import { POEMS } from '@/data/poems'
import { planFor } from '@/game/levelGenerator'
import { cardOfPoem } from '@/data/cards'
import { useProgressStore } from '@/stores/progress'

const progressStore = useProgressStore()

interface LevelNode {
  levelId: string
  index: number
  stars: number
  locked: boolean
}

const flatIds = POEMS.flatMap((poem) => planFor(poem).map((_, index) => `${poem.id}-${index + 1}`))

const entries = computed(() => {
  let cursor = 0
  return POEMS.map((poem) => {
    const nodes: LevelNode[] = planFor(poem).map((_, index) => {
      const levelId = `${poem.id}-${index + 1}`
      const globalIndex = cursor
      cursor += 1
      const stars = progressStore.stars[levelId] ?? 0
      const previousId = globalIndex > 0 ? flatIds[globalIndex - 1] : ''
      const locked = globalIndex > 0 && !(progressStore.stars[previousId] > 0)
      return { levelId, index, stars, locked }
    })
    const card = cardOfPoem(poem.id)
    return {
      poem,
      nodes,
      cardName: card?.name ?? '',
      cardOwned: card ? progressStore.ownedCards.includes(card.id) : false,
    }
  })
})

function starText(stars: number): string {
  return `${'★'.repeat(stars)}${'☆'.repeat(Math.max(0, 3 - stars))}`
}

function openLevel(poemId: string, node: LevelNode) {
  if (node.locked) {
    uni.showToast({ title: '先完成上一关', icon: 'none' })
    return
  }
  uni.navigateTo({ url: `/pages/game/game?poemId=${poemId}&index=${node.index}` })
}
</script>

<template>
  <view class="map">
    <text class="map__lead">一卷五诗，四关一卡。顺序解锁，重复通关可刷新星级。</text>

    <view v-for="entry in entries" :key="entry.poem.id" class="map__poem ff-card">
      <view class="map__head">
        <view class="map__title-wrap">
          <text class="map__title">《{{ entry.poem.title }}》</text>
          <text class="map__author">{{ entry.poem.dynasty }} · {{ entry.poem.author }}</text>
        </view>
        <view class="map__keyword">
          <text class="map__keyword-text">{{ entry.poem.keyword }}</text>
        </view>
      </view>

      <view class="map__nodes">
        <view
          v-for="node in entry.nodes"
          :key="node.levelId"
          class="map__node"
          :class="{ 'map__node--locked': node.locked, 'map__node--cleared': node.stars > 0 }"
          @tap="openLevel(entry.poem.id, node)"
        >
          <text class="map__node-index">{{ node.index + 1 }}</text>
          <text class="map__node-stars">{{ starText(node.stars) }}</text>
        </view>
      </view>

      <view class="map__foot">
        <text class="map__card" :class="{ 'map__card--owned': entry.cardOwned }">
          {{ entry.cardOwned ? `已成卡 · ${entry.cardName}` : `卡牌 · ${entry.cardName}` }}
        </text>
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.map {
  padding: 32rpx 32rpx 64rpx;

  &__lead {
    display: block;
    margin-bottom: 28rpx;
    font-size: 24rpx;
    color: $c-ink-light;
    letter-spacing: 2rpx;
  }

  &__poem {
    margin-bottom: 28rpx;
    padding: 28rpx;
  }

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  &__title-wrap {
    display: flex;
    flex-direction: column;
  }

  &__title {
    font-size: 36rpx;
    letter-spacing: 3rpx;
    font-weight: 600;
  }

  &__author {
    margin-top: 6rpx;
    font-size: 22rpx;
    color: $c-ink-light;
  }

  &__keyword {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 72rpx;
    height: 72rpx;
    border: 2rpx solid $c-seal;
    border-radius: 12rpx;
    transform: rotate(-4deg);
  }

  &__keyword-text {
    font-size: 40rpx;
    color: $c-seal;
  }

  &__nodes {
    display: flex;
    gap: 16rpx;
    margin-top: 28rpx;
  }

  &__node {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 20rpx 0;
    border: $border-hairline solid rgba(43, 43, 43, 0.2);
    border-radius: $radius-card;
    background-color: $c-paper-deep;

    &--locked {
      opacity: 0.36;
    }

    &--cleared {
      border-color: $c-gold;
      background-color: rgba(184, 137, 59, 0.12);
    }
  }

  &__node-index {
    font-size: 30rpx;
    font-weight: 600;
  }

  &__node-stars {
    margin-top: 6rpx;
    font-size: 22rpx;
    color: $c-gold;
  }

  &__foot {
    margin-top: 20rpx;
  }

  &__card {
    font-size: 22rpx;
    color: $c-ink-light;
    letter-spacing: 2rpx;

    &--owned {
      color: $c-seal;
    }
  }
}
</style>
