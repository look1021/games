export const EPOCHS = [
  {
    id: 'earth-birth',
    volume: 1,
    name: '第一卷 · 星球诞生',
    shortName: '星球诞生',
    era: '约 46 亿年前 · 冥古宙',
    nodes: [
      { id: 'v1-1', text: '提交 1 块碎石子（Lv1）', gold: 1, items: [{ kind: 'dust', level: 1, count: 1 }] },
      { id: 'v1-2', text: '提交 1 个星尘（Lv2）', gold: 1, items: [{ kind: 'dust', level: 2, count: 1 }] },
      { id: 'v1-3', text: '提交 1 个陨石（Lv3）', gold: 1, items: [{ kind: 'dust', level: 3, count: 1 }] },
      { id: 'v1-4', text: '提交 1 个原行星（Lv4）', gold: 1, items: [{ kind: 'dust', level: 4, count: 1 }] },
      { id: 'v1-5', text: '提交 1 个行星（Lv5）', gold: 1, items: [{ kind: 'dust', level: 5, count: 1 }] },
      { id: 'v1-6', text: '提交 1 个太阳系（Lv6）', gold: 1, items: [{ kind: 'dust', level: 6, count: 1 }] },
    ],
  },
  {
    id: 'life-birth',
    volume: 2,
    name: '第二卷 · 生命的诞生',
    shortName: '生命的诞生',
    era: '约 38–24 亿年前 · 太古宙',
    nodes: [
      { id: 'v2-1', text: '提交 1 个细胞（Lv1）', gold: 5, items: [{ kind: 'cell', level: 1, count: 1 }] },
      { id: 'v2-2', text: '提交 1 个神经（Lv1）', gold: 5, items: [{ kind: 'nerve', level: 1, count: 1 }] },
      { id: 'v2-3', text: '提交 1 条线虫（细胞 + 神经）', gold: 10, items: [{ kind: 'worm', level: 1, count: 1 }] },
      { id: 'v2-4', text: '提交 1 个血管（Lv1）', gold: 5, items: [{ kind: 'vessel', level: 1, count: 1 }] },
      { id: 'v2-5', text: '提交 1 条环节动物（线虫 + 血管）', gold: 15, items: [{ kind: 'annelid', level: 1, count: 1 }] },
    ],
  },
];

export function allNodes() {
  return EPOCHS.flatMap((epoch) => epoch.nodes);
}

export function allNodeIds() {
  return new Set(allNodes().map((node) => node.id));
}

export function epochById(epochId) {
  return EPOCHS.find((epoch) => epoch.id === epochId) || null;
}

export function epochOfVolume(volume) {
  return EPOCHS.find((epoch) => epoch.volume === volume) || EPOCHS[0];
}

export function nodesOfEpoch(epochId) {
  const epoch = epochById(epochId);
  return epoch ? epoch.nodes : [];
}

export function findNode(nodeId) {
  return allNodes().find((node) => node.id === nodeId) || null;
}
