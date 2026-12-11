type SfxName = 'tap' | 'correct' | 'wrong' | 'unlock' | 'skill'

const SFX_PATHS: Record<SfxName, string> = {
  tap: '/static/audio/tap.mp3',
  correct: '/static/audio/correct.mp3',
  wrong: '/static/audio/wrong.mp3',
  unlock: '/static/audio/unlock.mp3',
  skill: '/static/audio/skill.mp3',
}

type AudioContext = ReturnType<typeof uni.createInnerAudioContext>

let enabled = true
const pool = new Map<SfxName, AudioContext>()

export function setSoundEnabled(value: boolean): void {
  enabled = value
}

export function isSoundEnabled(): boolean {
  return enabled
}

/**
 * 播放音效。资源缺失或平台不支持时静默降级，不阻塞游戏。
 */
export function playSfx(name: SfxName): void {
  if (!enabled) return
  try {
    let context = pool.get(name)
    if (!context) {
      context = uni.createInnerAudioContext()
      context.src = SFX_PATHS[name]
      pool.set(name, context)
    }
    context.stop()
    context.play()
  } catch {
    // ignore
  }
}

export function disposeAudio(): void {
  pool.forEach(context => {
    try {
      context.destroy()
    } catch {
      // ignore
    }
  })
  pool.clear()
}
