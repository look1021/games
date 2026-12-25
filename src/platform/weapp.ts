import type { CanvasLike, Platform, PointerCallback, StorageLike, Viewport } from './types';

/* 微信小游戏全局对象（仅在小游戏运行时存在） */
declare const wx: {
  getStorageSync(key: string): unknown;
  setStorageSync(key: string, data: unknown): void;
  removeStorageSync(key: string): void;
  getSystemInfoSync(): { windowWidth: number; windowHeight: number; pixelRatio: number };
  createCanvas(): CanvasLike;
  onTouchStart(cb: (event: { touches: Array<{ clientX: number; clientY: number }> }) => void): void;
  onWindowResize(cb: () => void): void;
};

export function isWeappRuntime(): boolean {
  return typeof wx !== 'undefined' && typeof wx.createCanvas === 'function';
}

function createWeappStorage(): StorageLike {
  const memory = new Map<string, string>();
  return {
    getItem(key) {
      try {
        const value = wx.getStorageSync(key);
        if (typeof value === 'string' && value.length > 0) return value;
        if (value && typeof value === 'object') return JSON.stringify(value);
      } catch {
        /* 存储异常时退回内存 */
      }
      return memory.get(key) ?? null;
    },
    setItem(key, value) {
      memory.set(key, value);
      try {
        wx.setStorageSync(key, value);
      } catch {
        /* 忽略写入异常 */
      }
    },
    removeItem(key) {
      memory.delete(key);
      try {
        wx.removeStorageSync(key);
      } catch {
        /* ignore */
      }
    },
  };
}

/** 微信小游戏平台适配：主画布由 wx.createCanvas() 创建，触摸事件走 wx.onTouchStart */
export function createWeappPlatform(): Platform & { canvas: CanvasLike } {
  const storage = createWeappStorage();
  const canvas = wx.createCanvas();

  const getViewport = (): Viewport => {
    const info = wx.getSystemInfoSync();
    return {
      width: Math.max(1, info.windowWidth),
      height: Math.max(1, info.windowHeight),
      dpr: Math.min(3, info.pixelRatio || 1),
    };
  };

  return {
    name: 'weapp',
    storage,
    canvas,
    getViewport,
    onResize(cb) {
      wx.onWindowResize(cb);
    },
    bindPointer(_canvas: CanvasLike, cb: PointerCallback) {
      wx.onTouchStart((event) => {
        const touch = event.touches && event.touches[0];
        if (touch) cb(touch.clientX, touch.clientY);
      });
      return () => {
        /* 小游戏触摸监听全局存在，无需解绑 */
      };
    },
    requestFrame(cb) {
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(cb);
      } else {
        setTimeout(() => cb(Date.now()), 16);
      }
    },
    now() {
      return typeof performance !== 'undefined' && typeof performance.now === 'function'
        ? performance.now()
        : Date.now();
    },
  };
}
