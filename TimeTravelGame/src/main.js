/* 拾光·世界树 V2.3 — 入口 */

import { CONFIG } from "./config.js";
import { Game } from "./engine.js";
import { createLocalStorageAdapter } from "./storage.js";
import { initUI } from "./ui.js";

const storage = createLocalStorageAdapter(CONFIG.saveKey);
const game = new Game({ storage });

initUI(game);
