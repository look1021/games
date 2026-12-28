import { CONFIG, maxEnergyFor, productionFor } from './config.js';
import { COLS, ROWS, cellIndex, itemName, maxLevelOf } from './engine.js';

const MODAL_IDS = ['modalEnergy', 'modalShop', 'modalUpgrade', 'modalTasks', 'modalTree'];

const MOTHER_ICON = { dust: '✦', cell: '🧫', nerve: '⚡', vessel: '🩸' };
const DUST_ICON = { 1: '🪨', 2: '✨', 3: '☄️', 4: '🪐', 5: '🌍', 6: '🌌' };
const KIND_ICON = { cell: '🟢', nerve: '💜', vessel: '❤️', worm: '🪱', annelid: '🐛' };

const $ = (id) => document.getElementById(id);

export function initUI(game) {
  const stage = $('stage');
  const stars = $('stars');
  const board = $('board');
  const mask = $('mask');
  const toastEl = $('toast');

  let returnToEnergy = false;
  let tapTimer = null;
  let tapQueue = 0;
  let lastPop = null;

  const toastQueue = [];
  let toastBusy = false;

  function showToast(text, ms = 1800) {
    if (!text) return;
    toastQueue.push({ text, ms });
    pumpToast();
  }

  function pumpToast() {
    if (toastBusy) return;
    const item = toastQueue.shift();
    if (!item) return;
    toastBusy = true;
    const el = document.createElement('div');
    el.className = 'toast-item';
    el.textContent = item.text;
    toastEl.appendChild(el);
    const stay = item.ms || 1600;
    setTimeout(() => {
      el.style.transition = 'opacity .2s ease, transform .2s ease';
      el.style.opacity = '0';
      el.style.transform = 'translateY(-6px)';
      setTimeout(() => {
        el.remove();
        toastBusy = false;
        pumpToast();
      }, 200);
    }, stay);
  }

  function processEvents(events = []) {
    for (const ev of events) {
      if (!ev) continue;
      if (ev.type === 'toast') showToast(ev.text, ev.ms);
      else if (ev.type === 'task') showToast(`任务达成：${ev.text || ''}  +${ev.gold} 金币`, 2000);
      else if (ev.type === 'modal') openModal(ev.modal);
    }
  }

  function openModal(id) {
    for (const mid of MODAL_IDS) {
      const el = $(mid);
      if (el) el.classList.toggle('show', mid === id);
    }
    if (mask) mask.classList.remove('hidden');
    if (id) refreshModal(id);
  }

  function closeModals() {
    for (const mid of MODAL_IDS) {
      const el = $(mid);
      if (el) el.classList.remove('show');
    }
    if (mask) mask.classList.add('hidden');
    returnToEnergy = false;
  }

  function refreshModal(id) {
    if (id === 'modalEnergy') renderTopup();
    else if (id === 'modalShop') renderShop();
    else if (id === 'modalTasks') renderTasks();
    else if (id === 'modalTree') renderTree();
    else if (id === 'modalUpgrade') renderUpgrade();
  }

  function refreshOpenModal() {
    for (const mid of MODAL_IDS) {
      const el = $(mid);
      if (el && el.classList.contains('show')) {
        refreshModal(mid);
        break;
      }
    }
  }

  function renderTop() {
    const s = game.state;
    $('goldVal').textContent = s.gold;
    $('energyVal').textContent = s.energy;
    $('gemVal').textContent = s.gems;
    $('lvTag').textContent = `Lv.${s.level}`;
    const cap = maxEnergyFor(s.level);
    const cd = $('energyCd');
    if (s.energy >= cap) {
      cd.textContent = '能量已满';
    } else {
      const sec = Math.ceil(game.msToNextEnergy() / 1000);
      const mm = String(Math.floor(sec / 60)).padStart(2, '0');
      const ss = String(sec % 60).padStart(2, '0');
      cd.textContent = `${mm}:${ss} 后 +1`;
    }
    $('btnEnergy').classList.toggle('has-plus', s.energy < cap);
  }

  function renderVolume() {
    const s = game.state;
    $('volName').textContent = s.volume === 2 ? '第二卷' : '第一卷';
    $('volSub').textContent = s.volume === 2 ? '生命的诞生' : '星球诞生';
    $('volText').textContent = s.volume === 2 ? '切换至第一卷' : '切换至第二卷';
  }

  function renderPanel() {
    const tasks = game.tasksView();
    const done = tasks.filter((t) => t.done).length;
    const pending = tasks.find((t) => !t.done);
    $('taskTag').textContent = tasks.length
      ? `当前任务 ${done}/${tasks.length}`
      : '当前任务';
    $('taskDesc').textContent = pending
      ? `${pending.text}（+${pending.gold} 金币）`
      : '本卷任务已全部完成';
    const bar = $('taskBar').querySelector('i');
    if (bar) bar.style.width = tasks.length ? `${(done / tasks.length) * 100}%` : '0%';
  }

  function cellMarkup(cell) {
    if (!cell) return { cls: 'empty', html: '', label: '空格' };
    if (cell.kind === 'frozen') {
      return {
        cls: 'frozen',
        html: '<span class="ic">❄</span><span class="nm">冰冻</span>',
        label: '冰冻格',
      };
    }
    if (cell.mother) {
      const cls = cell.kind === 'dust' ? 'dust' : cell.kind;
      const icon = MOTHER_ICON[cell.kind] || '✦';
      const label = cell.kind === 'dust' ? '碎石子母体' : `${itemName(cell.kind, 1)}母体`;
      return {
        cls: `mother ${cls}`,
        html: `<span class="ic">${icon}</span><span class="nm">母体</span>`,
        label,
      };
    }
    const isDust = cell.kind === 'dust';
    const cls = isDust ? `g${cell.level}` : `k-${cell.kind}`;
    const icon = isDust ? DUST_ICON[cell.level] || '🪨' : KIND_ICON[cell.kind] || '•';
    const name = itemName(cell.kind, cell.level);
    const maxed = cell.level >= maxLevelOf(cell.kind);
    return {
      cls,
      html: `<span class="ic">${icon}</span><span class="nm">${name}</span><span class="lv">${maxed ? 'MAX' : `Lv.${cell.level}`}</span>`,
      label: `${name} Lv.${cell.level}`,
    };
  }

  function renderBoard() {
    const s = game.state;
    const selected = game.selected;
    const frag = document.createDocumentFragment();
    board.innerHTML = '';
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        const cell = s.cells[cellIndex(r, c)];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cell';
        btn.dataset.r = String(r);
        btn.dataset.c = String(c);
        const info = cellMarkup(cell);
        btn.classList.add(...info.cls.split(' '));
        if (selected && selected.r === r && selected.c === c) btn.classList.add('selected');
        if (lastPop && lastPop.r === r && lastPop.c === c) btn.classList.add('pop');
        if (info.html) btn.innerHTML = info.html;
        if (cell) btn.setAttribute('aria-label', info.label);
        else btn.setAttribute('aria-label', '空格');
        frag.appendChild(btn);
      }
    }
    board.appendChild(frag);
    lastPop = null;
  }

  function renderTopup() {
    const s = game.state;
    $('eNow').textContent = s.energy;
    $('eMax').textContent = maxEnergyFor(s.level);
    $('topupList').innerHTML = CONFIG.topup
      .map(
        (opt) =>
          `<button class="opt" type="button" data-cost="${opt.cost}">
            <span>补充 ${opt.gain} 能量<small>立即到账，不超过能量上限</small></span>
            <span class="price">💎 ${opt.cost}</span>
          </button>`,
      )
      .join('');
  }

  function renderShop() {
    const s = game.state;
    $('shopGem').textContent = s.gems;
    $('skuList').innerHTML = CONFIG.skus
      .map((sku) => {
        const sub = s.firstBuyUsed
          ? '宝石立即到账'
          : `首购双倍，可得 ${sku.gems * 2} 宝石`;
        return `<button class="opt" type="button" data-sku="${sku.id}">
          <span>宝石 ×${sku.gems}<small>${sub}</small></span>
          <span class="price">¥ ${sku.price}</span>
        </button>`;
      })
      .join('');
  }

  function renderUpgrade() {
    const s = game.state;
    const info = game.upgradeInfo();
    $('upLv').textContent = `Lv.${info.level}`;
    $('upCap').textContent = String(maxEnergyFor(info.level));
    $('upProd').textContent = String(productionFor(info.level));
    $('upCost').textContent = info.maxed ? '已满级' : `${info.cost} 金币`;

    let note = '';
    if (info.maxed) {
      note = '已达到最高等级 Lv.10。';
    } else if (info.reason === 'needMaxLevel') {
      const goldPart = s.gold >= info.cost ? '，金币已足够' : `，当前金币 ${s.gold}/${info.cost}`;
      note = `解锁世界树需先合成太阳系（当前最高等级 ${s.maxLevel}/6）${goldPart}。`;
    } else if (!info.canAfford) {
      note = `金币不足：当前 ${s.gold} / ${info.cost}。完成任务与合成掉落可获得金币。`;
    } else if (info.level === 1) {
      note = `升级后能量上限提升至 ${maxEnergyFor(2)}，并解锁世界树与第二卷「生命的诞生」。`;
    } else {
      note = `升级后能量上限提升至 ${maxEnergyFor(info.level + 1)}，单次产出 ${productionFor(info.level + 1)}（每 3 级 +1）。`;
    }
    $('upNote').textContent = note;
    const btn = $('btnUpgrade');
    btn.disabled = !info.canUpgrade;
    btn.textContent = info.maxed ? '已满级' : `升级（${info.cost} 金币）`;
  }

  function renderTasks() {
    const s = game.state;
    const tasks = game.tasksView();
    const done = tasks.filter((t) => t.done).length;
    $('taskVolTag').textContent = s.volume === 2 ? '第二卷' : '第一卷';
    $('taskSub').textContent = s.volume === 2 ? '生命的诞生' : '星球诞生';
    $('taskGold').textContent = s.gold;
    const list = $('taskList');
    list.innerHTML = tasks
      .map(
        (t) =>
          `<div class="task-item ${t.done ? 'done' : ''}">
            <span class="state">${t.done ? '✓' : '○'}</span>
            <span class="txt">${t.text}</span>
            <span class="rw">+${t.gold} 金币</span>
          </div>`,
      )
      .join('');
    if (tasks.length) {
      const tail = document.createElement('div');
      tail.className = 'task-item';
      tail.innerHTML = `<span class="state">${done === tasks.length ? '✓' : '…'}</span><span class="txt">完成进度 ${done}/${tasks.length}</span>`;
      list.appendChild(tail);
    }
  }

  function renderTree() {
    const s = game.state;
    const inV1 = s.volume === 1;
    const unlocked = s.wtUnlocked;
    const nodes = [
      {
        title: '第一卷 · 星球诞生',
        badge: inV1 ? '当前所在' : '已解锁',
        desc: '母体产出碎石子，合成太阳系并升级后解锁世界树。',
        stateClass: inV1 ? 'current' : '',
        locked: false,
        vol: 1,
        disabled: inV1,
        go: inV1 ? '当前所在' : '回到第一卷',
      },
      {
        title: '第二卷 · 生命的诞生',
        badge: inV1 ? (unlocked ? '可进入' : '未解锁') : '当前所在',
        desc: unlocked
          ? '细胞、神经、血管三母体；合成线虫与环节动物。'
          : '完成第一卷并升级后开启。',
        stateClass: !inV1 ? 'current' : unlocked ? '' : 'locked',
        locked: !unlocked,
        vol: 2,
        disabled: !unlocked || !inV1,
        go: !inV1 ? '当前所在' : unlocked ? '进入第二卷' : '尚未解锁',
      },
    ];
    $('treeList').innerHTML = nodes
      .map(
        (n) =>
          `<div class="tree-node ${n.stateClass}">
            <h4>${n.title}<em>${n.badge}</em></h4>
            <p>${n.desc}</p>
            <button class="node-go" type="button" data-vol="${n.vol}" ${n.disabled ? 'disabled' : ''}>${n.go}</button>
          </div>`,
      )
      .join('');
    const next = $('btnNextVol');
    if (inV1) {
      next.textContent = '前往第二卷 · 生命的诞生';
      next.disabled = !unlocked;
    } else {
      next.textContent = '回到第一卷 · 星球诞生';
      next.disabled = false;
    }
  }

  function renderAll() {
    renderTop();
    renderVolume();
    renderPanel();
    renderBoard();
    refreshOpenModal();
  }

  function stopTapLoop() {
    if (tapTimer) clearInterval(tapTimer);
    tapTimer = null;
    tapQueue = 0;
  }

  function doTap(r, c) {
    const res = game.tapMother(r, c);
    if (res.ok && res.target) lastPop = res.target;
    processEvents(res.events);
    renderAll();
    if (!res.ok && (res.reason === 'noEnergy' || res.reason === 'boardFull')) {
      stopTapLoop();
    }
  }

  function queueTap(r, c) {
    if (tapTimer) {
      if (tapQueue < 3) tapQueue += 1;
      return;
    }
    doTap(r, c);
    if (game.state.energy <= 0) return;
    tapTimer = setInterval(() => {
      if (tapQueue > 0) {
        tapQueue -= 1;
        doTap(r, c);
      } else {
        stopTapLoop();
      }
    }, 120);
  }

  function handleCellClick(r, c) {
    const res = game.clickCell(r, c);
    if (res.ok && res.target) lastPop = res.target;
    processEvents(res.events);
    renderAll();
  }

  function enterVol(v) {
    const res = game.enterVolume(v);
    if (!res.ok) {
      processEvents(res.events);
      return;
    }
    closeModals();
    showToast(v === 2 ? '进入第二卷 · 生命的诞生' : '回到第一卷 · 星球诞生', 1500);
    renderAll();
  }

  function fit() {
    const s = Math.min(window.innerWidth / 720, window.innerHeight / 1280);
    stage.style.transform = `translate(-50%, -50%) scale(${s})`;
  }

  function buildStars() {
    const frag = document.createDocumentFragment();
    for (let i = 0; i < 84; i += 1) {
      const star = document.createElement('i');
      star.className = 'star';
      const size = 1 + Math.random() * 2.6;
      star.style.width = `${size}px`;
      star.style.height = `${size}px`;
      star.style.left = `${Math.random() * 100}%`;
      star.style.top = `${Math.random() * 100}%`;
      star.style.animationDelay = `${Math.random() * 4}s`;
      star.style.opacity = `${0.25 + Math.random() * 0.6}`;
      frag.appendChild(star);
    }
    stars.appendChild(frag);
  }

  // ---------- events ----------
  board.addEventListener('click', (e) => {
    const btn = e.target.closest('.cell');
    if (!btn) return;
    const r = Number(btn.dataset.r);
    const c = Number(btn.dataset.c);
    if (btn.classList.contains('mother')) queueTap(r, c);
    else handleCellClick(r, c);
  });

  mask.addEventListener('click', (e) => {
    if (e.target === mask || e.target.closest('[data-close]')) closeModals();
  });

  $('topupList').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cost]');
    if (!btn) return;
    const cost = Number(btn.dataset.cost);
    const res = game.topUp(cost);
    processEvents(res.events);
    if (!res.ok && res.reason === 'noGems') {
      returnToEnergy = true;
      openModal('modalShop');
      return;
    }
    renderAll();
  });

  $('skuList').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-sku]');
    if (!btn) return;
    const res = game.buySku(btn.dataset.sku);
    processEvents(res.events);
    renderAll();
    if (res.ok && returnToEnergy) {
      returnToEnergy = false;
      openModal('modalEnergy');
    }
  });

  $('treeList').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-vol]');
    if (!btn || btn.disabled) return;
    enterVol(Number(btn.dataset.vol));
  });

  $('btnNextVol').addEventListener('click', () => {
    if (game.state.volume === 1) {
      if (!game.state.wtUnlocked) {
        showToast('世界树尚未开放：完成第一卷并升级后解锁');
        return;
      }
      enterVol(2);
    } else {
      enterVol(1);
    }
  });

  $('btnUpgrade').addEventListener('click', () => {
    const res = game.upgrade();
    if (!res.ok) {
      const msg =
        res.reason === 'needMaxLevel'
          ? '需先合成太阳系（最高 Lv.6）才能升级'
          : res.reason === 'noGold'
            ? '金币不足'
            : res.reason === 'maxed'
              ? '已达最高等级'
              : '暂时无法升级';
      showToast(msg);
      renderAll();
      return;
    }
    processEvents(res.events);
    renderAll();
  });

  $('btnGold').addEventListener('click', () => openModal('modalTasks'));
  $('btnEnergy').addEventListener('click', () => openModal('modalEnergy'));
  $('btnGem').addEventListener('click', () => {
    returnToEnergy = false;
    openModal('modalShop');
  });
  $('btnShop').addEventListener('click', () => {
    returnToEnergy = false;
    openModal('modalShop');
  });
  $('lvTag').addEventListener('click', () => openModal('modalUpgrade'));

  $('volText').addEventListener('click', () => {
    enterVol(game.state.volume === 1 ? 2 : 1);
  });

  document.querySelectorAll('#nav button').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nav = btn.dataset.nav;
      if (nav === 'merge') openModal('modalTasks');
      else if (nav === 'tree') {
        if (!game.state.wtUnlocked) {
          showToast('世界树尚未开放：完成第一卷并升级后解锁', 2200);
          return;
        }
        openModal('modalTree');
      } else if (nav === 'shop') {
        returnToEnergy = false;
        openModal('modalShop');
      }
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModals();
  });

  window.addEventListener('resize', fit);

  buildStars();
  fit();
  renderAll();

  setInterval(() => {
    const gained = game.tick();
    renderTop();
    if (gained > 0) refreshOpenModal();
  }, 500);
}
