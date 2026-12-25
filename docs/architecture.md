# 架构与代码结构

## 一、分层

```
src/
├── core/            纯 TypeScript 核心逻辑（零 DOM / 零平台依赖，可在 Node 中测试）
│   ├── content.ts   静态数据：学派、稀有度、16 张卡、11 个节点、10 个任务、剧情台词、数值常量
│   ├── types.ts     GameState / CardDef / TreeNodeDef / QuestDef / Result 等类型
│   ├── rng.ts       可存档的确定性随机数（mulberry32，状态只依赖 rngSeed）
│   ├── economy.ts   资源增减、加成汇总、奖励/分解价值计算
│   ├── cards.ts     祈愿、稀有度抽取、保底、破产保护、图鉴汇总
│   ├── merge.ts     合成升阶
│   ├── worldTree.ts 节点状态与解锁
│   ├── quests.ts    任务进度、顺序解锁与领取
│   ├── progress.ts  复苏度、总览、结局判定
│   ├── save.ts      存档序列化、解析、v0 迁移、脏数据清洗
│   ├── Core.ts      门面类：把以上能力聚合为统一 API
│   └── index.ts     对外再导出
├── platform/        平台适配层（存储、视口、指针、帧调度、时钟）
│   ├── types.ts     Platform / CanvasLike / StorageLike / Viewport 接口
│   ├── web.ts       Web：localStorage、pointerdown、requestAnimationFrame
│   ├── weapp.ts     微信小游戏：wx.* 存储与触摸、wx.createCanvas()
│   └── index.ts     再导出
├── render/          Canvas 2D 渲染层（即时模式 UI）
│   ├── theme.ts     逻辑尺寸 720×1280、配色、字体、缓动工具
│   ├── engine.ts    画布尺寸/DPR/留白换算、触摸坐标换算、热区登记与派发、每帧清屏
│   ├── ui.ts        文字/换行/圆角面板/按钮/进度条/星空/树影等基础绘制
│   ├── components.ts 顶栏（标题、章节、资源、复苏度）与底部导航栏
│   ├── types.ts     Scene / AppApi / ModalState 等渲染层契约
│   ├── scenes/      HubScene（圣所）、CardsScene（卡册）、TreeScene（世界树）、CutsceneScene（演出）
│   └── modals.ts    祈愿结果（单抽/十连）、卡牌详情（合成/分解）、节点详情
├── app/Game.ts      主控：串联 Core + Engine + 场景/弹窗 + 存档 + Toast + 渲染循环 + 调试接口
└── main.ts          入口：检测微信小游戏运行时，选择平台适配器并启动
```

依赖方向严格单向：`core` ← `app` ← `main`，`render` 只通过 `AppApi` 接口与外部交互，`platform` 只被 `app`/`engine` 使用。

## 二、渲染与坐标

- **逻辑画布**固定 720×1280（竖屏 9:16），所有 UI 坐标都基于逻辑像素书写。
- `Engine.resize()` 读取 `Platform.getViewport()`：`scale = min(vw / 720, vh / 1280)`，居中留白 `offX/offY`，并按 `dpr`（上限 3）设置物理画布尺寸。
- 每帧 `beginFrame()` 重置热区、以 `dpr × scale` 设置变换并绘制夜空渐变背景。
- 视觉采用纯程序化绘制：星点/萤火使用确定性 `hash01` 生成位置，世界树是带分形枝干的剪影，卡片按学派配色绘制徽记与等级点。

## 三、输入与热区

- 全屏只有一个 Canvas，采用**即时模式热区**：每个场景/弹窗在 `render()` 中通过 `engine.hit({ id, x, y, w, h, onTap })` 登记可点击区域。
- 触摸事件由 `Platform.bindPointer` 上报 CSS 坐标，引擎换算为逻辑坐标后，**逆序**遍历热区并触发第一个命中的回调（后登记优先）。
- 弹窗登记顺序约定：全屏遮罩关闭热区 `modal-overlay` → 面板空白区拦截 `blockPanel`（无操作）→ 各按钮；这样点击面板内部不会误关弹窗，按钮又覆盖在拦截层之上。
- 所有可交互元素都有稳定 id（如 `nav-hub`、`draw-1`、`draw-10`、`card-${id}`、`merge-${id}-${level}`、`node-${id}`、`node-unlock`、`modal-close` 等），供端到端测试定位。

## 四、场景与弹窗

| 状态 | 说明 |
| --- | --- |
| `cutscene` | 开场演出，首次进入播放，可逐段推进或跳过；结束时写入 `cutsceneSkipped` |
| `hub` | 圣所：任务面板（可领取时显示领取按钮）、祈愿之泉（单抽/十连/怜悯）、统计面板、底部导航 |
| `cards` | 卡册：16 种忆叶 4×4 网格，点击打开详情弹窗（合成/分解） |
| `tree` | 世界树：11 个节点与枝脉连线，点击打开节点弹窗；解锁 `crown` 且未看过结局时切入结局 |
| `ending` | 结局演出，结束后 `markEndingSeen()` 并回到圣所 |
| 弹窗 `modal` | `draw`（单抽展示 / 十连 5×2 网格）、`card`（等级行与合成/分解）、`node`（效果与解锁） |

场景切换统一走 `Game.go(scene)`；弹窗打开时渲染在场景与 Toast 之下（Toast 最上层）。

## 五、主循环与数据流

```
用户触摸 → Engine.dispatch → 场景/弹窗回调
        → Game 调用 Core 方法（draw / merge / dismantle / unlockNode / claimQuest）
        → Core 校验并变更 GameState（返回 Result）
        → Game 触发存档、Toast、弹窗状态或场景切换
下一帧  → Engine.beginFrame → Scene.render(engine, game, t) → renderModal → Toast
```

- 帧调度由 `Platform.requestFrame` 驱动，`Game.frame` 用 `platform.now()` 计算 `dt`（上限 0.1s）并累加 `timeSec` 供动画使用。
- `Core` 的所有写操作都返回 `Result<T>`（`{ ok: true, value } | { ok: false, reason }`），失败原因直接用于 Toast 文案。
- 随机数状态存放在 `GameState.rngSeed` 中，随存档保存，保证同一存档后续抽取可复现。

## 六、调试与自动化接口

启动后会在 `globalThis.__LUMEN__`（浏览器 `window.__LUMEN__`）挂载 `Game` 实例，提供：

- `debugState()`：当前场景、弹窗类型、资源、持有忆叶、已解锁节点、已领任务、保底进度、标记、复苏度、总览、下一任务、抽卡成本、统计数据；
- `debugHits()`：当前帧全部热区（逻辑坐标）；
- `engine`：可读取 `offX/offY/scale` 用于逻辑坐标与 CSS 坐标换算；
- `stop()`：停止渲染循环。

Playwright 端到端测试（`e2e/`）即通过该接口精确点击并断言状态，截图保存在 `screenshots/`。

## 七、测试

- 单元测试（Vitest，`tests/core/*.test.ts`，共 46 项）：覆盖抽卡成本/保底/十连/破产保护、合成与折扣、分解与加成、节点解锁与前置、任务顺序与奖励加成、存档序列化/v0 迁移/坏档处理、完整通关流程模拟。
- 端到端测试（Playwright，`e2e/game.spec.ts`，共 3 项）：完整游戏流程与刷新持久化、移动端视口流程、破产保护流程；测试过程中输出 18 张截图到 `screenshots/`。
- 小游戏产物冒烟（`scripts/verify-weapp.mjs`）：用假的 `wx`/Canvas/RAF 在 Node 中运行 `dist/weapp/game.js`，验证启动、跳过开场、圣所、祈愿与存储写入。

## 八、多端运行

| 端 | 入口与适配 | 说明 |
| --- | --- | --- |
| Web | `index.html` + `src/platform/web.ts` | Vite 构建为 `dist/web`，可部署到任意静态服务器 |
| 微信小游戏 | `dist/weapp/game.js` + `src/platform/weapp.ts` | esbuild 打成单文件 IIFE（约 60 KB），`wx.createCanvas` 作为主画布 |
| Android | `android/` 原生 WebView 壳 + `assets/www` | 直接复用 `dist/web` 构建产物，无需 Gradle |

三端共用同一套 `core` 与 `render` 代码，差异仅在 `Platform` 实现。
