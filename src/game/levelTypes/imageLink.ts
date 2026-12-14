import type { AnswerPayload, ImageLinkLevel, Level, LevelOption } from '@/types/game'
import { shuffle } from '@/utils/shuffle'
import { assertUniqueOptions, distractorLines, levelTitle, type BuildContext, type LevelHandler } from './context'

interface Scene {
  scene: string
  caption: string
}

/** 画面意象：按诗词 id 配置，缺省使用通用画面 */
const SCENES: Record<string, Scene> = {
  jingyesi: { scene: '🌕', caption: '夜半抬头，清辉满地' },
  chunxiao: { scene: '🌸', caption: '春晨微雨，花落知多少' },
  dengguanquelou: { scene: '⛰️', caption: '落日依山，黄河东去' },
  yonge: { scene: '🦢', caption: '白羽浮波，红掌拨水' },
  jiangxue: { scene: '❄️', caption: '千山飞雪，一舟独钓' },
}

const FALLBACK_SCENE: Scene = { scene: '📜', caption: '诗中有画，画中有诗' }

function buildLevel(ctx: BuildContext): ImageLinkLevel {
  const { poem, item, index, total, seed, allPoems } = ctx
  const line = poem.lines[item.lineIndex]
  const scene = SCENES[poem.id] ?? FALLBACK_SCENE

  const wrongTexts = shuffle(distractorLines(allPoems, poem.id), `${seed}-scene`).slice(0, 3)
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
    type: 'image-link',
    lineIndex: item.lineIndex,
    order: index,
    total,
    title: levelTitle(index),
    instruction: '看画面，选出与之意境相合的诗句',
    payload: {
      scene: scene.scene,
      caption: scene.caption,
      options,
      answerIds: ['o-correct'],
    },
  }
}

const handler: LevelHandler = {
  type: 'image-link',
  build: (ctx) => buildLevel(ctx),
  validate(level: Level) {
    const lv = level as ImageLinkLevel
    const errors: string[] = []
    if (!lv.payload.scene) errors.push('缺少画面')
    if (lv.payload.options.length < 2) errors.push('选项不足两个')
    lv.payload.answerIds.forEach((id) => {
      if (!lv.payload.options.some((option) => option.id === id)) {
        errors.push(`答案不在选项中：${id}`)
      }
    })
    return errors.concat(assertUniqueOptions(lv.payload.options))
  },
  judge(level: Level, answer: AnswerPayload) {
    const lv = level as ImageLinkLevel
    const selected = answer.selectedIds ?? []
    return lv.payload.answerIds.every((id) => selected.includes(id))
  },
  eliminate(level: Level) {
    const lv = level as ImageLinkLevel
    return lv.payload.options.filter((option) => !lv.payload.answerIds.includes(option.id)).map((option) => option.id)
  },
  reveal(level: Level) {
    return (level as ImageLinkLevel).payload.answerIds.slice()
  },
}

export default handler
