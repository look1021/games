import type { Poem } from '@/types/game'

/** 静夜思 · 李白 · 令字「月」 */
const jingyesi: Poem = {
  id: 'jingyesi',
  title: '静夜思',
  author: '李白',
  dynasty: '唐',
  keyword: '月',
  lines: [
    {
      text: '床前明月光',
      meaning: '皎洁的月光洒在床前，像铺了一层清辉。',
      appreciation: '以月光起笔，为全诗铺下清冷而温柔的底色。',
    },
    {
      text: '疑是地上霜',
      meaning: '恍惚之间，竟以为是地上泛起了白霜。',
      appreciation: '一个「疑」字写尽将醒未醒的恍惚，也写出月色之白。',
    },
    {
      text: '举头望明月',
      meaning: '抬起头，望着天上那一轮明月。',
      appreciation: '由「举头」的动作把视线引向远方，为下句蓄势。',
    },
    {
      text: '低头思故乡',
      meaning: '低下头来，思念起远方的故乡。',
      appreciation: '一抬一低之间，思乡之情已尽在其中。',
    },
  ],
}

export default jingyesi
