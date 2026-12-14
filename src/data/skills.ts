import type { Skill } from '../types/game'

/** 技能库 */
export const SKILLS: Skill[] = [
  {
    id: 's-reveal',
    name: '望月',
    kind: 'reveal',
    power: 1,
    description: '揭示一处正确选项。',
    cooldownPerLevel: 1,
  },
  {
    id: 's-eliminate',
    name: '拨清波',
    kind: 'eliminate',
    power: 2,
    description: '排除两处错误选项。',
    cooldownPerLevel: 1,
  },
  {
    id: 's-extend',
    name: '更上层楼',
    kind: 'time',
    seconds: 30,
    mode: 'extend',
    description: '本关时间延长三十秒。',
    cooldownPerLevel: 1,
  },
  {
    id: 's-pause',
    name: '春眠',
    kind: 'time',
    seconds: 20,
    mode: 'pause',
    description: '暂停计时二十秒。',
    cooldownPerLevel: 1,
  },
  {
    id: 's-skip',
    name: '孤舟',
    kind: 'skip',
    description: '跳过本关，按一星结算。',
    cooldownPerLevel: 1,
  },
]

export function findSkill(id: string): Skill | undefined {
  return SKILLS.find((skill) => skill.id === id)
}
