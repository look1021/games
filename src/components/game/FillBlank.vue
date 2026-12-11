<template>
  <view class="fill">
    <text class="fill__tip">补全诗句 · 依次填入缺字</text>

    <view class="fill__line">
      <template v-for="(token, index) in tokens" :key="index">
        <text v-if="token.kind === 'char'" class="fill__char">{{ token.char }}</text>
        <text
          v-else
          class="fill__blank"
          :class="{ 'fill__blank--filled': picked[token.index] }"
          @click="removeLast"
        >
          {{ picked[token.index] || '　' }}
        </text>
      </template>
    </view>

    <view class="fill__pool">
      <view
        v-for="(char, index) in level.payload.optionPool"
        :key="`${char}-${index}`"
        class="tile"
        :class="{ 'tile--disabled': hint?.disabledOptions.includes(index) }"
        @click="pushChar(char, index)"
      >
        <text class="tile__text">{{ char }}</text>
      </view>
    </view>

    <button class="fill__submit" :disabled="!complete" @click="submit">确认</button>
  </view>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { FillBlankLevel } from '@/types/game'
import type { LevelHintState } from './hintState'

const props = defineProps<{
  level: FillBlankLevel
  attempt: number
  hint?: LevelHintState
}>()

const emit = defineEmits<{ (e: 'submit', answer: string[]): void }>()

const picked = ref<string[]>([])

watch(
  () => props.attempt,
  () => {
    picked.value = []
  },
)

const tokens = computed(() => {
  let blankIndex = 0
  return Array.from(props.level.payload.blankLine).map(char => {
    if (char === '□') {
      return { kind: 'blank' as const, index: blankIndex++ }
    }
    return { kind: 'char' as const, char }
  })
})

const complete = computed(() => picked.value.length === props.level.payload.blankAnswers.length)

function pushChar(char: string, index: number): void {
  if (complete.value) return
  if (props.hint?.disabledOptions.includes(index)) return
  picked.value.push(char)
}

function removeLast(): void {
  picked.value.pop()
}

function submit(): void {
  if (!complete.value) return
  emit('submit', [...picked.value])
}
</script>

<style lang="scss" scoped>
.fill {
  &__tip {
    display: block;
    margin-bottom: 24rpx;
    text-align: center;
    font-size: 26rpx;
    color: $c-ink-light;
  }

  &__line {
    padding: 48rpx 24rpx;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    border-radius: $radius-card;
    border: $border-hairline;
    background: #fbf7ec;
    box-shadow: $shadow-card;
  }

  &__char {
    font-family: $font-serif;
    font-size: 44rpx;
    line-height: 1.8;
    color: $c-ink;
  }

  &__blank {
    width: 56rpx;
    margin: 0 6rpx;
    text-align: center;
    font-family: $font-serif;
    font-size: 44rpx;
    line-height: 1.8;
    color: $c-seal;
    border-bottom: 2rpx solid rgba(43, 43, 43, 0.35);

    &--filled {
      border-bottom-color: $c-seal;
    }
  }

  &__pool {
    margin-top: 40rpx;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
  }

  &__submit {
    margin-top: 48rpx;
    height: 88rpx;
    border-radius: $radius-pill;
    border: none;
    background: $c-seal;
    color: #fff;
    font-family: $font-serif;
    font-size: 30rpx;
    letter-spacing: 8rpx;
    line-height: 88rpx;

    &::after {
      border: none;
    }

    &[disabled] {
      background: rgba(168, 53, 42, 0.35);
      color: rgba(255, 255, 255, 0.8);
    }
  }
}

.tile {
  width: 96rpx;
  height: 96rpx;
  margin: 10rpx;
  border-radius: 12rpx;
  border: $border-hairline;
  background: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4rpx 10rpx rgba(43, 43, 43, 0.06);

  &:active {
    background: $c-paper-deep;
  }

  &--disabled {
    opacity: 0.3;
    text-decoration: line-through;
  }

  &__text {
    font-family: $font-serif;
    font-size: 40rpx;
    color: $c-ink;
  }
}
</style>
