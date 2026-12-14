<script setup lang="ts">
const title = '飞花令'
</script>

<template>
  <view class="cover">
    <view class="cover__seal">令</view>
    <text class="cover__title">{{ title }}</text>
    <text class="cover__sub">古诗词闯关 · 集句成卡</text>
  </view>
</template>

<style lang="scss" scoped>
.cover {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  gap: 24rpx;
}

.cover__seal {
  width: 120rpx;
  height: 120rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: $radius-card;
  background-color: $c-seal;
  color: $c-paper;
  font-size: 64rpx;
}

.cover__title {
  font-size: 72rpx;
  letter-spacing: 12rpx;
  color: $c-ink;
}

.cover__sub {
  font-size: 28rpx;
  color: $c-ink-light;
  letter-spacing: 4rpx;
}
</style>
