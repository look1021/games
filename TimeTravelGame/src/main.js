import { CONFIG } from './config.js';
import { Game } from './engine.js';
import { createLocalStorageAdapter } from './storage.js';
import { initUI } from './ui.js';

const storage = createLocalStorageAdapter(CONFIG.saveKey, CONFIG.legacySaveKey);
const game = new Game({ storage });
initUI(game);
