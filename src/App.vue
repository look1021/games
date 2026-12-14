<script setup lang="ts">
import { onLaunch } from '@dcloudio/uni-app'

onLaunch(() => {
  // 应用启动：存档在 store 初始化时读取
})
</script>

<style lang="scss">
@import './uni.scss';

page {
  background-color: $c-paper;
  color: $c-ink;
  font-family: $font-serif;
  font-size: 28rpx;
  line-height: 1.6;
}

view,
text,
scroll-view,
image {
  box-sizing: border-box;
}

/* 通用国风按钮 */
.ff-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 96rpx;
  padding: 0 48rpx;
  border-radius: $radius-pill;
  background-color: $c-ink;
  color: $c-paper;
  font-size: 32rpx;
  letter-spacing: 4rpx;
  border: 1rpx solid $c-ink;
}

.ff-btn--ghost {
  background-color: transparent;
  color: $c-ink;
  border: $border-hairline solid $c-ink;
}

.ff-btn--seal {
  background-color: $c-seal;
  border-color: $c-seal;
}

.ff-btn--disabled {
  opacity: 0.4;
}

/* 卡片容器 */
.ff-card {
  background-color: $c-paper;
  border: $border-hairline solid rgba(43, 43, 43, 0.25);
  border-radius: $radius-card;
  box-shadow: $shadow-card;
}
</style>
