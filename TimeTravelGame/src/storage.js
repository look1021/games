/* 本地存档适配：浏览器 localStorage / 内存（测试用） */

export function createLocalStorageAdapter(key) {
  return {
    read() {
      try {
        return localStorage.getItem(key);
      } catch (e) {
        return null;
      }
    },
    write(raw) {
      try {
        localStorage.setItem(key, raw);
      } catch (e) {
        /* 隐私模式或配额不足时忽略 */
      }
    }
  };
}

export function createMemoryStorageAdapter(initialRaw = null) {
  let raw = initialRaw;
  return {
    read() {
      return raw;
    },
    write(next) {
      raw = next;
    }
  };
}
