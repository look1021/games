import type { BoardState, EngineConfig, GameEvent, GameState, VolumeDef } from './types';
import type { ContentRegistry } from './registry';
import { BALANCE } from '../content/balance';
import { createRng, type Rng } from './rng';
import { canLevelUp, gemRefillCost, maxEnergy, settleEnergy, spawnCount } from './economy';
import { applyMerge, buildBoard, cellPosition, findSpawnCells, resolveMerge } from './merge';
import { synthRedundantShard } from './cards';
import { createInitialState } from './save';
import { ensureVolumeProgress, noteItemObtained, unlockVolumeEnterCards } from './progression';
import { treeStageInfo } from './worldTree';

export interface GameCoreOptions {
  content: ContentRegistry;
  state?: GameState | null;
  cfg?: EngineConfig;
  rng?: Rng;
  now?: number;
}

/**
 * 游戏核心命令层：纯 TS、无 DOM/平台依赖。
 * 渲染层通过调用这些命令修改状态，并依据返回的事件播放动画与提示。
 */
export class GameCore {
  readonly cfg: EngineConfig;
  readonly content: ContentRegistry;
  readonly rng: Rng;
  state: GameState;

  constructor(opts: GameCoreOptions) {
    this.cfg = opts.cfg ?? BALANCE;
    this.content = opts.content;
    this.rng = opts.rng ?? createRng();
    const now = opts.now ?? Date.now();
    this.state = opts.state ?? createInitialState(this.cfg, this.content.firstVolumeId, now);
    // 确保当前卷棋盘存在（加载旧存档/初始存档）
    this.ensureBoard(this.state.currentVolumeId);
  }

  get volume(): VolumeDef {
    const vol = this.content.getVolume(this.state.currentVolumeId);
    if (!vol) throw new Error(`Unknown volume: ${this.state.currentVolumeId}`);
    return vol;
  }

  get board(): BoardState {
    return this.ensureBoard(this.state.currentVolumeId);
  }

  get energyMax(): number {
    return maxEnergy(this.state.level, this.cfg);
  }

  get tutorialBlocking(): boolean {
    return !!this.volume.tutorial?.enabled && this.state.tutorial.step < 5;
  }

  ensureBoard(volumeId: string): BoardState {
    let board = this.state.boards[volumeId];
    if (!board) {
      const vol = this.content.getVolume(volumeId);
      if (!vol) throw new Error(`Unknown volume: ${volumeId}`);
      board = buildBoard(vol, this.cfg.boardCols, this.cfg.boardRows);
      this.state.boards[volumeId] = board;
    }
    return board;
  }

  /** 每次 tick 结算能量恢复。 */
  tickEnergy(now: number): GameEvent[] {
    const gained = settleEnergy(this.state, now, this.cfg);
    return gained > 0 ? [{ type: 'energyTick', energy: this.state.energy }] : [];
  }

  /** 切换到合成界面时调用（引导 0 → 1）。 */
  enterMergeScene(): GameEvent[] {
    const vol = this.volume;
    if (vol.tutorial?.enabled && this.state.tutorial.step === 0) {
      this.state.tutorial.step = 1;
      return [{ type: 'tutorial', step: 1 }];
    }
    return [];
  }

  /** 点击世界树：引导第 1 步时唤醒母体，其余时候展示当前成长阶段。 */
  clickTree(): GameEvent[] {
    const vol = this.volume;
    if (vol.tutorial?.enabled && this.state.tutorial.step === 1) {
      this.state.tutorial.step = 2;
      const board = this.board;
      for (const cell of board.cells) {
        if (cell.kind === 'mother' && cell.frozen) cell.frozen = false;
      }
      return [{ type: 'treeActivated' }, { type: 'tutorial', step: 2 }];
    }
    const info = treeStageInfo(this.state.worldTreeStage);
    return [{ type: 'treeInfo', stage: info.stage, name: info.name }];
  }

  /** 点击母体：扣能量并在最近空格生成子部件。 */
  spawnFromMother(cellIdx: number, now: number): GameEvent[] {
    const vol = this.volume;
    const board = this.board;
    const cell = board.cells[cellIdx];
    if (!cell) return [{ type: 'invalid', reason: 'unknownCell', cell: cellIdx }];
    if (cell.kind !== 'mother') return [{ type: 'invalid', reason: 'notMother', cell: cellIdx }];
    if (cell.frozen) return [{ type: 'invalid', reason: 'motherFrozen', cell: cellIdx }];
    if (vol.tutorial?.enabled && this.state.tutorial.step < 2) {
      return [{ type: 'invalid', reason: 'locked', cell: cellIdx }];
    }

    settleEnergy(this.state, now, this.cfg);
    const cost = vol.mother.spawnCost;
    if (this.state.energy < cost) return [{ type: 'invalid', reason: 'notEnoughEnergy', cell: cellIdx }];

    const positions = findSpawnCells(board, cellIdx, spawnCount(this.state.level, this.cfg));
    if (positions.length === 0) return [{ type: 'invalid', reason: 'noSpace', cell: cellIdx }];

    this.state.energy -= cost;
    this.state.energyUpdatedAt = now;
    for (const p of positions) {
      board.cells[p] = { kind: 'item', itemId: vol.mother.spawnItemId };
    }

    const events: GameEvent[] = [
      { type: 'spawn', itemId: vol.mother.spawnItemId, cells: positions, cost },
    ];

    const result = noteItemObtained(this.state, vol, vol.mother.spawnItemId, this.cfg, this.content);
    events.push(...result.events);

    if (vol.tutorial?.enabled && this.state.tutorial.step === 2) {
      this.state.tutorial.step = 3;
      events.push({ type: 'tutorial', step: 3 });
    }
    return events;
  }

  /** 将 from 格的子部件合并到 to 格（普通-普通 或 普通-冰冻）。 */
  attemptMerge(from: number, to: number): GameEvent[] {
    const vol = this.volume;
    const board = this.board;
    const tutorialOn = !!vol.tutorial?.enabled;
    const step = this.state.tutorial.step;

    if (tutorialOn && step < 3) {
      return [{ type: 'invalid', reason: 'locked', cell: from }];
    }
    const resolution = resolveMerge(board, from, to, vol);
    if (!resolution.ok) {
      return [{ type: 'invalid', reason: resolution.reason, cell: from }];
    }
    // 引导第 3 步只允许把新生成的碎石子拖到冰冻碎片上解冻
    if (tutorialOn && step === 3 && !resolution.thawed) {
      return [{ type: 'invalid', reason: 'locked', cell: from }];
    }

    applyMerge(board, resolution);
    const events: GameEvent[] = [
      {
        type: 'merge',
        from,
        to,
        itemId: resolution.result.id,
        name: resolution.result.name,
        level: resolution.result.level,
        position: cellPosition(board.cols, to),
        thawed: resolution.thawed,
        synthesized: resolution.synthesized,
      },
    ];

    const result = noteItemObtained(this.state, vol, resolution.result.id, this.cfg, this.content);
    events.push(...result.events);

    if (tutorialOn) {
      if (result.volumeCompleted) {
        if (step < 5) {
          this.state.tutorial.step = 5;
          events.push({ type: 'tutorial', step: 5 });
        }
      } else if (step === 3) {
        this.state.tutorial.step = 4;
        events.push({ type: 'tutorial', step: 4 });
      }
    }
    return events;
  }

  /** 金币升级：提升能量上限并补满能量，按等级提高母体产出。 */
  levelUp(now: number): GameEvent[] {
    const check = canLevelUp(this.state, this.cfg);
    if (!check.ok) return [{ type: 'info', code: check.reason ?? 'notEnoughGold' }];
    this.state.gold -= check.cost;
    this.state.level += 1;
    this.state.energy = maxEnergy(this.state.level, this.cfg);
    this.state.energyUpdatedAt = now;
    return [
      {
        type: 'levelUp',
        level: this.state.level,
        maxEnergy: this.state.energy,
        spawnCount: spawnCount(this.state.level, this.cfg),
      },
    ];
  }

  /** 宝石补满能量（1 宝石 = 2 能量，向上取整，至少 1）。 */
  refillEnergyWithGems(now: number): GameEvent[] {
    settleEnergy(this.state, now, this.cfg);
    const max = maxEnergy(this.state.level, this.cfg);
    if (this.state.energy >= max) return [{ type: 'info', code: 'energyFull' }];
    const cost = gemRefillCost(this.state.energy, this.state.level, this.cfg);
    if (this.state.gems < cost) return [{ type: 'info', code: 'notEnoughGems', detail: String(cost) }];
    this.state.gems -= cost;
    this.state.energy = max;
    this.state.energyUpdatedAt = now;
    return [{ type: 'gemRefill', cost, energy: max }];
  }

  /** 模拟充值：引导完成前锁定，测试礼包直接到账。 */
  recharge(packId: string): GameEvent[] {
    if (this.tutorialBlocking) return [{ type: 'info', code: 'rechargeLocked' }];
    const pack = this.cfg.rechargePacks.find((p) => p.id === packId);
    if (!pack) return [{ type: 'info', code: 'unknownPack' }];
    this.state.gems += pack.gems;
    return [{ type: 'recharge', packId, gems: pack.gems }];
  }

  /** 冗余碎片合成：消耗 2 冗余，补第一个缺失碎片，集齐奖励 10 宝石。 */
  synthRedundant(cardId: string): GameEvent[] {
    const card = this.content.getCard(cardId);
    if (!card) return [{ type: 'info', code: 'cardLocked' }];
    const outcome = synthRedundantShard(this.state, card, this.cfg);
    if (!outcome.ok) return [{ type: 'info', code: outcome.info }];
    return outcome.events;
  }

  /** 重置当前卷棋盘（不返还资源，保留任务/卡片/世界树进度）。 */
  resetBoard(): GameEvent[] {
    const vol = this.volume;
    const board = buildBoard(vol, this.cfg.boardCols, this.cfg.boardRows);
    if (vol.tutorial?.enabled && this.state.tutorial.step >= 2 && this.state.tutorial.step < 5) {
      for (const cell of board.cells) {
        if (cell.kind === 'mother') cell.frozen = false;
      }
    }
    this.state.boards[vol.id] = board;
    return [{ type: 'boardReset', volumeId: vol.id }];
  }

  /** 切换卷（背景界面/合成界面卷切换入口）。 */
  enterVolume(volumeId: string, now: number): GameEvent[] {
    if (volumeId === this.state.currentVolumeId) return [];
    const vol = this.content.getVolume(volumeId);
    if (!vol) return [{ type: 'info', code: 'volumeComingSoon' }];
    if (!this.state.unlockedVolumes.includes(volumeId)) {
      return [{ type: 'info', code: 'volumeLocked' }];
    }
    const visitedBefore = !!this.state.volumeProgress[volumeId];
    this.state.currentVolumeId = volumeId;
    this.ensureBoard(volumeId);
    settleEnergy(this.state, now, this.cfg);
    ensureVolumeProgress(this.state, volumeId);
    const events: GameEvent[] = [{ type: 'volumeEntered', volumeId, firstTime: !visitedBefore }];
    if (!visitedBefore) {
      events.push(...unlockVolumeEnterCards(this.state, vol, this.cfg));
    }
    return events;
  }
}
