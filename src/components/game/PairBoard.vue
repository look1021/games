<template>
  <view class="pair">
    <text class="pair__tip">{{ tip }}</text>

    <view class="pair__board">
      <view class="pair__col">
        <view
          v-for="item in leftItems"
          :key="item"
          class="chip"
          :class="{
            'chip--active': activeLeft === item,
            'chip--matched': matched[item],
          }"
          @click="selectLeft(item)"
        >
          <text class="chip__text">{{ item }}</text>
        </view>
      </view>

      <view class="pair__col">
        <view
          v-for="item in rightItems"
          :key="item"
          class="chip chip--right"
          :class="{ 'chip--matched': isRightMatched(item) }"
          @click="selectRight(item)"
        >
          <text class="chip__text">{{ item }}</text>
        </view>
      </view>
    </view>

    <text class="pair__progress">已配对 {{ matchedCount }} / {{ level.payload.pairs.length }}</text>
  </view>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { ImageLinkLevel, MatchPairLevel } from '@/types/game'
import { hashString, shuffle } from '@/utils/shuffle'
import type { LevelHintState } from './hintState'

const props = defineProps<{
  level: MatchPairLevel | ImageLinkLevel
  hint?: LevelHintState
}>()

const emit = defineEmits<{
  (e: 'submit', answer: string[][]): void
  (e: 'wrong'): void
}>()

const matched = ref<Record<string, string>>({})
const activeLeft = ref<string | null>(null)
const submitted = ref(false)

// 提示或技能锁定的配对直接落入已配对区
watch(
  () => props.hint?.lockedPairs ?? [],
  pairs => {
    if (!pairs.length) return
    const next = { ...matched.value }
    pairs.forEach(pair => {
      if (!next[pair.left]) next[pair.left] = pair.right
    })
    matched.value = next
    maybeSubmit()
  },
  { deep: true },
)

const leftItems = computed(() => props.level.payload.pairs.map(pair => pair.left))
const rightItems = computed(() =>
  shuffle(
    props.level.payload.pairs.map(pair => pair.right),
    hashString(props.level.id),
  ),
)

const matchedCount = computed(() => Object.keys(matched.value).length)

const tip = computed(() =>
  props.level.type === 'image-link' ? '意象连线 · 把意象与对应诗句连起来' : '上下句配对 · 先选上句，再选下句',
)

function isRightMatched(right: string): boolean {
  return Object.values(matched.value).includes(right)
}

function selectLeft(left: string): void {
  if (matched.value[left]) return
  activeLeft.value = activeLeft.value === left ? null : left
}

function selectRight(right: string): void {
  const left = activeLeft.value
  if (!left || isRightMatched(right)) return

  const pair = props.level.payload.pairs.find(item => item.left === left)
  if (!pair || pair.right !== right) {
    activeLeft.value = null
    emit('wrong')
    return
  }

  matched.value = { ...matched.value, [left]: right }
  activeLeft.value = null
  maybeSubmit()
}

function maybeSubmit(): void {
  if (submitted.value) return
  if (Object.keys(matched.value).length !== props.level.payload.pairs.length) return
  submitted.value = true
  emit(
    'submit',
    props.level.payload.pairs.map(item => [item.left, matched.value[item.left]]),
  )
}
</script>

<style lang="scss" scoped>
.pair {
  &__tip {
    display: block;
    margin-bottom: 32rpx;
    text-align: center;
    font-size: 26rpx;
    color: $c-ink-light;
  }

  &__board {
    display: flex;
    justify-content: space-between;
  }

  &__col {
    width: 47%;
    display: flex;
    flex-direction: column;
  }

  &__progress {
    display: block;
    margin-top: 40rpx;
    text-align: center;
    font-size: 24rpx;
    color: $c-ink-light;
  }
}

.chip {
  margin-bottom: 20rpx;
  padding: 24rpx 20rpx;
  border-radius: $radius-card;
  border: $border-hairline;
  background: #fbf7ec;
  box-shadow: 0 4rpx 12rpx rgba(43, 43, 43, 0.05);

  &--right {
    background: #fff;
  }

  &--active {
    border-color: $c-seal;
    background: rgba(168, 53, 42, 0.08);
  }

  &--matched {
    border-color: rgba(201, 162, 39, 0.7);
    background: rgba(201, 162, 39, 0.12);
    opacity: 0.75;
  }

  &__text {
    font-family: $font-serif;
    font-size: 26rpx;
    line-height: 1.5;
    color: $c-ink;
  }
}
</style>
