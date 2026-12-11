import type { Skill, SkillResult } from '@/types/game'

export interface SkillContext {
  correctIndexes: number[]
  wrongIndexes: number[]
}

export function canUseSkill(skill: Skill, usedCount: number): boolean {
  return usedCount < skill.cooldownPerLevel
}

export function applySkill(skill: Skill, context: SkillContext): SkillResult {
  switch (skill.type) {
    case 'eliminate':
      return { kind: 'eliminate', optionIndexes: context.wrongIndexes.slice(0, skill.power) }
    case 'reveal':
      return { kind: 'reveal', optionIndexes: context.correctIndexes.slice(0, skill.power) }
    case 'time':
      return { kind: 'time', seconds: skill.power, mode: skill.mode ?? 'extend' }
    case 'skip':
      return { kind: 'skip' }
  }
}
