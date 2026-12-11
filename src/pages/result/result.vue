<template>
  <view class="result">
    <view class="result__panel">
      <text class="result__label">{{ completed ? '诗卷已成' : '本关通过' }}</text>

      <view class="result__stars">
        <text
          v-for="index in 3"
          :key="index"
          class="result__star"
          :class="{ 'result__star--lit': index <= stars }"
        >
          ★
        </text>
      </view>

      <view class="result__verse">
        <text class="result__verse-text">{{ verse }}</text>
      </view>

      <view class="result__row">
        <text class="result__row-label">花令值</text>
        <text class="result__row-value">+{{ flower }}</text>
      </view>

      <view class="result__row">
        <text class="result__row-label">集句进度</text>
        <text class="result__row-value">{{ collectedCount }} / {{ totalLines }}</text>
      </view>

      <view v-if="completed" class="result__card">
        <text class="result__card-name">{{ cardName }}</text>
        <text class="result__card-desc">卡牌已收入卡册，可在关卡中释放技能</text>
      </view>
    </view>

    <button class="btn btn--primary" @click="next">{{ isLast ? '返回诗卷' : '下一关' }}</button>
    <button class="btn" @click="backToMap">返回诗卷</button>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { cards } from '@/data/cards'
import { poems } from '@/data/poems'
import { buildLevels } from '@/game/levelGenerator'
import { useProgressStore } from '@/stores/progress'

const progressStore = useProgressStore()

const poemId = ref('')
const order = ref(1)
const stars = ref(1)
const flower = ref(0)

const poem = computed(() => poems.find(item => item.id === poemId.value) ?? null)
const levels = computed(() => (poem.value ? buildLevels(poem.value, poems) : []))
const level = computed(() => levels.value[order.value - 1] ?? null)
const total = computed(() => levels.value.length)
const isLast = computed(() => order.value >= total.value)

const verse = computed(() => (poem.value && level.value ? poem.value.lines[level.value.lineIndex] : ''))
const collectedCount = computed(() => (progressStore.progress.collectedLines[poemId.value] ?? []).length)
const totalLines = computed(() => poem.value?.lines.length ?? 0)
const completed = computed(() => progressStore.progress.completedPoems.includes(poemId.value))
const cardName = computed(() => cards.find(item => item.poemId === poemId.value)?.name ?? '诗词卡')

onLoad(options => {
  poemId.value = options?.poemId ?? ''
  order.value = Number(options?.order ?? 1)
  stars.value = Number(options?.stars ?? 1)
  flower.value = Number(options?.flower ?? 0)
})

function next(): void {
  if (isLast.value) {
    backToMap()
    return
  }
  uni.redirectTo({ url: `/pages/game/game?poemId=${poemId.value}&order=${order.value + 1}` })
}

function backToMap(): void {
  uni.navigateBack()
}
</script>

<style lang="scss" scoped>
.result {
  min-height: 100vh;
  padding: 80rpx 48rpx 64rpx;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;

  &__panel {
    padding: 56rpx 40rpx 40rpx;
    border-radius: 24rpx;
    border: $border-hairline;
    background: #fbf7ec;
    box-shadow: $shadow-card;
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  &__label {
    font-family: $font-serif;
    font-size: 34rpx;
    letter-spacing: 8rpx;
    color: $c-ink;
  }

  &__stars {
    margin-top: 24rpx;
    display: flex;
  }

  &__star {
    margin: 0 8rpx;
    font-size: 56rpx;
    color: rgba(201, 162, 39, 0.25);

    &--lit {
      color: $c-gold;
    }
  }

  &__verse {
    margin-top: 36rpx;
    padding: 28rpx 32rpx;
    border-left: 4rpx solid $c-seal;
    background: rgba(168, 53, 42, 0.05);
  }

  &__verse-text {
    font-family: $font-serif;
    font-size: 34rpx;
    line-height: 1.7;
    color: $c-ink;
  }

  &__row {
    width: 100%;
    margin-top: 24rpx;
    display: flex;
    justify-content: space-between;

    &-label {
      font-size: 26rpx;
      color: $c-ink-light;
    }

    &-value {
      font-family: $font-serif;
      font-size: 30rpx;
      color: $c-seal;
    }
  }

  &__card {
    width: 100%;
    margin-top: 32rpx;
    padding: 24rpx;
    border-radius: $radius-card;
    border: 1rpx solid rgba(201, 162, 39, 0.6);
    background: rgba(201, 162, 39, 0.1);
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  &__card-name {
    font-family: $font-serif;
    font-size: 32rpx;
    letter-spacing: 4rpx;
    color: $c-dai;
  }

  &__card-desc {
    margin-top: 10rpx;
    font-size: 22rpx;
    color: $c-ink-light;
  }
}

.btn {
  width: 100%;
  height: 96rpx;
  margin-top: 28rpx;
  border-radius: $radius-pill;
  border: $border-hairline;
  background: transparent;
  color: $c-ink;
  font-family: $font-serif;
  font-size: 32rpx;
  letter-spacing: 8rpx;
  line-height: 96rpx;

  &::after {
    border: none;
  }

  &--primary {
    background: $c-seal;
    border-color: $c-seal;
    color: #fff;
    box-shadow: 0 10rpx 24rpx rgba(168, 53, 42, 0.24);
  }
}
</style>
