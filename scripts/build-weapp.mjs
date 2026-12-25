// 构建微信小游戏包：esbuild 打包 src/main.ts 为单文件 game.js，并生成 game.json / project.config.json
import { build } from 'esbuild';
import { mkdir, rm, writeFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = process.cwd();
const outDir = resolve(root, 'dist/weapp');

await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });

const result = await build({
  entryPoints: [resolve(root, 'src/main.ts')],
  outfile: resolve(outDir, 'game.js'),
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['es2019'],
  minify: true,
  legalComments: 'none',
  logLevel: 'warning',
  metafile: true,
});

// 小游戏配置：竖屏、隐藏状态栏
const gameJson = {
  deviceOrientation: 'portrait',
  showStatusBar: false,
  networkTimeout: { request: 5000, connectSocket: 5000, uploadFile: 5000, downloadFile: 5000 },
};
await writeFile(resolve(outDir, 'game.json'), `${JSON.stringify(gameJson, null, 2)}\n`);

// 微信开发者工具工程配置（游客 appid，可直接导入预览）
const projectConfig = {
  description: '拾光·世界树 微信小游戏工程',
  packOptions: { ignore: [] },
  setting: {
    urlCheck: false,
    es6: true,
    enhance: true,
    postcss: false,
    minified: true,
    newFeature: true,
    autoAudits: false,
    uglifyFileName: false,
  },
  compileType: 'game',
  libVersion: '3.0.0',
  appid: 'touristappid',
  projectname: 'lumen-world-tree',
  condition: {},
};
await writeFile(resolve(outDir, 'project.config.json'), `${JSON.stringify(projectConfig, null, 2)}\n`);

const size = (await stat(resolve(outDir, 'game.js'))).size;
const inputs = Object.keys(result.metafile?.inputs ?? {}).length;
console.log(`[build:weapp] dist/weapp/game.js ${(size / 1024).toFixed(1)} KB（${inputs} 个模块）`);
console.log('[build:weapp] 产物：dist/weapp/{game.js, game.json, project.config.json}');
