import type { HintState } from '@/types/game'

export function createHintState(): HintState {
  return {
    text: '',
    disabledOptions: [],
    revealedOptions: [],
    lockedPairs: [],
  }
}

/** 合并多次提示的效果（去重） */
export function mergeHintState(base: HintState | null, next: HintState | null): HintState {
  const current = base ?? createHintState()
  if (!next) return current
  return {
    text: next.text || current.text,
    disabledOptions: Array.from(new Set([...current.disabledOptions, ...next.disabledOptions])),
    revealedOptions: Array.from(new Set([...current.revealedOptions, ...next.revealedOptions])),
    lockedPairs: Array.from(new Set([...current.lockedPairs, ...next.lockedPairs])),
  }
}
