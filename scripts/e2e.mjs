// 《时间漫步》端到端验收：真实浏览器 + 真实指针输入驱动完整流程。
// 运行：npm run e2e（需先 npm run build）
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT, cellCenter, driver, driveToTarget, makeResults, startPreview } from './e2e-helpers.mjs';

const res = makeResults();
const check = res.check;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const skip = (name, ok, detail = '') => check(name, ok, detail);
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;

const CHAIN_V1 = ['v1-pebble', 'v1-spark', 'v1-galaxy', 'v1-solar', 'v1-earth'];
const CHAIN_V2 = ['v2-molecule', 'v2-cell', 'v2-cyano', 'v2-eukaryote', 'v2-multicellular'];

const server = await startPreview(4173);
const browser = await chromium.launch({ headless: true });

try {
  // ============================================================
  // A. 主流程：390×844 @2x，从开幕演出一路玩到第二卷通关
  // ============================================================
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const d = driver(page, 'main');
  await page.goto(server.url, { waitUntil: 'load' });
  await d.waitFor(() => !!globalThis.__TIMETRAVEL_GAME__ && globalThis.__TIMETRAVEL_GAME__.scene.name === 'opening', null, 5000, 'opening 启动');

  const elapsed = () =>
    page.evaluate(() => {
      const g = globalThis.__TIMETRAVEL_GAME__;
      if (g.scene.name !== 'opening') return 1e9;
      return g.now() - g.scenes.opening.startAt;
    });
  async function atElapsed(ms) {
    while ((await elapsed()) < ms) await sleep(40);
  }

  // 开幕演出：5 段 + 自动完成
  let s0 = await d.snap();
  check('开幕演出自动开始', s0.scene === 'opening' && s0.openingSeen === false);
  check('逻辑画布 390×844、DPR 上限 2x', near(s0.surface.cssW, 390) && near(s0.surface.cssH, 844) && s0.canvas.width === 780 && s0.canvas.height === 1688 && near(s0.surface.scale, 1));
  await atElapsed(600);
  await d.shot('opening-bigbang', 0);
  await atElapsed(2300);
  await d.shot('opening-expand', 0);
  await atElapsed(4000);
  await d.shot('opening-galaxy', 0);
  await atElapsed(5700);
  await d.shot('opening-solar', 0);
  await atElapsed(7400);
  await d.shot('opening-earth', 0);
  await d.waitFor(() => globalThis.__TIMETRAVEL_GAME__.scene.name === 'background', null, 4000, '开幕自动结束');
  let s = await d.snap();
  check('开幕 9 秒后自动进入背景界面并记录 openingSeen', s.scene === 'background' && s.openingSeen === true);

  // 背景界面（暗场前奏）
  await d.shot('background-prelude', 150);
  check('背景界面首页显示引导前奏（未进合成）', s.tutorialStep === 0 && s.currentVolumeId === 'v1' && s.gold === 0 && s.gems === 20 && s.energy === 40);

  // 悬浮导航：打开 → 进入合成
  await d.tap(46, 798);
  let sn = await d.snap();
  check('点击左下角悬浮按钮展开导航', sn.dockOpen === true);
  await d.shot('dock-open', 80);
  await d.tap(46, 670); // 展开项：背景(734)、合成(670)
  await d.waitFor(() => globalThis.__TIMETRAVEL_GAME__.scene.name === 'merge', null, 3000, '进入合成');
  s = await d.snap();
  check('通过导航进入合成界面并推进引导 0→1', s.scene === 'merge' && s.tutorialStep === 1 && s.tutorialBlocking === true);
  await d.shot('merge-tutorial-step1', 200);

  // 引导 1→2：点击世界树唤醒母体
  await d.tap(52, 112);
  await d.waitFor(() => globalThis.__TIMETRAVEL_GAME__.state.tutorial.step === 2, null, 2000, 'step2');
  s = await d.snap();
  const mother = s.cells.find((c) => c.kind === 'mother');
  check('点击世界树唤醒母体（引导 1→2）', s.tutorialStep === 2 && mother && mother.frozen === false && mother.i === 7 * 7 + 3);
  await d.shot('merge-tutorial-step2', 260);

  // 引导 2→3：点击母体生成碎石子
  const mc = cellCenter(mother.i);
  await d.tap(mc.x, mc.y);
  await d.waitFor(() => globalThis.__TIMETRAVEL_GAME__.state.tutorial.step === 3, null, 2000, 'step3');
  s = await d.snap();
  const spawned = s.cells.find((c) => c.kind === 'item' && c.itemId === 'v1-pebble');
  check('点击母体产出碎石子并扣能量（引导 2→3）', s.tutorialStep === 3 && !!spawned && s.energy === 38);
  await d.shot('merge-tutorial-step3', 260);

  // 引导 3→4：拖动碎石子到最近冰冻碎石子解冻
  const frozenPebbles = s.cells.filter((c) => c.kind === 'frozenItem' && c.itemId === 'v1-pebble');
  check('第一卷初始含 30 个冰冻碎石子', frozenPebbles.length === 30);
  const sc = cellCenter(spawned.i);
  let best = frozenPebbles[0];
  let bestD = 1e9;
  for (const f of frozenPebbles) {
    const p = cellCenter(f.i);
    const dd = Math.hypot(p.x - sc.x, p.y - sc.y);
    if (dd < bestD) {
      bestD = dd;
      best = f;
    }
  }
  const bc = cellCenter(best.i);
  await d.drag(sc.x, sc.y, bc.x, bc.y);
  await d.waitFor(() => globalThis.__TIMETRAVEL_GAME__.state.tutorial.step === 4, null, 3000, 'step4');
  s = await d.snap();
  const spark = s.cells.find((c) => c.kind === 'item' && c.itemId === 'v1-spark');
  const bigbang = s.cards['v1-card-bigbang'];
  const targetNow = s.cells.find((c) => c.i === best.i);
  check('拖拽碎石子到冰冻碎石子：目标格解冻为奇点火花（引导 3→4）', s.tutorialStep === 4 && !!spark && targetNow?.kind === 'item' && targetNow.itemId === 'v1-spark');
  check('首次合成解锁卡片「宇宙大爆炸」：2 碎片 + 2 冗余', bigbang && bigbang.unlocked === true && bigbang.collected.length === 2 && bigbang.redundant === 2 && !bigbang.complete);
  await d.shot('merge-tutorial-step4-spark', 300);

  // 引导第 4 步：一路合成到地球（全程真实点击 / 拖动）
  let capturedMid = false;
  const opsV1 = await driveToTarget(d, {
    chain: CHAIN_V1,
    targetId: 'v1-earth',
    frozenId: 'v1-pebble',
    label: 'v1-earth',
    onOp: async (_op, st) => {
      if (!capturedMid && st.cells.some((c) => c.kind === 'item' && c.itemId === 'v1-galaxy')) {
        capturedMid = true;
        await d.shot('merge-v1-galaxy', 220);
      }
    },
  });
  s = await d.snap();
  check('第一卷合出地球（真实合成链 15 次合并）', s.cells.some((c) => c.kind === 'item' && c.itemId === 'v1-earth') && opsV1 > 0, `ops=${opsV1}`);
  await d.shot('merge-v1-earth-complete', 350);
  check('第一卷整卷完成：任务/章节/世界树/卡片图鉴/解锁第二卷', s.volumeCompleted.v1 === true && s.tasks['v1-task-earth']?.completed === true && s.volumeProgress.v1.chaptersCompleted.length === 3 && s.worldTreeStage === 4 && s.cardsUnlocked === true && s.unlockedVolumes.includes('v2') && s.tutorialStep === 5);
  check('第一卷奖励结算：金币 80+3×20=140，宝石 20+5=25', s.gold === 140 && s.gems === 25, `gold=${s.gold}, gems=${s.gems}`);
  check('第一卷四张卡片全部解锁（各 2 碎片 + 2 冗余）', ['v1-card-bigbang', 'v1-card-galaxy', 'v1-card-solar', 'v1-card-earth'].every((id) => s.cards[id]?.unlocked && s.cards[id].collected.length === 2 && s.cards[id].redundant === 2));

  // 自动进入第二卷
  await d.waitFor(() => globalThis.__TIMETRAVEL_GAME__.state.currentVolumeId === 'v2', null, 4000, '自动进入 v2');
  await page.waitForTimeout(250);
  s = await d.snap();
  check('完成后自动进入第二卷「生命的诞生」', s.volumeId === 'v2' && s.currentVolumeId === 'v2' && s.tutorialStep === 5 && s.tutorialBlocking === false);
  check('第二卷无引导、进入即解锁「原始汤」卡片并发放 2 碎片 + 2 冗余', s.cards['v2-card-soup']?.unlocked === true && s.cards['v2-card-soup'].collected.length === 2 && s.cards['v2-card-soup'].redundant === 2);
  check('第二卷棋盘：母体 (3,6) + 24 个冰冻有机分子', s.cells.filter((c) => c.kind === 'frozenItem' && c.itemId === 'v2-molecule').length === 24 && s.cells.find((c) => c.kind === 'mother').i === 6 * 7 + 3);
  await d.shot('merge-v2-start', 200);

  // 第二卷：先合出原始细胞（60 金 + 2 宝石，章节 2-1）
  await driveToTarget(d, { chain: CHAIN_V2, targetId: 'v2-cell', frozenId: 'v2-molecule', label: 'v2-cell' });
  await page.waitForTimeout(200);
  s = await d.snap();
  check('第二卷任务①「原始细胞」完成（+60 金 +2 宝石）并解锁卡片', s.tasks['v2-task-cell']?.completed === true && s.cards['v2-card-cell']?.unlocked === true && s.gold === 140 + 60 + 20 && s.gems === 25 + 2, `gold=${s.gold}, gems=${s.gems}`);
  await d.shot('merge-v2-cell', 250);

  // 一路合出多细胞生物 → 第二卷通关（总结弹窗）
  await driveToTarget(d, { chain: CHAIN_V2, targetId: 'v2-multicellular', frozenId: 'v2-molecule', label: 'v2-multicellular' });
  await d.waitFor(() => { const g = globalThis.__TIMETRAVEL_GAME__; return g.modal && g.modal.type === 'summary'; }, null, 3000, '总结弹窗');
  s = await d.snap();
  check('第二卷三任务全部完成', ['v2-task-cell', 'v2-task-cyano', 'v2-task-multicellular'].every((id) => s.tasks[id]?.completed));
  check('第二卷三章节全部完成，金币 = 490，宝石 = 35', s.volumeProgress.v2.chaptersCompleted.length === 3 && s.gold === 490 && s.gems === 35, `gold=${s.gold}, gems=${s.gems}, ch=${s.volumeProgress.v2.chaptersCompleted}`);
  check('第二卷六张卡片全部解锁 + 世界树成长到阶段 5', Object.keys(s.cards).filter((k) => k.startsWith('v2-card-')).every((id) => s.cards[id]?.unlocked) && s.worldTreeStage === 5 && s.volumeCompleted.v2 === true);
  check('通关第二卷弹出总结面板「生命之树仍在生长」', s.modal.type === 'summary' && s.modal.title === '生命之树仍在生长');
  await d.shot('merge-v2-summary-modal', 200);
  await d.tap(195, 523); // 继续漫步
  await page.waitForTimeout(150);
  s = await d.snap();
  check('总结面板可关闭回到合成界面', s.modal === null && s.scene === 'merge');

  // ---------- B. 卡片界面：冗余合成（列表快捷 & 详情弹窗）、切卷、敬请期待 ----------
  await d.tap(46, 798);
  sn = await d.snap();
  check('第二卷通关后导航展开含「卡片」入口', sn.dockOpen === true);
  await d.shot('dock-open-cards', 80);
  await d.tap(46, 606); // 展开项：背景(734)、合成(670)、卡片(606)
  await d.waitFor(() => globalThis.__TIMETRAVEL_GAME__.scene.name === 'cards', null, 3000, '进入卡片');
  await page.waitForTimeout(200);
  s = await d.snap();
  check('卡片界面展示第二卷 6 张卡片且全部解锁', s.scene === 'cards' && s.volumeId === 'v2' && Object.keys(s.cards).filter((k) => k.startsWith('v2-card-')).length === 6);
  await d.shot('cards-v2', 150);

  // 列表右下角「冗余合成」快捷胶囊：原始汤 2 冗余 → 补 1 碎片 → 集齐 +10 宝石
  await d.tap(148, 254);
  await page.waitForTimeout(180);
  s = await d.snap();
  check('卡片列表快捷冗余合成：原始汤集齐并奖励 +10 宝石', s.cards['v2-card-soup'].complete === true && s.cards['v2-card-soup'].collected.length === 3 && s.cards['v2-card-soup'].redundant === 0 && s.gems === 45, `gems=${s.gems}`);
  await d.shot('cards-v2-after-soup', 150);

  // 点卡片主体 → 打开碎片详情弹窗 → 冗余合成机器（有机分子）
  await d.tap(286, 170);
  await page.waitForTimeout(200);
  s = await d.snap();
  check('点击卡片打开碎片详情弹窗', s.modal?.type === 'card' && s.modal.cardId === 'v2-card-molecule');
  await d.shot('card-detail-modal', 150);
  await d.tap(195, 573);
  await page.waitForTimeout(200);
  s = await d.snap();
  check('详情弹窗内冗余合成补齐第 3 碎片并 +10 宝石', s.cards['v2-card-molecule'].complete === true && s.cards['v2-card-molecule'].collected.length === 3 && s.cards['v2-card-molecule'].redundant === 0 && s.gems === 55, `gems=${s.gems}`);
  await d.shot('card-detail-complete', 150);
  await d.tap(195, 647);
  await page.waitForTimeout(150);
  s = await d.snap();
  check('详情弹窗可关闭', s.modal === null);

  // 切换卷 → 第一幕卷 → 卡片图鉴切到第一卷 4 张
  await d.tap(331, 31);
  await page.waitForTimeout(200);
  s = await d.snap();
  check('卡片界面右上「切换卷」打开卷选择面板', s.modal?.type === 'volume');
  await d.shot('volume-picker', 150);
  await d.tap(195, 285); // 第一卷行
  await page.waitForTimeout(220);
  s = await d.snap();
  check('切卷到第一卷：卡片界面显示 4 张卡且全部解锁', s.modal === null && s.currentVolumeId === 'v1' && s.volumeId === 'v1' && s.scene === 'cards' && Object.keys(s.cards).filter((k) => k.startsWith('v1-card-')).length === 4);
  await d.shot('cards-v1', 150);
  // 第一卷卡片（2 行布局）快捷冗余合成
  await d.tap(148, 300);
  await page.waitForTimeout(180);
  s = await d.snap();
  check('第一卷卡片（两行布局）快捷冗余合成：宇宙大爆炸集齐 +10 宝石', s.cards['v1-card-bigbang'].complete === true && s.cards['v1-card-bigbang'].redundant === 0 && s.gems === 65, `gems=${s.gems}`);
  await d.shot('cards-v1-after-synth', 150);

  // 敬请期待 teaser
  await d.tap(331, 31);
  await page.waitForTimeout(160);
  await d.tap(195, 421); // 第 3 卷 teaser
  await page.waitForTimeout(160);
  s = await d.snap();
  check('未开放卷显示「敬请期待」且不关闭卷面板', s.modal?.type === 'volume' && s.toasts.some((t) => t.includes('敬请期待')));
  await d.shot('volume-teaser-toast', 100);
  await d.tap(195, 618); // 关闭卷面板
  await page.waitForTimeout(150);
  s = await d.snap();
  check('卷面板可关闭', s.modal === null);

  // ---------- C. 背景界面：完整星图、拖动、切卷、第二卷海洋图 ----------
  await d.tap(46, 798);
  await d.tap(46, 734); // 背景入口
  await d.waitFor(() => globalThis.__TIMETRAVEL_GAME__.scene.name === 'background', null, 3000, '进入背景');
  await page.waitForTimeout(260);
  s = await d.snap();
  check('背景界面显示第一卷完整星图（章节全通 + 切卷按钮）', s.scene === 'background' && s.volumeId === 'v1' && s.volumeCompleted.v1 === true);
  await d.shot('background-v1', 150);
  const bg1 = s.bg;
  await d.drag(195, 380, 195, 520, 8);
  await page.waitForTimeout(150);
  s = await d.snap();
  check('背景星图可拖动平移并保持边界内', Math.abs(s.bg.offsetY - bg1.offsetY) > 50 && s.bg.offsetY <= 0 && s.bg.offsetY >= 844 - 1688 * 0.68 - 1 && s.bg.offsetX <= 0 && s.bg.offsetX >= 390 - 780 * 0.68 - 1, `dy=${(s.bg.offsetY - bg1.offsetY).toFixed(1)} off=(${s.bg.offsetX.toFixed(1)},${s.bg.offsetY.toFixed(1)})`);
  await d.shot('background-v1-dragged', 100);

  await d.tap(331, 31);
  await page.waitForTimeout(180);
  s = await d.snap();
  check('背景界面「切换卷」打开卷选择面板', s.modal?.type === 'volume');
  await d.shot('background-volume-picker', 100);
  await d.tap(195, 353); // 第二卷行
  await page.waitForTimeout(320);
  s = await d.snap();
  check('背景界面切到第二卷「生命的诞生」海洋主题地图', s.modal === null && s.currentVolumeId === 'v2' && s.volumeId === 'v2' && s.scene === 'background');
  await d.shot('background-v2-ocean', 150);
  const bg2 = s.bg;
  await d.drag(260, 420, 160, 560, 8);
  await page.waitForTimeout(150);
  s = await d.snap();
  check('第二卷背景地图可拖动平移', Math.abs(s.bg.offsetX - bg2.offsetX) > 20 && Math.abs(s.bg.offsetY - bg2.offsetY) > 20 && s.bg.offsetX <= 0 && s.bg.offsetX >= 390 - 780 * 0.68 - 1 && s.bg.offsetY <= 0 && s.bg.offsetY >= 844 - 1688 * 0.68 - 1, `d=(${(s.bg.offsetX - bg2.offsetX).toFixed(1)},${(s.bg.offsetY - bg2.offsetY).toFixed(1)})`);
  await d.shot('background-v2-dragged', 100);

  // 返回合成界面（当前第二卷）
  await d.tap(46, 798);
  await d.tap(46, 670);
  await d.waitFor(() => globalThis.__TIMETRAVEL_GAME__.scene.name === 'merge', null, 3000, '回到合成');
  await page.waitForTimeout(220);
  s = await d.snap();
  check('从背景导航回合成界面，任务栏 3 个任务均完成', s.scene === 'merge' && s.volumeId === 'v2' && ['v2-task-cell', 'v2-task-cyano', 'v2-task-multicellular'].every((id) => s.tasks[id]?.completed));
  await d.shot('merge-v2-after-nav', 150);

  // ---------- D. 商店充值 / 宝石补能量 / 升级 / 世界树信息 / 能量不足 / 重置棋盘 ----------
  // 商店：宝石胶囊或购物车打开
  await d.tap(286, 26);
  await page.waitForTimeout(180);
  s = await d.snap();
  check('点击宝石胶囊打开商店面板', s.modal?.type === 'shop');
  await d.shot('shop-modal', 120);
  const gemsBeforePack = s.gems;
  await d.tap(195, 346); // 60 宝石小袋
  await page.waitForTimeout(180);
  s = await d.snap();
  check('测试充值小袋 +60 宝石到账', s.gems === gemsBeforePack + 60 && s.modal?.type === 'shop', `gems=${gemsBeforePack}→${s.gems}`);
  await d.shot('shop-after-pack', 120);
  await d.tap(195, 588); // 关闭
  await page.waitForTimeout(150);
  s = await d.snap();
  check('商店面板可关闭', s.modal === null);

  // 先消耗能量再宝石补满
  for (let i = 0; i < 3; i++) {
    await d.tap(195, 610); // 第二卷母体
    await page.waitForTimeout(130);
  }
  s = await d.snap();
  const energyAfterSpend = s.energy;
  check('点击母体连续产出一级分子并扣能量', s.cells.filter((c) => c.kind === 'item' && c.itemId === 'v2-molecule').length === 3 && energyAfterSpend <= 36, `energy=${energyAfterSpend}`);
  await d.tap(130, 26); // 能量胶囊
  await page.waitForTimeout(180);
  s = await d.snap();
  check('点击能量胶囊打开补能量面板', s.modal?.type === 'energy');
  await d.shot('energy-modal', 120);
  const gemsBeforeRefill = s.gems;
  const energyAtModal = s.energy;
  await d.tap(195, 492);
  await page.waitForTimeout(180);
  s = await d.snap();
  const refillCost = gemsBeforeRefill - s.gems;
  const expectCost = Math.max(1, Math.ceil((40 - energyAtModal) / 2));
  check('宝石补满能量：能量回满且按缺口扣宝石（1 宝石 = 2 能量）', s.energy === 40 && refillCost === expectCost, `energy=${energyAtModal}→${s.energy} cost=${refillCost} expect=${expectCost}`);
  await d.shot('energy-refilled', 120);
  await d.tap(195, 540);
  await page.waitForTimeout(150);

  // 金币升级
  await d.tap(41, 26); // 等级胶囊
  await page.waitForTimeout(180);
  s = await d.snap();
  check('点击等级胶囊打开升级面板', s.modal?.type === 'upgrade');
  await d.shot('upgrade-modal', 120);
  const goldBeforeUp = s.gold;
  await d.tap(195, 496);
  await page.waitForTimeout(200);
  s = await d.snap();
  check('升级到 Lv.2：扣 30 金币，能量上限 45 并回满，产出数 1', s.level === 2 && s.gold === goldBeforeUp - 30 && s.maxEnergy === 45 && s.energy === 45 && s.modal?.type === 'upgrade', `gold=${goldBeforeUp}→${s.gold}, max=${s.maxEnergy}`);
  await d.shot('upgrade-done', 150);
  await d.tap(195, 544);
  await page.waitForTimeout(150);
  s = await d.snap();
  check('升级面板可关闭', s.modal === null);

  // 世界树信息（非引导阶段点击世界树）
  await d.tap(52, 112);
  await page.waitForTimeout(200);
  s = await d.snap();
  check('点击世界树打开阶段信息面板', s.modal?.type === 'treeInfo');
  await d.shot('tree-info', 120);
  await d.tap(195, 560);
  await page.waitForTimeout(150);
  s = await d.snap();
  check('世界树信息面板可关闭', s.modal === null);

  // 能量不足（注入边界状态后点击母体）
  await page.evaluate(() => {
    const g = globalThis.__TIMETRAVEL_GAME__;
    g.state.energy = 1;
    g.state.energyUpdatedAt = g.now();
    g.markDirty();
  });
  await d.tap(195, 610);
  await page.waitForTimeout(220);
  s = await d.snap();
  check('能量不足时点母体：不产出、不扣能量并提示', s.energy === 1 && s.toasts.some((t) => t.includes('能量不足')) && s.cells.filter((c) => c.kind === 'item' && c.itemId === 'v2-molecule').length === 3);

  // 重置棋盘
  const beforeReset = s;
  await d.tap(321, 798);
  await page.waitForTimeout(180);
  s = await d.snap();
  check('点击「重置棋盘」弹出二次确认', s.modal?.type === 'resetConfirm');
  await d.shot('reset-confirm', 120);
  await d.tap(124, 478);
  await page.waitForTimeout(220);
  s = await d.snap();
  check('确认重置：棋盘清空回到初始冰冻布局，进度与资源保留', s.modal === null && s.cells.every((c) => c.kind === 'empty' || c.kind === 'mother' || c.kind === 'frozenItem') && s.cells.filter((c) => c.kind === 'frozenItem').length === 24 && s.cells.find((c) => c.kind === 'mother').frozen === false && s.gold === beforeReset.gold && s.gems === beforeReset.gems && s.level === 2 && s.worldTreeStage === 5 && s.cards['v2-card-soup'].complete === true);
  await d.shot('reset-done', 120);

  // ---------- E. 存档 / 刷新 / 离线能量 ----------
  const beforeReload = s;
  await page.evaluate(() => {
    const g = globalThis.__TIMETRAVEL_GAME__;
    g.state.energy = 20;
    g.state.energyUpdatedAt = Date.now() - 9000;
    g.saveNow();
  });
  await page.reload({ waitUntil: 'load' });
  await d.waitFor(() => !!globalThis.__TIMETRAVEL_GAME__ && globalThis.__TIMETRAVEL_GAME__.scene.name !== 'opening', null, 5000, '刷新恢复');
  await page.waitForTimeout(300);
  s = await d.snap();
  check('刷新后恢复存档进入背景界面（跳过已看过的开幕）', s.scene === 'background' && s.openingSeen === true);
  check('刷新后进度完整恢复（卷/等级/金币/宝石/卡片/任务/世界树）', s.currentVolumeId === 'v2' && s.level === 2 && s.gold === beforeReload.gold && s.gems === beforeReload.gems && s.worldTreeStage === 5 && s.cards['v2-card-soup'].complete === true && s.cards['v2-card-molecule'].complete === true && s.tasks['v2-task-multicellular']?.completed === true && s.volumeCompleted.v1 === true && s.volumeCompleted.v2 === true);
  check('离线能量恢复（离线 9 秒 +3 能量，且不超过上限）', s.energy >= 23 && s.energy <= 25, `energy=${s.energy}`);
  await d.shot('after-reload-background', 200);

  // 离线 12 小时：受 8 小时上限与能量上限约束，能量回满
  await page.evaluate(() => {
    const g = globalThis.__TIMETRAVEL_GAME__;
    g.state.energy = 0;
    g.state.energyUpdatedAt = Date.now() - 12 * 3600 * 1000;
    g.saveNow();
  });
  await page.reload({ waitUntil: 'load' });
  await d.waitFor(() => !!globalThis.__TIMETRAVEL_GAME__ && globalThis.__TIMETRAVEL_GAME__.scene.name !== 'opening', null, 5000, '离线12h恢复');
  await page.waitForTimeout(250);
  s = await d.snap();
  check('离线 12 小时（封顶 8 小时）后能量回满到 45', s.energy === 45 && s.level === 2, `energy=${s.energy}`);

  // 再回到合成界面确认可继续游玩
  await d.tap(46, 798);
  await d.tap(46, 670);
  await d.waitFor(() => globalThis.__TIMETRAVEL_GAME__.scene.name === 'merge', null, 3000, '刷新后回合成');
  await page.waitForTimeout(220);
  s = await d.snap();
  check('刷新后仍可在第二卷继续合成（棋盘就绪）', s.scene === 'merge' && s.volumeId === 'v2' && s.tutorialBlocking === false && s.cells.filter((c) => c.kind === 'frozenItem').length === 24);
  await d.shot('after-reload-merge', 150);
  check('主线页面无 JS 异常 / console.error', d.errors.length === 0, d.errors.slice(0, 3).join(' | '));
  await ctx.close();

  // ============================================================
  // F. 360×640 视口：等比缩放适配、跳过时机、充值锁定、引导（独立全新存档）
  // ============================================================
  const ctx2 = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3 });
  const page2 = await ctx2.newPage();
  const d2 = driver(page2, 'm360');
  await page2.goto(server.url, { waitUntil: 'load' });
  await d2.waitFor(() => !!globalThis.__TIMETRAVEL_GAME__ && globalThis.__TIMETRAVEL_GAME__.scene.name === 'opening', null, 5000, '360 开幕');
  const elapsed2 = () =>
    page2.evaluate(() => {
      const g = globalThis.__TIMETRAVEL_GAME__;
      if (g.scene.name !== 'opening') return 1e9;
      return g.now() - g.scenes.opening.startAt;
    });
  async function atElapsed2(ms) {
    while ((await elapsed2()) < ms) await sleep(40);
  }
  s = await d2.snap();
  const expectScale = Math.min(360 / 390, 640 / 844);
  check('360×640 等比缩放居中适配，DPR 上限 2（3x 设备输出 720×1280）', near(s.surface.scale, expectScale, 0.002) && near(s.surface.offsetX, (360 - 390 * expectScale) / 2, 0.5) && near(s.surface.offsetY, 0, 0.5) && s.canvas.width === 720 && s.canvas.height === 1280, `scale=${s.surface.scale.toFixed(3)} offsetX=${s.surface.offsetX.toFixed(1)}`);
  await atElapsed2(500);
  await d2.shot('opening', 0);
  // 1.5 秒前点击跳过无效
  await atElapsed2(1100);
  await d2.tap(342, 30);
  await page2.waitForTimeout(100);
  s = await d2.snap();
  check('开幕 1.5 秒前点击右上角不跳过', s.scene === 'opening' && s.openingSeen === false);
  // 1.5 秒后可跳过
  await atElapsed2(1750);
  await d2.tap(342, 30);
  await d2.waitFor(() => globalThis.__TIMETRAVEL_GAME__.scene.name === 'background', null, 2500, '360 跳过');
  s = await d2.snap();
  check('开幕 1.5 秒后可跳过进入背景', s.scene === 'background' && s.openingSeen === true);
  await d2.shot('background-prelude', 150);

  await d2.tap(46, 798);
  await d2.tap(46, 670);
  await d2.waitFor(() => globalThis.__TIMETRAVEL_GAME__.scene.name === 'merge', null, 3000, '360 进入合成');
  await page2.waitForTimeout(200);
  s = await d2.snap();
  check('360×640 进入合成界面引导第 1 步', s.scene === 'merge' && s.tutorialStep === 1);
  await d2.shot('merge-step1', 150);

  // 引导完成前充值锁定
  await d2.tap(286, 26);
  await page2.waitForTimeout(180);
  s = await d2.snap();
  check('360×640 商店面板可打开', s.modal?.type === 'shop' && s.gems === 20);
  await d2.shot('shop-locked', 120);
  await d2.tap(195, 346);
  await page2.waitForTimeout(180);
  s = await d2.snap();
  check('引导完成前充值被锁定（宝石不变并提示）', s.gems === 20 && s.modal?.type === 'shop' && s.toasts.some((t) => t.includes('完成引导后可充值')), `gems=${s.gems}`);
  await d2.shot('shop-locked-toast', 100);
  await d2.tap(195, 588);
  await page2.waitForTimeout(150);

  // 360 视口走完引导前 4 步（含拖拽）
  await d2.tap(52, 112);
  await d2.waitFor(() => globalThis.__TIMETRAVEL_GAME__.state.tutorial.step === 2, null, 2000, '360 step2');
  const m2 = (await d2.snap()).cells.find((c) => c.kind === 'mother');
  const mc2 = cellCenter(m2.i);
  await d2.tap(mc2.x, mc2.y);
  await d2.waitFor(() => globalThis.__TIMETRAVEL_GAME__.state.tutorial.step === 3, null, 2000, '360 step3');
  s = await d2.snap();
  const sp2 = s.cells.find((c) => c.kind === 'item' && c.itemId === 'v1-pebble');
  const fz2 = s.cells.filter((c) => c.kind === 'frozenItem' && c.itemId === 'v1-pebble');
  const from2 = cellCenter(sp2.i);
  let to2 = cellCenter(fz2[0].i);
  let md2 = 1e9;
  for (const f of fz2) {
    const p = cellCenter(f.i);
    const dd = Math.hypot(p.x - from2.x, p.y - from2.y);
    if (dd < md2) {
      md2 = dd;
      to2 = p;
    }
  }
  await d2.drag(from2.x, from2.y, to2.x, to2.y);
  await d2.waitFor(() => globalThis.__TIMETRAVEL_GAME__.state.tutorial.step === 4, null, 3000, '360 step4');
  s = await d2.snap();
  check('360×640 视口拖拽解冻成功并解锁首张卡片', s.tutorialStep === 4 && s.cells.some((c) => c.kind === 'item' && c.itemId === 'v1-spark') && s.cards['v1-card-bigbang']?.unlocked === true);
  await d2.shot('merge-step4', 220);
  check('360 视口页面无 JS 异常 / console.error', d2.errors.length === 0, d2.errors.slice(0, 3).join(' | '));
  await ctx2.close();

  // 主流程截图清单
  check('主流程无 JS 异常 / console.error', d.errors.length === 0, d.errors.slice(0, 3).join(' | '));
} catch (err) {
  console.error('E2E 异常：', err);
  res.check('E2E 执行未抛异常', false, String(err && err.stack ? err.stack.split('\n')[0] : err));
  res.rows[res.rows.length - 1].fatal = String(err && err.message ? err.message : err);
} finally {
  await browser.close();
  server.stop();
  const report = { ok: res.failed === 0, failed: res.failed, total: res.rows.length, rows: res.rows };
  writeFileSync(path.join(ROOT, 'artifacts/e2e-report.json'), JSON.stringify(report, null, 2));
  console.log(`\nE2E 结果：${report.ok ? 'ALL PASS' : 'FAILED'}（${report.total - report.failed}/${report.total}）`);
  process.exit(report.ok ? 0 : 1);
}
