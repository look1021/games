import { test, expect } from '@playwright/test';
import { clickLogical, debugState, shot, tapHit, waitForGame, waitForHit } from './helpers';

const SAVE_KEY = 'lumen.worldtree.save.v1';

test.describe('拾光·世界树 端到端流程', () => {
  test('开场演出 → 采摘 → 卡册合成 → 唤醒节点 → 领取任务 → 刷新持久化', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await waitForGame(page);

    // 1. 开场演出：逐句轻触推进到末句
    let s = await debugState(page);
    expect(s.scene).toBe('cutscene');
    await shot(page, '01-cutscene-opening');
    for (let i = 0; i < 4; i++) {
      await clickLogical(page, 360, 640);
      await page.waitForTimeout(200);
    }
    await waitForHit(page, 'cutscene-finish');
    await shot(page, '02-cutscene-last');
    await tapHit(page, 'cutscene-finish');
    await waitForHit(page, 'draw-1');

    // 2. 进入圣所
    s = await debugState(page);
    expect(s.scene).toBe('hub');
    expect(s.flags.cutsceneSkipped).toBe(true);
    expect(s.currencies).toEqual({ stardust: 45, dew: 15 });
    expect(s.nextQuest).toBe('q_draw1');
    await shot(page, '03-hub');

    // 3. 采摘 1 次
    await tapHit(page, 'draw-1');
    await waitForHit(page, 'modal-close');
    s = await debugState(page);
    expect(s.modal).toBe('draw');
    expect(s.stats.draws).toBe(1);
    expect(s.currencies.stardust).toBe(25);
    expect(Object.values(s.owned).reduce((a, b) => a + b, 0)).toBe(3);
    await shot(page, '04-draw-result');
    await tapHit(page, 'modal-close');
    await expect.poll(async () => (await debugState(page)).modal).toBeNull();

    // 4. 卡册：卡片详情与合成
    await tapHit(page, 'nav-cards');
    await waitForHit(page, 'card-n_sprout');
    expect((await debugState(page)).scene).toBe('cards');
    await shot(page, '05-cards');
    await tapHit(page, 'card-n_sprout');
    await waitForHit(page, 'merge-n_sprout-1');
    await shot(page, '06-card-detail');
    await tapHit(page, 'merge-n_sprout-1');
    await expect.poll(async () => (await debugState(page)).stats.merges).toBe(1);
    s = await debugState(page);
    expect(s.owned['n_sprout:2']).toBe(1);
    expect(s.currencies.dew).toBe(3);
    await shot(page, '07-after-merge');

    // 若 Lv1 仍有余量，额外验证分解
    let dismantleGain = 0;
    const hitIds = await page.evaluate(() => window.__LUMEN__!.debugHits().map((h) => h.id));
    if (hitIds.includes('dismantle-n_sprout-1')) {
      const before = (await debugState(page)).currencies.stardust;
      await tapHit(page, 'dismantle-n_sprout-1');
      await expect.poll(async () => (await debugState(page)).currencies.stardust).toBeGreaterThan(before);
      dismantleGain = (await debugState(page)).currencies.stardust - before;
    }
    await tapHit(page, 'modal-close');
    await expect.poll(async () => (await debugState(page)).modal).toBeNull();

    // 5. 世界树：查看节点并唤醒 sprout1
    await tapHit(page, 'nav-tree');
    await waitForHit(page, 'node-sprout1');
    expect((await debugState(page)).scene).toBe('tree');
    await shot(page, '08-tree');
    await tapHit(page, 'node-sprout1');
    await waitForHit(page, 'node-unlock');
    await shot(page, '09-node-detail');
    await tapHit(page, 'node-unlock');
    await expect.poll(async () => (await debugState(page)).unlockedNodes).toContain('sprout1');
    s = await debugState(page);
    expect(s.modal).toBeNull();
    expect(s.restoration.percent).toBe(18);
    await shot(page, '10-tree-unlocked');

    // 6. 回圣所领取两个已完成任务
    await tapHit(page, 'nav-hub');
    await waitForHit(page, 'quest-claim');
    await shot(page, '11-hub-claimable');
    await tapHit(page, 'quest-claim');
    await expect.poll(async () => (await debugState(page)).claimedQuests).toContain('q_draw1');
    await waitForHit(page, 'quest-claim');
    await tapHit(page, 'quest-claim');
    await expect.poll(async () => (await debugState(page)).claimedQuests).toContain('q_node1');
    s = await debugState(page);
    // 任务奖励受「初芽之恩」+25% 加成：q_draw1 → 25/5，q_node1 → 31/12
    expect(s.currencies).toEqual({ stardust: 56 + dismantleGain, dew: 20 });
    await shot(page, '12-hub-quests-claimed');

    // 7. 刷新页面验证存档持久化
    await page.reload();
    await waitForGame(page);
    s = await debugState(page);
    expect(s.scene).toBe('hub');
    expect(s.flags.cutsceneSkipped).toBe(true);
    expect(s.unlockedNodes).toContain('sprout1');
    expect(s.claimedQuests).toEqual(['q_draw1', 'q_node1']);
    expect(s.currencies).toEqual({ stardust: 56 + dismantleGain, dew: 20 });
    expect(s.owned['n_sprout:2']).toBe(1);
    await shot(page, '13-after-reload');
  });

  test('移动端竖屏适配与开场跳过', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await waitForGame(page);
    await shot(page, '14-mobile-cutscene');
    await tapHit(page, 'cutscene-skip');
    await waitForHit(page, 'draw-1');
    expect((await debugState(page)).scene).toBe('hub');
    await shot(page, '15-mobile-hub');
    await tapHit(page, 'draw-1');
    await waitForHit(page, 'modal-close');
    expect((await debugState(page)).stats.draws).toBe(1);
    await shot(page, '16-mobile-draw');
  });

  test('破产保护：曦木的怜悯免费采摘', async ({ page }) => {
    await page.addInitScript((key) => {
      const save = {
        version: 1,
        savedAt: Date.now(),
        state: {
          seed: 7,
          rngSeed: 7,
          createdAt: 1700000000000,
          currencies: { stardust: 0, dew: 0 },
          owned: {},
          unlockedNodes: ['root'],
          claimedQuests: [],
          pity: 0,
          stats: { draws: 0, merges: 0, dismantles: 0, questsClaimed: 0, totalStardustEarned: 0, totalDewEarned: 0 },
          flags: { endingSeen: false, cutsceneSkipped: true },
        },
      };
      localStorage.setItem(key, JSON.stringify(save));
    }, SAVE_KEY);
    await page.goto('/');
    await waitForGame(page);
    await waitForHit(page, 'draw-emergency');
    await shot(page, '17-emergency-hub');
    expect((await debugState(page)).scene).toBe('hub');
    await tapHit(page, 'draw-emergency');
    await waitForHit(page, 'modal-close');
    const s = await debugState(page);
    expect(s.modal).toBe('draw');
    expect(s.stats.draws).toBe(1);
    expect(s.currencies.stardust).toBe(0);
    expect(Object.values(s.owned).reduce((a, b) => a + b, 0)).toBe(1);
    await shot(page, '18-emergency-draw');
  });
});
