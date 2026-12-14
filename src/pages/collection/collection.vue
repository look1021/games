<script setup lang="ts">
import { onUnmounted, ref } from 'vue'
import { useCollectionStore, type OwnedCard } from '@/stores/collection'
import { findSkill } from '@/data/skills'
import { RARITY_LABEL } from '@/data/cards'
import { playSfx } from '@/utils/audio'

const collection = useCollectionStore()
const casting = ref('')
const castName = ref('')
let castTimer: ReturnType<typeof setTimeout> | null = null

function cast(card: OwnedCard) {
  if (!card.owned) {
    uni.showToast({ title: '通关对应诗卷即可获得', icon: 'none' })
    return
  }
  const skill = findSkill(card.skillId)
  if (!skill) return
  casting.value = card.id
  castName.value = skill.name
  playSfx('cast')
  if (castTimer) clearTimeout(castTimer)
  castTimer = setTimeout(() => {
    casting.value = ''
  }, 1400)
}

function skillName(card: OwnedCard): string {
  return findSkill(card.skillId)?.name ?? '未名'
}

function skillDesc(card: OwnedCard): string {
  return findSkill(card.skillId)?.desc ?? ''
}

onUnmounted(() => {
  if (castTimer) clearTimeout(castTimer)
})
</script>

<template>
  <view class="album">
    <view class="album__head">
      <text class="album__title">卡册</text>
      <text class="album__count">{{ collection.ownedCount }} / {{ collection.totalCount }}</text>
    </view>
    <text class="album__tip">集齐一首诗的四句，即可合成一张卡牌；点击卡牌可施展技能特效。</text>

    <view class="album__grid">
      <view
        v-for="card in collection.cards"
        :key="card.id"
        class="album__card ff-card"
        :class="{ 'album__card--locked': !card.owned, 'album__card--casting': casting === card.id }"
        @tap="cast(card)"
      >
        <text class="album__rarity">{{ RARITY_LABEL[card.rarity] }}</text>
        <text class="album__name">{{ card.name }}</text>
        <text class="album__poetry">{{ card.owned ? card.poetry : '未 得' }}</text>
        <text class="album__skill">技 · {{ skillName(card) }}</text>
        <text class="album__desc">{{ skillDesc(card) }}</text>
      </view>
    </view>

    <view v-if="casting" class="cast">
      <view class="cast__ring" />
      <view class="cast__ring cast__ring--delay" />
      <text class="cast__text">{{ castName }}</text>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.album {
  min-height: 100vh;
  padding: 32rpx;

  &__head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
  }

  &__title {
    font-size: 44rpx;
    letter-spacing: 8rpx;
    font-weight: 600;
  }

  &__count {
    font-size: 26rpx;
    color: $c-ink-light;
  }

  &__tip {
    display: block;
    margin: 16rpx 0 28rpx;
    font-size: 22rpx;
    color: $c-ink-light;
  }

  &__grid {
    display: flex;
    flex-wrap: wrap;
    gap: 24rpx;
  }

  &__card {
    display: flex;
    flex-direction: column;
    width: calc(50% - 12rpx);
    padding: 24rpx;
    border-color: rgba(184, 137, 59, 0.4);

    &--locked {
      opacity: 0.42;
      filter: grayscale(0.6);
    }

    &--casting {
      animation: card-pulse 1.2s ease;
    }
  }

  &__rarity {
    align-self: flex-start;
    padding: 2rpx 14rpx;
    border: $border-hairline solid $c-seal;
    border-radius: 6rpx;
    color: $c-seal;
    font-size: 20rpx;
  }

  &__name {
    margin-top: 14rpx;
    font-size: 34rpx;
    letter-spacing: 3rpx;
    font-weight: 600;
  }

  &__poetry {
    margin-top: 8rpx;
    font-size: 22rpx;
    color: $c-ink-light;
    line-height: 1.5;
  }

  &__skill {
    margin-top: 16rpx;
    font-size: 22rpx;
    color: $c-gold;
  }

  &__desc {
    margin-top: 4rpx;
    font-size: 20rpx;
    color: $c-ink-light;
  }
}

.cast {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;

  &__ring {
    position: absolute;
    width: 320rpx;
    height: 320rpx;
    border: 4rpx solid rgba(176, 58, 46, 0.7);
    border-radius: 50%;
    animation: cast-ripple 1.2s ease-out forwards;

    &--delay {
      animation-delay: 0.25s;
      border-color: rgba(184, 137, 59, 0.7);
    }
  }

  &__text {
    font-size: 64rpx;
    color: $c-seal;
    letter-spacing: 10rpx;
    animation: cast-seal 1.4s ease forwards;
  }
}

@keyframes cast-ripple {
  0% {
    transform: scale(0.2);
    opacity: 0.9;
  }
  100% {
    transform: scale(1.8);
    opacity: 0;
  }
}

@keyframes cast-seal {
  0% {
    transform: scale(0.6);
    opacity: 0;
  }
  30% {
    transform: scale(1);
    opacity: 1;
  }
  100% {
    transform: scale(1.1);
    opacity: 0;
  }
}

@keyframes card-pulse {
  0%,
  100% {
    box-shadow: $shadow-card;
  }
  50% {
    box-shadow: 0 0 32rpx rgba(184, 137, 59, 0.6);
  }
}
</style>
