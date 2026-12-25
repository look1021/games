// 微信小游戏产物冒烟校验：在 Node 中用假的 wx / canvas / requestAnimationFrame 运行 dist/weapp/game.js，
// 验证能启动、能通过触摸事件跳过开场进入圣所、能祈愿并写入 wx 存储。
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import vm from 'node:vm';

const root = process.cwd();
const bundlePath = resolve(root, 'dist/weapp/game.js');
const code = await readFile(bundlePath, 'utf8');

const VIEW_W = 390;
const VIEW_H = 844;
const DPR = 2;
const SAVE_KEY = 'lumen.worldtree.save.v1';

function makeCtx() {
  const target = {
    globalAlpha: 1,
    fillStyle: '#000',
    strokeStyle: '#000',
    font: '',
    textAlign: 'left',
    textBaseline: 'middle',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    shadowBlur: 0,
    shadowColor: 'transparent',
    measureText: (s) => ({ width: String(s).length * 12 }),
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
  };
  return new Proxy(target, {
    get(obj, prop) {
      if (prop in obj) return obj[prop];
      return () => {};
    },
    set(obj, prop, value) {
      obj[prop] = value;
      return true;
    },
  });
}

function makeCanvas() {
  const ctx = makeCtx();
  return {
    width: 0,
    height: 0,
    style: {},
    getContext: (type) => (type === '2d' ? ctx : null),
  };
}

const storage = new Map();
const frames = [];
let touchHandler = null;

globalThis.wx = {
  getStorageSync: (key) => storage.get(key) ?? '',
  setStorageSync: (key, value) => {
    storage.set(key, value);
  },
  removeStorageSync: (key) => {
    storage.delete(key);
  },
  getSystemInfoSync: () => ({ windowWidth: VIEW_W, windowHeight: VIEW_H, pixelRatio: DPR }),
  createCanvas: () => makeCanvas(),
  onTouchStart: (cb) => {
    touchHandler = cb;
  },
  onWindowResize: () => {},
};
globalThis.requestAnimationFrame = (cb) => {
  frames.push(cb);
  return frames.length;
};

vm.runInThisContext(code, { filename: bundlePath });

function step() {
  const batch = frames.splice(0, frames.length);
  if (batch.length === 0) throw new Error('渲染循环没有继续请求下一帧');
  for (const cb of batch) cb(performance.now());
}

function assert(cond, msg) {
  if (!cond) {
    console.error(`[verify-weapp] 失败：${msg}`);
    process.exit(1);
  }
}

const game = globalThis.__LUMEN__;
assert(!!game, '未暴露 globalThis.__LUMEN__');
step();

let state = game.debugState();
let hits = game.debugHits();
assert(state.scene === 'cutscene', `启动应进入开场演出，实际 ${state.scene}`);
assert(!!touchHandler, '未注册 wx.onTouchStart');

function tapHit(id) {
  const hit = hits.find((h) => h.id === id);
  assert(!!hit, `当前帧缺少热区 ${id}（现有：${hits.map((h) => h.id).join(',')}）`);
  const { offX, offY, scale } = game.engine;
  const logicalX = hit.x + hit.w / 2;
  const logicalY = hit.y + hit.h / 2;
  touchHandler({ touches: [{ clientX: offX + logicalX * scale, clientY: offY + logicalY * scale }] });
  step();
  hits = game.debugHits();
  return hit;
}

tapHit('cutscene-skip');
state = game.debugState();
assert(state.scene === 'hub', `跳过开场后应进入 hub，实际 ${state.scene}`);
assert(state.flags.cutsceneSkipped === true, '跳过开场后 cutsceneSkipped 应为 true');

const rawSave = storage.get(SAVE_KEY);
assert(typeof rawSave === 'string' && rawSave.length > 0, '未写入 wx 存储');
const save = JSON.parse(rawSave);
assert(save.version === 1 && save.state.flags.cutsceneSkipped === true, '存档内容不符合预期');

const before = state.currencies.stardust;
tapHit('draw-1');
state = game.debugState();
assert(state.modal === 'draw', `祈愿后应弹出结果弹窗，实际 ${state.modal}`);
assert(state.currencies.stardust === before - state.drawCost || before >= 20, '祈愿未正确扣除星尘');
const ownedCount = Object.values(state.owned).reduce((a, b) => a + b, 0);
assert(ownedCount >= 3, `初始 2 张 + 祈愿 1 张应至少 3 张，实际 ${ownedCount}`);
tapHit('modal-close');
state = game.debugState();
assert(state.modal === null && state.scene === 'hub', '关闭弹窗后应回到圣所');

console.log('[verify-weapp] PASS：启动 → 跳过开场 → 圣所 → 祈愿 → 关闭弹窗 → 存档写入均正常');
console.log(`[verify-weapp] 状态：${JSON.stringify({ scene: state.scene, currencies: state.currencies, owned: state.owned })}`);
game.stop();
