import type { Skill, SkillResult } from '@/types/game'

/** 技能结算上下文：当前关卡的正确 / 错误选项 id */
export interface SkillContext {
  correctIds: string[]
  wrongIds: string[]
}

/** 施展技能：只产出效果，不直接改页面状态 */
export function applySkill(skill: Skill, ctx: SkillContext): SkillResult {
  switch (skill.kind) {
    case 'reveal': {
      const revealed = ctx.correctIds.slice(0, Math.max(1, skill.power))
      return {
        kind: 'reveal',
        text: `${skill.name}：已圈出答案`,
        revealedOptions: revealed,
      }
    }
    case 'eliminate': {
      const eliminated = ctx.wrongIds.slice(0, Math.max(1, skill.power))
      return {
        kind: 'eliminate',
        text: `${skill.name}：已抹去 ${eliminated.length} 个错误选项`,
        eliminatedOptions: eliminated,
      }
    }
    case 'time': {
      const mode = skill.mode ?? 'extend'
      return {
        kind: 'time',
        text: mode === 'pause' ? `${skill.name}：暂停 ${skill.power} 秒` : `${skill.name}：时间增加 ${skill.power} 秒`,
        seconds: skill.power,
        mode,
      }
    }
    case 'skip':
      return {
        kind: 'skip',
        text: `${skill.name}：直接通过本关`,
        skipped: true,
      }
  }
}
