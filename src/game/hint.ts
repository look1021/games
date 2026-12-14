import type { HintKind, HintOutcome, HintState, Level, Poem } from '@/types/game'
import { eliminateOptions, revealOptions } from './registry'

/** 提示价目：释义 1、排除 1、揭示 2 */
export const HINT_COSTS: Record<HintKind, number> = {
  meaning: 1,
  eliminate: 1,
  reveal: 2,
}

function emptyHint(): HintState {
  return { text: '', disabledOptions: [], revealedOptions: [], lockedPairs: [] }
}

/** 使用提示：返回扣费后的花令值与提示效果 */
export function useHint(level: Level, poem: Poem, kind: HintKind, points: number): HintOutcome {
  const cost = HINT_COSTS[kind]
  if (points < cost) {
    return { ok: false, reason: '花令值不足', cost, points }
  }
  const remaining = points - cost

  if (kind === 'meaning') {
    const line = poem.lines[level.lineIndex]
    return {
      ok: true,
      cost,
      points: remaining,
      hint: { ...emptyHint(), text: `释义：${line.meaning}` },
    }
  }

  if (kind === 'eliminate') {
    const ids = eliminateOptions(level).slice(0, 2)
    if (level.type === 'match-pair') {
      return {
        ok: true,
        cost,
        points: remaining,
        hint: { ...emptyHint(), text: '已为你锁定一组上下句', lockedPairs: ids },
      }
    }
    return {
      ok: true,
      cost,
      points: remaining,
      hint: { ...emptyHint(), text: '已抹去两个错误选项', disabledOptions: ids },
    }
  }

  const ids = revealOptions(level)
  if (level.type === 'match-pair') {
    return {
      ok: true,
      cost,
      points: remaining,
      hint: { ...emptyHint(), text: '已为你圈出全部配对', lockedPairs: ids },
    }
  }
  return {
    ok: true,
    cost,
    points: remaining,
    hint: { ...emptyHint(), text: '已为你圈出正确答案', revealedOptions: ids },
  }
}
