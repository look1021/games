import { describe, expect, it } from 'vitest';
import { Core, MAX_CARD_LEVEL, QUESTS, TREE_NODE_MAP } from '../../src/core';

/**
 * 贪心机器人：模拟普通玩家的操作顺序，验证整条主线可以在不使用任何调试手段的情况下通关。
 * 策略：先领奖、能合成就合成；下一个任务需要节点时去唤醒节点；需要集卡/采摘时去采摘；
 * 资源不够时分解多余忆叶换星尘；山穷水尽时依赖「曦木的怜悯」免费采摘。
 * 目标：领取全部 10 个任务、唤醒全部 11 个节点（含冠冕）、世界树复苏度达到 100%。
 */
export function autoplay(seed: number, maxSteps = 4000): { core: Core; steps: number; log: string[] } {
  const core = Core.newGame(0, seed);
  const s = core.state;
  const nodeOrder = ['flame1', 'sprout1', 'dew1', 'snow1', 'flame2', 'sprout2', 'dew2', 'flame3', 'snow2', 'crown'];
  const rarityRank: Record<string, number> = { N: 0, R: 1, SR: 2, SSR: 3 };
  const log: string[] = [];

  const claim = (): boolean => {
    for (const q of core.quests()) {
      if (q.status !== 'claimable') continue;
      const res = core.claimQuest(q.def.id);
      if (res.ok) {
        log.push(`claim ${q.def.id} -> +${res.value.stardust}星尘 +${res.value.dew}灵露`);
        return true;
      }
    }
    return false;
  };

  const merge = (): boolean => {
    for (const stack of core.cards()) {
      for (const lv of stack.levels) {
        if (lv.level >= MAX_CARD_LEVEL || lv.count < 2) continue;
        const res = core.merge(stack.def.id, lv.level);
        if (res.ok) {
          log.push(`merge ${stack.def.id} Lv${lv.level}->Lv${lv.level + 1} (-${res.value.cost}灵露)`);
          return true;
        }
      }
    }
    return false;
  };

  const unlockNext = (): boolean => {
    for (const id of nodeOrder) {
      if (s.unlockedNodes.includes(id)) continue;
      if (!core.canUnlockNode(id).ok) continue;
      const res = core.unlockNode(id);
      if (res.ok) {
        log.push(`unlock ${id} (${JSON.stringify(TREE_NODE_MAP[id].cost)}) -> ${res.value.restorationPercent}%`);
        return true;
      }
    }
    return false;
  };

  const salvage = (): boolean => {
    // 1) 拆掉超过 5 片的 1 级堆叠（保留足够材料冲击 Lv3）
    for (const stack of core.cards()) {
      for (const lv of stack.levels) {
        if (lv.level === 1 && lv.count >= 6) {
          const res = core.dismantle(stack.def.id, 1, 1);
          if (res.ok) {
            log.push(`dismantle ${stack.def.id} Lv1 -> +${res.value.stardust}星尘`);
            return true;
          }
        }
      }
    }
    // 2) 拆掉多余的单张低稀有度 1 级忆叶（保留至少 3 种不同忆叶；不拆堆叠材料）
    const owned = core.cards().filter((c) => c.total > 0);
    const pendingDistinct = core.quests().find((q) => q.def.goal.type === 'distinctCards' && q.status !== 'claimed');
    const keepDistinct = pendingDistinct ? 3 : 1;
    const singles = owned
      .filter((c) => c.total === 1 && c.bestLevel === 1)
      .sort((a, b) => rarityRank[a.def.rarity] - rarityRank[b.def.rarity]);
    if (owned.length > keepDistinct && singles.length > 0) {
      const target = singles[0];
      const res = core.dismantle(target.def.id, 1, 1);
      if (res.ok) {
        log.push(`dismantle ${target.def.id} Lv1 -> +${res.value.stardust}星尘`);
        return true;
      }
    }
    return false;
  };

  const drawOne = (): boolean => {
    if (manual.stop) return false;
    if (core.canEmergencyDraw()) {
      const res = core.emergencyDraw();
      if (res.ok) {
        log.push(`emergency draw -> ${res.value.cards[0].id}(${res.value.cards[0].rarity})`);
        return true;
      }
      return false;
    }
    if (s.currencies.stardust < core.drawCost()) return false;
    const res = core.draw(1);
    if (res.ok) {
      log.push(`draw -> ${res.value.cards[0].id}(${res.value.cards[0].rarity})`);
      return true;
    }
    return false;
  };

  const manual = { stop: false };
  let steps = 0;
  while (steps < maxSteps) {
    steps += 1;
    if (claim()) continue;
    const done = core.quests().every((q) => q.status === 'claimed') && s.unlockedNodes.length === 11;
    if (done) break;

    const next = core.nextQuest();
    if (!next) break;
    const goal = next.def.goal;

    // 合成永远优先（推进合并数量、冲击 Lv3，并释放卡位）
    if (merge()) continue;

    if (goal.type === 'nodes' && next.progress < next.target) {
      if (unlockNext()) continue;
      if (salvage()) continue;
      // 资源不足：靠抽卡积累可分解的多余忆叶，再分解换星尘
      if (drawOne()) continue;
      break;
    }

    const needsCards =
      (goal.type === 'draws' || goal.type === 'distinctCards') && next.progress < next.target;
    if (needsCards) {
      if (drawOne()) continue;
      if (salvage()) continue;
      break;
    }

    // 其余任务（合并次数 / Lv3）：靠抽卡找同名卡
    if (drawOne()) continue;
    if (salvage()) continue;
    if (unlockNext()) continue;
    break;
  }
  return { core, steps, log };
}

describe('playthrough · 主线可通关性模拟', () => {
  const seeds = [1, 7, 42, 1024, 20261225];

  for (const seed of seeds) {
    it(`seed=${seed} 时可在合理步数内通关全部任务并复苏世界树`, () => {
      const { core, steps, log } = autoplay(seed);
      const s = core.state;
      const overview = core.overview();
      const tail = `\n最后 12 步:\n${log.slice(-12).join('\n')}\n当前: 星尘${s.currencies.stardust} 灵露${s.currencies.dew} 节点${s.unlockedNodes.join(',')} 任务${s.claimedQuests.length}/${QUESTS.length} 抽${s.stats.draws} 合${s.stats.merges}`;

      expect(s.unlockedNodes, `冠冕未唤醒${tail}`).toContain('crown');
      expect(overview.restoration.percent, `复苏度未达 100%${tail}`).toBe(100);
      expect(s.claimedQuests.length, `任务未全部领取${tail}`).toBe(QUESTS.length);
      expect(core.shouldPlayEnding()).toBe(true);
      expect(s.stats.draws).toBeGreaterThanOrEqual(10);
      expect(s.stats.merges).toBeGreaterThanOrEqual(4);
      expect(steps).toBeLessThan(4000);
    });
  }
});
