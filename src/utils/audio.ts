/** 音效占位：无音频资源时保持静默，只用轻震动做反馈 */
export type SfxName = 'select' | 'correct' | 'wrong' | 'cast'

export function playSfx(name: SfxName): void {
  try {
    if (typeof uni === 'undefined') return
    if (name === 'correct' || name === 'wrong' || name === 'cast') {
      uni.vibrateShort({})
    }
  } catch {
    // 忽略不支持震动或音频的平台
  }
}
