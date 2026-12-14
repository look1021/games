<script setup lang="ts">
import type { Skill } from '@/types/game'
import { findCard } from '@/data/cards'

const props = defineProps<{
  skills: Skill[]
  used: Record<string, number>
}>()

const emit = defineEmits<{
  (e: 'use', skillId: string): void
}>()

function cardName(skill: Skill): string {
  return findCard(skill.cardId)?.name ?? '卡牌'
}

function disabled(skill: Skill): boolean {
  return (props.used[skill.id] ?? 0) >= skill.cooldownPerLevel
}

function cast(skill: Skill) {
  if (disabled(skill)) return
  emit('use', skill.id)
}
</script>

<template>
  <view class="skills">
    <text class="skills__title">卡牌技能 · 每关各限一次</text>
    <scroll-view class="skills__scroll" scroll-x :show-scrollbar="false">
      <view class="skills__list">
        <view
          v-for="skill in skills"
          :key="skill.id"
          class="skills__item"
          :class="{ 'skills__item--disabled': disabled(skill) }"
          @tap="cast(skill)"
        >
          <text class="skills__card">{{ cardName(skill) }}</text>
          <text class="skills__name">{{ skill.name }}</text>
          <text class="skills__desc">{{ skill.desc }}</text>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<style lang="scss" scoped>
.skills {
  margin-top: 28rpx;

  &__title {
    display: block;
    margin-bottom: 16rpx;
    font-size: 22rpx;
    color: $c-ink-light;
    letter-spacing: 2rpx;
  }

  &__scroll {
    width: 100%;
    white-space: nowrap;
  }

  &__list {
    display: inline-flex;
    gap: 20rpx;
  }

  &__item {
    display: inline-flex;
    flex-direction: column;
    width: 220rpx;
    padding: 18rpx 20rpx;
    border: $border-hairline solid rgba(184, 137, 59, 0.5);
    border-radius: $radius-card;
    background-color: rgba(184, 137, 59, 0.08);

    &--disabled {
      opacity: 0.32;
    }
  }

  &__card {
    font-size: 20rpx;
    color: $c-gold;
    letter-spacing: 2rpx;
  }

  &__name {
    margin-top: 4rpx;
    font-size: 28rpx;
    letter-spacing: 2rpx;
  }

  &__desc {
    margin-top: 4rpx;
    font-size: 20rpx;
    color: $c-ink-light;
    white-space: normal;
  }
}
</style>
