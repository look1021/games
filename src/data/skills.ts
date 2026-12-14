import type { Skill } from '@/types/game'

/** 技能库：技能只描述效果，不关心题型 */
export const SKILLS: Skill[] = [
  {
    id: 's-reveal',
    cardId: 'card-jingyesi',
    name: '望月',
    kind: 'reveal',
    desc: '朱砂圈出正确答案',
    power: 1,
    cooldownPerLevel: 1,
  },
  {
    id: 's-pause',
    cardId: 'card-chunxiao',
    name: '春眠',
    kind: 'time',
    desc: '暂停计时 20 秒',
    power: 20,
    mode: 'pause',
    cooldownPerLevel: 1,
  },
  {
    id: 's-extend',
    cardId: 'card-dengguanquelou',
    name: '更上层楼',
    kind: 'time',
    desc: '本关时间增加 30 秒',
    power: 30,
    mode: 'extend',
    cooldownPerLevel: 1,
  },
  {
    id: 's-eliminate',
    cardId: 'card-yonge',
    name: '拨清波',
    kind: 'eliminate',
    desc: '抹去两个错误选项',
    power: 2,
    cooldownPerLevel: 1,
  },
  {
    id: 's-skip',
    cardId: 'card-jiangxue',
    name: '孤舟',
    kind: 'skip',
    desc: '直接通过本关（按 1 星计）',
    power: 1,
    cooldownPerLevel: 1,
  },
]

export function findSkill(id: string): Skill | undefined {
  return SKILLS.find((skill) => skill.id === id)
}

export default SKILLS
