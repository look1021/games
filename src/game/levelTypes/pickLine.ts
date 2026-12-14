import type { AnswerPayload, Level, LevelOption, PickLineLevel } from '@/types/game'
import { shuffle } from '@/utils/shuffle'
import { assertUniqueOptions, distractorLines, levelTitle, type BuildContext, type LevelHandler } from './context'

function buildLevel(ctx: BuildContext): PickLineLevel {
  const { poem, item, index, total, seed, allPoems } = ctx
  const line = poem.lines[item.lineIndex]
  const prevLine = item.lineIndex > 0 ? poem.lines[item.lineIndex - 1].text : ''
  const prompt = prevLine ? `「${prevLine}」的下一句是？` : `《${poem.title}》的开篇之句是？`

  const wrongTexts = shuffle(distractorLines(allPoems, poem.id), `${seed}-wrong`).slice(0, 3)
  const options: LevelOption[] = shuffle(
    [
      { id: 'o-correct', text: line.text },
      ...wrongTexts.map((text, i) => ({ id: `o-wrong-${i + 1}`, text })),
    ],
    `${seed}-options`
  )

  return {
    id: `${poem.id}-${index + 1}`,
    poemId: poem.id,
    poemTitle: poem.title,
    poemAuthor: poem.author,
    type: 'pick-line',
    lineIndex: item.lineIndex,
    order: index,
    total,
    title: levelTitle(index),
    instruction: '从下列诗句中，选出正确的那一句',
    payload: {
      prompt,
      options,
      answerIds: ['o-correct'],
    },
  }
}

const handler: LevelHandler = {
  type: 'pick-line',
  build: (ctx) => buildLevel(ctx),
  validate(level: Level) {
    const lv = level as PickLineLevel
    const errors: string[] = []
    if (lv.payload.options.length < 2) errors.push('选项不足两个')
    if (!lv.payload.answerIds.length) errors.push('缺少答案')
    lv.payload.answerIds.forEach((id) => {
      if (!lv.payload.options.some((option) => option.id === id)) {
        errors.push(`答案不在选项中：${id}`)
      }
    })
    return errors.concat(assertUniqueOptions(lv.payload.options))
  },
  judge(level: Level, answer: AnswerPayload) {
    const lv = level as PickLineLevel
    const selected = answer.selectedIds ?? []
    return lv.payload.answerIds.every((id) => selected.includes(id))
  },
  eliminate(level: Level) {
    const lv = level as PickLineLevel
    return lv.payload.options.filter((option) => !lv.payload.answerIds.includes(option.id)).map((option) => option.id)
  },
  reveal(level: Level) {
    return (level as PickLineLevel).payload.answerIds.slice()
  },
}

export default handler
