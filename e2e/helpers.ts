import { expect, type Page } from '@playwright/test';

export interface DebugState {
  scene: string;
  modal: string | null;
  currencies: { stardust: number; dew: number };
  owned: Record<string, number>;
  unlockedNodes: string[];
  claimedQuests: string[];
  pity: number;
  flags: { endingSeen: boolean; cutsceneSkipped: boolean };
  restoration: { percent: number; unlocked: number; total: number };
  overview: {
    chapter: number;
    chapterName: string;
    distinctCards: number;
    totalCards: number;
    maxLevel: number;
    totalPower: number;
    questsClaimed: number;
    questsTotal: number;
  };
  nextQuest: string | null;
  drawCost: number;
  stats: Record<string, number>;
}

export interface HitBox {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** 等待游戏启动并暴露调试接口 */
export async function waitForGame(page: Page): Promise<void> {
  await page.waitForFunction(() => !!window.__LUMEN__ && window.__LUMEN__.debugHits().length > 0);
}

export async function debugState(page: Page): Promise<DebugState> {
  return page.evaluate(() => window.__LUMEN__!.debugState() as DebugState);
}

export async function hits(page: Page): Promise<HitBox[]> {
  return page.evaluate(() => window.__LUMEN__!.debugHits());
}

/** 等待某个热区出现（例如弹窗打开后） */
export async function waitForHit(page: Page, id: string, timeout = 10_000): Promise<HitBox> {
  let found: HitBox | undefined;
  await expect
    .poll(
      async () => {
        found = (await hits(page)).find((h) => h.id === id);
        return !!found;
      },
      { timeout },
    )
    .toBe(true);
  return found!;
}

/** 将逻辑坐标（720×1280）换算为页面 CSS 坐标 */
export async function toCss(page: Page, lx: number, ly: number): Promise<{ x: number; y: number }> {
  return page.evaluate(
    ({ lx, ly }) => {
      const e = window.__LUMEN__!.engine;
      return { x: e.offX + lx * e.scale, y: e.offY + ly * e.scale };
    },
    { lx, ly },
  );
}

/** 点击逻辑坐标点 */
export async function clickLogical(page: Page, lx: number, ly: number): Promise<void> {
  const pos = await toCss(page, lx, ly);
  await page.mouse.click(pos.x, pos.y);
}

/** 通过热区 id 点击中心点（模拟真实触摸/鼠标） */
export async function tapHit(page: Page, id: string): Promise<HitBox> {
  const hit = await waitForHit(page, id);
  await clickLogical(page, hit.x + hit.w / 2, hit.y + hit.h / 2);
  return hit;
}

/** 截图并输出到 screenshots/ 目录 */
export async function shot(page: Page, name: string): Promise<void> {
  await page.waitForTimeout(260);
  await page.screenshot({ path: `screenshots/${name}.png` });
}

declare global {
  interface Window {
    __LUMEN__?: {
      debugState(): unknown;
      debugHits(): HitBox[];
      engine: { offX: number; offY: number; scale: number };
    };
  }
}
