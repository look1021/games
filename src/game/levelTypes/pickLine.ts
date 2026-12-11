import type { HintResult, Level, PickLineLevel, Poem } from '@/types/game'
import { hashString, shuffle } from '@/utils/shuffle'
import type { BuildContext, LevelTypeHandler } from './context'

function asPickLine(level: Level): PickLineLevel {
  if (level.type !== 'pick-line') {
    throw new Error(`expect pick-line level, got ${level.type}`)
  }
  return level
}

function pickKeyword(poem: Poem, line: string): string {
  if (line.includes(poem.keyword)) return poem.keyword
  const tag = poem.tags.find(item => line.includes(item))
  return tag ?? line.charAt(0)
}

function build(ctx: BuildContext): PickLineLevel {
  const line = ctx.poem.lines[ctx.lineIndex]
  const keyword = pickKeyword(ctx.poem, line)
  const distractors = Array.from(
    new Set(
      ctx.allPoems
        .filter(poem => poem.id !== ctx.poem.id)
        .flatMap(poem => poem.lines)
        .filter(candidate => !candidate.includes(keyword)),
    ),
  ).sort()

  const seed = hashString(ctx.levelId)
  const picked = shuffle(distractors, seed).slice(0, 3)
  const options = shuffle([line, ...picked], seed ^ 0x9e3779b9)

  return {
    id: ctx.levelId,
    poemId: ctx.poem.id,
    order: ctx.order,
    lineIndex: ctx.lineIndex,
    hintIds: [`${ctx.levelId}-meaning`, `${ctx.levelId}-eliminate`, `${ctx.levelId}-reveal`],
    type: 'pick-line',
    payload: { keyword, options, answerIndex: options.indexOf(line) },
  }
}

function validate(level: Level, answer: unknown): boolean {
  return typeof answer === 'number' && answer === asPickLine(level).payload.answerIndex
}

function eliminate(level: Level): HintResult {
  const { options, answerIndex } = asPickLine(level).payload
  const wrong = options.map((_, index) => index).filter(index => index !== answerIndex)
  return { kind: 'options', optionIndexes: wrong.slice(0, 2) }
}

function reveal(level: Level): HintResult {
  return { kind: 'options', optionIndexes: [asPickLine(level).payload.answerIndex] }
}

export const pickLineHandler: LevelTypeHandler = { build, validate, eliminate, reveal }
