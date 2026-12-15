<script setup lang="ts">
import { onLaunch } from '@dcloudio/uni-app'

onLaunch(() => {
  // 应用启动
})
</script>

<style lang="scss">
page {
  background-color: $c-paper;
  color: $c-ink;
  font-family: $font-serif;
}

.ff-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 20rpx 48rpx;
  border-radius: $radius-pill;
  background-color: $c-seal;
  color: $c-paper;
  font-size: 30rpx;
  letter-spacing: 4rpx;

  &--ghost {
    background-color: transparent;
    color: $c-ink;
    border: $border-hairline solid $c-ink-light;
  }
}

.ff-card {
  background-color: $c-paper-deep;
  border-radius: $radius-card;
  box-shadow: $shadow-card;
}
</style>
