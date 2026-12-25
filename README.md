# 拾光·世界树（Lumen · The World Tree）

> 以收集忆叶、合成升阶与复苏世界树为核心的竖屏卡牌小游戏。纯 TypeScript 核心逻辑 + Canvas 2D 程序化渲染，一套代码运行于 **Web / 微信小游戏 / Android（WebView 壳）** 三端。

![圣所界面](screenshots/03-hub.png)

## 游戏内容

- **开场与结局演出**：首次进入播放 5 段开场独白（可跳过），唤醒「曦光冠冕」后触发结局演出。
- **圣所**：任务面板、祈愿之泉（单抽 / 十连 / 破产保护「曦木的怜悯」）、进度统计与底部导航。
- **卡册**：4 学派 × 4 稀有度共 16 种忆叶；同名同级 2 片 + 灵露可合成升阶（最高 3 级），也可分解回收星尘。
- **世界树**：11 个节点（根脉 + 四枝 9 节点 + 冠冕），解锁节点提供任务/抽卡/合成/分解加成，并提升复苏度；复苏度 100% 触发结局。
- **任务链**：10 个按章节顺序解锁的任务，驱动完整游戏循环。
- **存档**：自动保存到 `lumen.worldtree.save.v1`，支持刷新/重启恢复、v0 旧档迁移与坏档容错。

更多内容见：

- [剧情大纲与世界观](docs/story.md)
- [玩法与数值说明](docs/gameplay.md)

## 截图

| 开场演出 | 圣所 | 祈愿结果 |
| --- | --- | --- |
| ![开场](screenshots/02-cutscene-last.png) | ![圣所](screenshots/03-hub.png) | ![祈愿](screenshots/04-draw-result.png) |

| 卡册 | 忆叶详情 | 世界树 |
| --- | --- | --- |
| ![卡册](screenshots/05-cards.png) | ![详情](screenshots/06-card-detail.png) | ![世界树](screenshots/10-tree-unlocked.png) |

| 任务领取 | 破产保护 | 移动端视口 |
| --- | --- | --- |
| ![任务](screenshots/11-hub-claimable.png) | ![怜悯](screenshots/18-emergency-draw.png) | ![移动端](screenshots/16-mobile-draw.png) |

全部 18 张流程截图位于 `screenshots/`（由 `npm run e2e` 自动生成）。

## 技术栈

- **语言与构建**：TypeScript（strict）、Vite 7、esbuild、Vitest 3、Playwright 1.56
- **核心逻辑**：`src/core` 纯 TS、零依赖，可确定性随机（mulberry32，种子随存档保存）
- **渲染**：Canvas 2D 即时模式 UI，逻辑画布 720×1280，自适应 DPR 与居中留白
- **平台层**：`Platform` 抽象（Web `localStorage`/Pointer/RAF；微信小游戏 `wx.*`）
- **Android**：无 Gradle 构建的原生 WebView 壳，`aapt2 + javac + d8 + zipalign + apksigner`

## 快速开始

```bash
npm install
npm run dev          # 开发预览 http://127.0.0.1:5173
npm test             # 46 项核心逻辑单元测试
npm run e2e          # 3 项端到端测试 + 生成 screenshots/
```

构建各端产物：

```bash
npm run build:web      # dist/web（静态站点）
npm run build:weapp    # dist/weapp（微信小游戏工程，game.js 约 60 KB）
npm run verify:weapp   # 用假 wx 在 Node 中冒烟验证小游戏产物
npm run build:android  # dist/android/lumen-world-tree-debug.apk（需 Android SDK 34，见 docs/build.md）
```

本地预览 Web 构建：`npm run serve:dist` → http://127.0.0.1:4173。

## 目录结构

```
.
├── src/
│   ├── core/        纯 TS 核心逻辑（内容数据、抽卡、合成、世界树、任务、存档）
│   ├── platform/    平台适配层（Web / 微信小游戏）
│   ├── render/      Canvas 渲染引擎、UI 组件、四个场景与弹窗
│   ├── app/Game.ts  游戏主控（状态机、存档、渲染循环、调试接口）
│   └── main.ts      入口
├── tests/core/      Vitest 单元测试
├── e2e/             Playwright 端到端测试与辅助方法
├── screenshots/     端到端测试生成的流程截图
├── android/         Android 原生 WebView 壳（Manifest、Activity、资源）
├── scripts/         构建与本地服务脚本
├── docs/            项目文档
└── index.html       Web 入口
```

## 文档

| 文档 | 内容 |
| --- | --- |
| [docs/story.md](docs/story.md) | 世界观、章节结构、开场/结局文案、忆叶图鉴 |
| [docs/gameplay.md](docs/gameplay.md) | 资源、抽卡与保底、合成分解、世界树节点、任务链、存档 |
| [docs/architecture.md](docs/architecture.md) | 分层结构、渲染与热区、场景状态机、数据流、测试与调试接口 |
| [docs/extension.md](docs/extension.md) | 新增卡牌/节点/任务/场景/平台/存档字段的扩展步骤 |
| [docs/build.md](docs/build.md) | 环境要求、命令、三端构建与部署、Android SDK 与签名说明 |
| [docs/sync.md](docs/sync.md) | Git 推送流程与飞书同步计划（飞书上传待用户确认） |

## 验证状态

- `npm run typecheck`：通过
- `npm test`：46 项通过
- `npm run e2e`：3 项通过（完整流程、移动端视口、破产保护）
- `npm run build:web` / `build:weapp` / `verify:weapp`：通过
- `npm run build:android`：构建并通过 `apksigner verify`（v2/v3 签名）与 `aapt2 dump badging`；未在真机安装验证

## 开发调试

启动后浏览器控制台可访问 `window.__LUMEN__`：

```js
__LUMEN__.debugState()  // 当前场景、弹窗、资源、持有忆叶、节点、任务等
__LUMEN__.debugHits()   // 当前帧可点击热区（逻辑坐标 720×1280）
```
