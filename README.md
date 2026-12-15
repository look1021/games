# 飞花令 · 古诗词闯关收集游戏

以「飞花令」为题材的古诗词闯关小游戏。每关收集一句诗，集齐一首诗的四句即合成对应卡牌；卡牌可释放技能辅助后续关卡；关卡内可用「花令值」购买提示。目标：**可玩可学**——每句诗都配有释义与赏析。

- 平台：Android（App 优先）、微信小程序、H5
- 技术栈：uni-app（Vue 3 + TypeScript + Vite）+ Pinia
- 当前进度：M0（脚手架）、M1（数据层）已完成并通过验收，M2 起待推进

> 说明：本仓库工作区曾多次被重置，若 `src/`、`tests/` 等目录为空，按 [docs/开发计划书.md](docs/开发计划书.md) 的里程碑顺序重建即可。

## 快速开始

```bash
npm install          # 安装依赖（npmmirror 源，legacy-peer-deps）
npm run dev:h5       # H5 开发预览
npm run test         # 单元测试（vitest）
npm run type-check   # 类型检查（vue-tsc）
```

构建：

```bash
npm run build:h5         # 产物 dist/build/h5
npm run build:mp-weixin  # 产物 dist/build/mp-weixin，用微信开发者工具导入
npm run build:app        # 产物 dist/build/app，用 HBuilderX 云打包/本地打包成 APK
```

从零准备环境的详细步骤见 [docs/environment-setup.md](docs/environment-setup.md)，里程碑、规则与决策记录见 [docs/开发计划书.md](docs/开发计划书.md)。

## 目录结构（目标形态）

```
src/
├── main.ts                  # 入口，createSSRApp + Pinia
├── App.vue                  # 全局纸张底色与通用样式类
├── pages.json               # 页面路由（index/map/game/result/collection/settings）
├── manifest.json            # 应用配置（Android 权限、小程序 appid、h5 base）
├── uni.scss                 # 国风主题变量（墨色/朱砂/黛/金色、圆角、阴影）
├── types/game.ts            # 全部领域类型（题型判别联合、卡牌、技能、进度）
├── data/
│   ├── poems/               # 诗库：5 首 × 4 句，逐句释义与赏析
│   ├── cards.ts             # 卡牌定义与稀有度
│   └── skills.ts            # 技能定义与冷却
├── game/
│   ├── registry.ts          # 题型注册表 build/validate/judge/eliminate/reveal
│   ├── levelTypes/          # 四种题型的处理器（选诗句/填空/配对/看图连诗）
│   ├── levelGenerator.ts    # 关卡生成与关卡计划
│   ├── judge.ts             # 判题与星级
│   ├── hint.ts              # 提示与花令值扣费
│   └── skill.ts             # 技能效果
├── stores/                  # progress（存档/花令/星级）、game（当局状态）、collection
├── components/
│   ├── LevelHeader.vue      # 关卡头部（题号、错次、倒计时）
│   └── game/                # LevelStage / PickLine / FillBlank / PairBoard / HintPanel / SkillBar
├── pages/                   # index / map / game / result / collection / settings
└── utils/                   # shuffle（确定性随机）、storage（存档）、audio（音效占位）
tests/                       # 6 个测试文件，39 例
```

## 玩法

1. **诗卷（map）**：按顺序解锁，每首诗 4 关。已通关的关卡显示星级，未解锁的关卡拦截并提示。
2. **闯关（game）**：每题限时 120 秒，题型依次为「选诗句 → 填空 → 配对 → 看图连诗」。
3. **星级**：零错零提示 3 星；用提示或错 1 次 2 星；错 2 次及以上或超时 1 星。
4. **花令值**：3 星 +2、2 星 +1、1 星 +0；仅首次通关发放，重复通关只刷新星级。初始 5 点。
5. **提示**：释义 1 点、排除 1 点、揭示 2 点；使用提示后当局最高 2 星。
6. **卡牌与技能**：集齐四句合成卡牌，卡牌带技能（揭示答案、排除干扰、延长 30 秒、暂停 20 秒、跳过本关），每关每种技能 1 次，不消耗花令值、不降星。
7. **结算（result）**：显示星级、花令值增减、合成卡牌；可进入下一关或返回诗卷。
8. **卡册（collection）**：查看已收集卡牌，点击「施展」播放纯 CSS 特效。

## 存档

- 存储键 `ffpg_progress`（`uni.setStorageSync`），纯本地、无账号。
- 数据结构带 `version` 字段，加载时做版本迁移与字段净化；解析失败自动回到初始存档。
- 设置页可重置存档（二次确认）；初始花令值 5。

## 架构约定

- **题型判别联合 + 注册表**：新增题型只需实现 `LevelHandler` 并在 `registry.ts` 注册，判题、提示、技能均不写题型分支。
- **确定性随机**：`hashString` + 线性同余 `seededRandom` + Fisher-Yates，同一关卡每次生成结果一致。
- **小程序兼容**：不使用 `<component :is>`，`LevelStage.vue` 用静态 `v-if` 三分支渲染。
- **美术占位**：统一用 CSS 与 emoji 表达，不依赖图片资源，后续可平滑替换。

## 已知约束

- App 端仅做构建验证，未做真机联调；打包需借助 HBuilderX 云打包或本地离线打包。
- 微信小程序需将 `manifest.json` 中 `mp-weixin.appid` 从 `touristappid` 换成自有 AppID。
- 音效目前只做震动兜底，无音频资源。
- 存档为设备本地数据，不跨设备同步。
