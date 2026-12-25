# 构建与运行

## 一、环境要求

| 工具 | 用途 | 备注 |
| --- | --- | --- |
| Node.js 20+ | 开发、测试、Vite/esbuild 构建 | 本仓库在 Node 24 下验证 |
| Java 11+（`javac`、`keytool`） | 编译 Android 壳、生成签名 | 通过 `JAVA_HOME` 或 PATH 获取 |
| `zip` | 向 APK 写入 `classes.dex` | 系统自带即可 |
| Android SDK 34（可选） | 构建 APK | 仅在 `npm run build:android` 时需要，见下文 |
| 微信开发者工具（可选） | 预览/上传小游戏 | 仅在验证或发布微信端时需要 |
| Playwright Chromium | 端到端测试 | 首次运行 `npx playwright install chromium` |

安装依赖：

```bash
npm install
```

## 二、常用命令

| 命令 | 作用 |
| --- | --- |
| `npm run dev` | 启动 Vite 开发服务器（http://127.0.0.1:5173） |
| `npm run typecheck` | TypeScript 严格类型检查 |
| `npm test` | Vitest 核心逻辑单元测试（46 项） |
| `npm run e2e` | Playwright 端到端测试（自动起本地静态服务并生成截图） |
| `npm run build:web` | 类型检查 + Vite 构建 Web 产物到 `dist/web` |
| `npm run build:weapp` | 构建微信小游戏产物到 `dist/weapp` |
| `npm run verify:weapp` | 用假 `wx`/Canvas 在 Node 中冒烟运行 `dist/weapp/game.js` |
| `npm run build:android` | 构建签名后的 debug APK 到 `dist/android` |
| `npm run build:all` | 依次执行 Web → 微信小游戏 → Android |
| `npm run serve:dist` | 本地静态服务 `dist/web`（默认 127.0.0.1:4173，可用 `PORT`、`HOST`、`SERVE_DIR` 覆盖） |

> 产物目录 `dist/`、`test-results/`、`playwright-report/`、`android/build/`、`android-sdk/` 均在 `.gitignore` 中，不会提交到仓库。构建产物需要时在本地重新执行对应命令生成。

## 三、Web 端

```bash
npm run build:web
npm run serve:dist
# 打开 http://127.0.0.1:4173
```

- 构建配置见 `vite.config.ts`：`base: './'`，产物输出到 `dist/web`，入口 `index.html`。
- 产物为纯静态文件（`index.html` + `assets/index-*.js`，约 55 KB 未压缩），可直接部署到任意静态托管。
- 若部署在子路径下，`base: './'` 已保证资源相对引用可用。

## 四、微信小游戏

```bash
npm run build:weapp
npm run verify:weapp
```

产物位于 `dist/weapp`：

| 文件 | 说明 |
| --- | --- |
| `game.js` | esbuild 打包的 IIFE 单文件（约 60 KB，含全部核心逻辑与渲染代码） |
| `game.json` | 小游戏配置：竖屏 `deviceOrientation: portrait`、隐藏状态栏、网络超时 |
| `project.config.json` | 微信开发者工具工程配置：`compileType: game`、`appid: touristappid`（游客）、`libVersion: 3.0.0` |

导入预览：

1. 先执行 `npm run build:weapp` 生成 `dist/weapp`；
2. 打开微信开发者工具 → 导入项目 → 目录选择 `dist/weapp`；
3. AppID 使用游客模式或替换 `dist/weapp/project.config.json` 中的 `appid` 为自有小游戏 AppID（也可修改 `scripts/build-weapp.mjs` 中的默认值后重新构建）；
4. 运行时检测逻辑见 `src/platform/weapp.ts`：`wx.createCanvas()` 作为主画布，`wx.getSystemInfoSync()` 获取视口，`wx.onTouchStart` 监听触摸，`wx.getStorageSync/setStorageSync` 持久化存档，`wx.onWindowResize` 自适应窗口尺寸。

## 五、Android debug APK

### 1. 准备 SDK

`scripts/build-android.mjs` 不依赖 Gradle，只使用以下 SDK 工具：

- `build-tools/34.0.0/`：`aapt2`、`d8`、`zipalign`、`apksigner`
- `platforms/android-34/android.jar`

脚本按以下顺序查找 SDK：

1. 环境变量 `ANDROID_HOME`；
2. 环境变量 `ANDROID_SDK_ROOT`；
3. 仓库根目录下的 `android-sdk/`（已在 `.gitignore` 中）。

若本机没有 SDK，可手动从 Google 仓库下载并解压：

- 构建工具：`https://dl.google.com/android/repository/build-tools_r34-linux.zip`（解压后目录名为 `android-14`，重命名为 `build-tools/34.0.0`）
- 平台：`https://dl.google.com/android/repository/platform-34-ext7_r03.zip`（解压后目录名为 `android-34`，移动到 `platforms/android-34`）

目录结构应为：

```
android-sdk/
├── build-tools/34.0.0/{aapt2,d8,zipalign,apksigner,...}
└── platforms/android-34/android.jar
```

### 2. 构建与签名

```bash
npm run build:android
```

脚本流程（见 `scripts/build-android.mjs`）：

1. 若 `dist/web` 不存在则先执行 `npm run build:web`；
2. 将 `dist/web` 复制到 `android/build/assets/www`；
3. `aapt2 compile` 编译 `android/res`，`aapt2 link` 链接 `AndroidManifest.xml`、资源与 `assets` 生成基础 APK，并输出 `R.java`；
4. `javac --release 11` 编译 `android/java/com/lumen/worldtree/MainActivity.java` 与 `R.java`；
5. `d8 --release --min-api 24` 生成 `classes.dex`，用 `zip` 写入 APK；
6. `zipalign -f 4` 对齐；
7. 若 `scripts/debug.keystore` 不存在则用 `keytool` 生成（RSA 2048，别名 `androiddebugkey`，口令 `android`，有效期 10000 天）；
8. `apksigner sign` 签名输出到 `dist/android/lumen-world-tree-debug.apk`；
9. `apksigner verify --verbose --print-certs` 校验签名，`aapt2 dump badging` 输出包信息。

产物：

```
dist/android/
├── lumen-world-tree-debug.apk        # 已签名（v2/v3 方案）的 debug 包，约 33 KB
├── lumen-world-tree-debug.apk.idsig  # v4 签名附带文件（可选）
└── BUILD_INFO.txt                    # 产物大小与构建时间
```

安装到已连接设备：

```bash
adb install -r dist/android/lumen-world-tree-debug.apk
```

### 3. Android 壳说明

- 包名 `com.lumen.worldtree`，应用名「拾光·世界树」，`minSdkVersion 24`，`targetSdkVersion 34`，竖屏。
- `MainActivity` 为全屏沉浸式 `WebView`，开启 JavaScript、DOM Storage、Database、File/Content Access，关闭缩放，加载 `file:///android_asset/www/index.html`。
- 存档写入 WebView 的 localStorage；`onPause` 时页面会通过 `visibilitychange` 触发兜底存档。
- 未申请额外权限、未包含启动图标（使用系统默认图标），定位为调试/验证包；正式发布需替换签名、补充图标与隐私配置。
- 已验证：`apksigner verify` 通过（v2/v3），`aapt2 dump badging` 正确识别包名、版本、应用名、启动 Activity 与 SDK 版本，APK 内含 `assets/www/index.html`、JS 产物与 `classes.dex`。**尚未在真机/模拟器上实际安装运行**，上架前请在真机验证 WebView 加载与触摸输入。

## 六、测试与截图

```bash
npm test            # 核心逻辑单元测试
npm run e2e         # 端到端测试，自动构建/使用 dist/web 并启动本地服务
```

- `e2e` 配置见 `playwright.config.ts`（视口 720×1280，单 worker，超时 90s，自动执行 `node scripts/serve.mjs` 提供 `dist/web` 静态服务）。
- 端到端测试会覆盖并更新 `screenshots/` 下的 18 张流程截图（开场、圣所、祈愿、卡册、合成、世界树、节点解锁、任务领取、刷新持久化、移动端、破产保护等）。
- 运行 `e2e` 前请确保 `dist/web` 为最新构建（`npm run build:web`）。

## 七、常见问题

- **`build:android` 提示缺少 SDK 工具**：按上文准备 `android-sdk`，或设置 `ANDROID_HOME`。
- **`apksigner` 在较新 JDK 上打印 restricted method 警告**：仅警告，验证与签名仍正常完成；可忽略。
- **微信开发者工具提示非法的 appid**：使用游客模式或替换为自己的小游戏 AppID。
- **页面打开空白**：确认通过 `npm run serve:dist` 或任意静态服务器访问，而不是直接 `file://` 打开 `dist/web/index.html`（ES Module 需要 HTTP）。
