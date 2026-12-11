<template>
  <view class="skills">
    <scroll-view scroll-x class="skills__scroll">
      <view class="skills__inner">
        <view
          v-for="entry in entries"
          :key="entry.skill.id"
          class="chip"
          :class="{ 'chip--used': isUsed(entry.skill.id) }"
          @click="pick(entry.skill)"
        >
          <text class="chip__name">{{ entry.skill.name }}</text>
          <text class="chip__type">{{ TYPE_LABEL[entry.skill.type] }}</text>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup lang="ts">
import type { Card, Skill } from '@/types/game'

const props = defineProps<{
  entries: { card: Card; skill: Skill }[]
  used: Record<string, number>
}>()

const emit = defineEmits<{ (e: 'use', skill: Skill): void }>()

const TYPE_LABEL: Record<Skill['type'], string> = {
  reveal: '揭示',
  eliminate: '排除',
  time: '时间',
  skip: '跳过',
}

function isUsed(skillId: string): boolean {
  return props.used[skillId] !== undefined
}

function pick(skill: Skill): void {
  emit('use', skill)
}
</script>

<style lang="scss" scoped>
.skills {
  width: 100%;
  padding-bottom: 12rpx;

  &__scroll {
    width: 100%;
    white-space: nowrap;
  }

  &__inner {
    display: flex;
  }
}

.chip {
  flex-shrink: 0;
  margin-right: 16rpx;
  padding: 12rpx 24rpx;
  border-radius: $radius-pill;
  border: 1rpx solid rgba(201, 162, 39, 0.55);
  background: rgba(201, 162, 39, 0.12);
  display: flex;
  align-items: baseline;

  &--used {
    opacity: 0.4;
    border-color: rgba(43, 43, 43, 0.2);
    background: rgba(43, 43, 43, 0.05);
  }

  &__name {
    font-family: $font-serif;
    font-size: 26rpx;
    color: $c-dai;
  }

  &__type {
    margin-left: 10rpx;
    font-size: 20rpx;
    color: $c-ink-light;
  }
}
</style>
