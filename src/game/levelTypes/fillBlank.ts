import type { FillBlankLevel, HintResult, Level } from '@/types/game'
import type { LevelTypeHandler, BuildContext } from './context'
import { hashString, shuffle } from '@/utils/shuffle'

const CHINESE = /[\u4e00-\u9fa5]/

function asFillBlank(level: Level): FillBlankLevel {
  if (level.type !== 'fill-blank') {
    throw new Error(`expect fill-blank level, got ${level.type}`)
  }
  return level
}

function build(ctx: BuildContext): FillBlankLevel {
  const source = Array.from(ctx.poem.lines[ctx.lineIndex]).filter(char => CHINESE.test(char)).join('')
  const blankSize = Math.min(2, Math.max(1, source.length - 2))
  const prefix = source.slice(0, source.length - blankSize)
  const answers = Array.from(source.slice(-blankSize))
  const blankLine = prefix + '□'.repeat(blankSize)

  const used = new Set(answers)
  const distractors = Array.from(
    new Set(
      ctx.allPoems
        .filter(poem => poem.id !== ctx.poem.id)
        .flatMap(poem => Array.from(poem.lines.join('')))
        .filter(char => CHINESE.test(char) && !used.has(char)),
    ),
  ).sort()

  const seed = hashString(ctx.levelId)
  const picked = shuffle(distractors, seed).slice(0, 4)

  return {
    id: ctx.levelId,
    poemId: ctx.poem.id,
    order: ctx.order,
    lineIndex: ctx.lineIndex,
    hintIds: [`${ctx.levelId}-meaning`, `${ctx.levelId}-eliminate`, `${ctx.levelId}-reveal`],
    type: 'fill-blank',
    payload: {
      blankLine,
      blankAnswers: answers,
      optionPool: shuffle([...answers, ...picked], seed ^ 0x85ebca6b),
    },
  }
}

function validate(level: Level, answer: unknown): boolean {
  if (!Array.isArray(answer)) return false
  const { blankAnswers } = asFillBlank(level).payload
  return (
    answer.length === blankAnswers.length &&
    answer.every((char, index) => char === blankAnswers[index])
  )
}

function eliminate(level: Level): HintResult {
  const { blankAnswers, optionPool } = asFillBlank(level).payload
  const used = new Set(blankAnswers)
  const indexes: number[] = []
  optionPool.forEach((char, index) => {
    if (!used.has(char) && indexes.length < 2) indexes.push(index)
  })
  return { kind: 'options', optionIndexes: indexes }
}

function reveal(level: Level): HintResult {
  const { blankAnswers } = asFillBlank(level).payload
  return { kind: 'text', text: `第一个空是「${blankAnswers[0]}」` }
}

export const fillBlankHandler: LevelTypeHandler = { build, validate, eliminate, reveal }
