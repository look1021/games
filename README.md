# 飞花令 · 诗词闯关

以"飞花令"为骨架的古诗词闯关小游戏：每首诗拆成四关，通关收集诗句，集齐四句合成卡牌，卡牌技能可反哺后续关卡。

## 技术栈

- uni-app（Vue 3 + TypeScript + Vite），一套代码产出 H5 / 微信小程序 / Android App
- Pinia 状态管理，`uni.setStorageSync` 本地存档
- Vitest 单元测试（纯逻辑层），`vue-tsc` 类型检查

## 目录结构

```
src/
  components/            通用与关卡内组件
    LevelHeader.vue      关卡顶部（进度、倒计时、失误）
    game/                题型组件、提示面板、技能栏、题型收口
  data/                  诗词、卡牌、技能（纯数据）
  game/                  纯逻辑：生成器、判题、提示、技能、注册表
  pages/                 首页、诗卷、关卡、结算、卡册、设置
  stores/                progress（持久化）/ game（关卡临时态）/ collection
  types/                 类型定义
  utils/                 存档、音效、随机
tests/                   纯逻辑单元测试
```

## 本地开发

要求 Node.js 20+（推荐 22 LTS）。

```bash
npm install
npm run dev:h5        # http://localhost:5173
```

## 构建

| 命令 | 产物 | 用途 |
|---|---|---|
| `npm run build:h5` | `dist/build/h5` | 部署静态站点 |
| `npm run build:mp-weixin` | `dist/build/mp-weixin` | 微信开发者工具导入 |
| `npm run build:app` | `dist/build/app` | HBuilderX 导入后云打包 APK |

### 微信小程序

1. `npm run build:mp-weixin`
2. 微信开发者工具 → 导入项目 → 目录选 `dist/build/mp-weixin`
3. AppID 在 [src/manifest.json](src/manifest.json) 的 `mp-weixin.appid` 配置；当前为 `touristappid`（仅预览可用），正式发布需替换为自己的 AppID

### Android

1. `npm run build:app`
2. HBuilderX（App 开发版）导入 `dist/build/app`
3. 在 `manifest.json` 填写 DCloud AppID，然后「发行 → 原生 App-云打包」生成 APK

也可直接用 HBuilderX 打开整个工程目录，由其自行编译；云打包不要求本地先执行 `build:app`。

## 校验

```bash
npx vue-tsc --noEmit   # 类型检查
npx vitest run         # 单元测试
```

## 玩法规则

- 每首诗 4 关，顺序解锁；每关题型为接令选句 / 补全诗句 / 上下句配对 / 意象连线
- 星级：0 次失误 3 星、1 次 2 星、≥2 次 1 星；用过提示最高 2 星；超时（120 秒）封顶 1 星
- 花令值：3/2/1 星对应 +2/+1/0，重复通关不再发放
- 提示：释义 1 点、排除 1 点、揭示 2 点，每关每项限一次
- 卡牌技能：集齐整首诗获得，每关每种限一次，不消耗花令值、不影响星级

## 存档

写入 `uni.setStorageSync('ffpg_progress')`，含 `version` 字段；升级时在 [src/utils/storage.ts](src/utils/storage.ts) 的 `migrateProgress` 中做字段净化与兼容。设置页可重置进度。

## 已知约束

- 微信小程序不支持 `<component :is>`，题型渲染集中在 [LevelStage.vue](src/components/game/LevelStage.vue) 的静态分支里，新增题型需同时改该文件与 `game/registry.ts`
- 当前无音频资源，音效调用会静默跳过，不影响流程
