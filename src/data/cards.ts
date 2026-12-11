import type { Card } from '@/types/game'

export const cards: Card[] = [
  {
    id: 'card-jingyesi',
    poemId: 'jingyesi',
    name: '明月卡',
    rarity: 'rare',
    skillId: 'skill-mingyue',
    artwork: '/static/images/cards/jingyesi.png',
  },
  {
    id: 'card-chunxiao',
    poemId: 'chunxiao',
    name: '春风卡',
    rarity: 'rare',
    skillId: 'skill-chunfeng',
    artwork: '/static/images/cards/chunxiao.png',
  },
  {
    id: 'card-dengguanquelou',
    poemId: 'dengguanquelou',
    name: '更上卡',
    rarity: 'epic',
    skillId: 'skill-gengshang',
    artwork: '/static/images/cards/dengguanquelou.png',
  },
  {
    id: 'card-yonge',
    poemId: 'yonge',
    name: '清波卡',
    rarity: 'common',
    skillId: 'skill-qingbo',
    artwork: '/static/images/cards/yonge.png',
  },
  {
    id: 'card-jiangxue',
    poemId: 'jiangxue',
    name: '寒江卡',
    rarity: 'legendary',
    skillId: 'skill-hanjiang',
    artwork: '/static/images/cards/jiangxue.png',
  },
]
