import { SCHOOLS, TREE_NODE_MAP, TREE_NODES } from '../../core';
import type { TreeNodeDef } from '../../core';
import { COLORS, LOGICAL_WIDTH, rgba } from '../theme';
import { drawStarfield, drawTreeSilhouette, panel, text } from '../ui';
import { drawNavBar, drawTopBar } from '../components';
import type { Engine } from '../engine';
import type { AppApi, Scene } from '../types';

interface NodePos {
  x: number;
  y: number;
}

const NODE_POS: Record<string, NodePos> = {
  root: { x: 360, y: 1004 },
  sprout1: { x: 148, y: 892 },
  sprout2: { x: 92, y: 652 },
  dew1: { x: 276, y: 764 },
  dew2: { x: 180, y: 522 },
  snow1: { x: 446, y: 764 },
  snow2: { x: 504, y: 514 },
  flame1: { x: 574, y: 892 },
  flame2: { x: 634, y: 678 },
  flame3: { x: 624, y: 432 },
  crown: { x: 360, y: 300 },
};

const CHAINS: Array<[string, string]> = [
  ['root', 'sprout1'],
  ['sprout1', 'sprout2'],
  ['root', 'dew1'],
  ['dew1', 'dew2'],
  ['root', 'snow1'],
  ['snow1', 'snow2'],
  ['root', 'flame1'],
  ['flame1', 'flame2'],
  ['flame2', 'flame3'],
];

const CROWN_EDGES: Array<[string, string]> = [
  ['sprout2', 'crown'],
  ['dew2', 'crown'],
  ['snow2', 'crown'],
  ['flame3', 'crown'],
];

const BRANCH_COLOR: Record<string, string> = {
  root: '#c9b37a',
  sprout: SCHOOLS.sprout.color,
  flame: SCHOOLS.flame.color,
  dew: SCHOOLS.dew.color,
  snow: SCHOOLS.snow.color,
  crown: '#ffe08a',
};

function nodeGlyph(def: TreeNodeDef): string {
  if (def.id === 'root') return '根';
  if (def.branch === 'crown') return '冕';
  return SCHOOLS[def.branch]?.glyph ?? '叶';
}

/** 世界树：11 个节点沿四枝分布，消耗资源唤醒并获得永久加成 */
export class TreeScene implements Scene {
  render(engine: Engine, app: AppApi, t: number): void {
    const { ctx } = engine;
    const core = app.core;
    const restoration = core.restoration();
    const unlocked = new Set(core.state.unlockedNodes);

    drawStarfield(ctx, t);
    drawTreeSilhouette(ctx, t, restoration.percent / 100, true);
    drawTopBar(engine, app);

    // 枝条连线
    const drawEdge = (from: string, to: string, color: string, lit: boolean, dashed = false) => {
      const a = NODE_POS[from];
      const b = NODE_POS[to];
      if (!a || !b) return;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo((a.x + b.x) / 2 + (b.x - a.x) * 0.08, (a.y + b.y) / 2, b.x, b.y);
      ctx.lineWidth = lit ? 6 : 3;
      ctx.strokeStyle = lit ? rgba(color, 0.75) : 'rgba(140, 152, 190, 0.22)';
      if (dashed) ctx.setLineDash([10, 10]);
      if (lit) {
        ctx.shadowColor = rgba(color, 0.6);
        ctx.shadowBlur = 12;
      }
      ctx.stroke();
      ctx.restore();
    };

    for (const [from, to] of CHAINS) {
      const def = TREE_NODE_MAP[to];
      const color = BRANCH_COLOR[def.branch] ?? COLORS.gold;
      drawEdge(from, to, color, unlocked.has(to));
    }
    for (const [from, to] of CROWN_EDGES) {
      drawEdge(from, to, COLORS.gold, unlocked.has('crown'), !unlocked.has('crown'));
    }

    // 节点
    const nodes = core.nodes();
    for (const node of nodes) {
      const def = node.def;
      const pos = NODE_POS[def.id];
      if (!pos) continue;
      const color = BRANCH_COLOR[def.branch] ?? COLORS.gold;
      const isUnlocked = node.status === 'unlocked';
      const isAvailable = node.status === 'available';
      const r = def.branch === 'crown' ? 48 : 42;
      const pulse = 0.5 + 0.5 * Math.sin(t * 2 + pos.x * 0.01);

      // 外圈光环
      if (isUnlocked || isAvailable) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, r + (isAvailable ? 8 + pulse * 4 : 7), 0, Math.PI * 2);
        ctx.strokeStyle = isUnlocked ? rgba(color, 0.45) : rgba(COLORS.gold, 0.4 + pulse * 0.35);
        ctx.lineWidth = isAvailable ? 3 : 2;
        if (isAvailable) ctx.setLineDash([8, 8]);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
      if (isUnlocked) {
        const g = ctx.createRadialGradient(pos.x, pos.y - r * 0.3, 4, pos.x, pos.y, r);
        g.addColorStop(0, rgba(color, 0.95));
        g.addColorStop(1, rgba(color, 0.42));
        ctx.fillStyle = g;
        ctx.shadowColor = rgba(color, 0.65);
        ctx.shadowBlur = 22;
      } else if (isAvailable) {
        ctx.fillStyle = 'rgba(22, 32, 68, 0.95)';
        ctx.shadowColor = 'rgba(255, 214, 107, 0.35)';
        ctx.shadowBlur = 12 + pulse * 8;
      } else {
        ctx.fillStyle = 'rgba(16, 22, 46, 0.9)';
      }
      ctx.fill();
      ctx.restore();

      ctx.beginPath();
      ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
      ctx.strokeStyle = isUnlocked ? rgba('#ffffff', 0.75) : isAvailable ? rgba(COLORS.gold, 0.85) : 'rgba(120, 132, 170, 0.3)';
      ctx.lineWidth = isUnlocked ? 3 : 2;
      ctx.stroke();

      text(ctx, nodeGlyph(def), pos.x, pos.y + 2, {
        size: def.branch === 'crown' ? 38 : 32,
        weight: 700,
        serif: true,
        align: 'center',
        color: isUnlocked ? '#10162e' : isAvailable ? COLORS.goldSoft : 'rgba(150, 163, 201, 0.55)',
      });

      // 名称
      text(ctx, def.name, pos.x, pos.y + r + 24, {
        size: 19,
        weight: 600,
        align: 'center',
        color: isUnlocked ? COLORS.goldSoft : isAvailable ? COLORS.text : COLORS.textDim,
      });

      engine.hit({
        id: `node-${def.id}`,
        x: pos.x - 54,
        y: pos.y - 54,
        w: 108,
        h: 116,
        onTap: () => app.openNodeModal(def.id),
      });
    }

    // 底部提示
    panel(ctx, 28, 1102, LOGICAL_WIDTH - 56, 52, { radius: 18, fill: 'rgba(10, 15, 36, 0.8)' });
    text(ctx, `已唤醒 ${restoration.unlocked} / ${restoration.total} 个节点 · 点击节点查看效果并唤醒`, LOGICAL_WIDTH / 2, 1129, {
      size: 20,
      color: COLORS.textMuted,
      align: 'center',
    });
    // 节点总数与实际定义同步校验（避免布局遗漏）
    if (TREE_NODES.some((n) => !NODE_POS[n.id])) {
      text(ctx, '部分节点缺失布局', 24, 1148, { size: 14, color: COLORS.danger });
    }
    drawNavBar(engine, app, 'tree');
  }
}
