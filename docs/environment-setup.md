# 环境与工具链准备清单（从零开始）

本清单面向「一台干净机器 → 跑起本项目 → 打出三端产物」。按顺序执行即可。

## 0. 你需要装什么

| 用途 | 工具 | 是否必需 |
| --- | --- | --- |
| 运行/构建 H5、小程序、App 产物 | Node.js ≥ 22.12 + npm | 必需 |
| 代码编辑 | VS Code（推荐）或任意编辑器 | 必需 |
| 微信小程序预览/发布 | 微信开发者工具 | 只在调试小程序时必需 |
| App 打 APK | HBuilderX（云打包） | 只在打 APK 时必需 |
| 真机调试 Android | Android 手机 + USB 调试 | 可选 |

> 本项目使用 uni-app 的 CLI 工程（Vite + Vue 3），**不需要**安装 Android SDK / JDK / Xcode，App 打包交给 HBuilderX 云打包。

## 1. 安装 Node.js

要求 ≥ 22.12（`vite@5.2.8` 的 engines 限制）。

- 方式一（推荐）：安装 nvm 后 `nvm install 22 && nvm use 22`
- 方式二：从 Node 官网下载 LTS 安装包

验证：

```bash
node -v   # v22.x 或更高
npm -v
```

## 2. 配置 npm 源

国内网络建议使用 npmmirror：

```bash
npm config set registry https://registry.npmmirror.com
```

项目根目录已带 `.npmrc`，内容为 `legacy-peer-deps=true`，用于忽略 uni-app 家族内部的 peer 依赖告警，请勿删除。

## 3. 获取代码并安装依赖

```bash
git clone <仓库地址> games
cd games
npm install
```

安装约 665 个包，首次约 1 分钟。若中途失败：

```bash
rm -rf node_modules package-lock.json
npm cache clean --force
npm install
```

## 4. 跑起来（H5，最快验证）

```bash
npm run dev:h5
```

终端会打印本地地址（默认 `http://localhost:5173`），浏览器打开即可玩。

## 5. 质量校验

```bash
npm run test        # vitest，预期 6 个文件 39 例全部通过
npm run type-check  # vue-tsc --noEmit，预期无输出、退出码 0
```

## 6. 构建三端

```bash
npm run build:h5         # → dist/build/h5
npm run build:mp-weixin  # → dist/build/mp-weixin
npm run build:app        # → dist/build/app
```

三端成功标志均为终端输出 `DONE Build complete.`。

## 7. 微信小程序

1. 到微信公众平台注册小程序，拿到 AppID。
2. 打开 `src/manifest.json`，把 `mp-weixin.appid` 的 `touristappid` 换成你的 AppID。
3. 执行 `npm run build:mp-weixin`。
4. 打开微信开发者工具 → 导入项目 → 目录选择 `dist/build/mp-weixin` → 填入同一 AppID。
5. 勾选「不校验合法域名」可本地联调；正式发布前在公众平台配置服务器域名（本项目无网络请求，可跳过）。

## 8. App 打 APK（HBuilderX 云打包）

1. 下载并安装 HBuilderX（标准版即可），登录 DCloud 账号。
2. 执行 `npm run build:app`，产物在 `dist/build/app`。
3. HBuilderX → 文件 → 打开目录 → 选择项目根目录（含 `package.json` 的这一层）。
4. 若 HBuilderX 提示缺少 `manifest.json` 于根目录，可在 HBuilderX 内「导入」该项目后由其识别 `src` 下的配置；或直接使用 HBuilderX 的「发行 → 原生App-云打包」，按其引导选择 Android、使用 DCloud 公共证书（测试用）。
5. 打包完成后下载 APK，安装到手机验证。

权限说明：`manifest.json` 只声明 `INTERNET`、`ACCESS_NETWORK_STATE`、`VIBRATE` 三项，用于震动反馈；无定位、无存储权限。

## 9. 常见问题

| 现象 | 原因与处理 |
| --- | --- |
| `npm install` 报 peer 依赖冲突 | 确认根目录 `.npmrc` 的 `legacy-peer-deps=true` 存在 |
| 构建报 vite 版本不符 | `vite` 必须为 `5.2.8`（`vite-plugin-uni` 的精确 peer 要求） |
| `Cannot find module '@/...'` 在测试中报错 | 确认 `vitest.config.ts` 的 alias 未被改动 |
| 页面空白且控制台 404 | `manifest.json` 的 `h5.router.base` 需为 `"./"` 再重新构建 |
| 小程序真机白屏 | AppID 未替换，或未用微信开发者工具重新编译 |
| 花令值/存档异常 | 设置页「重置存档」，或清除浏览器 localStorage 的 `ffpg_progress` |
| 端口被占用 | `npm run dev:h5 -- --port 5174` |

## 10. 目录速查

```
/workspace
├── docs/                 计划书与环境清单
├── src/                  源码（页面/组件/store/逻辑/数据）
├── tests/                单元测试
├── dist/build/           构建产物（h5 / mp-weixin / app）
├── package.json          脚本与锁定版本
├── vite.config.ts        uni 插件
├── vitest.config.ts      测试别名与范围
└── .npmrc                legacy-peer-deps
```
