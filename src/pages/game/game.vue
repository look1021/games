<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import type { AnswerPayload, HintKind, HintState, SkillResult } from '@/types/game'
import { findPoem } from '@/data/poems'
import { SKILLS, findSkill } from '@/data/skills'
import { cardOfPoem } from '@/data/cards'
import { useGameStore } from '@/stores/game'
import { useProgressStore } from '@/stores/progress'
import { judgeAnswer } from '@/game/judge'
import { useHint } from '@/game/hint'
import { applySkill } from '@/game/skill'
import { eliminateOptions, revealOptions } from '@/game/registry'
import { mergeHintState } from '@/components/game/hintState'
import { playSfx } from '@/utils/audio'
import LevelHeader from '@/components/LevelHeader.vue'
import LevelStage from '@/components/game/LevelStage.vue'
import HintPanel from '@/components/game/HintPanel.vue'
import SkillBar from '@/components/game/SkillBar.vue'

const LEVEL_LIMIT = 120

const gameStore = useGameStore()
const progressStore = useProgressStore()

const elapsed = ref(0)
const limit = ref(LEVEL_LIMIT)
const paused = ref(false)
const finished = ref(false)
const attempt = ref(0)
const wrongIds = ref<string[]>([])
const feedback = ref('')
const skillHint = ref<HintState | null>(null)

let timer: ReturnType<typeof setInterval> | null = null

const level = computed(() => gameStore.currentLevel)
const poem = computed(() => findPoem(gameStore.poemId))
const skills = computed(() => SKILLS.filter((skill) => progressStore.ownedCards.includes(skill.cardId)))
const stageHint = computed(() => mergeHintState(gameStore.hintState, skillHint.value))

function stopTimer() {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
}

function startTimer() {
  stopTimer()
  timer = setInterval(() => {
    if (paused.value || finished.value) return
    elapsed.value += 1
    if (elapsed.value >= limit.value) {
      feedback.value = '时间到，本关按 1 星结算'
      finish(1)
    }
  }, 1000)
}

function finish(stars: number) {
  const current = level.value
  if (!current || finished.value) return
  finished.value = true
  stopTimer()
  const card = cardOfPoem(current.poemId)
  const outcome = progressStore.recordClear(current.id, stars, card?.id)
  const isLast = gameStore.currentIndex >= gameStore.total - 1
  const query = [
    `poemId=${current.poemId}`,
    `index=${gameStore.currentIndex}`,
    `stars=${stars}`,
    `wrong=${gameStore.wrongCount}`,
    `hint=${gameStore.usedHint ? 1 : 0}`,
    `first=${outcome.firstClear ? 1 : 0}`,
    `earned=${outcome.earned}`,
    `cardId=${card?.id ?? ''}`,
    `isLast=${isLast ? 1 : 0}`,
  ].join('&')
  uni.redirectTo({ url: `/pages/result/result?${query}` })
}

function onAnswer(payload: AnswerPayload) {
  const current = level.value
  if (!current || finished.value) return
  attempt.value += 1
  const judgement = judgeAnswer(current, payload, {
    wrongCount: gameStore.wrongCount,
    usedHint: gameStore.usedHint,
  })

  if (judgement.correct) {
    playSfx('correct')
    finish(judgement.stars)
    return
  }

  playSfx('wrong')
  gameStore.registerWrong()
  wrongIds.value =
    current.type === 'match-pair' ? (judgement.missingPairs ?? []) : (payload.selectedIds ?? [])
  feedback.value = '这一处不对，再想想'
  setTimeout(() => {
    wrongIds.value = []
  }, 700)
}

function handleHint(kind: HintKind) {
  const current = level.value
  const currentPoem = poem.value
  if (!current || !currentPoem || finished.value) return
  const outcome = useHint(current, currentPoem, kind, progressStore.flowerPoints)
  if (!outcome.ok) {
    uni.showToast({ title: outcome.reason ?? '花令值不足', icon: 'none' })
    return
  }
  progressStore.spendPoints(outcome.cost)
  gameStore.markHintUsed(kind, mergeHintState(gameStore.hintState, outcome.hint ?? null))
  feedback.value = outcome.hint?.text ?? ''
}

function skillHintFrom(result: SkillResult): HintState {
  const base: HintState = {
    text: result.text,
    disabledOptions: [],
    revealedOptions: [],
    lockedPairs: [],
  }
  if (level.value?.type === 'match-pair') {
    base.lockedPairs = [...(result.revealedOptions ?? []), ...(result.eliminatedOptions ?? [])]
  } else {
    base.revealedOptions = result.revealedOptions ?? []
    base.disabledOptions = result.eliminatedOptions ?? []
  }
  return base
}

function handleSkill(skillId: string) {
  const current = level.value
  const skill = findSkill(skillId)
  if (!current || !skill || finished.value) return
  if (gameStore.skillUsedCount(skillId) >= skill.cooldownPerLevel) return

  gameStore.useSkill(skillId)
  const result = applySkill(skill, {
    correctIds: revealOptions(current),
    wrongIds: eliminateOptions(current),
  })
  playSfx('cast')
  feedback.value = result.text

  if (result.kind === 'time') {
    if (result.mode === 'pause') {
      paused.value = true
      setTimeout(() => {
        paused.value = false
      }, (result.seconds ?? 0) * 1000)
    } else {
      limit.value += result.seconds ?? 0
    }
    return
  }

  if (result.kind === 'skip') {
    finish(1)
    return
  }

  skillHint.value = mergeHintState(skillHint.value, skillHintFrom(result))
}

onLoad((query) => {
  const params = (query ?? {}) as Record<string, string | undefined>
  const poemId = params.poemId ?? ''
  if (!findPoem(poemId)) {
    uni.showToast({ title: '诗卷未找到', icon: 'none' })
    setTimeout(() => uni.navigateBack(), 800)
    return
  }
  gameStore.startPoem(poemId)
  const index = Number(params.index ?? 0)
  if (Number.isFinite(index) && index > 0) gameStore.goLevel(index)
  startTimer()
})

onUnmounted(stopTimer)
</script>

<template>
  <view v-if="level" class="game">
    <LevelHeader
      :title="level.title"
      :order="level.order"
      :total="level.total"
      :wrong-count="gameStore.wrongCount"
      :elapsed="elapsed"
      :limit="limit"
    />

    <view class="game__body">
      <text class="game__poem">《{{ level.poemTitle }}》 · {{ level.poemAuthor }}</text>

      <LevelStage
        :level="level"
        :attempt="attempt"
        :wrong-ids="wrongIds"
        :hint="stageHint"
        @answer="onAnswer"
      />

      <view v-if="feedback" class="game__feedback">
        <text class="game__feedback-text">{{ feedback }}</text>
      </view>

      <HintPanel
        :points="progressStore.flowerPoints"
        :used-kinds="gameStore.hintKinds"
        @hint="handleHint"
      />

      <SkillBar v-if="skills.length" :skills="skills" :used="gameStore.skillUses" @use="handleSkill" />

      <view v-if="paused" class="game__paused">
        <text class="game__paused-text">计时暂停中</text>
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.game {
  min-height: 100vh;
  background-color: $c-paper;

  &__body {
    padding: 32rpx;
  }

  &__poem {
    display: block;
    font-size: 24rpx;
    color: $c-ink-light;
    letter-spacing: 2rpx;
  }

  &__feedback {
    margin-top: 24rpx;
    padding: 20rpx 24rpx;
    background-color: rgba(184, 137, 59, 0.12);
    border-left: 6rpx solid $c-gold;
    border-radius: 8rpx;
  }

  &__feedback-text {
    font-size: 26rpx;
    color: $c-ink;
    letter-spacing: 2rpx;
  }

  &__paused {
    margin-top: 20rpx;
    text-align: center;
  }

  &__paused-text {
    font-size: 24rpx;
    color: $c-gold;
    letter-spacing: 4rpx;
  }
}
</style>
