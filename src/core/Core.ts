import { STARTING_CURRENCIES, STARTER_CARDS } from './content';
import { canEmergencyDraw, collectAllCards, drawCardCost, drawCards, emergencyDrawCards, grantCard, type DrawOutcome } from './cards';
import { calcDismantleValue, dismantleCard, getModifiers, type DismantleOutcome } from './economy';
import { canMerge, mergeCard, mergeCost, type MergeOutcome } from './merge';
import { getProgressOverview, getRestoration, markEndingSeen, shouldPlayEnding, type ProgressOverview, type RestorationInfo } from './progress';
import { allQuestViews, claimQuest, currentChapter, nextQuestView, type ClaimOutcome, type QuestView } from './quests';
import { randomSeed } from './rng';
import { allNodeStates, canUnlockNode, nodeStatus, unlockNode, type UnlockOutcome } from './worldTree';
import type { GameState, Modifiers, Result } from './types';

export interface CoreSnapshot {
  state: GameState;
  mods: Modifiers;
  overview: ProgressOverview;
  restoration: RestorationInfo;
  chapter: number;
  quests: QuestView[];
  nextQuest: QuestView | null;
  drawCost: number;
  cards: ReturnType<typeof collectAllCards>;
  nodes: ReturnType<typeof allNodeStates>;
}

/** 纯逻辑门面：不依赖任何平台 API，供渲染层与测试共用 */
export class Core {
  state: GameState;

  constructor(state: GameState) {
    this.state = state;
  }

  static newGame(now = Date.now(), seed = randomSeed()): Core {
    const state: GameState = {
      seed,
      rngSeed: seed,
      createdAt: now,
      currencies: { ...STARTING_CURRENCIES },
      owned: {},
      unlockedNodes: ['root'],
      claimedQuests: [],
      pity: 0,
      stats: {
        draws: 0,
        merges: 0,
        dismantles: 0,
        questsClaimed: 0,
        totalStardustEarned: 0,
        totalDewEarned: 0,
      },
      flags: { endingSeen: false, cutsceneSkipped: false },
    };
    for (const starter of STARTER_CARDS) grantCard(state, starter.id, starter.level, starter.count);
    return new Core(state);
  }

  mods(): Modifiers {
    return getModifiers(this.state);
  }

  restoration(): RestorationInfo {
    return getRestoration(this.state);
  }

  overview(): ProgressOverview {
    return getProgressOverview(this.state);
  }

  chapter(): number {
    return currentChapter(this.state);
  }

  quests(): QuestView[] {
    return allQuestViews(this.state);
  }

  nextQuest(): QuestView | null {
    return nextQuestView(this.state);
  }

  cards(): ReturnType<typeof collectAllCards> {
    return collectAllCards(this.state);
  }

  nodes(): ReturnType<typeof allNodeStates> {
    return allNodeStates(this.state);
  }

  drawCost(): number {
    return drawCardCost(this.state);
  }

  /** 采摘 count 片忆叶 */
  draw(count = 1): Result<DrawOutcome> {
    return drawCards(this.state, count);
  }

  /** 是否触发破产保护「曦木的怜悯」 */
  canEmergencyDraw(): boolean {
    return canEmergencyDraw(this.state);
  }

  /** 免费采摘 1 片（破产保护） */
  emergencyDraw(): Result<DrawOutcome> {
    return emergencyDrawCards(this.state);
  }

  /** 合成升阶 */
  merge(cardId: string, level: number): Result<MergeOutcome> {
    return mergeCard(this.state, cardId, level);
  }

  canMerge(cardId: string, level: number): { ok: boolean; reason?: string; cost: number } {
    return canMerge(this.state, cardId, level);
  }

  mergeCost(level: number): number {
    return mergeCost(this.state, level);
  }

  dismantle(cardId: string, level: number, count = 1): Result<DismantleOutcome> {
    return dismantleCard(this.state, cardId, level, count);
  }

  dismantleValue(cardId: string, level: number): number {
    return calcDismantleValue(this.state, cardId, level);
  }

  nodeStatus(nodeId: string) {
    return nodeStatus(this.state, nodeId);
  }

  canUnlockNode(nodeId: string): { ok: boolean; reason?: string } {
    return canUnlockNode(this.state, nodeId);
  }

  unlockNode(nodeId: string): Result<UnlockOutcome> {
    return unlockNode(this.state, nodeId, (s) => getRestoration(s).percent);
  }

  claimQuest(questId: string): Result<ClaimOutcome> {
    return claimQuest(this.state, questId);
  }

  shouldPlayEnding(): boolean {
    return shouldPlayEnding(this.state);
  }

  markEndingSeen(): void {
    markEndingSeen(this.state);
  }

  snapshot(): CoreSnapshot {
    return {
      state: this.state,
      mods: this.mods(),
      overview: this.overview(),
      restoration: this.restoration(),
      chapter: this.chapter(),
      quests: this.quests(),
      nextQuest: this.nextQuest(),
      drawCost: this.drawCost(),
      cards: this.cards(),
      nodes: this.nodes(),
    };
  }
}
