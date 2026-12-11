<template>
  <view class="game">
    <LevelHeader
      :title="poem?.title ?? '飞花令'"
      :order="order"
      :total="total"
      :wrong-count="gameStore.wrongCount"
      :elapsed="elapsed"
      :limit="timeLimit"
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
      <SkillBar
        v-if="skillEntries.length"
        :entries="skillEntries"
        :used="gameStore.skillUses"
        @use="useSkill"
      />
      <view class="game__dock-row">
        <view class="game__dock-points">
          <text class="game__dock-value">{{ points }}</text>
          <text class="game__dock-label">花令值</text>
        </view>
        <button class="game__dock-btn" @click="hintOpen = true">提 示</button>
      </view>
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
import SkillBar from '@/components/game/SkillBar.vue'
import { createHintState } from '@/components/game/hintState'
import { poems } from '@/data/poems'
import { skills } from '@/data/skills'
import { useHint } from '@/game/hint'
import { judgeAnswer, starsFor } from '@/game/judge'
import { buildLevels } from '@/game/levelGenerator'
import { applySkill } from '@/game/skill'
import { useCollectionStore } from '@/stores/collection'
import { useGameStore } from '@/stores/game'
import { useProgressStore } from '@/stores/progress'
import type { Card, HintLevel, Level, Skill } from '@/types/game'
import { playSfx } from '@/utils/audio'

const BASE_TIME_LIMIT = 120
const FLOWER_BY_STARS: Record<number, number> = { 1: 0, 2: 1, 3: 2 }

const gameStore = useGameStore()
const progressStore = useProgressStore()
const collectionStore = useCollectionStore()

const poemId = ref('')
const order = ref(1)
const elapsed = ref(0)
const attempt = ref(0)
const wrongIndex = ref<number | undefined>(undefined)
const hintOpen = ref(false)
const hintState = reactive(createHintState())
const timeLimit = ref(BASE_TIME_LIMIT)
const pausedUntil = ref(0)

let timer: ReturnType<typeof setInterval> | null = null
let flashTimer: ReturnType<typeof setTimeout> | null = null

const poem = computed(() => poems.find(item => item.id === poemId.value) ?? null)
const levels = computed(() => (poem.value ? buildLevels(poem.value, poems) : []))
const level = computed(() => levels.value[order.value - 1] ?? null)
const total = computed(() => levels.value.length)
const activeComponent = computed(() => (level.value ? levelComponentMap[level.value.type] : null))
const points = computed(() => progressStore.progress.flowerPoints)
const remaining = computed(() => Math.max(0, timeLimit.value - elapsed.value))

const skillEntries = computed(() =>
  collectionStore.ownedCards
    .map(card => ({ card, skill: skills.find(skill => skill.id === card.skillId) }))
    .filter((entry): entry is { card: Card; skill: Skill } => Boolean(entry.skill)),
)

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
    // 时间类技能暂停期间不计时
    if (Date.now() < pausedUntil.value) return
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
  if (!result) return
  finishLevel(result.stars, result.levelId, current.lineIndex)
}

function finishLevel(baseStars: number, levelId: string, lineIndex: number): void {
  const currentPoem = poem.value
  if (!currentPoem) return

  if (timer) clearInterval(timer)

  // 超时封顶一星；重复通关不再发花令值
  const stars = remaining.value <= 0 ? 1 : baseStars
  const firstClear = !progressStore.isLevelCleared(levelId)
  const earned = firstClear ? (FLOWER_BY_STARS[stars] ?? 0) : 0

  progressStore.markLevelCleared(levelId, currentPoem.id, lineIndex, earned)
  const collected = progressStore.progress.collectedLines[currentPoem.id] ?? []
  if (collected.length >= currentPoem.lines.length) {
    progressStore.completePoem(currentPoem.id)
  }

  playSfx('correct')
  uni.redirectTo({
    url: `/pages/result/result?poemId=${currentPoem.id}&order=${order.value}&stars=${stars}&flower=${earned}`,
  })
}

function useSkill(skill: Skill): void {
  const current = level.value
  if (!current) return
  if (gameStore.skillUsedCount(skill.id) >= skill.cooldownPerLevel) return

  gameStore.useSkill(skill.id)
  playSfx('skill')

  const result = applySkill(skill, buildSkillContext(current))

  if (result.kind === 'time') {
    if (result.mode === 'pause') pausedUntil.value = Date.now() + result.seconds * 1000
    else timeLimit.value += result.seconds
    uni.showToast({ title: `${skill.name} 生效`, icon: 'none' })
    return
  }

  if (result.kind === 'skip') {
    finishLevel(starsFor(gameStore.wrongCount, gameStore.usedHint), current.id, current.lineIndex)
    return
  }

  if (current.type === 'match-pair' || current.type === 'image-link') {
    const pairs = current.payload.pairs
    hintState.lockedPairs.push(...(result.kind === 'reveal' ? pairs : pairs.slice(0, 1)))
    return
  }

  if (result.kind === 'eliminate') hintState.disabledOptions.push(...result.optionIndexes)
  else hintState.revealedOptions.push(...result.optionIndexes)
}

function buildSkillContext(current: Level): { correctIndexes: number[]; wrongIndexes: number[] } {
  if (current.type === 'pick-line') {
    const { options, answerIndex } = current.payload
    return {
      correctIndexes: [answerIndex],
      wrongIndexes: options.map((_, index) => index).filter(index => index !== answerIndex),
    }
  }

  if (current.type === 'fill-blank') {
    const { optionPool, blankAnswers } = current.payload
    const used = new Set<number>()
    const correctIndexes = blankAnswers
      .map(char => {
        const index = optionPool.findIndex((item, i) => item === char && !used.has(i))
        if (index >= 0) used.add(index)
        return index
      })
      .filter(index => index >= 0)
    const wrongIndexes = optionPool.map((_, index) => index).filter(index => !used.has(index))
    return { correctIndexes, wrongIndexes }
  }

  return { correctIndexes: [], wrongIndexes: [] }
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
    flex-direction: column;
    background: rgba(245, 239, 224, 0.94);
    border-top: $border-hairline;
  }

  &__dock-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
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
