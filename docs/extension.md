# 扩展指南

项目以“数据与逻辑分离、渲染即时模式、平台适配隔离”为原则，常见扩展都只需要改动少量文件。扩展后请运行 `npm run typecheck && npm test`，涉及界面时再运行 `npm run e2e` 并检查新截图。

## 一、新增忆叶

1. 在 `src/core/content.ts` 的 `CARDS` 中追加一条 `CardDef`：
   ```ts
   { id: 'r_sprout2', name: '新叶名', school: 'sprout', rarity: 'R', power: 26, sigil: '叶', lore: '一句背景描述。' }
   ```
   - `id` 建议保持 `稀有度前缀_学派` 的形式（`sanitizeOwned` 用 `/^([a-z]+_[a-z]+):(\d+)$/` 校验，校验通过才会写入存档）。
   - `school` 需在 `SCHOOLS` 中存在，`rarity` 需在 `RARITIES` 中存在；战力通常沿用该稀有度的基础值 `RARITY_POWER`。
2. 卡册网格目前按 4×4 设计（`CardsScene`），若种类超过 16 需要同步调整列数或分页；同时更新界面中的“/16”文案（`HubScene` 统计面板与 `Game.startEnding` 完成后的 Toast）。
3. 若新增稀有度，需要在 `RARITIES`、`RARITY_ORDER`、`RARITY_POWER` 中补充，并检查 `cards.ts` 中 `rollRarity` 的权重表与排序映射。

## 二、新增世界树节点

1. 在 `src/core/content.ts` 的 `TREE_NODES` 中追加 `TreeNodeDef`：
   - `requires` 填前置节点 id；`cost` 支持 `{ stardust, dew }`；
   - `effects` 可组合现有字段：`questGoldBonus`、`questDewBonus`、`dismantleBonus`、`drawDiscount`、`rarityBoost`、`pityDelta`、`mergeDiscount`、`drawRefund`（同名效果累加，`economy.ts` 中已对折扣与保底下限做保护）。
2. 若新增效果字段：在 `src/core/types.ts` 的 `Modifiers` 与 `TreeNodeDef.effects` 中添加，在 `economy.ts` 的 `getModifiers` 默认值与累加逻辑中处理，并在对应规则处（`cards.ts` / `merge.ts` / `quests.ts`）消费。
3. 在 `src/render/scenes/TreeScene.ts` 的 `NODE_POS` 中添加节点坐标，并在 `CHAINS`（以及 `CROWN_EDGES`，如属冠冕）中补充连线；节点点击热区会自动按 `NODE_POS` 生成。
4. 注意复苏度按节点总数计算（`progress.ts`），新增节点会改变百分比与 `q_crown` 的达成条件（任务目标 `nodes: 10` 是写死的），必要时同步调整任务数值。

## 三、新增任务

1. 在 `src/core/content.ts` 的 `QUESTS` 末尾追加 `QuestDef`，任务按数组顺序解锁。
2. 若新增目标类型：
   - 在 `src/core/types.ts` 的 `QuestGoal` 中添加联合类型；
   - 在 `src/core/quests.ts` 的 `goalProgress` 中实现 `switch` 分支并返回 `{ progress, target }`。
3. 奖励会被 `calcQuestReward` 按节点加成放大；章节名从 `quest.chapterName` 读取，无需额外配置。

## 四、新增场景 / 弹窗

- **场景**：实现 `Scene` 接口（`render(engine, app, t)`）并在 `Game.currentScene()` 与 `SceneId`（`src/render/types.ts`）中注册；若需要入口，在 `components.ts` 的 `drawNavBar` 中加按钮。热区 id 建议使用 `nav-xxx` 前缀。
- **弹窗**：在 `ModalState` 中增加分支，在 `modals.ts` 的 `renderModal` 中实现渲染，并遵循固定顺序：
  1. `drawOverlay`（登记 `modal-overlay` 全屏关闭）；
  2. `blockPanel`（拦截面板区域的点击，防止穿透关闭）；
  3. 各按钮热区。
- 交互按钮统一使用 `ui.ts` 的 `button(engine, {...})`，禁用时传 `disabled: true`（不会登记热区）；
- 所有布局坐标基于 720×1280 逻辑像素；居中多行文字使用 `wrapText` 时，`align: 'center'` 的 `x` 参数是中心点（通常为 `LOGICAL_WIDTH / 2`）。

## 五、调整数值与平衡

- 数值集中在 `src/core/content.ts` 顶部常量：抽取成本 `DRAW_BASE_COST`、合成成本 `MERGE_BASE_COST`、保底 `PITY_BASE`、等级倍率 `LEVEL_MULTIPLIER`、初始资源 `STARTING_CURRENCIES`。
- 修改后运行 `npm test` 与 `tests/core/playthrough.test.ts` 的完整流程模拟；如果测试中断言了固定数值，需要同步更新测试期望。

## 六、新增平台适配

1. 在 `src/platform/types.ts` 的 `Platform` 接口下实现一个适配器，提供：
   - `storage`（`getItem` / `setItem` / `removeItem`，值为字符串）；
   - `getViewport()` 返回 `{ width, height, dpr }`（CSS/逻辑像素与像素比）；
   - `onResize(cb)`、`bindPointer(canvas, cb)`（回调 CSS 像素坐标）、`requestFrame(cb)`、`now()`。
2. 参考 `web.ts` / `weapp.ts`：如果目标平台没有 DOM，需要提供一个返回 2D 上下文的 Canvas（实现 `CanvasLike`），并确保 `requestAnimationFrame` 或等效定时器可用。
3. 在 `src/main.ts` 的 `boot()` 中检测运行环境并选择适配器；存档键统一使用 `SAVE_KEY`。
4. 可仿照 `scripts/verify-weapp.mjs` 写一个 Node 冒烟脚本，用假的平台对象加载构建产物验证启动与交互。

## 七、扩展存档结构

- 若在 `GameState` 中新增字段：同步更新 `types.ts`、`Core.newGame`、`save.ts` 的 `sanitizeState`（提供合理默认值与清洗规则），并考虑提升 `SAVE_VERSION` 与增加迁移函数。
- 旧存档兼容由 `parseSave` 处理：`version === 0` 走 `migrateV0`，`version > SAVE_VERSION` 会提示更新；修改后请补充 `tests/core/save.test.ts` 用例。
