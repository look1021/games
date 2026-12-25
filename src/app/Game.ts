import {
  Core,
  CUTSCENE_LINES,
  ENDING_LINES,
  parseSave,
  serializeSave,
} from '../core';
import type { CanvasLike, Platform } from '../platform/types';
import { Engine } from '../render/engine';
import { renderModal } from '../render/modals';
import { COLORS, LOGICAL_WIDTH, clamp, font, rgba } from '../render/theme';
import { fillRoundRect, text } from '../render/ui';
import { HubScene } from '../render/scenes/HubScene';
import { CardsScene } from '../render/scenes/CardsScene';
import { TreeScene } from '../render/scenes/TreeScene';
import { CutsceneScene } from '../render/scenes/CutsceneScene';
import type { AppApi, ModalState, Scene, SceneId, ToastKind } from '../render/types';

export const SAVE_KEY = 'lumen.worldtree.save.v1';

interface ToastItem {
  message: string;
  kind: ToastKind;
  start: number;
  life: number;
}

/** 游戏主控：连接核心逻辑、渲染引擎、场景/弹窗与存档 */
export class Game implements AppApi {
  readonly core: Core;
  readonly engine: Engine;
  private readonly platform: Platform;
  private readonly storageKey: string;
  private readonly hubScene = new HubScene();
  private readonly cardsScene = new CardsScene();
  private readonly treeScene = new TreeScene();
  private cutsceneScene: CutsceneScene | null = null;
  private toasts: ToastItem[] = [];
  private timeSec = 0;
  private lastNow = 0;
  private running = false;

  sceneId: SceneId = 'hub';
  modal: ModalState | null = null;

  constructor(platform: Platform, canvas: CanvasLike, storageKey = SAVE_KEY) {
    this.platform = platform;
    this.storageKey = storageKey;
    this.engine = new Engine(platform, canvas);

    const raw = platform.storage.getItem(storageKey);
    const parsed = parseSave(raw);
    let loadError: string | null = null;
    if (parsed.ok) {
      this.core = new Core(parsed.save.state);
    } else {
      this.core = Core.newGame(Date.now());
      if (raw != null && raw.trim() !== '') loadError = parsed.error;
    }

    platform.onResize(() => this.engine.resize());
    this.engine.bindInput();

    if (!this.core.state.flags.cutsceneSkipped) {
      this.startOpening();
    } else {
      this.sceneId = 'hub';
    }
    if (loadError) {
      this.toast(`存档读取失败（${loadError}），已开启新的旅程`, 'warn');
    }
    this.running = true;
    this.lastNow = platform.now();
    platform.requestFrame((time) => this.frame(time));
  }

  /** 开始播放开场演出 */
  private startOpening(): void {
    this.sceneId = 'cutscene';
    this.modal = null;
    this.cutsceneScene = new CutsceneScene({
      lines: CUTSCENE_LINES,
      kind: 'opening',
      onDone: () => {
        this.core.state.flags.cutsceneSkipped = true;
        this.cutsceneScene = null;
        this.sceneId = 'hub';
        this.save();
        this.toast('欢迎，拾光者。世界树在等你。', 'ok');
      },
    });
  }

  /** 开始播放结局演出（仅在冠冕唤醒后触发一次） */
  private startEnding(): void {
    this.sceneId = 'ending';
    this.modal = null;
    this.cutsceneScene = new CutsceneScene({
      lines: ENDING_LINES,
      kind: 'ending',
      onDone: () => {
        this.core.markEndingSeen();
        this.cutsceneScene = null;
        this.sceneId = 'hub';
        this.save();
        this.toast('世界树完全复苏！可继续收集全部 16 种忆叶', 'ok');
      },
    });
  }

  // ---------------- AppApi ----------------

  go(scene: SceneId): void {
    if (scene === 'cutscene' || scene === 'ending') return;
    if (scene === this.sceneId) {
      this.modal = null;
      return;
    }
    this.sceneId = scene;
    this.modal = null;
  }

  save(): void {
    try {
      this.platform.storage.setItem(this.storageKey, serializeSave(this.core.state));
    } catch {
      /* 存储失败不阻断游戏 */
    }
  }

  toast(message: string, kind: ToastKind = 'info'): void {
    this.toasts.push({ message, kind, start: this.timeSec, life: 2.8 });
    if (this.toasts.length > 4) this.toasts.shift();
  }

  closeModal(): void {
    this.modal = null;
  }

  openCardModal(cardId: string): void {
    this.modal = { kind: 'card', cardId };
  }

  openNodeModal(nodeId: string): void {
    this.modal = { kind: 'node', nodeId };
  }

  draw(count: number): void {
    const res = this.core.draw(count);
    if (!res.ok) {
      this.toast(res.reason, 'warn');
      return;
    }
    this.save();
    const { cards, cost, refund } = res.value;
    this.modal = { kind: 'draw', cards, cost, refund, emergency: false };
    const best = cards.find((c) => c.rarity === 'SSR') ?? cards.find((c) => c.rarity === 'SR');
    if (best) this.toast(`祈愿回响：获得了「${best.rarity === 'SSR' ? '传说' : '史诗'}」忆叶！`, 'ok');
  }

  emergencyDraw(): void {
    const res = this.core.emergencyDraw();
    if (!res.ok) {
      this.toast(res.reason, 'warn');
      return;
    }
    this.save();
    this.modal = { kind: 'draw', cards: res.value.cards, cost: 0, refund: 0, emergency: true };
    this.toast('曦木的怜悯：赠予你一片忆叶', 'ok');
  }

  mergeCard(cardId: string, level: number): void {
    const res = this.core.merge(cardId, level);
    if (!res.ok) {
      this.toast(res.reason, 'warn');
      return;
    }
    this.save();
    const def = this.core.cards().find((c) => c.def.id === cardId)?.def;
    this.toast(`合成成功：「${def?.name ?? cardId}」升至 Lv.${res.value.toLevel}（战力 ${res.value.powerAfter}）`, 'ok');
  }

  dismantleCard(cardId: string, level: number): void {
    const res = this.core.dismantle(cardId, level, 1);
    if (!res.ok) {
      this.toast(res.reason, 'warn');
      return;
    }
    this.save();
    this.toast(`分解 Lv.${level} 忆叶，获得 ${res.value.stardust} 星尘`, 'ok');
  }

  unlockNode(nodeId: string): void {
    const res = this.core.unlockNode(nodeId);
    if (!res.ok) {
      this.toast(res.reason, 'warn');
      return;
    }
    this.save();
    this.modal = null;
    this.toast(`已唤醒「${res.value.def.name}」，世界树复苏度 ${res.value.restorationPercent}%`, 'ok');
    if (this.core.shouldPlayEnding()) {
      this.startEnding();
    }
  }

  // ---------------- 渲染循环 ----------------

  private currentScene(): Scene {
    if (this.sceneId === 'cutscene' || this.sceneId === 'ending') {
      return this.cutsceneScene ?? this.hubScene;
    }
    if (this.sceneId === 'cards') return this.cardsScene;
    if (this.sceneId === 'tree') return this.treeScene;
    return this.hubScene;
  }

  private frame(_time: number): void {
    if (!this.running) return;
    const now = this.platform.now();
    const dt = Math.min(0.1, Math.max(0, (now - this.lastNow) / 1000));
    this.lastNow = now;
    this.timeSec += dt;
    // CutsceneScene 依赖与 lineStart 同一时钟，因此传入真实秒数
    const t = this.timeSec;

    const ctx = this.engine.beginFrame();
    this.currentScene().render(this.engine, this, t);
    if (this.modal) renderModal(this.engine, this, this.modal, t);
    this.renderToasts(ctx, t);

    this.platform.requestFrame((time) => this.frame(time));
  }

  private renderToasts(ctx: CanvasRenderingContext2D, t: number): void {
    this.toasts = this.toasts.filter((item) => t - item.start < item.life);
    this.toasts.forEach((item, i) => {
      const age = t - item.start;
      const alpha = clamp(Math.min(age / 0.2, (item.life - age) / 0.4), 0, 1);
      // 提示悬浮在底部导航栏上方，新提示在最下方
      const y = 1104 - (this.toasts.length - 1 - i) * 54;
      const color = item.kind === 'ok' ? COLORS.ok : item.kind === 'warn' ? COLORS.danger : COLORS.gold;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = font(22, 500);
      const w = Math.min(640, ctx.measureText(item.message).width + 56);
      const x = (LOGICAL_WIDTH - w) / 2;
      fillRoundRect(ctx, x, y, w, 46, 23, 'rgba(10, 16, 38, 0.94)', rgba(color, 0.6), 1.5);
      text(ctx, item.message, LOGICAL_WIDTH / 2, y + 24, { size: 22, weight: 500, align: 'center', color });
      ctx.restore();
    });
  }

  // ---------------- 调试 / 自动化测试接口 ----------------

  /** 返回可序列化的游戏状态快照（供 e2e 断言） */
  debugState() {
    const core = this.core;
    const s = core.state;
    return {
      scene: this.sceneId,
      modal: this.modal ? this.modal.kind : null,
      currencies: { ...s.currencies },
      owned: { ...s.owned },
      unlockedNodes: [...s.unlockedNodes],
      claimedQuests: [...s.claimedQuests],
      pity: s.pity,
      flags: { ...s.flags },
      restoration: core.restoration(),
      overview: core.overview(),
      nextQuest: core.nextQuest()?.def.id ?? null,
      drawCost: core.drawCost(),
      stats: { ...s.stats },
    };
  }

  /** 当前帧登记的可点击热区（逻辑坐标 720×1280），供 e2e 精确点击 */
  debugHits() {
    return this.engine.debugHits();
  }

  stop(): void {
    this.running = false;
  }
}
