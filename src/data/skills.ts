import type { Skill } from '@/types/game'

export const skills: Skill[] = [
  {
    id: 'skill-mingyue',
    name: '明月引',
    type: 'reveal',
    desc: '高亮当前题的一个正确信息',
    power: 1,
    cooldownPerLevel: 1,
  },
  {
    id: 'skill-chunfeng',
    name: '春风渡',
    type: 'time',
    desc: '答题时间上限增加 30 秒',
    power: 30,
    mode: 'extend',
    cooldownPerLevel: 1,
  },
  {
    id: 'skill-gengshang',
    name: '更上层楼',
    type: 'eliminate',
    desc: '排除 2 个错误选项',
    power: 2,
    cooldownPerLevel: 1,
  },
  {
    id: 'skill-qingbo',
    name: '清波戏水',
    type: 'skip',
    desc: '跳过当前小问并直接判对',
    power: 1,
    cooldownPerLevel: 1,
  },
  {
    id: 'skill-hanjiang',
    name: '寒江独钓',
    type: 'time',
    desc: '暂停计时 20 秒',
    power: 20,
    mode: 'pause',
    cooldownPerLevel: 1,
  },
]
