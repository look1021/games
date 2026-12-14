import type { Poem } from '@/types/game'
import jingyesi from './jingyesi'
import chunxiao from './chunxiao'
import dengguanquelou from './dengguanquelou'
import yonge from './yonge'
import jiangxue from './jiangxue'

/** 诗词库：新增诗词只需在此登记，无需改动逻辑层 */
export const POEMS: Poem[] = [jingyesi, chunxiao, dengguanquelou, yonge, jiangxue]

export function findPoem(id: string): Poem | undefined {
  return POEMS.find((poem) => poem.id === id)
}

export function poemAt(index: number): Poem | undefined {
  return POEMS[index]
}

export default POEMS
