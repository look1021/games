<script setup lang="ts">
import { onLaunch } from '@dcloudio/uni-app'

onLaunch(() => {
  console.log('[ffpg] launch')
})
</script>

<style lang="scss">
page {
  background-color: $c-paper;
  color: $c-ink;
  font-family: $font-serif;
  font-size: 30rpx;
  line-height: 1.7;
}

.ff-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 22rpx 48rpx;
  border-radius: $radius-pill;
  background-color: $c-seal;
  color: $c-paper;
  font-size: 32rpx;
  letter-spacing: 4rpx;
  border: none;

  &--ghost {
    background-color: transparent;
    color: $c-ink;
    border: 1rpx solid $c-dai;
  }

  &--disabled {
    background-color: $c-dai;
    color: $c-paper-deep;
  }
}

.ff-card {
  background-color: $c-paper-deep;
  border: $border-hairline;
  border-radius: $radius-card;
  box-shadow: $shadow-card;
}
</style>
