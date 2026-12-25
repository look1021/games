import { GameCore, detectDeadlock } from '../core';
import type { GameEvent, GameState, SceneName, VolumeDef } from '../core/types';
import { parseSave, serializeState, treeStageInfo } from '../core';
import { BALANCE, SAVE_KEY } from '../content/balance';
import { CONTENT } from '../content/registry';
import type { Platform, PointerSample } from '../platform/Platform';
import { Surface } from '../render/canvas';
import { COLOR, W, H, LAYOUT } from './theme';
import type { Scene } from '../render/scenes/Scene';
import { OpeningScene } from '../render/scenes/OpeningScene';
import { BackgroundScene } from '../render/scenes/BackgroundScene';
import { MergeScene } from '../render/scenes/MergeScene';
import { CardsScene } from '../render/scenes/CardsScene';
import { drawDock, dockTap } from '../render/ui/dock';
import { drawModal, modalTap } from '../render/ui/modal';
import { drawText } from '../render/primitives';

export type Modal =
  | { type: 'upgrade' }
  | { type: 'energy' }
  | { type: 'shop' }
  | { type: 'volume' }
  | { type: 'card'; cardId: string }
  | { type: 'resetConfirm' }
  | { type: 'summary'; title: string; lines: string[] }
  | { type: 'treeInfo' };

interface Toast {
  id: number;
  text: string;
  color: string;
  born: number;
  duration: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

const REASON_TEXT: Record<string, string> = {
  locked: '请先按引导操作',
  notEnoughEnergy: '能量不足，等待恢复或用宝石补充',
  noSpace: '棋盘已满，先合成腾出空间',
  empty: '',
  sameCell: '',
  notItem: '',
  frozenSource: '冰冻物品不能拖动',
  mismatch: '需要两个相同图案才能合成',
  maxLevel: '已是最高等级',
  notMother: '',
  motherFrozen: '点击左上角世界树唤醒母体',
  unknownCell: '',
};

const INFO_TEXT: Record<string, string> = {
  energyFull: '能量已满',
  notEnoughGold: '金币不足',
  maxLevel: '已达最高等级',
  rechargeLocked: '完成引导后可充值',
  unknownPack: '未知礼包',
  cardLocked: '卡片尚未解锁',
  cardAlreadyComplete: '卡片已集齐',
  cardNoMissing: '没有缺失的碎片',
  notEnoughRedundant: '冗余碎片不足（需 2 个）',
  volumeLocked: '该卷尚未解锁',
  volumeComingSoon: '敬请期待',
  noNextVolume: '暂无下一卷',
};

/** 游戏主控：主循环、场景路由、输入分发、弹窗/提示/粒子叠加层与自动存档。 */
export class Game {
  readonly core: GameCore;
  readonly platform: Platform;
  readonly surface: Surface;
  readonly scenes: Record<SceneName, Scene>;
  scene!: Scene;

  modal: Modal | null = null;
  dockOpen = false;
  pendingVolume: { volumeId: string; at: number } | null = null;
  deadlockShown = false;

  private toasts: Toast[] = [];
  private particles: Particle[] = [];
  private toastSeq = 1;
  private dirty = true;
  private rafId = 0;
  private lastFrame = 0;
  private lastTick = 0;
  private lastAutoSave = 0;
  private saveDirty = false;
  private saveAt = 0;
  private fadeStart = -1;
  private nowMs = 0;

  constructor(platform: Platform) {
    this.platform = platform;
    this.surface = new Surface(platform);
    const now = platform.now();
    this.nowMs = now;
    this.lastFrame = now;
    this.lastTick = now;
    this.lastAutoSave = now;
    const saved = parseSave(platform.storageGet(SAVE_KEY), now, BALANCE, CONTENT.firstVolumeId);
    this.core = new GameCore({ content: CONTENT, state: saved, now });

    this.scenes = {
      opening: new OpeningScene(this),
      background: new BackgroundScene(this),
      merge: new MergeScene(this),
      cards: new CardsScene(this),
    };

    platform.onPointer((p) => this.handlePointer(p));
    platform.onResize(() => {
      this.surface.measure();
      this.markDirty();
    });
    platform.onHide(() => this.saveNow());
    platform.onShow(() => {
      const t = this.platform.now();
      this.processEvents(this.core.tickEnergy(t), true);
      this.markDirty();
    });

    const startScene: SceneName = this.core.state.openingSeen ? 'background' : 'opening';
    this.scene = this.scenes[startScene];
    this.scene.enter();
    this.markDirty();
  }

  start(): void {
    this.rafId = this.platform.requestFrame(this.frame);
  }

  get state(): GameState {
    return this.core.state;
  }

  get volume(): VolumeDef {
    return this.core.volume;
  }

  now(): number {
    return this.nowMs;
  }

  markDirty(): void {
    this.dirty = true;
  }

  // ---------- 主循环 ----------
  private frame = (): void => {
    this.rafId = this.platform.requestFrame(this.frame);
    const now = this.platform.now();
    const dt = Math.min(64, Math.max(0, now - this.lastFrame));
    this.lastFrame = now;
    this.nowMs = now;

    // 能量恢复：最多每 500ms 结算一次
    if (now - this.lastTick >= 500) {
      this.lastTick = now;
      const events = this.core.tickEnergy(now);
      if (events.length > 0) this.processEvents(events, true);
    }

    // 自动存档：事件后 300ms 防抖 + 5s 定时兜底
    if (this.saveDirty && now - this.saveAt >= 300) {
      this.saveNow();
    } else if (now - this.lastAutoSave >= 5000) {
      this.lastAutoSave = now;
      this.saveNow();
    }

    this.update(now, dt);
    if (this.dirty) {
      this.dirty = false;
      this.draw(now);
    }
  };

  private update(now: number, dt: number): void {
    // 过渡淡入
    if (this.fadeStart >= 0) {
      if (now - this.fadeStart >= 240) this.fadeStart = -1;
      else this.dirty = true;
    }

    // 粒子
    if (this.particles.length > 0) {
      const k = dt / 16.67;
      for (const p of this.particles) {
        p.x += p.vx * k;
        p.y += p.vy * k;
        p.vy += 0.08 * k;
        p.life -= dt;
      }
      this.particles = this.particles.filter((p) => p.life > 0);
      this.dirty = true;
    }

    // Toast 过期
    if (this.toasts.length > 0) {
      const before = this.toasts.length;
      this.toasts = this.toasts.filter((t) => now - t.born < t.duration);
      if (this.toasts.length !== before || this.toasts.length > 0) this.dirty = true;
    }

    // 整卷完成后的自动进入下一卷
    if (this.pendingVolume && now >= this.pendingVolume.at && !this.modal) {
      const id = this.pendingVolume.volumeId;
      this.pendingVolume = null;
      const events = this.core.enterVolume(id, now);
      this.processEvents(events);
      if (this.scene.name !== 'merge') this.goScene('merge');
      else this.markDirty();
    }

    if (this.scene.name !== 'opening') {
      if (this.core.volume.tutorial?.enabled && this.state.tutorial.step < 5) this.dirty = true;
    }

    this.scene.update(now, dt);
    if (this.scene.needsAnimation()) this.dirty = true;
  }

  private draw(now: number): void {
    this.surface.begin(COLOR.bgDeep);
    try {
      this.scene.draw(this);
      if (this.scene.name !== 'opening') {
        drawDock(this, now);
        this.drawToasts(now);
        this.drawParticles();
      }
      if (this.modal) drawModal(this, now);
      if (this.fadeStart >= 0) {
        const alpha = Math.max(0, 1 - (now - this.fadeStart) / 240);
        if (alpha > 0) {
          this.surface.ctx.fillStyle = `rgba(3, 5, 12, ${alpha.toFixed(3)})`;
          this.surface.ctx.fillRect(0, 0, W, H);
        }
      }
    } finally {
      this.surface.end();
    }
  }

  // ---------- 输入分发 ----------
  private handlePointer(sample: PointerSample): void {
    const { x, y } = this.surface.toLogical(sample.x, sample.y);
    this.nowMs = this.platform.now();
    this.markDirty();

    if (this.fadeStart >= 0 && this.nowMs - this.fadeStart < 240) return;
    if (this.modal) {
      if (sample.kind === 'down') modalTap(this, x, y);
      return;
    }
    if (this.scene.name !== 'opening') {
      if (dockTap(this, sample.kind, x, y)) return;
    }
    if (sample.kind === 'down') this.scene.pointerDown(x, y);
    else if (sample.kind === 'move') this.scene.pointerMove(x, y);
    else if (sample.kind === 'up') this.scene.pointerUp(x, y);
    else this.scene.pointerCancel();
  }

  // ---------- 场景与弹窗 ----------
  goScene(name: SceneName): void {
    if (this.scene.name === name) {
      this.markDirty();
      return;
    }
    this.dockOpen = false;
    this.scene.exit();
    this.scene = this.scenes[name];
    this.scene.enter();
    this.fadeStart = this.platform.now();
    this.markDirty();
  }

  navigate(name: 'background' | 'merge' | 'cards'): void {
    if (name === 'cards' && !this.state.cardsUnlocked) {
      this.toast('完成第一卷后解锁卡片图鉴', COLOR.gold);
      return;
    }
    this.dockOpen = false;
    this.goScene(name);
  }

  openModal(modal: Modal): void {
    this.dockOpen = false;
    this.modal = modal;
    this.markDirty();
  }

  closeModal(): void {
    this.modal = null;
    this.markDirty();
  }

  // ---------- 提示、粒子、存档 ----------
  toast(text: string, color: string = COLOR.text, duration = 1900): void {
    if (!text) return;
    this.toasts.push({ id: this.toastSeq++, text, color, born: this.platform.now(), duration });
    if (this.toasts.length > 4) this.toasts.shift();
    this.markDirty();
  }

  burst(x: number, y: number, color: string, count = 12, speed = 2.4): void {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const v = speed * (0.5 + Math.random() * 0.9);
      const life = 380 + Math.random() * 320;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 0.4,
        life,
        maxLife: life,
        color,
        size: 1.6 + Math.random() * 2.6,
      });
    }
    this.markDirty();
  }

  private drawParticles(): void {
    const ctx = this.surface.ctx;
    for (const p of this.particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.5 + a * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  private drawToasts(now: number): void {
    if (this.toasts.length === 0) return;
    const ctx = this.surface.ctx;
    let y = 66;
    for (const t of this.toasts) {
      const age = now - t.born;
      const fadeIn = Math.min(1, age / 150);
      const fadeOut = Math.min(1, Math.max(0, (t.duration - age) / 260));
      const alpha = Math.min(fadeIn, fadeOut);
      const w = Math.min(W - 24, Math.max(160, this.measureToast(t.text) + 34));
      const x = (W - w) / 2;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(6, 12, 26, 0.92)';
      // 圆角胶囊
      const h = 34;
      const r = h / 2;
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.arc(x + w - r, y + r, r, -Math.PI / 2, Math.PI / 2);
      ctx.lineTo(x + r, y + h);
      ctx.arc(x + r, y + r, r, Math.PI / 2, Math.PI * 1.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = t.color;
      ctx.globalAlpha = alpha * 0.55;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.globalAlpha = alpha;
      drawText(ctx, t.text, W / 2, y + h / 2 + 1, 13, t.color, 'center', true);
      y += h + 6;
    }
    ctx.globalAlpha = 1;
  }

  private measureToast(text: string): number {
    const ctx = this.surface.ctx;
    ctx.font = `bold 13px "PingFang SC", "Microsoft YaHei", sans-serif`;
    return ctx.measureText(text).width;
  }

  scheduleSave(): void {
    this.saveDirty = true;
    this.saveAt = this.platform.now();
  }

  saveNow(): void {
    this.saveDirty = false;
    this.lastAutoSave = this.platform.now();
    try {
      this.platform.storageSet(SAVE_KEY, serializeState(this.state));
    } catch {
      // 存储不可用时静默忽略，不阻塞游戏
    }
  }

  // ---------- 核心命令包装 ----------
  spawnFromMother(cellIdx: number): GameEvent[] {
    const events = this.core.spawnFromMother(cellIdx, this.nowMs);
    this.processEvents(events);
    this.checkDeadlock();
    return events;
  }

  attemptMerge(from: number, to: number): GameEvent[] {
    const events = this.core.attemptMerge(from, to);
    this.processEvents(events);
    this.checkDeadlock();
    return events;
  }

  levelUp(): void {
    this.processEvents(this.core.levelUp(this.nowMs));
  }

  refillEnergy(): void {
    this.processEvents(this.core.refillEnergyWithGems(this.nowMs));
  }

  recharge(packId: string): void {
    this.processEvents(this.core.recharge(packId));
  }

  synthRedundant(cardId: string): void {
    this.processEvents(this.core.synthRedundant(cardId));
  }

  resetBoard(): void {
    this.processEvents(this.core.resetBoard());
  }

  enterVolume(volumeId: string): void {
    this.processEvents(this.core.enterVolume(volumeId, this.nowMs));
  }

  private checkDeadlock(): void {
    if (this.core.tutorialBlocking) return;
    const dead = detectDeadlock(this.core.board, this.core.volume);
    if (dead && !this.deadlockShown) {
      this.deadlockShown = true;
      this.toast('棋盘已满且无可合并，可点击重置棋盘', COLOR.red, 2600);
    } else if (!dead) {
      this.deadlockShown = false;
    }
  }

  /** 处理核心事件：提示、粒子、弹窗、自动进入下一卷、存档。 */
  processEvents(events: GameEvent[], silentSave = false): void {
    let changed = events.length > 0;
    for (const ev of events) {
      switch (ev.type) {
        case 'invalid': {
          const msg = REASON_TEXT[ev.reason];
          if (msg) this.toast(msg, COLOR.red);
          break;
        }
        case 'info': {
          let msg = INFO_TEXT[ev.code] ?? '操作无法完成';
          if (ev.code === 'notEnoughGems' && ev.detail) msg = `宝石不足，需要 ${ev.detail} 宝石`;
          this.toast(msg, COLOR.gold);
          break;
        }
        case 'spawn': {
          const motherColor = this.volume.mother.color;
          for (const idx of ev.cells) {
            const c = cellCenter(idx);
            this.burst(c.x, c.y, motherColor, 8, 1.9);
          }
          break;
        }
        case 'merge': {
          const item = CONTENT.getItem(ev.itemId);
          const c = cellCenter(ev.to);
          this.burst(c.x, c.y, item?.color ?? COLOR.cyan, ev.level >= 5 ? 22 : 12, ev.level >= 5 ? 3.2 : 2.4);
          break;
        }
        case 'tutorial': {
          this.markDirty();
          break;
        }
        case 'treeActivated': {
          this.burst(LAYOUT.treeX, LAYOUT.treeY, COLOR.gold, 18, 2.6);
          break;
        }
        case 'treeInfo': {
          this.openModal({ type: 'treeInfo' });
          break;
        }
        case 'treeStage': {
          const info = treeStageInfo(ev.stage);
          this.toast(`世界树成长至第 ${ev.stage} 阶段：${info.name}`, COLOR.green, 2600);
          break;
        }
        case 'cardUnlocked': {
          const card = CONTENT.getCard(ev.cardId);
          if (card) this.toast(`新卡片解锁：${card.title}`, COLOR.gold, 2800);
          break;
        }
        case 'cardShardSynth': {
          const card = CONTENT.getCard(ev.cardId);
          const shard = card?.shards[ev.shardIndex];
          if (shard) this.toast(`冗余合成：获得碎片「${shard.name}」`, COLOR.cyan, 2200);
          break;
        }
        case 'cardComplete': {
          const card = CONTENT.getCard(ev.cardId);
          this.toast(`卡片「${card?.title ?? ''}」集齐！奖励 +${ev.gems} 宝石`, COLOR.gold, 2800);
          break;
        }
        case 'taskComplete': {
          const task = CONTENT.getTask(ev.taskId);
          const parts: string[] = [];
          if (ev.reward.gold) parts.push(`+${ev.reward.gold} 金币`);
          if (ev.reward.gems) parts.push(`+${ev.reward.gems} 宝石`);
          this.toast(`任务完成：${task?.title ?? ''} ${parts.join(' ')}`, COLOR.gold, 2600);
          break;
        }
        case 'chapterComplete': {
          this.toast(`小卷达成！奖励 +${ev.bonusGold} 金币`, COLOR.gold, 2400);
          break;
        }
        case 'volumeComplete': {
          const vol = CONTENT.getVolume(ev.volumeId);
          this.burst(W / 2, H / 2, COLOR.gold, 36, 4);
          if (ev.nextVolumeId) {
            this.toast(`${vol?.title ?? ''} 完成！新的卷正在展开…`, COLOR.gold, 2400);
            this.pendingVolume = { volumeId: ev.nextVolumeId, at: this.nowMs + 1700 };
          } else {
            this.openModal({
              type: 'summary',
              title: '生命之树仍在生长',
              lines: [
                `${vol?.title ?? ''} 已全部完成。`,
                '任务奖励与卡片已全部结算，可继续合成与收集碎片。',
                '下一卷「海洋繁盛」正在孕育，敬请期待。',
              ],
            });
          }
          break;
        }
        case 'volumeEntered': {
          const vol = CONTENT.getVolume(ev.volumeId);
          if (ev.firstTime && vol) this.toast(`已开启 ${vol.title}`, COLOR.cyan, 2200);
          this.deadlockShown = false;
          break;
        }
        case 'levelUp': {
          this.toast(`升级成功！等级 ${ev.level}，能量上限 ${ev.maxEnergy}`, COLOR.cyan, 2400);
          break;
        }
        case 'gemRefill': {
          this.toast(`消耗 ${ev.cost} 宝石，能量已补满`, COLOR.cyan);
          break;
        }
        case 'recharge': {
          const pack = BALANCE.rechargePacks.find((p) => p.id === ev.packId);
          this.toast(`测试充值：${pack?.label ?? ''} +${ev.gems} 宝石（未产生真实扣费）`, COLOR.gold, 2400);
          break;
        }
        case 'boardReset': {
          this.deadlockShown = false;
          this.toast('棋盘已重置（不返还已消耗资源）', COLOR.cyan);
          break;
        }
        case 'energyTick': {
          break;
        }
      }
    }
    if (changed && !silentSave) this.scheduleSave();
    this.markDirty();
  }
}

function cellCenter(index: number): { x: number; y: number } {
  const col = index % LAYOUT.gridCols;
  const row = Math.floor(index / LAYOUT.gridCols);
  return {
    x: LAYOUT.gridX + col * LAYOUT.stride + LAYOUT.cell / 2,
    y: LAYOUT.gridY + row * LAYOUT.stride + LAYOUT.cell / 2,
  };
}

export { W, H };
