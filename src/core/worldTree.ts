import { TREE_NODES, TREE_NODE_MAP } from './content';
import { canAfford, spend } from './economy';
import type { GameState, Result, TreeNodeDef } from './types';

export type NodeStatus = 'unlocked' | 'available' | 'blocked';

export interface TreeNodeState {
  def: TreeNodeDef;
  status: NodeStatus;
  missingRequires: string[];
}

export function isNodeUnlocked(state: GameState, nodeId: string): boolean {
  return state.unlockedNodes.includes(nodeId);
}

export function nodeStatus(state: GameState, nodeId: string): TreeNodeState {
  const def = TREE_NODE_MAP[nodeId];
  if (!def) throw new Error(`未知的世界树节点: ${nodeId}`);
  if (isNodeUnlocked(state, nodeId)) return { def, status: 'unlocked', missingRequires: [] };
  const missingRequires = def.requires.filter((req) => !isNodeUnlocked(state, req));
  return { def, status: missingRequires.length === 0 ? 'available' : 'blocked', missingRequires };
}

export function canUnlockNode(state: GameState, nodeId: string): { ok: boolean; reason?: string } {
  const def = TREE_NODE_MAP[nodeId];
  if (!def) return { ok: false, reason: '未知的世界树节点' };
  if (isNodeUnlocked(state, nodeId)) return { ok: false, reason: '该节点已唤醒' };
  const st = nodeStatus(state, nodeId);
  if (st.status === 'blocked') {
    const names = st.missingRequires.map((id) => TREE_NODE_MAP[id]?.name ?? id).join('、');
    return { ok: false, reason: `需要先唤醒：${names}` };
  }
  if (!canAfford(state, def.cost)) {
    const need: string[] = [];
    if (def.cost.stardust) need.push(`星尘 ${def.cost.stardust}`);
    if (def.cost.dew) need.push(`灵露 ${def.cost.dew}`);
    return { ok: false, reason: `资源不足（需要 ${need.join(' + ')}）` };
  }
  return { ok: true };
}

export interface UnlockOutcome {
  nodeId: string;
  def: TreeNodeDef;
  restorationPercent: number;
}

/** 解锁世界树节点；复苏度的计算由 progress 模块负责，这里通过回调注入以避免循环依赖。 */
export function unlockNode(state: GameState, nodeId: string, restoration: (s: GameState) => number): Result<UnlockOutcome> {
  const check = canUnlockNode(state, nodeId);
  if (!check.ok) return { ok: false, reason: check.reason ?? '无法唤醒' };
  const def = TREE_NODE_MAP[nodeId];
  spend(state, def.cost);
  state.unlockedNodes.push(nodeId);
  return { ok: true, value: { nodeId, def, restorationPercent: restoration(state) } };
}

export function allNodeStates(state: GameState): TreeNodeState[] {
  return TREE_NODES.map((def) => nodeStatus(state, def.id));
}
