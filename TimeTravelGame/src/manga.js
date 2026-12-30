export const MANGA_IMAGES = {
  'earth-birth': [
    {
      src: './assets/manga-earth-1.png',
      title: '星尘聚成地球',
      caption: '约 46 亿年前，年轻太阳周围的气体与尘埃在引力下碰撞、吸积，原行星盘里逐渐聚出一颗行星。',
    },
    {
      src: './assets/manga-earth-2.png',
      title: '熔岩地球与月球诞生',
      caption: '一次巨大撞击抛出的碎片聚成月球；冥古宙的地球被岩浆海覆盖，陨石雨仍不断落下。',
    },
  ],
  'life-birth': [
    {
      src: './assets/manga-life-1.png',
      title: '原始海洋与海底热泉',
      caption: '约 38 亿年前，冷却的海洋里出现海底热泉，有机分子在这里聚集，生命的火种悄悄点燃。',
    },
    {
      src: './assets/manga-life-2.png',
      title: '蓝细菌与氧气革命',
      caption: '蓝细菌用光合作用释放氧气；约 24 亿年前，游离氧开始在大气中积累，改变了整个星球。',
    },
  ],
};

export const INFO_BY_EPOCH = {
  'earth-birth': {
    title: '星球诞生',
    timeStatus: '约 46 亿年前 · 冥古宙（Hadean）',
    lead: '太阳刚刚诞生，原行星盘里还飘满了尘埃与气体。你正在用一次次合成，把散落的星尘聚成一颗真正的行星。',
    worldBase:
      '此刻的地球还是一片炽热的岩浆海，天空被尘埃与陨石雨笼罩；每一次时间线推进，都让这片混沌更接近一颗可以孕育生命的星球。',
    facts: [
      '地球约在 45.4 亿年前由年轻太阳周围的气体与尘埃碰撞、吸积形成。',
      '一次巨大撞击抛出的物质聚集形成了月球。',
      '冥古宙的地球表面被岩浆海覆盖，陨石撞击频繁。',
    ],
    sources: [
      {
        name: 'USGS FS 2007–3004《Age of the Earth》',
        quote: '地球与太阳系的年龄约为 45.4 亿年（4.54 Ga），由陨石与地球岩石的同位素定年得到。',
        url: 'https://pubs.usgs.gov/fs/2007/3004/',
      },
      {
        name: 'NASA · Moon Facts',
        quote: '月球被认为由一次巨大撞击（giant impact）抛出的物质聚集形成。',
        url: 'https://science.nasa.gov/moon/facts/',
      },
      {
        name: 'NASA · Earth Facts',
        quote: '地球是太阳系中唯一已知存在生命的天体，形成于约 45 亿年前。',
        url: 'https://science.nasa.gov/earth/facts/',
      },
    ],
  },
  'life-birth': {
    title: '生命的诞生',
    timeStatus: '约 38–24 亿年前 · 太古宙（Archean）',
    lead: '地表冷却，海洋形成。细胞、神经与血管般的原始结构开始出现，生命在海底热泉附近悄悄繁衍。',
    worldBase:
      '此刻的地球拥有温暖的原始海洋与浅海；海底热泉翻滚，蓝细菌在浅海铺开，慢慢把氧气释放进大气。',
    facts: [
      '最早被广泛确认的叠层石约形成于 34.8 亿年前（澳大利亚皮尔巴拉 Dresser 组）。',
      '约 24 亿年前，光合作用产生的游离氧开始在大气中积累，被称为大氧化事件。',
      '海底热泉附近的化学梯度，被认为可能是早期生命起源的能量来源之一。',
    ],
    sources: [
      {
        name: 'Nature (2006) · 皮尔巴拉 Dresser 组叠层石',
        quote: '澳大利亚皮尔巴拉地区 Dresser 组的叠层石年代约为 34.8 亿年前，是已知最早的叠层石记录之一。',
        url: 'https://www.nature.com/articles/nature04764',
      },
      {
        name: 'OpenStax Astronomy 30.2 · Astronomy and the Earth',
        quote: '约 24 亿年前，光合作用释放的氧气开始在大气中大量积累。',
        url: 'https://openstax.org/books/astronomy-2e/pages/30-2-astronomy-and-the-earth',
      },
      {
        name: 'NASA Astrobiology · 早期生命',
        quote: '早期生命证据与海底热泉、光合作用微生物活动密切相关。',
        url: 'https://astrobiology.nasa.gov/',
      },
    ],
  },
};

export function imagesOfEpoch(epochId) {
  return MANGA_IMAGES[epochId] || [];
}

export function infoOfEpoch(epochId) {
  return INFO_BY_EPOCH[epochId] || INFO_BY_EPOCH['earth-birth'];
}

export function allImages() {
  return Object.values(MANGA_IMAGES).flat();
}
