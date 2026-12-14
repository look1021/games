import type { AnswerPayload, FillBlankLevel, Level, LevelOption } from '@/types/game'
import { shuffle } from '@/utils/shuffle'
import { assertUniqueOptions, distractorLines, levelTitle, tail, type BuildContext, type LevelHandler } from './context'

function buildLevel(ctx: BuildContext): FillBlankLevel {
  const { poem, item, index, total, seed, allPoems } = ctx
  const line = poem.lines[item.lineIndex]
  const plain = line.text.replace(/[，。！？、；：]/g, '')
  const answer = plain.slice(Math.max(0, plain.length - 2))
  const template = `${plain.slice(0, Math.max(0, plain.length - 2))}＿＿`

  const pool = [
    ...distractorLines(allPoems, poem.id),
    ...poem.lines.filter((_, i) => i !== item.lineIndex).map((l) => l.text),
  ]
  const seen = new Set<string>([answer])
  const wrongTexts: string[] = []
  for (const text of shuffle(pool, `${seed}-blank`)) {
    const candidate = tail(text, answer.length)
    if (candidate.length === answer.length && !seen.has(candidate)) {
      seen.add(candidate)
      wrongTexts.push(candidate)
    }
    if (wrongTexts.length === 3) break
  }

  const options: LevelOption[] = shuffle(
    [
      { id: 'o-correct', text: answer },
      ...wrongTexts.map((text, i) => ({ id: `o-wrong-${i + 1}`, text })),
    ],
    `${seed}-options`
  )

  return {
    id: `${poem.id}-${index + 1}`,
    poemId: poem.id,
    poemTitle: poem.title,
    poemAuthor: poem.author,
    type: 'fill-blank',
    lineIndex: item.lineIndex,
    order: index,
    total,
    title: levelTitle(index),
    instruction: '为诗句补上缺失的字词',
    payload: {
      template,
      options,
      answerIds: ['o-correct'],
    },
  }
}

const handler: LevelHandler = {
  type: 'fill-blank',
  build: (ctx) => buildLevel(ctx),
  validate(level: Level) {
    const lv = level as FillBlankLevel
    const errors: string[] = []
    if (!lv.payload.template.includes('＿')) errors.push('题面没有空格')
    if (lv.payload.options.length < 2) errors.push('选项不足两个')
    lv.payload.answerIds.forEach((id) => {
      if (!lv.payload.options.some((option) => option.id === id)) {
        errors.push(`答案不在选项中：${id}`)
      }
    })
    return errors.concat(assertUniqueOptions(lv.payload.options))
  },
  judge(level: Level, answer: AnswerPayload) {
    const lv = level as FillBlankLevel
    const selected = answer.selectedIds ?? []
    return lv.payload.answerIds.every((id) => selected.includes(id))
  },
  eliminate(level: Level) {
    const lv = level as FillBlankLevel
    return lv.payload.options.filter((option) => !lv.payload.answerIds.includes(option.id)).map((option) => option.id)
  },
  reveal(level: Level) {
    return (level as FillBlankLevel).payload.answerIds.slice()
  },
}

export default handler
