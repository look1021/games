import type { HintResult, Level, MatchPairLevel, Poem } from '@/types/game'
import type { BuildContext, LevelTypeHandler } from './context'

interface Pair {
  left: string
  right: string
}

function asMatchPair(level: Level): MatchPairLevel {
  if (level.type !== 'match-pair') {
    throw new Error(`expect match-pair level, got ${level.type}`)
  }
  return level
}

export function pairLines(lines: string[]): Pair[] {
  const pairs: Pair[] = []
  for (let i = 0; i + 1 < lines.length; i += 2) {
    pairs.push({ left: lines[i], right: lines[i + 1] })
  }
  return pairs
}

function build(ctx: BuildContext): MatchPairLevel {
  return {
    id: ctx.levelId,
    poemId: ctx.poem.id,
    order: ctx.order,
    lineIndex: ctx.lineIndex,
    hintIds: [`${ctx.levelId}-meaning`, `${ctx.levelId}-eliminate`, `${ctx.levelId}-reveal`],
    type: 'match-pair',
    payload: { pairs: pairLines(ctx.poem.lines) },
  }
}

function validate(level: Level, answer: unknown): boolean {
  if (!Array.isArray(answer)) return false
  const { pairs } = asMatchPair(level).payload
  if (answer.length !== pairs.length) return false
  return pairs.every((pair, index) => {
    const item = answer[index]
    return Array.isArray(item) && item[0] === pair.left && item[1] === pair.right
  })
}

function eliminate(level: Level): HintResult {
  const { pairs } = asMatchPair(level).payload
  return { kind: 'pairs', pairs: pairs.slice(0, 1) }
}

function reveal(level: Level): HintResult {
  const { pairs } = asMatchPair(level).payload
  return { kind: 'pairs', pairs: pairs.slice(0, 1) }
}

export const matchPairHandler: LevelTypeHandler = { build, validate, eliminate, reveal }
