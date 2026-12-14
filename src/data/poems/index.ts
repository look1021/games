import type { Poem } from '../../types/game'
import { jingyesi } from './jingyesi'
import { chunxiao } from './chunxiao'
import { dengguanquelou } from './dengguanquelou'
import { yonge } from './yonge'
import { jiangxue } from './jiangxue'

/** 诗库：顺序即关卡顺序 */
export const POEMS: Poem[] = [jingyesi, chunxiao, dengguanquelou, yonge, jiangxue]

export function findPoem(id: string): Poem | undefined {
  return POEMS.find((poem) => poem.id === id)
}

export function poemAt(index: number): Poem | undefined {
  return POEMS[index]
}
