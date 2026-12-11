# 环境与工具链准备清单（从零开始）

> 适用项目：飞花令游戏 FlyingFlowerPoetryGame（uni-app Vue3 + TS + Vite）
> 目标：在本机完成「本地开发 → H5 预览 → 微信小程序 → Android APK」全链路。
> 说明：仓库当前所在的远程环境是**无图形界面的 Linux**，只能执行 `npm` 构建；HBuilderX、微信开发者工具必须在**你自己的电脑**上安装使用。

---

## 0. 先看结论：到底需要额外下载什么

| 工具 / 账号 | 是否必需 | 用在哪一步 | 说明 |
|---|---|---|---|
| Node.js 22 LTS | **必需** | 所有构建 | 当前环境已有 v24，建议本机装 22 LTS 更稳 |
| npm | 必需（随 Node） | 安装依赖 | 不需要单独装 |
| Git | 必需 | 拉取/提交代码 | 当前环境已有 |
| VS Code + Vue 插件 | 强烈建议 | 写代码 | 也可用 WebStorm |
| 微信小程序账号（AppID） | **必需**（真机预览/上传） | 小程序端 | 个人可注册，需实名 |
| 微信开发者工具 | **必需**（小程序） | 预览/上传 | 只有它能把小程序代码跑起来 |
| DCloud 账号 + appid | **必需**（Android 云打包） | Android 端 | 注册后免费申请 appid |
| HBuilderX（App 开发版） | **必需**（Android 打包） | 云打包 APK | 注意选「App 开发版」，不是标准版 |
| JDK + Android Studio + Gradle | 可选 | Android 离线打包 | 仅在不能云打包时才需要，体积大 |
| Cocos / Unity / Android SDK | **不需要** | — | 本项目不是游戏引擎工程 |

**一句话**：日常开发只需要 Node + 编辑器；出小程序要「微信开发者工具 + 小程序账号」；出安卓 APK 要「HBuilderX + DCloud 账号」。云打包方式下**不需要** Android Studio。

---

## 1. 版本基线

| 组件 | 建议版本 | 说明 |
|---|---|---|
| Node.js | 22.x LTS | 20.x 也可；不要低于 18 |
| npm | 10.x 及以上 | 随 Node 安装 |
| uni-app（Vue3） | 由官方 preset 锁定 | 不手动指定版本，避免互不兼容 |
| Vite | 随 preset（5.x） | 由 `@dcloudio/vite-plugin-uni` 决定 |
| Vue | 3.4+ | 随 preset |
| TypeScript | 5.x | 随 preset |
| Pinia | 2.x | 状态管理 |
| Vitest | 2.x / 3.x | 纯逻辑单测 |
| HBuilderX | 4.x 最新版 | Android 打包 |
| 微信开发者工具 | 稳定版最新 | 小程序预览/上传 |

> 依赖版本以 `package.json` 中 `@dcloudio/*` 同一批版本为准，升级时整组一起升，不要单升某一个。

---

## 2. 当前环境自检结果

在仓库根目录执行：

```bash
node -v      # v24.1.0
npm -v       # 11.4.2
python3 -V   # Python 3.14.8（本项目不用，仅确认系统工具可用）
```

结论：

- Node / npm 已可用，可直接安装依赖与构建。
- Node 24 偏新，若 `npm install` 出现 `engines` 警告或个别包报错，切到 22 LTS 即可（见 3.1）。
- 当前环境**无法**运行 HBuilderX / 微信开发者工具（无 GUI）。

---

## 3. 安装基础开发环境

### 3.1 Node.js（推荐用版本管理器）

**macOS / Linux（nvm）**

```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.7/install.sh | bash
# 重开终端后
nvm install 22
nvm use 22
node -v        # 期望 v22.x
```

**Windows（nvm-windows）**

1. 下载：<https://github.com/coreybutler/nvm-windows/releases>（选 `nvm-setup.exe`）
2. 安装后打开新终端：

```bat
nvm install 22
nvm use 22
node -v
```

**验证**：

```bash
node -v && npm -v
```

### 3.2 npm 镜像（国内网络建议）

```bash
npm config set registry https://registry.npmmirror.com
npm config get registry
```

### 3.3 编辑器

- VS Code：<https://code.visualstudio.com/>
- 必装插件：`Vue - Official`（原 Volar）；可选 `uni-helper`、`ESLint`、`Prettier`

### 3.4 Git（当前环境已具备）

```bash
git --version
```

---

## 4. 初始化项目（从零）

### 4.1 用官方 Vue3 + TS + Vite 模板

> 注意：`degit` 要求目标目录为空。仓库根目录已有 `README.md` 与 `.git`，因此先拉到临时目录再拷贝。

```bash
# 1) 在临时目录生成模板
cd /tmp
npx degit dcloudio/uni-preset-vue#vite-ts ffpg-template

# 2) 拷贝到仓库根目录（保留 .git / README.md）
cp -R /tmp/ffpg-template/. /workspace/

# 3) 回到仓库安装依赖
cd /workspace
npm install --legacy-peer-deps
```

> `--legacy-peer-deps` 必须带：pinia 的可选 peer `@vue/composition-api` 与 Vue 3.4 冲突，不带会报 `ERESOLVE`。仓库根目录已提供 `.npmrc`，后续 `npm install` 会自动带上。

**Windows（PowerShell）对应写法**：

```powershell
cd $env:TEMP
npx degit dcloudio/uni-preset-vue#vite-ts ffpg-template
Copy-Item -Path .\ffpg-template\* -Destination C:\path\to\workspace -Recurse -Force
cd C:\path\to\workspace
npm install --legacy-peer-deps
```

### 4.2 若网络拉不到模板（手工兜底）

按计划书第 4 节目录手工创建：`package.json`、`vite.config.ts`、`tsconfig.json`、`index.html`、`src/main.ts`、`src/App.vue`、`src/pages.json`、`src/manifest.json`、`src/uni.scss`。依赖清单见 4.3。

### 4.3 核心依赖（模板已含大部分）

| 依赖 | 作用 |
|---|---|
| `vue` | 视图框架 |
| `@dcloudio/uni-app` | uni-app 运行时 |
| `@dcloudio/uni-h5` | H5 端 |
| `@dcloudio/uni-mp-weixin` | 微信小程序端 |
| `@dcloudio/uni-app-plus` | Android/iOS App 端 |
| `@dcloudio/vite-plugin-uni` | Vite 编译插件 |
| `pinia` | 状态管理 |
| `sass` | SCSS 支持 |
| `typescript` / `vue-tsc` | 类型检查 |
| `vitest` | 单元测试 |

安装命令（模板缺失时补装）：

```bash
npm i pinia@2.1.7 --legacy-peer-deps
npm i -D sass vitest@1.6.0 @types/node@18
```

> 版本必须锁定：uni-app 预设使用 Vite 5.2.8，新版 vitest 要求 Vite 6+；TS 4.9 无法解析新版 `@types/node` 语法。

---

## 5. 本地运行与构建（不需要额外下载）

`package.json` 中应有这些脚本（官方模板自带）：

```json
{
  "scripts": {
    "dev:h5": "uni",
    "build:h5": "uni build",
    "dev:mp-weixin": "uni -p mp-weixin",
    "build:mp-weixin": "uni build -p mp-weixin",
    "dev:app": "uni -p app",
    "build:app": "uni build -p app"
  }
}
```

| 命令 | 产物目录 | 用途 |
|---|---|---|
| `npm run dev:h5` | 本地服务（默认 5173） | 浏览器开发调试 |
| `npm run build:h5` | `dist/build/h5` | 静态站点，可部署任意服务器 |
| `npm run dev:mp-weixin` | `dist/dev/mp-weixin` | 微信开发者工具导入调试 |
| `npm run build:mp-weixin` | `dist/build/mp-weixin` | 上传小程序 |
| `npm run build:app` | `dist/build/app` | Android 打包资源（交 HBuilderX） |

**验证构建链路**：

```bash
npm run build:h5
npm run build:mp-weixin
```

两个命令都成功且无报错，说明本地编译环境就绪。

> 说明：本项目**不会**在本地直接编译出 `.exe` 或独立可执行程序。H5 产物是网页，小程序产物是代码包，Android 产物是 APK（由 HBuilderX 生成）。

---

## 6. 微信小程序端（需下载 + 注册）

### 6.1 注册小程序账号，拿 AppID

1. 打开 <https://mp.weixin.qq.com/> → 立即注册 → 选「小程序」
2. 完成邮箱激活与**主体实名**（个人主体即可）
3. 进入后台 →「开发管理 → 开发设置」→ 复制 **AppID**
4. 测试阶段也可用「测试号」（可预览，但不能正式上传）

### 6.2 下载安装微信开发者工具

- 下载：<https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html>
- 选「稳定版 Stable Build」，按系统选 Windows / macOS（Apple 芯片选 arm64）

### 6.3 配置 AppID

编辑 `src/manifest.json`：

```json
{
  "mp-weixin": {
    "appid": "wx你的AppID",
    "setting": { "urlCheck": false, "es6": true, "minified": true },
    "usingComponents": true
  }
}
```

### 6.4 导入并预览

1. 先执行 `npm run dev:mp-weixin`（或 `build:mp-weixin`）
2. 打开微信开发者工具 →「导入项目」
3. 目录选择 `dist/dev/mp-weixin`（生产用 `dist/build/mp-weixin`）
4. AppID 填自己的，点击「导入」
5. 模拟器可预览；点「预览」生成二维码，手机微信扫码真机体验
6. 后在开发者工具点「上传」，到公众平台提交审核发布

> 真机预览/上传需要在公众平台「成员管理」把自己加为开发者/体验成员。

---

## 7. Android 端（需下载 HBuilderX）

### 7.1 下载安装 HBuilderX（App 开发版）

- 下载：<https://www.dcloud.io/hbuilderx.html>
- 必须选 **「App 开发版」**（标准版不含 App 打包能力）
- 解压即用；首次启动登录 DCloud 账号

### 7.2 注册 DCloud 账号并申请 appid

1. 注册：<https://dev.dcloud.net.cn/>
2. 完成实名认证（云打包要求）
3. 在控制台「我的应用」新建应用，获得 **AppID（UniApp 应用标识）**
4. 填入 `src/manifest.json` 的 `appid` 字段

### 7.3 manifest 配置（Android 权限）

```json
{
  "app-plus": {
    "distribute": {
      "android": {
        "permissions": [
          "<uses-permission android:name=\"android.permission.VIBRATE\"/>",
          "<uses-permission android:name=\"android.permission.INTERNET\"/>"
        ]
      }
    }
  }
}
```

### 7.4 真机运行调试

1. HBuilderX → 文件 → 打开目录，选择**项目根目录**（含 `package.json` 与 `src/manifest.json`）
2. 手机开启「开发者选项 → USB 调试」，USB 连接电脑
3. 菜单「运行 → 运行到手机或模拟器 → 运行到 Android App 基座」
4. 首次会自动安装 HBuilder 基座；确认页面正常后可开始打包

### 7.5 云打包生成 APK

1. 菜单「发行 → 原生 App-云打包」
2. 平台勾选 **Android**
3. 证书选择：
   - 测试：使用 DCloud 公共测试证书（仅调试，不可上架）
   - 正式：上传自有 keystore（需自己生成并妥善保管）
4. 取消不需要的模块（减小包体），点击「打包」
5. 等待云端返回，APK 下载到 `unpackage/release/apk/` 下
6. 传到手机安装（需允许「未知来源应用」）

> 云打包依赖网络与 DCloud 账号实名，且必须在 HBuilderX 图形界面完成；当前无头环境无法执行。

### 7.6 若 HBuilderX 无法识别 CLI 工程

HBuilderX 对 Vue3 CLI 工程支持有限时，用兜底方案：

1. HBuilderX 新建一个 uni-app（Vue3）项目
2. 把本项目的 `src/`、`package.json`、`vite.config.ts` 覆盖过去
3. 确认 `manifest.json` 的 appid 后重新云打包

---

## 8. 可选：Android 离线打包（进阶，不建议首选）

仅在「不能联网云打包 / 需要 CI 自动化」时使用：

| 工具 | 说明 |
|---|---|
| JDK | 按 DCloud 离线打包文档要求（以官方文档版本为准） |
| Android Studio | <https://developer.android.com/studio> |
| Gradle | 随 Android Studio |
| uni-app 离线 SDK | DCloud 官网「App 离线打包」下载 |
| keystore | 自签名证书，用于 APK 签名 |

流程概要：`build:app` 产出资源 → 导入 DCloud 离线 SDK 工程 → 替换资源 → 配置签名 → Gradle 打包。**版本匹配要求严格，优先用云打包**。

---

## 9. 质量校验工具（本地即可）

```bash
# 类型检查
npx vue-tsc --noEmit

# 单元测试（纯逻辑层）
npx vitest run

# 三端构建回归
npm run build:h5 && npm run build:mp-weixin && npm run build:app
```

---

## 10. 从零开始的执行清单（逐项勾选）

### 阶段 A：本机基础环境
- [ ] 安装 Node 22 LTS（nvm / nvm-windows），`node -v` 为 v22.x
- [ ] 配置 npm 镜像（国内）
- [ ] 安装 VS Code + `Vue - Official` 插件
- [ ] `git --version` 正常

### 阶段 B：项目初始化
- [ ] `npx degit dcloudio/uni-preset-vue#vite-ts ffpg-template` 成功
- [ ] 模板拷贝到仓库根目录
- [ ] `npm install` 无致命错误
- [ ] `npm run dev:h5` 能打开页面
- [ ] `npm run build:h5` 与 `npm run build:mp-weixin` 均成功

### 阶段 C：微信小程序
- [ ] 注册小程序账号并实名，拿到 AppID
- [ ] 安装微信开发者工具（稳定版）
- [ ] `src/manifest.json` 填入 `mp-weixin.appid`
- [ ] 导入 `dist/dev/mp-weixin` 可预览
- [ ] 手机扫码真机预览正常

### 阶段 D：Android
- [ ] 注册 DCloud 账号并实名
- [ ] 安装 HBuilderX（App 开发版）
- [ ] 控制台申请 UniApp appid 并写入 `src/manifest.json`
- [ ] USB 真机运行基座正常
- [ ]「发行 → 原生 App 云打包」产出 APK
- [ ] APK 安装后功能正常

### 阶段 E：验收
- [ ] `npx vue-tsc --noEmit` 无错误
- [ ] `npx vitest run` 全绿
- [ ] 三端构建全部成功
- [ ] 按计划书第 13 节逐条验收

---

## 11. 常见问题排查

| 现象 | 原因 | 处理 |
|---|---|---|
| `npm install` 报 engines 警告/失败 | Node 版本过新或过旧 | 切到 Node 22 LTS 后重装 |
| 安装依赖很慢/超时 | 默认源网络差 | 切 `registry.npmmirror.com` |
| `degit` 报目标目录非空 | 仓库已有文件 | 先拉到 /tmp 再拷贝（见 4.1） |
| `dev:h5` 端口被占用 | 5173 已被占用 | 关闭占用进程或换端口 |
| 微信工具导入后白屏 | 未先构建，或目录选错 | 先 `dev:mp-weixin`，导入 `dist/dev/mp-weixin` |
| 小程序包体积超限 | 图片/资源过大 | 压缩图片、移入分包（见计划书第 10 节） |
| 云打包失败 | appid 未填/未实名/证书错误 | 检查 DCloud appid、实名状态、证书 |
| HBuilderX 打不开/不识别工程 | CLI 工程结构差异 | 用 7.6 兜底方案迁移 |
| 真机运行白屏 | 基座与编译版本不一致 | 更新 HBuilderX 与基座后重试 |

---

## 12. 需要注册 / 实名的账号清单

| 账号 | 用途 | 是否收费 | 备注 |
|---|---|---|---|
| 微信小程序账号 | 小程序 AppID、预览、上传 | 免费（个人主体） | 需邮箱 + 实名 |
| DCloud 账号 | Android 云打包 | 免费 | 需实名 |
| GitHub 账号 | 代码托管（当前仓库已关联） | 免费 | 已有 `origin` |
| 应用商店开发者账号 | 上架安卓市场（可选） | 通常收费 | 后续再办，不阻塞开发 |

> 若后续要正式上架安卓应用商店，还需软件著作权、隐私政策、应用截图等材料，属于发布阶段事项，不影响当前开发。
