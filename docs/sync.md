# 仓库同步与飞书同步

## 一、Git 仓库同步

| 项 | 值 |
| --- | --- |
| 远程仓库 | `https://github.com/look1021/games`（remote `origin`） |
| 开发分支 | `trae/agent-dwX4YT` |
| 基线提交 | `c0e8c74 Initial commit`（`main`） |

提交流程（在仓库根目录）：

```bash
git status
git add <files>
git commit -m "feat: 完成《拾光·世界树》小游戏全端实现、测试与文档"
git push -u origin trae/agent-dwX4YT
```

不纳入版本控制的目录/文件（见 `.gitignore`）：`node_modules/`、`dist/`、`test-results/`、`playwright-report/`、`android-sdk/`、`android/build/`、`test-results` 等临时与 SDK 缓存。`scripts/debug.keystore` 为仅用于 debug 签名的公开密钥，允许提交；正式发布请勿复用。

提交前检查建议：

```bash
npm run typecheck
npm test
npm run build:weapp
npm run verify:weapp
npm run build:web
npm run e2e
npm run build:android
```

## 二、飞书（Lark）同步

状态：**待执行，等待用户确认后再上传**。

计划同步内容（可按需裁剪）：

1. **项目文档**（`docs/*.md` 与 `README.md`）：可导入为飞书云文档或上传到指定云空间文件夹；
2. **流程截图**（`screenshots/*.png`，18 张）：可作为云文档附件或上传云空间；
3. **构建产物**（可选，需本地重新构建或从工作区取 `dist/`）：
   - `dist/android/lumen-world-tree-debug.apk`（已签名 debug 包）
   - `dist/weapp/{game.js,game.json,project.config.json}`（微信小游戏工程）
   - `dist/web/`（Web 静态站点，可另行部署）
4. **同步目标**：待用户指定飞书群 / 云空间文件夹 / 知识库节点 / 收件人。

执行飞书同步时可使用的已连接能力（`lark` 插件）：

- `lark-doc`：创建/写入飞书云文档（适合把 `docs/*.md` 整理上传）；
- `lark-drive`：上传文件/文件夹到云空间（适合 APK、小游戏包、截图）；
- `lark-im`：向指定会话或用户发送说明与文件；
- `lark-wiki`：将文档挂到指定知识库节点。

> 按用户要求，本轮工作停在飞书上传之前；上述同步动作**尚未执行**，需用户确认目标与范围后再进行。
