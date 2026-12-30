export function createLocalStorageAdapter(key, legacyKey = null) {
  return {
    read() {
      try {
        if (!globalThis.localStorage) return null;
        const current = globalThis.localStorage.getItem(key);
        if (current) return current;
        if (legacyKey) return globalThis.localStorage.getItem(legacyKey);
        return null;
      } catch {
        return null;
      }
    },
    write(raw) {
      try {
        if (globalThis.localStorage) globalThis.localStorage.setItem(key, raw);
      } catch {
        // 忽略无痕模式或存储配额异常，游戏内存态仍可继续。
      }
    },
  };
}

export function createMemoryStorageAdapter(initialRaw = null) {
  let raw = initialRaw;
  return {
    read() {
      return raw;
    },
    write(nextRaw) {
      raw = String(nextRaw);
    },
  };
}
