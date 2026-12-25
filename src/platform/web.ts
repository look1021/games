import type { CanvasLike, Platform, PointerCallback, StorageLike, Viewport } from './types';

function createWebStorage(): StorageLike {
  const fallback = new Map<string, string>();
  const hasLocal = (() => {
    try {
      return typeof localStorage !== 'undefined';
    } catch {
      return false;
    }
  })();
  return {
    getItem(key) {
      if (hasLocal) {
        try {
          return localStorage.getItem(key);
        } catch {
          /* 隐私模式下退回内存存储 */
        }
      }
      return fallback.get(key) ?? null;
    },
    setItem(key, value) {
      if (hasLocal) {
        try {
          localStorage.setItem(key, value);
          return;
        } catch {
          /* 配额不足时退回内存存储 */
        }
      }
      fallback.set(key, value);
    },
    removeItem(key) {
      if (hasLocal) {
        try {
          localStorage.removeItem(key);
        } catch {
          /* ignore */
        }
      }
      fallback.delete(key);
    },
  };
}

/** 浏览器 / WebView 平台适配 */
export function createWebPlatform(): Platform {
  const storage = createWebStorage();

  const getViewport = (): Viewport => ({
    width: Math.max(1, window.innerWidth),
    height: Math.max(1, window.innerHeight),
    dpr: Math.min(3, window.devicePixelRatio || 1),
  });

  return {
    name: 'web',
    storage,
    getViewport,
    onResize(cb) {
      window.addEventListener('resize', cb);
      window.addEventListener('orientationchange', cb);
    },
    bindPointer(canvas: CanvasLike, cb: PointerCallback) {
      const el = canvas as unknown as HTMLCanvasElement;
      const onDown = (event: PointerEvent) => {
        event.preventDefault();
        const rect = el.getBoundingClientRect();
        cb(event.clientX - rect.left, event.clientY - rect.top);
      };
      el.addEventListener('pointerdown', onDown);
      return () => el.removeEventListener('pointerdown', onDown);
    },
    requestFrame(cb) {
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(cb);
      } else {
        setTimeout(() => cb(Date.now()), 16);
      }
    },
    now() {
      return performance.now();
    },
  };
}
