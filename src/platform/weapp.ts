import type { CanvasLike, Platform, PointerSample } from './Platform';

interface TouchLike {
  clientX: number;
  clientY: number;
  identifier: number;
}

interface TouchEventLike {
  touches?: TouchLike[];
  changedTouches?: TouchLike[];
}

export interface WeappCanvas extends CanvasLike {
  requestAnimationFrame?: (cb: (time: number) => void) => number;
  cancelAnimationFrame?: (id: number) => void;
}

declare const wx: {
  getWindowInfo?: () => { windowWidth: number; windowHeight: number; pixelRatio: number };
  getSystemInfoSync: () => { windowWidth: number; windowHeight: number; pixelRatio: number };
  onTouchStart(cb: (e: TouchEventLike) => void): void;
  onTouchMove(cb: (e: TouchEventLike) => void): void;
  onTouchEnd(cb: (e: TouchEventLike) => void): void;
  onTouchCancel(cb: (e: TouchEventLike) => void): void;
  onWindowResize?(cb: () => void): void;
  onShow(cb: () => void): void;
  onHide(cb: () => void): void;
  getStorageSync(key: string): unknown;
  setStorageSync(key: string, data: unknown): void;
};

function winInfo(): { windowWidth: number; windowHeight: number; pixelRatio: number } {
  try {
    if (typeof wx.getWindowInfo === 'function') return wx.getWindowInfo();
  } catch {
    // 低版本基础库回退
  }
  return wx.getSystemInfoSync();
}

/** 微信小程序平台适配：Canvas 2D 节点 + 全局触摸/生命周期 API。 */
export function createWeappPlatform(canvas: WeappCanvas): Platform {
  const pointerHandlers: Array<(s: PointerSample) => void> = [];
  const resizeHandlers: Array<() => void> = [];
  const showHandlers: Array<() => void> = [];
  const hideHandlers: Array<() => void> = [];
  let activeTouch: number | null = null;

  function cssSize(): { width: number; height: number } {
    const info = winInfo();
    return { width: Math.max(1, info.windowWidth), height: Math.max(1, info.windowHeight) };
  }

  function dpr(): number {
    try {
      return Math.max(0.5, Math.min(2, winInfo().pixelRatio || 1));
    } catch {
      return 1;
    }
  }

  function resizeCanvas(): void {
    const { width, height } = cssSize();
    const ratio = dpr();
    const w = Math.max(1, Math.round(width * ratio));
    const h = Math.max(1, Math.round(height * ratio));
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
  }

  function emit(kind: PointerSample['kind'], t: TouchLike): void {
    const sample: PointerSample = {
      x: t.clientX,
      y: t.clientY,
      id: t.identifier,
      kind,
    };
    for (const h of pointerHandlers) h(sample);
  }

  wx.onTouchStart((e) => {
    if (activeTouch !== null) return;
    const t = e.touches?.[0] ?? e.changedTouches?.[0];
    if (!t) return;
    activeTouch = t.identifier;
    emit('down', t);
  });

  wx.onTouchMove((e) => {
    if (activeTouch === null) return;
    const list = e.touches ?? [];
    const t = list.find((x) => x.identifier === activeTouch);
    if (t) emit('move', t);
  });

  const endTouch = (kind: 'up' | 'cancel') => (e: TouchEventLike): void => {
    if (activeTouch === null) return;
    const list = e.changedTouches ?? e.touches ?? [];
    const t = list.find((x) => x.identifier === activeTouch);
    if (!t) return;
    activeTouch = null;
    emit(kind, t);
  };
  wx.onTouchEnd(endTouch('up'));
  wx.onTouchCancel(endTouch('cancel'));

  if (typeof wx.onWindowResize === 'function') {
    wx.onWindowResize(() => {
      resizeCanvas();
      for (const h of resizeHandlers) h();
    });
  }

  wx.onShow(() => {
    for (const h of showHandlers) h();
  });
  wx.onHide(() => {
    for (const h of hideHandlers) h();
  });

  return {
    kind: 'weapp',
    canvas,
    size: cssSize,
    dpr,
    resizeCanvas,
    requestFrame(cb: (time: number) => void): number {
      if (typeof canvas.requestAnimationFrame === 'function') {
        return canvas.requestAnimationFrame((t) => cb(t || Date.now()));
      }
      return setTimeout(() => cb(Date.now()), 16) as unknown as number;
    },
    cancelFrame(id: number): void {
      if (typeof canvas.cancelAnimationFrame === 'function') {
        canvas.cancelAnimationFrame(id);
      } else {
        clearTimeout(id);
      }
    },
    now: () => Date.now(),
    storageGet(key: string): string | null {
      try {
        const v = wx.getStorageSync(key);
        return typeof v === 'string' && v.length > 0 ? v : null;
      } catch {
        return null;
      }
    },
    storageSet(key: string, value: string): void {
      try {
        wx.setStorageSync(key, value);
      } catch {
        // 存储不可用时静默忽略
      }
    },
    onPointer(cb) {
      pointerHandlers.push(cb);
    },
    onResize(cb) {
      resizeHandlers.push(cb);
    },
    onShow(cb) {
      showHandlers.push(cb);
    },
    onHide(cb) {
      hideHandlers.push(cb);
    },
  };
}
