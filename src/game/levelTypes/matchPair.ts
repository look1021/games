import type { AnswerPayload, Level, LevelOption, MatchPairLevel } from '@/types/game'
import { shuffle } from '@/utils/shuffle'
import { levelTitle, type BuildContext, type LevelHandler } from './context'

function buildLevel(ctx: BuildContext): MatchPairLevel {
  const { poem, item, index, total, seed } = ctx
  const lines = poem.lines
  const first = Math.max(0, Math.min(item.lineIndex, lines.length - 1))
  const second = first + 1 < lines.length ? first + 1 : Math.max(0, first - 1)
  const indexes = Array.from(new Set([first, second]))

  const base = indexes.map((lineIndex, k) => ({
    leftId: `l${k + 1}`,
    rightId: `r${k + 1}`,
    text: lines[lineIndex].text,
  }))

  const left: LevelOption[] = shuffle(
    base.map((b) => ({ id: b.leftId, text: b.text })),
    `${seed}-left`
  )
  const right: Array<LevelOption & { matchId: string }> = shuffle(
    base.map((b) => ({ id: b.rightId, text: b.text, matchId: b.leftId })),
    `${seed}-right`
  )

  return {
    id: `${poem.id}-${index + 1}`,
    poemId: poem.id,
    poemTitle: poem.title,
    poemAuthor: poem.author,
    type: 'match-pair',
    lineIndex: item.lineIndex,
    order: index,
    total,
    title: levelTitle(index),
    instruction: '将上下句一一配对',
    payload: { left, right },
  }
}

const handler: LevelHandler = {
  type: 'match-pair',
  build: (ctx) => buildLevel(ctx),
  validate(level: Level) {
    const lv = level as MatchPairLevel
    const errors: string[] = []
    if (lv.payload.left.length < 2) errors.push('配对项不足')
    lv.payload.left.forEach((item) => {
      if (!lv.payload.right.some((right) => right.matchId === item.id)) {
        errors.push(`配对缺少右项：${item.id}`)
      }
    })
    return errors
  },
  judge(level: Level, answer: AnswerPayload) {
    const lv = level as MatchPairLevel
    const matches = answer.matches ?? {}
    return lv.payload.left.every((item) => {
      const right = lv.payload.right.find((r) => r.matchId === item.id)
      return !!right && matches[item.id] === right.id
    })
  },
  eliminate(level: Level) {
    return (level as MatchPairLevel).payload.left.slice(0, 1).map((item) => item.id)
  },
  reveal(level: Level) {
    return (level as MatchPairLevel).payload.left.map((item) => item.id)
  },
}

export default handler
