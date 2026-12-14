import type { Poem } from '@/types/game'

/** 咏鹅 · 骆宾王 · 令字「鹅」 */
const yonge: Poem = {
  id: 'yonge',
  title: '咏鹅',
  author: '骆宾王',
  dynasty: '唐',
  keyword: '鹅',
  lines: [
    {
      text: '鹅，鹅，鹅',
      meaning: '鹅儿呀，鹅儿呀，鹅儿呀。',
      appreciation: '连呼三声，稚气扑面，是孩童初见白鹅的欢喜。',
    },
    {
      text: '曲项向天歌',
      meaning: '弯着长长的脖子，向着天空高声歌唱。',
      appreciation: '以「曲项」写姿态，一个「歌」字让白鹅活了起来。',
    },
    {
      text: '白毛浮绿水',
      meaning: '洁白的羽毛漂浮在碧绿的水面上。',
      appreciation: '白与绿相映，色彩清亮如画。',
    },
    {
      text: '红掌拨清波',
      meaning: '红色的脚掌拨动着清澈的水波。',
      appreciation: '红掌一动，满池清波皆活，动静相生。',
    },
  ],
}

export default yonge
