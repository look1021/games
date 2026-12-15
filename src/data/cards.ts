import type { Card, Rarity } from '../types/game'

/** 稀有度中文标签 */
export const RARITY_LABEL: Record<Rarity, string> = {
  r: '良',
  sr: '珍',
  ssr: '绝',
}

/** 卡牌库：每首诗对应一张卡 */
export const CARDS: Card[] = [
  {
    id: 'card-jingyesi',
    poemId: 'jingyesi',
    name: '明月引',
    rarity: 'ssr',
    skillId: 's-reveal',
    description: '举头望明月，替你看清一处答案。',
  },
  {
    id: 'card-chunxiao',
    poemId: 'chunxiao',
    name: '春晓帖',
    rarity: 'r',
    skillId: 's-pause',
    description: '春眠不觉晓，且把时光暂歇。',
  },
  {
    id: 'card-dengguanquelou',
    poemId: 'dengguanquelou',
    name: '长风歌',
    rarity: 'ssr',
    skillId: 's-extend',
    description: '更上一层楼，为本题再借三十秒。',
  },
  {
    id: 'card-yonge',
    poemId: 'yonge',
    name: '清波谣',
    rarity: 'r',
    skillId: 's-eliminate',
    description: '红掌拨清波，两处干扰应声而开。',
  },
  {
    id: 'card-jiangxue',
    poemId: 'jiangxue',
    name: '寒江独钓',
    rarity: 'sr',
    skillId: 's-skip',
    description: '孤舟蓑笠翁，一叶越过此关。',
  },
]

export function findCard(id: string): Card | undefined {
  return CARDS.find((card) => card.id === id)
}

export function cardOfPoem(poemId: string): Card | undefined {
  return CARDS.find((card) => card.poemId === poemId)
}
