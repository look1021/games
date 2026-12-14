import type { Poem } from '@/types/game'

/** 春晓 · 孟浩然 · 令字「春」 */
const chunxiao: Poem = {
  id: 'chunxiao',
  title: '春晓',
  author: '孟浩然',
  dynasty: '唐',
  keyword: '春',
  lines: [
    {
      text: '春眠不觉晓',
      meaning: '春夜睡得香甜，不知不觉天已破晓。',
      appreciation: '写春睡的酣畅，起笔便是一派慵懒春意。',
    },
    {
      text: '处处闻啼鸟',
      meaning: '醒来时，到处都能听见鸟儿的啼鸣。',
      appreciation: '以听觉写春晨，不见其景而春意盎然。',
    },
    {
      text: '夜来风雨声',
      meaning: '想起昨夜隐约传来的风雨之声。',
      appreciation: '由眼前转向回忆，笔势轻轻一转。',
    },
    {
      text: '花落知多少',
      meaning: '不知有多少花被风雨吹落。',
      appreciation: '惜春之情含而不露，余味悠长。',
    },
  ],
}

export default chunxiao
