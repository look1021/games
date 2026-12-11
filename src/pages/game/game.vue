<template>
  <view class="game">
    <LevelHeader
      :title="poem?.title ?? '飞花令'"
      :order="order"
      :total="total"
      :wrong-count="gameStore.wrongCount"
      :elapsed="elapsed"
      @back="goBack"
    />

    <view v-if="hintState.text" class="game__hint">
      <text class="game__hint-label">释义</text>
      <text class="game__hint-text">{{ hintState.text }}</text>
    </view>

    <view v-if="level && activeComponent" class="game__stage">
      <component
        :is="activeComponent"
        :key="level.id"
        v-bind="stageProps"
        @submit="onSubmit"
        @wrong="onWrong"
      />
    </view>

    <view v-else class="game__empty">
      <text class="game__empty-text">关卡不存在</text>
    </view>

    <view class="game__dock">
      <view class="game__dock-points">
        <text class="game__dock-value">{{ points }}</text>
        <text class="game__dock-label">花令值</text>
      </view>
      <button class="game__dock-btn" @click="hintOpen = true">提 示</button>
    </view>

    <HintPanel
      :visible="hintOpen"
      :points="points"
      :used="gameStore.hintKinds"
      @close="hintOpen = false"
      @use="requestHint"
    />
  </view>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { onLoad, onUnload } from '@dcloudio/uni-app'
import LevelHeader from '@/components/LevelHeader.vue'
import { levelComponentMap } from '@/components/game'
import HintPanel from '@/components/game/HintPanel.vue'
import { createHintState } from '@/components/game/hintState'
import { poems } from '@/data/poems'
import { useHint } from '@/game/hint'
import { judgeAnswer } from '@/game/judge'
import { buildLevels } from '@/game/levelGenerator'
import { useGameStore } from '@/stores/game'
import { useProgressStore } from '@/stores/progress'
import type { HintLevel } from '@/types/game'
import { playSfx } from '@/utils/audio'

const gameStore = useGameStore()
const progressStore = useProgressStore()

const poemId = ref('')
const order = ref(1)
const elapsed = ref(0)
const attempt = ref(0)
const wrongIndex = ref<number | undefined>(undefined)
const hintOpen = ref(false)
const hintState = reactive(createHintState())

let timer: ReturnType<typeof setInterval> | null = null
let flashTimer: ReturnType<typeof setTimeout> | null = null

const poem = computed(() => poems.find(item => item.id === poemId.value) ?? null)
const levels = computed(() => (poem.value ? buildLevels(poem.value, poems) : []))
const level = computed(() => levels.value[order.value - 1] ?? null)
const total = computed(() => levels.value.length)
const activeComponent = computed(() => (level.value ? levelComponentMap[level.value.type] : null))
const points = computed(() => progressStore.progress.flowerPoints)

// 以对象方式透传，避免动态组件对联合类型做交叉校验
const stageProps = computed(() => ({
  level: level.value,
  attempt: attempt.value,
  wrongIndex: wrongIndex.value,
  hint: hintState,
}))

onLoad(options => {
  poemId.value = options?.poemId ?? ''
  order.value = Number(options?.order ?? 1)

  if (!poem.value || !level.value) {
    uni.showToast({ title: '关卡不存在', icon: 'none' })
    return
  }

  gameStore.startLevel(level.value)
  timer = setInterval(() => {
    elapsed.value += 1
  }, 1000)
})

onUnload(() => {
  if (timer) clearInterval(timer)
  if (flashTimer) clearTimeout(flashTimer)
  gameStore.reset()
})

function onSubmit(answer: unknown): void {
  const current = level.value
  if (!current) return

  const outcome = judgeAnswer(current, answer, {
    wrongCount: gameStore.wrongCount,
    usedHint: gameStore.usedHint,
  })

  if (!outcome.correct) {
    gameStore.registerWrong()
    if (typeof answer === 'number') flashWrong(answer)
    if (current.type === 'fill-blank') attempt.value += 1
    feedbackWrong()
    return
  }

  const result = outcome.result
  const currentPoem = poem.value
  if (!result || !currentPoem) return

  if (timer) clearInterval(timer)

  // 重复通关不再发花令值
  const firstClear = !progressStore.isLevelCleared(result.levelId)
  const earnedFlower = firstClear ? result.earnedFlower : 0

  progressStore.markLevelCleared(result.levelId, currentPoem.id, current.lineIndex, earnedFlower)
  const collected = progressStore.progress.collectedLines[currentPoem.id] ?? []
  if (collected.length >= currentPoem.lines.length) {
    progressStore.completePoem(currentPoem.id)
  }

  playSfx('correct')
  uni.redirectTo({
    url: `/pages/result/result?poemId=${currentPoem.id}&order=${order.value}&stars=${result.stars}&flower=${earnedFlower}`,
  })
}

function requestHint(kind: HintLevel): void {
  const current = level.value
  const currentPoem = poem.value
  if (!current || !currentPoem) return
  if (gameStore.hintKinds.includes(kind)) return

  const outcome = useHint(current, currentPoem, kind, points.value)
  if (!outcome.ok || !outcome.hint) {
    uni.showToast({ title: '花令值不足', icon: 'none' })
    return
  }

  progressStore.spendFlower(outcome.cost)
  gameStore.markHintUsed(kind)
  playSfx('tap')

  const hint = outcome.hint
  if (hint.kind === 'text') {
    hintState.text = hint.text
  } else if (hint.kind === 'options') {
    if (kind === 'eliminate') hintState.disabledOptions.push(...hint.optionIndexes)
    else hintState.revealedOptions.push(...hint.optionIndexes)
  } else {
    hintState.lockedPairs.push(...hint.pairs)
  }

  hintOpen.value = false
}

function onWrong(): void {
  gameStore.registerWrong()
  feedbackWrong()
}

function feedbackWrong(): void {
  playSfx('wrong')
  if (progressStore.progress.settings.vibrate) {
    try {
      uni.vibrateShort({})
    } catch {
      // 部分平台不支持震动
    }
  }
  uni.showToast({ title: '再想想～', icon: 'none', duration: 900 })
}

function flashWrong(index: number): void {
  wrongIndex.value = index
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => {
    wrongIndex.value = undefined
  }, 600)
}

function goBack(): void {
  uni.navigateBack()
}
</script>

<style lang="scss" scoped>
.game {
  min-height: 100vh;
  box-sizing: border-box;
  background: $c-paper;

  &__stage {
    padding: 24rpx 32rpx 220rpx;
  }

  &__hint {
    margin: 0 32rpx 8rpx;
    padding: 24rpx 28rpx;
    border-radius: $radius-card;
    border-left: 4rpx solid $c-gold;
    background: rgba(201, 162, 39, 0.1);
    display: flex;
    flex-direction: column;
  }

  &__hint-label {
    font-size: 22rpx;
    letter-spacing: 2rpx;
    color: $c-dai;
  }

  &__hint-text {
    margin-top: 8rpx;
    font-size: 26rpx;
    line-height: 1.6;
    color: $c-ink;
  }

  &__dock {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    padding: 20rpx 32rpx calc(20rpx + env(safe-area-inset-bottom));
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: rgba(245, 239, 224, 0.94);
    border-top: $border-hairline;
  }

  &__dock-points {
    display: flex;
    align-items: baseline;
  }

  &__dock-value {
    font-family: $font-serif;
    font-size: 40rpx;
    color: $c-seal;
  }

  &__dock-label {
    margin-left: 8rpx;
    font-size: 22rpx;
    color: $c-ink-light;
  }

  &__dock-btn {
    width: 200rpx;
    height: 76rpx;
    margin: 0;
    border-radius: $radius-pill;
    border: none;
    background: $c-dai;
    color: #fff;
    font-size: 28rpx;
    letter-spacing: 4rpx;
    line-height: 76rpx;

    &::after {
      border: none;
    }
  }

  &__empty {
    padding-top: 240rpx;
    text-align: center;
  }

  &__empty-text {
    font-size: 28rpx;
    color: $c-ink-light;
  }
}
</style>
