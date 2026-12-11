<template>
  <view class="album">
    <view class="album__head">
      <text class="album__title">卡册</text>
      <text class="album__count">{{ ownedCount }} / {{ total }}</text>
    </view>
    <text class="album__desc">集齐一卷诗的四句，即可合成卡牌，于关卡中释放技能</text>

    <view class="album__grid">
      <view
        v-for="entry in entries"
        :key="entry.card.id"
        class="card"
        :class="[`card--${entry.card.rarity}`, { 'card--locked': !entry.owned }]"
        @click="openDetail(entry)"
      >
        <view class="card__frame">
          <text class="card__seal">令</text>
          <text class="card__name">{{ entry.owned ? entry.card.name : '未解锁' }}</text>
          <text class="card__poem">{{ entry.owned ? `《${entry.poem.title}》` : '集齐四句可合成' }}</text>
        </view>
        <text class="card__rarity">{{ RARITY_LABEL[entry.card.rarity] }}</text>
      </view>
    </view>

    <view v-if="detail" class="detail" @click="detail = null">
      <view class="detail__panel" @click.stop>
        <text class="detail__name">{{ detail.owned ? detail.card.name : '未解锁卡牌' }}</text>
        <text class="detail__poem">《{{ detail.poem.title }}》· {{ detail.poem.author }}</text>

        <view class="detail__lines">
          <text
            v-for="(line, index) in detail.poem.lines"
            :key="index"
            class="detail__line"
            :class="{ 'detail__line--dim': !detail.collected.includes(index) }"
          >
            {{ detail.collected.includes(index) ? line : '□□□□□' }}
          </text>
        </view>

        <view v-if="detail.owned && detail.skill" class="skill">
          <view class="skill__head">
            <text class="skill__name">{{ detail.skill.name }}</text>
            <text class="skill__type">{{ SKILL_LABEL[detail.skill.type] }}</text>
          </view>
          <text class="skill__desc">{{ detail.skill.desc }}</text>
          <button class="skill__cast" @click.stop="castSkill">施 展</button>
        </view>
        <text v-else class="detail__tip">再闯 {{ detail.poem.lines.length - detail.collected.length }} 关即可收入卡册</text>

        <button class="detail__close" @click="detail = null">收 起</button>

        <view v-if="casting" class="cast">
          <view class="cast__ring" />
          <view class="cast__ring cast__ring--late" />
          <text class="cast__text">令</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { cards } from '@/data/cards'
import { poems } from '@/data/poems'
import { skills } from '@/data/skills'
import { useCollectionStore } from '@/stores/collection'
import { useProgressStore } from '@/stores/progress'
import type { Card, Poem, Rarity, Skill } from '@/types/game'

interface AlbumEntry {
  card: Card
  poem: Poem
  owned: boolean
  collected: number[]
  skill: Skill | null
}

const RARITY_LABEL: Record<Rarity, string> = {
  common: '凡品',
  rare: '珍品',
  epic: '绝品',
  legendary: '传世',
}

const SKILL_LABEL: Record<Skill['type'], string> = {
  reveal: '揭示',
  eliminate: '排除',
  time: '时间',
  skip: '跳过',
}

const collectionStore = useCollectionStore()
const progressStore = useProgressStore()
const detail = ref<AlbumEntry | null>(null)
const casting = ref(false)

let castTimer: ReturnType<typeof setTimeout> | null = null

function castSkill(): void {
  casting.value = true
  if (castTimer) clearTimeout(castTimer)
  castTimer = setTimeout(() => {
    casting.value = false
  }, 1400)
}

const total = computed(() => cards.length)
const ownedCount = computed(() => collectionStore.ownedCount)

const entries = computed<AlbumEntry[]>(() =>
  cards
    .map(card => {
      const poem = poems.find(item => item.id === card.poemId)
      if (!poem) return null
      const collected = progressStore.progress.collectedLines[poem.id] ?? []
      return {
        card,
        poem,
        owned: progressStore.progress.completedPoems.includes(poem.id),
        collected,
        skill: skills.find(skill => skill.id === card.skillId) ?? null,
      }
    })
    .filter((entry): entry is AlbumEntry => entry !== null),
)

function openDetail(entry: AlbumEntry): void {
  casting.value = false
  detail.value = entry
}
</script>

<style lang="scss" scoped>
.album {
  min-height: 100vh;
  padding: 40rpx 32rpx 64rpx;
  box-sizing: border-box;
  background: $c-paper;

  &__head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
  }

  &__title {
    font-family: $font-serif;
    font-size: 44rpx;
    letter-spacing: 8rpx;
    color: $c-ink;
  }

  &__count {
    font-size: 26rpx;
    color: $c-ink-light;
  }

  &__desc {
    display: block;
    margin-top: 12rpx;
    font-size: 22rpx;
    color: $c-ink-light;
  }

  &__grid {
    margin-top: 40rpx;
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
  }
}

.card {
  width: 48%;
  margin-bottom: 24rpx;
  padding: 20rpx;
  box-sizing: border-box;
  border-radius: $radius-card;
  background: #fbf7ec;
  border: 1rpx solid rgba(201, 162, 39, 0.35);
  box-shadow: $shadow-card;

  &__frame {
    height: 260rpx;
    border-radius: 12rpx;
    border: 1rpx solid rgba(201, 162, 39, 0.4);
    background: linear-gradient(160deg, rgba(201, 162, 39, 0.16), rgba(47, 79, 91, 0.08));
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
  }

  &__seal {
    width: 56rpx;
    height: 56rpx;
    border-radius: 8rpx;
    background: $c-seal;
    color: #fff;
    font-family: $font-serif;
    font-size: 32rpx;
    line-height: 56rpx;
    text-align: center;
  }

  &__name {
    margin-top: 20rpx;
    font-family: $font-serif;
    font-size: 32rpx;
    letter-spacing: 4rpx;
    color: $c-ink;
  }

  &__poem {
    margin-top: 8rpx;
    font-size: 22rpx;
    color: $c-ink-light;
  }

  &__rarity {
    display: block;
    margin-top: 16rpx;
    text-align: center;
    font-size: 20rpx;
    letter-spacing: 4rpx;
    color: $c-gold;
  }

  &--epic {
    border-color: rgba(47, 79, 91, 0.45);

    .card__frame {
      background: linear-gradient(160deg, rgba(47, 79, 91, 0.18), rgba(201, 162, 39, 0.1));
    }
  }

  &--legendary {
    border-color: rgba(168, 53, 42, 0.5);

    .card__frame {
      background: linear-gradient(160deg, rgba(168, 53, 42, 0.2), rgba(201, 162, 39, 0.16));
    }
  }

  &--locked {
    opacity: 0.55;

    .card__frame {
      background: rgba(43, 43, 43, 0.05);
      border-style: dashed;
    }

    .card__seal {
      background: rgba(43, 43, 43, 0.25);
    }
  }
}

.detail {
  position: fixed;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  background: rgba(43, 43, 43, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;

  &__panel {
    position: relative;
    overflow: hidden;
    width: 600rpx;
    padding: 48rpx 40rpx;
    border-radius: 24rpx;
    background: $c-paper;
    border: 1rpx solid rgba(201, 162, 39, 0.5);
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  &__name {
    font-family: $font-serif;
    font-size: 40rpx;
    letter-spacing: 6rpx;
    color: $c-ink;
  }

  &__poem {
    margin-top: 10rpx;
    font-size: 22rpx;
    color: $c-ink-light;
  }

  &__lines {
    margin: 32rpx 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 100%;
  }

  &__line {
    font-family: $font-serif;
    font-size: 32rpx;
    line-height: 1.9;
    color: $c-ink;

    &--dim {
      color: rgba(43, 43, 43, 0.22);
      letter-spacing: 2rpx;
    }
  }

  &__tip {
    font-size: 24rpx;
    color: $c-ink-light;
  }

  &__close {
    margin-top: 36rpx;
    width: 260rpx;
    height: 76rpx;
    border-radius: $radius-pill;
    border: 1rpx solid rgba(43, 43, 43, 0.2);
    background: transparent;
    font-family: $font-serif;
    font-size: 26rpx;
    letter-spacing: 6rpx;
    line-height: 76rpx;
    color: $c-ink;

    &::after {
      border: none;
    }
  }
}

.skill {
  width: 100%;
  padding: 24rpx;
  box-sizing: border-box;
  border-radius: $radius-card;
  background: rgba(201, 162, 39, 0.12);
  border: 1rpx solid rgba(201, 162, 39, 0.45);

  &__head {
    display: flex;
    align-items: baseline;
  }

  &__name {
    font-family: $font-serif;
    font-size: 28rpx;
    color: $c-dai;
  }

  &__type {
    margin-left: 12rpx;
    font-size: 20rpx;
    color: $c-ink-light;
  }

  &__desc {
    display: block;
    margin-top: 10rpx;
    font-size: 22rpx;
    line-height: 1.6;
    color: $c-ink-light;
  }

  &__cast {
    margin-top: 20rpx;
    height: 64rpx;
    border-radius: $radius-pill;
    border: 1rpx solid rgba(168, 53, 42, 0.45);
    background: rgba(168, 53, 42, 0.1);
    font-family: $font-serif;
    font-size: 24rpx;
    letter-spacing: 6rpx;
    line-height: 64rpx;
    color: $c-seal;

    &::after {
      border: none;
    }
  }
}

.cast {
  position: absolute;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(251, 247, 236, 0.55);

  &__ring {
    position: absolute;
    width: 180rpx;
    height: 180rpx;
    border-radius: 50%;
    border: 2rpx solid rgba(201, 162, 39, 0.85);
    animation: cast-ripple 1.2s ease-out forwards;

    &--late {
      animation-delay: 0.25s;
      border-color: rgba(168, 53, 42, 0.6);
    }
  }

  &__text {
    font-family: $font-serif;
    font-size: 96rpx;
    color: rgba(168, 53, 42, 0.85);
    animation: cast-seal 1.2s ease-out forwards;
  }
}

@keyframes cast-ripple {
  from {
    transform: scale(0.4);
    opacity: 0.9;
  }
  to {
    transform: scale(2.4);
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
    transform: scale(1.15);
    opacity: 0;
  }
}
</style>
