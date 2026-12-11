import type { HintLevel, HintResult, Level, Poem } from '@/types/game'
import { levelTypeRegistry } from './registry'

export const HINT_COSTS: Record<HintLevel, number> = {
  meaning: 1,
  eliminate: 1,
  reveal: 2,
}

export interface HintOutcome {
  ok: boolean
  cost: number
  hint: HintResult | null
  remaining: number
}

export function useHint(
  level: Level,
  poem: Poem,
  hintLevel: HintLevel,
  points: number,
): HintOutcome {
  const cost = HINT_COSTS[hintLevel]
  if (points < cost) {
    return { ok: false, cost, hint: null, remaining: points }
  }

  const handler = levelTypeRegistry[level.type]
  let hint: HintResult
  if (hintLevel === 'meaning') {
    hint = { kind: 'text', text: poem.translation[level.lineIndex] ?? poem.appreciation }
  } else if (hintLevel === 'eliminate') {
    hint = handler.eliminate(level)
  } else {
    hint = handler.reveal(level)
  }

  return { ok: true, cost, hint, remaining: points - cost }
}
