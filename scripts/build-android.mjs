// 构建 Android debug APK：复用 dist/web 作为 WebView 资源，无需 Gradle。
// 流程：aapt2 编译/链接资源 → javac 编译壳 Activity → d8 生成 classes.dex → 打包 → zipalign → apksigner 签名。
import { cp, mkdir, rm, stat, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const root = process.cwd();
const androidDir = resolve(root, 'android');
const buildDir = resolve(androidDir, 'build');
const outDir = resolve(root, 'dist/android');
const outApk = resolve(outDir, 'lumen-world-tree-debug.apk');

const sdkDir =
  process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || resolve(root, 'android-sdk');
const buildTools = resolve(sdkDir, 'build-tools/34.0.0');
const platformJar = resolve(sdkDir, 'platforms/android-34/android.jar');

const tool = (name) => {
  const p = resolve(buildTools, name);
  if (!existsSync(p)) {
    console.error(`[build:android] 缺少 SDK 工具：${p}`);
    console.error('[build:android] 请设置 ANDROID_HOME 指向包含 build-tools/34.0.0 与 platforms/android-34 的 SDK 目录。');
    process.exit(1);
  }
  return p;
};

if (!existsSync(platformJar)) {
  console.error(`[build:android] 缺少 android.jar：${platformJar}`);
  process.exit(1);
}

const aapt2 = tool('aapt2');
const d8 = tool('d8');
const zipalign = tool('zipalign');
const apksigner = tool('apksigner');
const javac = process.env.JAVA_HOME ? resolve(process.env.JAVA_HOME, 'bin/javac') : 'javac';
const keytool = process.env.JAVA_HOME ? resolve(process.env.JAVA_HOME, 'bin/keytool') : 'keytool';

function run(cmd, args, label) {
  const r = spawnSync(cmd, args, { stdio: 'inherit', cwd: root, env: process.env });
  if (r.error) {
    console.error(`[build:android] ${label} 无法执行：${r.error.message}`);
    process.exit(1);
  }
  if (r.status !== 0) {
    console.error(`[build:android] ${label} 失败（退出码 ${r.status}）`);
    process.exit(1);
  }
}

// 1. 确保 Web 构建产物存在
const webDir = resolve(root, 'dist/web');
if (!existsSync(resolve(webDir, 'index.html'))) {
  console.log('[build:android] 未找到 dist/web，先执行 npm run build:web');
  run('npm', ['run', 'build:web'], '构建 Web 资源');
}

// 2. 准备中间目录与 assets/www
await rm(buildDir, { recursive: true, force: true });
const assetsDir = resolve(buildDir, 'assets');
const wwwDir = resolve(assetsDir, 'www');
const genDir = resolve(buildDir, 'gen');
const classesDir = resolve(buildDir, 'classes');
const dexDir = resolve(buildDir, 'dex');
await mkdir(wwwDir, { recursive: true });
await mkdir(genDir, { recursive: true });
await mkdir(classesDir, { recursive: true });
await mkdir(dexDir, { recursive: true });
await mkdir(outDir, { recursive: true });
await cp(webDir, wwwDir, { recursive: true });

// 3. 编译并链接资源与清单
const resZip = resolve(buildDir, 'res.zip');
const baseApk = resolve(buildDir, 'base.apk');
run(aapt2, ['compile', '--dir', resolve(androidDir, 'res'), '-o', resZip], 'aapt2 compile');
run(
  aapt2,
  [
    'link',
    '-o', baseApk,
    '-I', platformJar,
    '--manifest', resolve(androidDir, 'AndroidManifest.xml'),
    '-R', resZip,
    '-A', assetsDir,
    '--java', genDir,
    '--auto-add-overlay',
  ],
  'aapt2 link',
);

// 4. 编译 Java 壳 + 生成的 R.java
const javaSources = [
  resolve(androidDir, 'java/com/lumen/worldtree/MainActivity.java'),
  resolve(genDir, 'com/lumen/worldtree/R.java'),
];
run(
  javac,
  [
    '-encoding', 'UTF-8',
    '--release', '11',
    '-classpath', platformJar,
    '-d', classesDir,
    ...javaSources,
  ],
  'javac',
);

// 5. d8 转 dex 并加入 APK
const classFiles = [
  resolve(classesDir, 'com/lumen/worldtree/MainActivity.class'),
  resolve(classesDir, 'com/lumen/worldtree/R.class'),
  resolve(classesDir, 'com/lumen/worldtree/R$string.class'),
  resolve(classesDir, 'com/lumen/worldtree/R$style.class'),
].filter((f) => existsSync(f));
if (classFiles.length === 0) {
  console.error('[build:android] 未找到编译后的 class 文件');
  process.exit(1);
}
run(d8, ['--release', '--min-api', '24', '--lib', platformJar, '--output', dexDir, ...classFiles], 'd8');
run('zip', ['-q', '-j', baseApk, resolve(dexDir, 'classes.dex')], '打包 classes.dex');

// 6. 对齐
const alignedApk = resolve(buildDir, 'aligned.apk');
run(zipalign, ['-f', '4', baseApk, alignedApk], 'zipalign');

// 7. 生成 debug 签名密钥（若不存在）并签名
const keystore = resolve(root, 'scripts/debug.keystore');
if (!existsSync(keystore)) {
  run(
    keytool,
    [
      '-genkeypair',
      '-keystore', keystore,
      '-storepass', 'android',
      '-keypass', 'android',
      '-alias', 'androiddebugkey',
      '-keyalg', 'RSA',
      '-keysize', '2048',
      '-validity', '10000',
      '-dname', 'CN=Android Debug,O=Android,C=US',
    ],
    '生成 debug.keystore',
  );
}
await rm(outApk, { force: true });
run(
  apksigner,
  [
    'sign',
    '--ks', keystore,
    '--ks-pass', 'pass:android',
    '--key-pass', 'pass:android',
    '--ks-key-alias', 'androiddebugkey',
    '--out', outApk,
    alignedApk,
  ],
  'apksigner sign',
);

// 8. 校验签名与清单
run(apksigner, ['verify', '--verbose', '--print-certs', outApk], 'apksigner verify');
const badging = spawnSync(aapt2, ['dump', 'badging', outApk], { encoding: 'utf8' });
if (badging.status === 0) {
  const lines = badging.stdout.split('\n');
  for (const prefix of ['package:', 'application-label', 'launchable-activity:', 'sdkVersion:', 'targetSdkVersion:']) {
    const line = lines.find((l) => l.startsWith(prefix));
    if (line) console.log(`[build:android] ${line.trim()}`);
  }
}

const size = (await stat(outApk)).size;
await writeFile(
  resolve(outDir, 'BUILD_INFO.txt'),
  [
    `artifact: ${outApk}`,
    `size: ${size} bytes`,
    `builtAt: ${new Date().toISOString()}`,
    `sdk: ${sdkDir}`,
    '',
  ].join('\n'),
);
console.log(`[build:android] 完成：dist/android/lumen-world-tree-debug.apk（${(size / 1024).toFixed(1)} KB）`);
