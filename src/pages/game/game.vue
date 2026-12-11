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
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad, onUnload } from '@dcloudio/uni-app'
import LevelHeader from '@/components/LevelHeader.vue'
import { levelComponentMap } from '@/components/game'
import { poems } from '@/data/poems'
import { judgeAnswer } from '@/game/judge'
import { buildLevels } from '@/game/levelGenerator'
import { useGameStore } from '@/stores/game'
import { useProgressStore } from '@/stores/progress'
import { playSfx } from '@/utils/audio'

const gameStore = useGameStore()
const progressStore = useProgressStore()

const poemId = ref('')
const order = ref(1)
const elapsed = ref(0)
const attempt = ref(0)
const wrongIndex = ref<number | undefined>(undefined)

let timer: ReturnType<typeof setInterval> | null = null
let flashTimer: ReturnType<typeof setTimeout> | null = null

const poem = computed(() => poems.find(item => item.id === poemId.value) ?? null)
const levels = computed(() => (poem.value ? buildLevels(poem.value, poems) : []))
const level = computed(() => levels.value[order.value - 1] ?? null)
const total = computed(() => levels.value.length)
const activeComponent = computed(() => (level.value ? levelComponentMap[level.value.type] : null))

// 以对象方式透传，避免动态组件对联合类型做交叉校验
const stageProps = computed(() => ({
  level: level.value,
  attempt: attempt.value,
  wrongIndex: wrongIndex.value,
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
    padding: 24rpx 32rpx 80rpx;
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
