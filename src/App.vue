<script setup lang="ts">
import { onLaunch, onShow, onHide } from '@dcloudio/uni-app'
import { useProgressStore } from '@/stores/progress'
import { setSoundEnabled } from '@/utils/audio'

onLaunch(() => {
  const progressStore = useProgressStore()
  setSoundEnabled(progressStore.progress.settings.sound)
})

onShow(() => {
  console.log('App Show')
})

onHide(() => {
  console.log('App Hide')
})
</script>
<style></style>
