import type { HintResult, ImageLinkLevel, Level, Poem } from '@/types/game'
import type { BuildContext, LevelTypeHandler } from './context'

interface Pair {
  left: string
  right: string
}

function asImageLink(level: Level): ImageLinkLevel {
  if (level.type !== 'image-link') {
    throw new Error(`expect image-link level, got ${level.type}`)
  }
  return level
}

function buildPairs(poem: Poem): Pair[] {
  const tagPairs: Pair[] = []
  poem.tags.forEach(tag => {
    const line = poem.lines.find(item => item.includes(tag))
    if (line && !tagPairs.some(pair => pair.right === line)) {
      tagPairs.push({ left: tag, right: line })
    }
  })
  if (tagPairs.length >= 2) return tagPairs.slice(0, 2)

  return poem.lines.slice(0, 2).map((line, index) => ({
    left: poem.translation[index],
    right: line,
  }))
}

function build(ctx: BuildContext): ImageLinkLevel {
  return {
    id: ctx.levelId,
    poemId: ctx.poem.id,
    order: ctx.order,
    lineIndex: ctx.lineIndex,
    hintIds: [`${ctx.levelId}-meaning`, `${ctx.levelId}-eliminate`, `${ctx.levelId}-reveal`],
    type: 'image-link',
    payload: { pairs: buildPairs(ctx.poem) },
  }
}

function validate(level: Level, answer: unknown): boolean {
  if (!Array.isArray(answer)) return false
  const { pairs } = asImageLink(level).payload
  if (answer.length !== pairs.length) return false
  return pairs.every((pair, index) => {
    const item = answer[index]
    return Array.isArray(item) && item[0] === pair.left && item[1] === pair.right
  })
}

function eliminate(level: Level): HintResult {
  const { pairs } = asImageLink(level).payload
  return { kind: 'pairs', pairs: pairs.slice(0, 1) }
}

function reveal(level: Level): HintResult {
  const { pairs } = asImageLink(level).payload
  return { kind: 'pairs', pairs: pairs.slice(0, 1) }
}

export const imageLinkHandler: LevelTypeHandler = { build, validate, eliminate, reveal }
