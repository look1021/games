<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { AnswerPayload, LevelOption } from '@/types/game'

const props = defineProps<{
  left: LevelOption[]
  right: Array<LevelOption & { matchId: string }>
  wrongPairs: string[]
  lockedPairs: string[]
  attempt: number
}>()

const emit = defineEmits<{
  (e: 'answer', payload: AnswerPayload): void
}>()

const selectedLeft = ref('')
const userMatches = ref<Record<string, string>>({})

const autoMatches = computed(() => {
  const map: Record<string, string> = {}
  props.lockedPairs.forEach((leftId) => {
    const right = props.right.find((item) => item.matchId === leftId)
    if (right) map[leftId] = right.id
  })
  return map
})

const effectiveMatches = computed<Record<string, string>>(() => ({
  ...autoMatches.value,
  ...userMatches.value,
}))

const usedRightIds = computed(() => Object.values(effectiveMatches.value))

watch(
  () => props.attempt,
  () => {
    selectedLeft.value = ''
    userMatches.value = {}
  }
)

watch(
  () => props.left,
  () => {
    selectedLeft.value = ''
    userMatches.value = {}
  }
)

function pickLeft(id: string) {
  if (autoMatches.value[id]) return
  if (userMatches.value[id]) return
  selectedLeft.value = id
}

function pickRight(id: string) {
  const leftId = selectedLeft.value
  if (!leftId) return
  if (usedRightIds.value.includes(id)) return
  userMatches.value = { ...userMatches.value, [leftId]: id }
  selectedLeft.value = ''
  if (Object.keys(effectiveMatches.value).length === props.left.length) {
    emit('answer', { matches: effectiveMatches.value })
  }
}
</script>

<template>
  <view class="pair">
    <view class="pair__col">
      <view
        v-for="item in left"
        :key="item.id"
        class="pair__cell"
        :class="{
          'pair__cell--active': selectedLeft === item.id,
          'pair__cell--matched': !!effectiveMatches[item.id],
          'pair__cell--locked': !!autoMatches[item.id],
          'pair__cell--wrong': wrongPairs.includes(item.id),
        }"
        @tap="pickLeft(item.id)"
      >
        <text class="pair__text">{{ item.text }}</text>
      </view>
    </view>
    <view class="pair__col">
      <view
        v-for="item in right"
        :key="item.id"
        class="pair__cell"
        :class="{ 'pair__cell--matched': usedRightIds.includes(item.id) }"
        @tap="pickRight(item.id)"
      >
        <text class="pair__text">{{ item.text }}</text>
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.pair {
  display: flex;
  gap: 24rpx;

  &__col {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 20rpx;
  }

  &__cell {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 96rpx;
    padding: 16rpx 20rpx;
    background-color: $c-paper;
    border: $border-hairline solid rgba(43, 43, 43, 0.2);
    border-radius: $radius-card;
    box-shadow: $shadow-card;
    transition: all 0.2s ease;

    &--active {
      border-color: $c-seal;
      border-width: 2rpx;
      background-color: rgba(176, 58, 46, 0.06);
    }

    &--matched {
      border-color: $c-dai;
      background-color: rgba(60, 74, 82, 0.08);
    }

    &--locked {
      border-style: dashed;
      border-color: $c-gold;
      background-color: rgba(184, 137, 59, 0.1);
    }

    &--wrong {
      border-color: $c-seal;
      background-color: rgba(176, 58, 46, 0.12);
      animation: shake 0.3s ease;
    }
  }

  &__text {
    font-size: 30rpx;
    letter-spacing: 3rpx;
    text-align: center;
  }
}

@keyframes shake {
  0%,
  100% {
    transform: translateX(0);
  }
  25% {
    transform: translateX(-8rpx);
  }
  75% {
    transform: translateX(8rpx);
  }
}
</style>
