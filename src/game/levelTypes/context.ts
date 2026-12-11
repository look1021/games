import type { HintResult, Level, Poem } from '@/types/game'

export interface BuildContext {
  poem: Poem
  lineIndex: number
  order: number
  levelId: string
  allPoems: Poem[]
}

export interface LevelTypeHandler {
  build(ctx: BuildContext): Level
  validate(level: Level, answer: unknown): boolean
  eliminate(level: Level): HintResult
  reveal(level: Level): HintResult
}
