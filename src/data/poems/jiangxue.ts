import type { Poem } from '@/types/game'

/** 江雪 · 柳宗元 · 令字「山」 */
const jiangxue: Poem = {
  id: 'jiangxue',
  title: '江雪',
  author: '柳宗元',
  dynasty: '唐',
  keyword: '山',
  lines: [
    {
      text: '千山鸟飞绝',
      meaning: '千座山峦之间，鸟儿都已绝迹。',
      appreciation: '一个「绝」字，把天地间的空寂写到了极处。',
    },
    {
      text: '万径人踪灭',
      meaning: '万条小路上，都不见人的踪迹。',
      appreciation: '与上句对仗，层层铺陈出一片寂寥。',
    },
    {
      text: '孤舟蓑笠翁',
      meaning: '江上一只孤舟，舟中坐着披蓑戴笠的老翁。',
      appreciation: '由远及近，画面收束到一个人、一叶舟。',
    },
    {
      text: '独钓寒江雪',
      meaning: '独自在风雪寒江中垂钓。',
      appreciation: '一个「独」字，写尽孤高，也写尽不屈。',
    },
  ],
}

export default jiangxue
