/* 拾光·世界树 V2.3 — 棋盘布局、物品、配方、任务数据 */

import { COLS, ROWS } from "./config.js";

/* 第一卷 7×9：32 空格 + 30 冰冻格（碎石子 Lv1）+ 1 母体（闪电） */
export const ROWS_V1 = [
  "....FFF",
  "....MFF",
  "....FFF",
  "....FFF",
  "....FFF",
  "...FFFF",
  "....FFF",
  "..FFFFF",
  "...FFFF"
];

export const V1_MOTHER_POS = { r: 1, c: 4 };
export const V2_MOTHERS = [
  { r: 1, c: 1, kind: "cell" },
  { r: 3, c: 4, kind: "nerve" },
  { r: 6, c: 5, kind: "vessel" }
];

export const NAMES_DUST = {
  1: "碎石子",
  2: "星尘",
  3: "陨石",
  4: "原行星",
  5: "行星",
  6: "太阳系"
};

export const RECIPES = [
  { a: "cell", b: "nerve", out: "worm", name: "线虫", gold: 3 },
  { a: "worm", b: "vessel", out: "annelid", name: "环节动物", gold: 8 }
];

export const TASKS_V1 = [
  {
    id: "v1-1",
    gold: 1,
    title: "用母体产出 1 块碎石子（Lv1）",
    on: { event: "produce", kind: "dust" }
  },
  { id: "v1-2", gold: 1, title: "合成星尘（Lv2）", on: { event: "merge", kind: "dust", minLv: 2 } },
  { id: "v1-3", gold: 1, title: "合成陨石（Lv3）", on: { event: "merge", kind: "dust", minLv: 3 } },
  { id: "v1-4", gold: 1, title: "合成原行星（Lv4）", on: { event: "merge", kind: "dust", minLv: 4 } },
  { id: "v1-5", gold: 1, title: "合成行星（Lv5）", on: { event: "merge", kind: "dust", minLv: 5 } },
  { id: "v1-6", gold: 1, title: "合成太阳系（Lv6）", on: { event: "merge", kind: "dust", minLv: 6 } }
];

export const TASKS_V2 = [
  { id: "v2-1", gold: 5, title: "用细胞母体产出「细胞」", on: { event: "produce", kind: "cell" } },
  { id: "v2-2", gold: 5, title: "用神经母体产出「神经」", on: { event: "produce", kind: "nerve" } },
  { id: "v2-3", gold: 10, title: "合成「线虫」（细胞 + 神经）", on: { event: "recipe", out: "worm" } },
  { id: "v2-4", gold: 5, title: "用血管母体产出「血管」", on: { event: "produce", kind: "vessel" } },
  { id: "v2-5", gold: 15, title: "合成「环节动物」（线虫 + 血管）", on: { event: "recipe", out: "annelid" } }
];

export const MAX_LEVEL_BY_KIND = {
  dust: 6,
  cell: 3,
  nerve: 3,
  vessel: 3,
  worm: 1,
  annelid: 1
};

export const MOTHER_KIND_BY_VOLUME = {
  1: "dust",
  2: "cell"
};

export function tasksOfVolume(volume) {
  return volume === 1 ? TASKS_V1 : TASKS_V2;
}

export function itemName(kind, lv) {
  if (kind === "dust") return NAMES_DUST[lv] || "碎石子";
  if (kind === "cell") return lv > 1 ? "细胞 Lv" + lv : "细胞";
  if (kind === "nerve") return lv > 1 ? "神经 Lv" + lv : "神经";
  if (kind === "vessel") return lv > 1 ? "血管 Lv" + lv : "血管";
  if (kind === "worm") return "线虫";
  if (kind === "annelid") return "环节动物";
  return "部件";
}

export function maxLevelOf(kind) {
  return MAX_LEVEL_BY_KIND[kind] || 1;
}

export function findRecipe(k1, k2) {
  for (const r of RECIPES) {
    if ((r.a === k1 && r.b === k2) || (r.a === k2 && r.b === k1)) return r;
  }
  return null;
}

export { COLS, ROWS };
