import type { CardDef } from '../core/types';

/** 第一卷 4 张卡片：达成 Lv2–Lv5 分别解锁。 */
export const V1_CARDS: CardDef[] = [
  {
    id: 'v1-card-bigbang',
    volumeId: 'v1',
    title: '宇宙大爆炸',
    subtitle: '一切的起点',
    icon: 'spark',
    color: '#ffb347',
    unlock: { type: 'item', itemId: 'v1-spark' },
    shards: [
      { name: '奇点闪光', desc: '无穷致密的奇点在瞬间绽放。', icon: 'spark' },
      { name: '暴涨瞬间', desc: '空间在极短时间里被拉伸到不可思议的尺度。', icon: 'galaxy' },
      { name: '第一缕光', desc: '光子挣脱束缚，宇宙第一次变得透明。', icon: 'photon' },
    ],
  },
  {
    id: 'v1-card-galaxy',
    volumeId: 'v1',
    title: '银河系',
    subtitle: '旋臂上的千亿星辰',
    icon: 'galaxy',
    color: '#8b7bff',
    unlock: { type: 'item', itemId: 'v1-galaxy' },
    shards: [
      { name: '旋臂星云', desc: '气体与尘埃在引力中旋转成旋臂。', icon: 'galaxy' },
      { name: '银心黑洞', desc: '银河中心沉睡的巨兽，牵引着整座星系。', icon: 'blackhole' },
      { name: '恒星摇篮', desc: '分子云深处，新的恒星正在点亮。', icon: 'nebula' },
    ],
  },
  {
    id: 'v1-card-solar',
    volumeId: 'v1',
    title: '太阳系',
    subtitle: '一颗恒星的家',
    icon: 'solar',
    color: '#ffd166',
    unlock: { type: 'item', itemId: 'v1-solar' },
    shards: [
      { name: '太阳', desc: '持续燃烧五十亿年的恒星之心。', icon: 'sun' },
      { name: '行星轨道', desc: '引力画下的完美椭圆。', icon: 'orbit' },
      { name: '蓝色行星', desc: '第三颗行星，恰好落在宜居带。', icon: 'earth' },
    ],
  },
  {
    id: 'v1-card-earth',
    volumeId: 'v1',
    title: '地球',
    subtitle: '生命的摇篮',
    icon: 'earth',
    color: '#4fd1ff',
    unlock: { type: 'item', itemId: 'v1-earth' },
    shards: [
      { name: '原始海洋', desc: '彗星与火山带来水，汇成最初的海洋。', icon: 'ocean' },
      { name: '第一缕氧', desc: '蓝藻的光合作用慢慢改写了大气。', icon: 'oxygen' },
      { name: '生命火花', desc: '热泉与雷电之间，有机分子开始自我复制。', icon: 'life' },
    ],
  },
];

/** 第二卷 6 张卡片：原始汤随卷开启解锁，其余按合成里程碑解锁。 */
export const V2_CARDS: CardDef[] = [
  {
    id: 'v2-card-soup',
    volumeId: 'v2',
    title: '原始汤',
    subtitle: '生命的原料库',
    icon: 'ocean',
    color: '#ff9d5c',
    unlock: { type: 'volumeEnter' },
    shards: [
      { name: '热泉喷口', desc: '海底热泉送来能量与矿物质。', icon: 'vent' },
      { name: '还原性大气', desc: '没有氧气，却充满甲烷与氨的世界。', icon: 'methane' },
      { name: '氨基酸', desc: '雷电与热泉让无机小分子变成有机小分子。', icon: 'molecule' },
    ],
  },
  {
    id: 'v2-card-molecule',
    volumeId: 'v2',
    title: '有机分子',
    subtitle: '生命的砖瓦',
    icon: 'molecule',
    color: '#7ee7c7',
    unlock: { type: 'item', itemId: 'v2-molecule' },
    shards: [
      { name: '氨基酸链', desc: '一个个氨基酸连成蛋白质的前身。', icon: 'molecule' },
      { name: '脂质膜', desc: '两亲分子自发围成小球，把世界分成内外。', icon: 'membrane' },
      { name: '核苷酸', desc: '能够记录信息的分子，遗传密码的雏形。', icon: 'helix' },
    ],
  },
  {
    id: 'v2-card-cell',
    volumeId: 'v2',
    title: '原始细胞',
    subtitle: '第一个生命单元',
    icon: 'cell',
    color: '#5ee0a0',
    unlock: { type: 'item', itemId: 'v2-cell' },
    shards: [
      { name: '细胞膜', desc: '一层薄膜把生命与外界隔开。', icon: 'membrane' },
      { name: '遗传物质', desc: 'RNA 与 DNA 让生命可以复制自己。', icon: 'helix' },
      { name: '原始代谢', desc: '摄取能量、排出废物，生命开始运转。', icon: 'metabolism' },
    ],
  },
  {
    id: 'v2-card-cyano',
    volumeId: 'v2',
    title: '蓝藻',
    subtitle: '给世界带来氧气',
    icon: 'cyano',
    color: '#3fd0d4',
    unlock: { type: 'item', itemId: 'v2-cyano' },
    shards: [
      { name: '叶绿素', desc: '捕捉阳光的绿色分子。', icon: 'cyano' },
      { name: '产氧光合', desc: '水被分解，氧气被释放到大气中。', icon: 'oxygen' },
      { name: '叠层石', desc: '蓝藻群落一层层堆积成古老的化石。', icon: 'stromatolite' },
    ],
  },
  {
    id: 'v2-card-eukaryote',
    volumeId: 'v2',
    title: '真核生物',
    subtitle: '内共生的奇迹',
    icon: 'eukaryote',
    color: '#7bff9e',
    unlock: { type: 'item', itemId: 'v2-eukaryote' },
    shards: [
      { name: '细胞核', desc: '遗传物质被核膜包裹，管理更有序。', icon: 'nucleus' },
      { name: '线粒体', desc: '被吞入的好氧细菌成为细胞的能量工厂。', icon: 'mito' },
      { name: '内共生', desc: '两个生命合而为一，演化出复杂细胞。', icon: 'symbiosis' },
    ],
  },
  {
    id: 'v2-card-multicellular',
    volumeId: 'v2',
    title: '多细胞生物',
    subtitle: '协作的黎明',
    icon: 'multicellular',
    color: '#b6ff7a',
    unlock: { type: 'item', itemId: 'v2-multicellular' },
    shards: [
      { name: '细胞黏附', desc: '分裂后的细胞不再分离，聚成群体。', icon: 'cluster' },
      { name: '分工分化', desc: '不同细胞承担不同职责：摄食、防御、繁殖。', icon: 'tissue' },
      { name: '生命之树', desc: '从单细胞到多细胞，演化之路越走越宽。', icon: 'tree' },
    ],
  },
];

export const ALL_CARDS: CardDef[] = [...V1_CARDS, ...V2_CARDS];
export const CARD_MAP: Record<string, CardDef> = Object.fromEntries(ALL_CARDS.map((c) => [c.id, c]));

export function getCard(id: string): CardDef | undefined {
  return CARD_MAP[id];
}

export function cardsForVolume(volumeId: string): CardDef[] {
  return ALL_CARDS.filter((c) => c.volumeId === volumeId);
}
