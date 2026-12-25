import { GAME_SUBTITLE, GAME_TITLE } from '../../core';
import { COLORS, LOGICAL_HEIGHT, LOGICAL_WIDTH, clamp, easeOut, rgba } from '../theme';
import { button, drawStarfield, drawTreeSilhouette, text, wrapText } from '../ui';
import type { Engine } from '../engine';
import type { AppApi, Scene } from '../types';

export interface CutsceneOptions {
  lines: string[];
  /** opening：可跳过；ending：不可跳过，直接继续 */
  kind: 'opening' | 'ending';
  /** 全部台词播完后回调 */
  onDone: () => void;
}

/** 开场 / 结局演出：逐句淡入的旁白 + 世界树背景 */
export class CutsceneScene implements Scene {
  private readonly opts: CutsceneOptions;
  private index = 0;
  private lineStart = -1;
  private doneCalled = false;

  constructor(opts: CutsceneOptions) {
    this.opts = opts;
  }

  private advance(): void {
    if (this.index >= this.opts.lines.length - 1) {
      if (!this.doneCalled) {
        this.doneCalled = true;
        this.opts.onDone();
      }
      return;
    }
    this.index += 1;
    this.lineStart = -1;
  }

  private skip(): void {
    if (this.doneCalled) return;
    this.doneCalled = true;
    this.opts.onDone();
  }

  render(engine: Engine, app: AppApi, t: number): void {
    const { ctx } = engine;
    const { lines, kind } = this.opts;
    if (this.lineStart < 0) this.lineStart = t;
    const elapsed = t - this.lineStart;
    const line = lines[this.index] ?? '';
    const fadeIn = easeOut(elapsed / 0.9);
    const isOpening = kind === 'opening';
    const isFirstOpeningLine = isOpening && this.index === 0;

    // 背景
    const bg = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
    bg.addColorStop(0, '#050817');
    bg.addColorStop(0.6, '#0d1230');
    bg.addColorStop(1, '#1c1440');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    drawStarfield(ctx, t);
    const restoration = isOpening ? clamp(0.12 + this.index * 0.06, 0, 0.5) : 1;
    drawTreeSilhouette(ctx, t, restoration, !isOpening);

    // 全屏点击推进（先登记，跳过按钮后登记以优先响应）
    engine.hit({ id: 'cutscene-next', x: 0, y: 0, w: LOGICAL_WIDTH, h: LOGICAL_HEIGHT, onTap: () => this.advance() });

    // 标题
    if (isFirstOpeningLine) {
      text(ctx, GAME_TITLE, LOGICAL_WIDTH / 2, 250, {
        size: 64,
        weight: 700,
        serif: true,
        align: 'center',
        color: COLORS.goldSoft,
        alpha: fadeIn,
      });
      text(ctx, GAME_SUBTITLE, LOGICAL_WIDTH / 2, 312, {
        size: 20,
        align: 'center',
        color: COLORS.gold,
        alpha: fadeIn * 0.8,
      });
    } else {
      text(ctx, isOpening ? GAME_TITLE : '终章 · 曦光', LOGICAL_WIDTH / 2, 250, {
        size: isOpening ? 40 : 46,
        weight: 700,
        serif: true,
        align: 'center',
        color: COLORS.goldSoft,
        alpha: easeOut((t - 0) * 0.5) * 0.92,
      });
    }

    // 台词
    const textY = isFirstOpeningLine ? 548 : 520;
    const lineAlpha = fadeIn * (1 - clamp((elapsed - 3.6) / 1.2, 0, 0.35));
    wrapText(ctx, line, LOGICAL_WIDTH / 2, textY, 580, 48, {
      size: 34,
      weight: 500,
      serif: true,
      align: 'center',
      color: COLORS.text,
      alpha: lineAlpha,
    }, 4);

    // 进度点
    const total = lines.length;
    const dotGap = 26;
    const startX = LOGICAL_WIDTH / 2 - ((total - 1) * dotGap) / 2;
    for (let i = 0; i < total; i++) {
      ctx.beginPath();
      ctx.arc(startX + i * dotGap, 1120, i === this.index ? 6 : 4, 0, Math.PI * 2);
      ctx.fillStyle = i === this.index ? COLORS.gold : 'rgba(255, 255, 255, 0.22)';
      ctx.fill();
    }

    // 提示 / 按钮
    if (this.index < total - 1) {
      text(ctx, '轻触屏幕继续', LOGICAL_WIDTH / 2, 1170, {
        size: 20,
        color: rgba(COLORS.textMuted, 0.75),
        align: 'center',
        alpha: 0.6 + 0.4 * Math.sin(t * 3),
      });
    } else {
      button(engine, {
        id: 'cutscene-finish',
        x: LOGICAL_WIDTH / 2 - 140,
        y: 1150,
        w: 280,
        h: 68,
        label: isOpening ? '踏入圣所' : '回到世界树',
        variant: 'gold',
        active: true,
        fontSize: 28,
        onTap: () => this.advance(),
      });
    }

    if (isOpening) {
      button(engine, {
        id: 'cutscene-skip',
        x: LOGICAL_WIDTH - 140,
        y: 40,
        w: 112,
        h: 48,
        label: '跳过',
        variant: 'ghost',
        fontSize: 22,
        onTap: () => this.skip(),
      });
    }

    // 防止未使用告警：app 仅用于未来埋点
    void app;
  }
}
