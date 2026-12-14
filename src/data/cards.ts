import type { Card } from '@/types/game'

/** 卡牌库：一首诗词一张卡，集齐四句可合成 */
export const CARDS: Card[] = [
  {
    id: 'card-jingyesi',
    poemId: 'jingyesi',
    name: '明月引',
    rarity: 'ssr',
    poetry: '举头望明月，低头思故乡',
    skillId: 's-reveal',
    desc: '月照床前，一夜思乡。',
  },
  {
    id: 'card-chunxiao',
    poemId: 'chunxiao',
    name: '春晓帖',
    rarity: 'r',
    poetry: '春眠不觉晓，处处闻啼鸟',
    skillId: 's-pause',
    desc: '春睡未醒，鸟语先至。',
  },
  {
    id: 'card-dengguanquelou',
    poemId: 'dengguanquelou',
    name: '长风歌',
    rarity: 'ssr',
    poetry: '欲穷千里目，更上一层楼',
    skillId: 's-extend',
    desc: '长风万里，登楼更上一层。',
  },
  {
    id: 'card-yonge',
    poemId: 'yonge',
    name: '清波谣',
    rarity: 'r',
    poetry: '白毛浮绿水，红掌拨清波',
    skillId: 's-eliminate',
    desc: '一池绿水，几声鹅歌。',
  },
  {
    id: 'card-jiangxue',
    poemId: 'jiangxue',
    name: '寒江独钓',
    rarity: 'sr',
    poetry: '孤舟蓑笠翁，独钓寒江雪',
    skillId: 's-skip',
    desc: '千山寂寂，一舟独钓。',
  },
]

export function findCard(id: string): Card | undefined {
  return CARDS.find((card) => card.id === id)
}

export function cardOfPoem(poemId: string): Card | undefined {
  return CARDS.find((card) => card.poemId === poemId)
}

export const RARITY_LABEL: Record<Card['rarity'], string> = {
  r: '良',
  sr: '珍',
  ssr: '绝',
}

export default CARDS
