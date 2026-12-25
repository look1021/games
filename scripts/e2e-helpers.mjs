// Playwright e2e 共用工具：逻辑坐标映射、点击/拖拽、状态读取、断言与截图。
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

export const ROOT = '/workspace';
export const SHOTS = path.join(ROOT, 'artifacts/screenshots');

export const GRID = { cols: 7, x: 29, y: 300, stride: 48, cell: 44 };

export function cellCenter(i) {
  const col = i % GRID.cols;
  const row = Math.floor(i / GRID.cols);
  return { x: GRID.x + col * GRID.stride + GRID.cell / 2, y: GRID.y + row * GRID.stride + GRID.cell / 2 };
}

export function makeResults() {
  const rows = [];
  let failed = 0;
  return {
    rows,
    get failed() {
      return failed;
    },
    check(name, ok, detail = '') {
      if (!ok) failed += 1;
      rows.push({ name, ok: !!ok, detail });
      console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
      return !!ok;
    },
  };
}

export async function startPreview(port = 4173) {
  mkdirSync(SHOTS, { recursive: true });
  const url = `http://127.0.0.1:${port}/`;
  const child = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
    cwd: ROOT,
    stdio: 'ignore',
  });
  const t0 = Date.now();
  while (Date.now() - t0 < 15000) {
    try {
      const res = await fetch(url);
      if (res.ok) return { url, stop: () => child.kill('SIGTERM') };
    } catch {
      // 未就绪
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  child.kill('SIGTERM');
  throw new Error('vite preview 启动超时');
}

/** 为单个 page 构造驱动器。 */
export function driver(page, prefix) {
  let shotSeq = 0;
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console.error: ${m.text()}`);
  });

  const snap = () =>
    page.evaluate(() => {
      const g = globalThis.__TIMETRAVEL_GAME__;
      if (!g) return null;
      const s = g.state;
      return {
        scene: g.scene.name,
        volumeId: g.volume.id,
        modal: g.modal,
        dockOpen: g.dockOpen,
        openingSeen: s.openingSeen,
        gold: s.gold,
        gems: s.gems,
        energy: s.energy,
        level: s.level,
        tutorialStep: s.tutorial.step,
        cardsUnlocked: s.cardsUnlocked,
        currentVolumeId: s.currentVolumeId,
        unlockedVolumes: [...s.unlockedVolumes],
        volumeCompleted: { ...s.volumeCompleted },
        worldTreeStage: s.worldTreeStage,
        tasks: JSON.parse(JSON.stringify(s.tasks)),
        cards: JSON.parse(JSON.stringify(s.cards)),
        volumeProgress: JSON.parse(JSON.stringify(s.volumeProgress)),
        tutorialBlocking: g.core.tutorialBlocking,
        maxEnergy: g.core.energyMax,
        cells: g.core.board.cells.map((c, i) => ({ ...c, i })),
        toasts: (g.toasts || []).map((t) => t.text),
        surface: {
          cssW: g.surface.cssW,
          cssH: g.surface.cssH,
          dpr: g.surface.dpr,
          scale: g.surface.scale,
          offsetX: g.surface.offsetX,
          offsetY: g.surface.offsetY,
        },
        canvas: { width: g.platform.canvas.width, height: g.platform.canvas.height },
        bg: g.scenes.background ? { offsetX: g.scenes.background.offsetX, offsetY: g.scenes.background.offsetY } : null,
      };
    });

  async function mapPoint(lx, ly) {
    return await page.evaluate(
      ([x, y]) => {
        const g = globalThis.__TIMETRAVEL_GAME__;
        const rect = document.getElementById('game-canvas').getBoundingClientRect();
        return {
          x: rect.left + g.surface.offsetX + x * g.surface.scale,
          y: rect.top + g.surface.offsetY + y * g.surface.scale,
        };
      },
      [lx, ly],
    );
  }

  async function tap(lx, ly) {
    const p = await mapPoint(lx, ly);
    await page.mouse.move(p.x, p.y);
    await page.mouse.down();
    await page.waitForTimeout(24);
    await page.mouse.up();
    await page.waitForTimeout(90);
  }

  async function drag(lx1, ly1, lx2, ly2, steps = 8) {
    const a = await mapPoint(lx1, ly1);
    const b = await mapPoint(lx2, ly2);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.waitForTimeout(30);
    for (let s = 1; s <= steps; s++) {
      await page.mouse.move(a.x + ((b.x - a.x) * s) / steps, a.y + ((b.y - a.y) * s) / steps);
      await page.waitForTimeout(18);
    }
    await page.waitForTimeout(30);
    await page.mouse.up();
    await page.waitForTimeout(120);
  }

  async function waitFor(fn, arg, timeout = 6000, label = '') {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      const v = await page.evaluate(fn, arg);
      if (v) return v;
      await page.waitForTimeout(70);
    }
    throw new Error(`waitFor 超时${label ? '：' + label : ''}`);
  }

  async function shot(name, settle = 60) {
    if (settle) await page.waitForTimeout(settle);
    shotSeq += 1;
    const file = `${String(shotSeq).padStart(2, '0')}-${prefix}-${name}.png`;
    await page.screenshot({ path: path.join(SHOTS, file) });
    return file;
  }

  return { page, snap, tap, drag, waitFor, shot, errors };
}

const isItem = (c, id) => c.kind === 'item' && c.itemId === id;
const isFrozen = (c, id) => c.kind === 'frozenItem' && c.itemId === id;

/**
 * 通过真实 UI 点击/拖动，从当前棋盘合成出指定目标物品。
 * chain: 5 级物品 id 数组（低级→高级）；frozenId: 初始冰冻物品（1 级）。
 * 决策：优先合并两个可移动的高等级同名物品；否则把可移动物品拖到同名冰冻格解冻；否则点击母体产出。
 */
export async function driveToTarget(d, { chain, targetId, frozenId, label = targetId, maxOps = 100, onOp }) {
  const highFirst = [...chain].reverse();
  for (let op = 0; op < maxOps; op++) {
    const s = await d.snap();
    if (s.cells.some((c) => isItem(c, targetId))) return op;
    const movable = new Map();
    for (const c of s.cells) {
      if (c.kind !== 'item') continue;
      if (!movable.has(c.itemId)) movable.set(c.itemId, []);
      movable.get(c.itemId).push(c.i);
    }
    let acted = false;
    // 1) 两个同名可移动物品 → 合并（高等级优先）
    for (const id of highFirst) {
      if (id === frozenId) continue;
      const list = movable.get(id) || [];
      if (list.length >= 2) {
        const a = cellCenter(list[0]);
        const b = cellCenter(list[1]);
        await d.tap(a.x, a.y);
        await d.tap(b.x, b.y);
        acted = true;
        break;
      }
    }
    if (!acted) {
      // 2) 可移动物品 + 同名冰冻格 → 解冻合并
      for (const id of highFirst) {
        const list = movable.get(id) || [];
        const frozen = s.cells.filter((c) => isFrozen(c, id));
        if (list.length >= 1 && frozen.length >= 1) {
          const a = cellCenter(list[0]);
          const b = cellCenter(frozen[0].i);
          await d.tap(a.x, a.y);
          await d.tap(b.x, b.y);
          acted = true;
          break;
        }
      }
    }
    if (!acted) {
      // 3) 点击母体产出 1 级子部件
      const mother = s.cells.find((c) => c.kind === 'mother');
      const p = cellCenter(mother.i);
      const before = s.energy;
      await d.tap(p.x, p.y);
      const s2 = await d.snap();
      if (s2.energy === before) throw new Error(`${label}: 母体产出失败（energy=${before}，toast=${s2.toasts.slice(-1)}）`);
      acted = true;
    }
    await d.page.waitForTimeout(140);
    if (onOp) await onOp(op, await d.snap());
  }
  throw new Error(`${label}: 超过 ${maxOps} 步仍未合成目标`);
}
