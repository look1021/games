import type { CardDef, CardProgress, EngineConfig, GameEvent, GameState, InfoCode } from './types';

/** 解锁一张卡片：发放 2 个不同碎片 + 2 个冗余碎片；已解锁则只累积冗余。 */
export function unlockCard(state: GameState, card: CardDef, cfg: EngineConfig): GameEvent[] {
  const existing = state.cards[card.id];
  if (existing?.unlocked) {
    existing.redundant += cfg.cardUnlockRedundant;
    return [];
  }
  const take = Math.min(cfg.cardUnlockShards, card.shards.length);
  const collected: number[] = [];
  for (let i = 0; i < take; i++) collected.push(i);
  const progress: CardProgress = {
    unlocked: true,
    collected,
    redundant: cfg.cardUnlockRedundant,
    complete: collected.length >= card.shards.length,
    rewardClaimed: false,
  };
  state.cards[card.id] = progress;
  const events: GameEvent[] = [
    { type: 'cardUnlocked', cardId: card.id, shards: [...collected], redundant: progress.redundant },
  ];
  if (progress.complete) events.push(...grantCardCompletion(state, card, progress, cfg));
  return events;
}

function grantCardCompletion(state: GameState, card: CardDef, progress: CardProgress, cfg: EngineConfig): GameEvent[] {
  progress.complete = true;
  if (progress.rewardClaimed) return [];
  progress.rewardClaimed = true;
  state.gems += cfg.cardCompleteGems;
  return [{ type: 'cardComplete', cardId: card.id, gems: cfg.cardCompleteGems }];
}

export type SynthRedundantOutcome = { ok: true; events: GameEvent[] } | { ok: false; info: InfoCode };

/**
 * 冗余碎片合成：消耗 2 个冗余碎片，优先按定义顺序补第一个缺失碎片槽。
 * 集齐后发放一次性宝石奖励。
 */
export function synthRedundantShard(state: GameState, card: CardDef, cfg: EngineConfig): SynthRedundantOutcome {
  const progress = state.cards[card.id];
  if (!progress?.unlocked) return { ok: false, info: 'cardLocked' };
  if (progress.complete) return { ok: false, info: 'cardAlreadyComplete' };
  if (progress.redundant < cfg.cardSynthRedundantCost) return { ok: false, info: 'notEnoughRedundant' };
  const missing: number[] = [];
  for (let i = 0; i < card.shards.length; i++) {
    if (!progress.collected.includes(i)) missing.push(i);
  }
  if (missing.length === 0) return { ok: false, info: 'cardNoMissing' };
  const shardIndex = missing[0];
  progress.redundant -= cfg.cardSynthRedundantCost;
  progress.collected.push(shardIndex);
  progress.collected.sort((a, b) => a - b);
  const cardComplete = progress.collected.length >= card.shards.length;
  const events: GameEvent[] = [
    { type: 'cardShardSynth', cardId: card.id, shardIndex, cardComplete },
  ];
  if (cardComplete) {
    events.push(...grantCardCompletion(state, card, progress, cfg));
  }
  return { ok: true, events };
}

/** 某张卡是否可执行冗余合成（用于 UI 按钮状态）。 */
export function canSynthRedundant(progress: CardProgress | undefined, cfg: EngineConfig): boolean {
  if (!progress?.unlocked || progress.complete) return false;
  return progress.redundant >= cfg.cardSynthRedundantCost;
}
