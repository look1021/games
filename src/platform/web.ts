import type { CanvasLike, Platform, PointerSample } from './Platform';

/** Web 平台适配：唯一接触 window/document 的 Web 实现。 */
export function createWebPlatform(canvas: HTMLCanvasElement): Platform {
  const pointerHandlers: Array<(s: PointerSample) => void> = [];
  const resizeHandlers: Array<() => void> = [];
  const showHandlers: Array<() => void> = [];
  const hideHandlers: Array<() => void> = [];
  let activePointer: number | null = null;

  const canvasLike: CanvasLike = {
    get width() {
      return canvas.width;
    },
    set width(v: number) {
      canvas.width = v;
    },
    get height() {
      return canvas.height;
    },
    set height(v: number) {
      canvas.height = v;
    },
    getContext(type: '2d') {
      return canvas.getContext(type);
    },
  };

  function cssSize(): { width: number; height: number } {
    const rect = canvas.getBoundingClientRect();
    const width = rect.width > 0 ? rect.width : window.innerWidth;
    const height = rect.height > 0 ? rect.height : window.innerHeight;
    return { width, height };
  }

  function dpr(): number {
    return Math.max(0.5, Math.min(2, window.devicePixelRatio || 1));
  }

  function resizeCanvas(): void {
    const { width, height } = cssSize();
    const ratio = dpr();
    const w = Math.max(1, Math.round(width * ratio));
    const h = Math.max(1, Math.round(height * ratio));
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
  }

  function emit(kind: PointerSample['kind'], e: PointerEvent): void {
    const rect = canvas.getBoundingClientRect();
    const sample: PointerSample = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      id: e.pointerId,
      kind,
    };
    for (const h of pointerHandlers) h(sample);
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (activePointer !== null) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    activePointer = e.pointerId;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // 某些环境不支持指针捕获，忽略
    }
    e.preventDefault();
    emit('down', e);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (activePointer !== e.pointerId) return;
    emit('move', e);
  });

  const release = (kind: 'up' | 'cancel') => (e: PointerEvent): void => {
    if (activePointer !== e.pointerId) return;
    activePointer = null;
    emit(kind, e);
  };
  canvas.addEventListener('pointerup', release('up'));
  canvas.addEventListener('pointercancel', release('cancel'));
  canvas.addEventListener('lostpointercapture', (e) => {
    if (activePointer === e.pointerId) {
      activePointer = null;
      emit('cancel', e);
    }
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  function onResize(): void {
    resizeCanvas();
    for (const h of resizeHandlers) h();
  }
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);
  window.visualViewport?.addEventListener('resize', onResize);

  const visibility = (): void => {
    if (document.hidden) {
      for (const h of hideHandlers) h();
    } else {
      for (const h of showHandlers) h();
    }
  };
  document.addEventListener('visibilitychange', visibility);
  window.addEventListener('pagehide', () => {
    for (const h of hideHandlers) h();
  });
  window.addEventListener('pageshow', () => {
    for (const h of showHandlers) h();
  });

  return {
    kind: 'web',
    canvas: canvasLike,
    size: () => {
      const { width, height } = cssSize();
      return { width, height };
    },
    dpr,
    resizeCanvas,
    requestFrame(cb: (time: number) => void): number {
      return window.requestAnimationFrame(cb);
    },
    cancelFrame(id: number): void {
      window.cancelAnimationFrame(id);
    },
    now: () => Date.now(),
    storageGet(key: string): string | null {
      try {
        return window.localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    storageSet(key: string, value: string): void {
      try {
        window.localStorage.setItem(key, value);
      } catch {
        // 隐私模式或配额满时静默忽略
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
