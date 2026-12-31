import { CONFIG, maxEnergyFor } from './config.js';
import {
  COLS,
  ROWS,
  cellIndex,
  itemName,
  itemIcon,
  maxLevelOf,
  motherName,
  motherIcon,
  motherMaxLevelOf,
  recipesForKind,
} from './engine.js';
import { BIOMES, FLORA, FAUNA, isCompatible, getCatalogItem } from './world.js';

const MODAL_IDS = [
  'modalEnergy',
  'modalShop',
  'modalUpgrade',
  'modalTree',
  'modalInfo',
  'modalFog',
  'modalEdit',
  'modalWarehouse',
];

const reqSummary = (items = []) =>
  items.map((it) => `${itemIcon(it.kind, it.level)} ${it.name} ${it.have}/${it.count}`).join(' · ');

const $ = (id) => document.getElementById(id);

export function initUI(game) {
  const stage = $('stage');
  const stars = $('stars');
  const board = $('board');
  const mask = $('mask');
  const toastEl = $('toast');
  const earthGrid = $('earthGrid');

  const toastQueue = [];
  let toastBusy = false;
  let activeView = 'merge';
  let editing = null;
  let pendingFog = null;
  let lpState = null;
  let suppressEarthClick = false;
  let suppressBoardClick = false;
  let dragState = null;
  let lastPop = null;
  let lastEpochId = null;
  let motherHintShown = false;
  let lastReadyKey = '';
  let focused = null;
  let selectedTaskId = null;
  let hintState = null;

  // ---------- stage fit & stars ----------
  function fit() {
    const scale = Math.min(window.innerWidth / 720, window.innerHeight / 1280);
    stage.style.transform = `translate(-50%, -50%) scale(${scale})`;
  }

  function buildStars() {
    const frag = document.createDocumentFragment();
    for (let i = 0; i < 90; i += 1) {
      const dot = document.createElement('i');
      dot.className = 'star';
      dot.style.left = `${(i * 37.7) % 100}%`;
      dot.style.top = `${(i * 61.3) % 100}%`;
      dot.style.animationDelay = `${(i % 9) * 0.37}s`;
      dot.style.opacity = `${0.35 + ((i * 7) % 5) * 0.12}`;
      const size = 1 + (i % 3);
      dot.style.width = `${size}px`;
      dot.style.height = `${size}px`;
      frag.appendChild(dot);
    }
    stars.appendChild(frag);
  }

  // ---------- toast ----------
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

  function floatGold(rect, text) {
    const el = document.createElement('span');
    el.className = 'coin-float';
    el.textContent = text;
    el.style.left = `${rect.left + rect.width / 2}px`;
    el.style.top = `${rect.top + rect.height / 2}px`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 900);
  }

  function processEvents(events = []) {
    for (const ev of events) {
      if (!ev) continue;
      if (ev.type === 'toast') showToast(ev.text, ev.ms);
      else if (ev.type === 'task') showToast(`任务完成：${ev.text || ''}  +${ev.gold} 金币`, 2000);
      else if (ev.type === 'modal') openModal(ev.modal);
    }
  }

  // ---------- modals ----------
  function openModal(id) {
    for (const mid of MODAL_IDS) {
      const el = $(mid);
      if (el) el.classList.toggle('show', mid === id);
    }
    if (mask) {
      mask.classList.remove('hidden');
      mask.classList.toggle('sheet-mode', id === 'modalEdit');
      mask.classList.toggle('info-mode', id === 'modalInfo');
    }
    if (id) refreshModal(id);
  }

  function closeModals() {
    for (const mid of MODAL_IDS) {
      const el = $(mid);
      if (el) el.classList.remove('show');
    }
    if (mask) {
      mask.classList.add('hidden');
      mask.classList.remove('sheet-mode', 'info-mode');
    }
    editing = null;
    pendingFog = null;
  }

  function refreshModal(id) {
    if (id === 'modalEnergy') renderTopup();
    else if (id === 'modalShop') renderShop();
    else if (id === 'modalUpgrade') renderUpgrade();
    else if (id === 'modalTree') renderTree();
    else if (id === 'modalInfo') renderInfo();
    else if (id === 'modalFog') renderFogConfirm();
    else if (id === 'modalEdit') renderEdit();
    else if (id === 'modalWarehouse') renderWarehouseModal();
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

  // ---------- top / volume / panel ----------
  function renderMultiButton() {
    const btn = $('btnMulti');
    if (!btn) return;
    const m = game.currentMultiplier();
    const max = game.multiplierMax();
    btn.textContent = `x${m}`;
    btn.classList.toggle('on', m > 1);
    btn.title = `母体产出倍数 x${m}（产出 Lv.${m} 子件，每次消耗 ${m} 能量；点击切换，当前最高 x${max}）`;
    btn.setAttribute('aria-label', `母体产出倍数 x${m}，产出子件等级 Lv.${m}，点击切换`);
  }

  function renderTop() {
    renderMultiButton();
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
    if (s.volume === 2) $('volText').textContent = '切换至第一卷';
    else $('volText').textContent = s.wtUnlocked ? '切换至第二卷' : '解锁第二卷';
  }

  function taskCardHtml(node, idx) {
    const isSelected = node.id === selectedTaskId;
    const cls = [
      'task-card',
      node.ready ? 'ready' : 'waiting',
      node.combo ? 'combo' : '',
      isSelected ? 'selected' : '',
    ]
      .filter(Boolean)
      .join(' ');
    const req = node.items
      .map(
        (it) =>
          `<span class="tc-req ${it.enough ? 'ok' : ''}"><i>${itemIcon(it.kind, it.level)}</i><b>${it.name}</b><em>${it.have}/${it.count}</em></span>`,
      )
      .join('');
    let foot = node.ready ? '点击提交' : '集齐后可提交';
    if (isSelected && node.ready) foot = '已集齐 · 点击提交';
    else if (isSelected) foot = '当前选中 · 跟随提示';
    const comboTag = node.combo ? '<i class="tc-combo">组合</i>' : '';
    return `<button class="${cls}" type="button" data-task="${node.id}" title="${node.text}">
      <span class="tc-top">
        <span class="tc-no">#${idx + 1}${comboTag}</span>
        <span class="tc-rw">+${node.gold} 🪙</span>
      </span>
      <span class="tc-body">${req}</span>
      <span class="tc-foot">${foot}</span>
    </button>`;
  }

  function renderPanel() {
    const tl = game.timelineView();
    const list = $('taskList');

    if (lastEpochId !== tl.epochId) {
      lastEpochId = tl.epochId;
      lastReadyKey = '';
      list.scrollLeft = 0;
    }

    const readyCount = tl.nodes.filter((node) => node.canSubmit).length;
    const tag = $('taskTag');
    tag.textContent = `第 ${tl.round} 轮任务 · ${tl.shortName} ${tl.done}/${tl.total}`;
    if (readyCount) {
      const badge = document.createElement('em');
      badge.className = 'tag-ready';
      badge.textContent = `可提交 ${readyCount}`;
      tag.appendChild(badge);
    }

    const keepScroll = list.scrollLeft;
    const entries = tl.nodes.map((node, idx) => ({ node, idx }));
    entries.sort((a, b) => Number(b.node.canSubmit) - Number(a.node.canSubmit) || a.idx - b.idx);

    list.innerHTML = entries.map((e) => taskCardHtml(e.node, e.idx)).join('');

    const readyKey = entries
      .filter((e) => e.node.canSubmit)
      .map((e) => e.node.id)
      .join(',');
    if (readyKey && readyKey !== lastReadyKey) {
      lastReadyKey = readyKey;
      const first = list.querySelector('.task-card.ready');
      if (first) list.scrollLeft = Math.max(0, first.offsetLeft - 6);
    } else {
      list.scrollLeft = keepScroll;
    }

    const navBtn = document.querySelector('#nav button[data-nav="timeline"]');
    if (navBtn) {
      let dot = navBtn.querySelector('.nav-dot');
      if (readyCount) {
        if (!dot) {
          dot = document.createElement('i');
          dot.className = 'nav-dot';
          navBtn.appendChild(dot);
        }
        dot.textContent = String(readyCount);
      } else if (dot) {
        dot.remove();
      }
    }

    const bar = $('taskBar').querySelector('i');
    if (bar) bar.style.width = tl.total ? `${(tl.done / tl.total) * 100}%` : '0%';
  }

  // ---------- merge board ----------
  function cellMarkup(cell) {
    if (!cell) return { cls: 'empty', html: '', label: '空格' };
    if (cell.kind === 'frozen') {
      return {
        cls: 'frozen',
        html: '<span class="ic">❄</span>',
        label: '冰冻格',
      };
    }
    if (cell.mother) {
      const icon = motherIcon(cell.kind, cell.level);
      const name = motherName(cell.kind, cell.level);
      return {
        cls: `mother m-lv${cell.level} ${cell.kind}`,
        html: `<span class="ic">${icon}</span>`,
        label: `${name} Lv.${cell.level}`,
      };
    }
    const cls = cell.kind === 'dust' ? `g${cell.level}` : `k-${cell.kind}`;
    const icon = itemIcon(cell.kind, cell.level);
    const name = itemName(cell.kind, cell.level);
    return {
      cls,
      html: `<span class="ic">${icon}</span>`,
      label: `${name} Lv.${cell.level}`,
    };
  }

  function partInfoFor(cell) {
    if (cell.kind === 'frozen') {
      return {
        icon: '❄',
        name: '冰冻格',
        lv: '',
        tag: '障碍',
        desc: '用碎石子 Lv.1 与冰冻格合并即可解冻',
      };
    }
    if (cell.mother) {
      const max = motherMaxLevelOf(cell.kind);
      const mult = game.currentMultiplier();
      const outLv = Math.max(1, Math.min(maxLevelOf(cell.kind), mult));
      const segs = [`再点产出「${itemName(cell.kind, outLv)} Lv.${outLv}」（消耗 ${mult} 能量）`];
      if (outLv < mult) segs.push(`该链最高 Lv.${maxLevelOf(cell.kind)}`);
      if (cell.level < max) segs.push(`同级同类母体可合并升级为「${motherName(cell.kind, cell.level + 1)}」`);
      else segs.push('已达母体最高级');
      return {
        icon: motherIcon(cell.kind, cell.level),
        name: motherName(cell.kind, cell.level),
        lv: `Lv.${cell.level}/${max}`,
        tag: '母体',
        desc: segs.join(' · '),
      };
    }
    const max = maxLevelOf(cell.kind);
    const segs = [`${itemName(cell.kind, 1)}链 ${cell.level}/${max} 级`];
    if (cell.level < max) segs.push(`可合成「${itemName(cell.kind, cell.level + 1)}」`);
    else segs.push('已达最高级');
    for (const r of recipesForKind(cell.kind)) {
      if (cell.level <= maxLevelOf(r.out)) {
        segs.push(`与同级${itemName(r.partner, cell.level)}合成「${itemName(r.out, cell.level)}」`);
      }
    }
    return {
      icon: itemIcon(cell.kind, cell.level),
      name: itemName(cell.kind, cell.level),
      lv: `Lv.${cell.level}/${max}`,
      tag: cell.level >= max ? '满级' : '部件',
      desc: segs.join(' · '),
    };
  }

  function renderPartInfo() {
    const ico = $('piIcon');
    const name = $('piName');
    const lv = $('piLv');
    const tag = $('piTag');
    const desc = $('piDesc');
    if (!ico || !name || !desc) return;
    const pos = focused || game.selected;
    const cell = pos ? game.state.cells[cellIndex(pos.r, pos.c)] : null;
    if (!cell) {
      ico.textContent = '✦';
      name.textContent = '部件信息';
      if (lv) lv.hidden = true;
      if (tag) tag.hidden = true;
      desc.textContent = '点击棋盘上的部件，查看名称、等级、合成路线与配方';
      return;
    }
    const data = partInfoFor(cell);
    ico.textContent = data.icon;
    name.textContent = data.name;
    if (lv) {
      lv.textContent = data.lv;
      lv.hidden = !data.lv;
    }
    if (tag) {
      tag.textContent = data.tag;
      tag.hidden = !data.tag;
    }
    desc.textContent = data.desc;
  }

  // ---------- 任务选中与提示闪烁 ----------
  function stopHintBlink() {
    if (hintState && hintState.timer) clearTimeout(hintState.timer);
    hintState = null;
    applyHintClasses();
  }

  function applyHintClasses() {
    document.querySelectorAll('#board .cell.hint').forEach((el) => el.classList.remove('hint'));
    // 倍数提示只做静态描边，不参与闪烁；闪烁仅作用于棋盘格子
    const mb = $('btnMulti');
    const suggest = Boolean(hintState && hintState.action && hintState.action.action === 'multiplier');
    if (mb) mb.classList.toggle('suggest', suggest);
    if (!hintState || hintState.phase !== 'on') return;
    for (const pos of hintState.cells || []) {
      const btn = board.querySelector(`.cell[data-r="${pos.r}"][data-c="${pos.c}"]`);
      if (btn) btn.classList.add('hint');
    }
  }

  function hintActionText(action) {
    if (!action) return '';
    if (action.action === 'produce') {
      const m = action.cells[0];
      return `提示：点击${motherName(m.kind, m.level)}产出「${itemName(action.kind, action.level)} Lv.${action.level}」`;
    }
    if (action.action === 'merge') {
      if (action.via === 'recipe') {
        const [a, b] = action.parts;
        return `提示：合并「${itemName(a.kind, a.level)}」与「${itemName(b.kind, b.level)}」→「${itemName(action.out.kind, action.out.level)}」`;
      }
      const p = action.parts[0];
      return `提示：合并两个「${itemName(p.kind, p.level)}」→「${itemName(action.out.kind, action.out.level)}」`;
    }
    if (action.action === 'multiplier') {
      return `提示：先将母体倍数切到 x${action.targetMultiplier}，再点击母体产出「${itemName(action.kind, action.level)} Lv.${action.level}」`;
    }
    return '';
  }

  function boardSignature() {
    const parts = game.state.cells.map((cell, i) =>
      cell ? `${i}:${cell.kind}${cell.level}${cell.mother ? 'm' : ''}` : '',
    );
    return `${game.currentMultiplier()}|${parts.filter(Boolean).join(',')}`;
  }

  function scheduleHintOff(st) {
    st.timer = setTimeout(() => {
      if (hintState !== st) return;
      st.phase = 'off';
      applyHintClasses();
      st.remaining -= 1;
      if (st.remaining > 0) {
        st.timer = setTimeout(() => {
          if (hintState !== st) return;
          st.phase = 'on';
          applyHintClasses();
          scheduleHintOff(st);
        }, 550);
      } else {
        st.timer = null;
      }
    }, 450);
  }

  function startHintBlink(action, sig, boardSig) {
    stopHintBlink();
    const st = {
      action,
      sig,
      boardSig,
      cells: action.cells || [],
      remaining: 5,
      phase: 'on',
      timer: null,
    };
    hintState = st;
    applyHintClasses();
    const text = hintActionText(action);
    if (text) showToast(text, 2000);
    scheduleHintOff(st);
  }

  function refreshHint(forceRestart = false) {
    if (!selectedTaskId) {
      stopHintBlink();
      return;
    }
    const res = game.taskHint(selectedTaskId);
    if (!res || !res.ok) {
      selectedTaskId = null;
      stopHintBlink();
      return;
    }
    if (res.satisfied) {
      const wasRunning = Boolean(hintState && hintState.remaining > 0);
      stopHintBlink();
      if (wasRunning || forceRestart) {
        showToast('当前选中任务已集齐，点击任务卡提交', 1800);
      }
      return;
    }
    const action = res.action || {};
    if (action.action === 'none') {
      stopHintBlink();
      if (forceRestart) {
        showToast('当前棋盘无法产出该任务所需部件，请检查母体或切换卷', 2200);
      }
      return;
    }
    const boardSig = boardSignature();
    const sig = [
      action.action,
      action.via || '',
      `${action.kind || ''}:${action.level || ''}`,
      action.out ? `${action.out.kind}:${action.out.level}` : '',
      (action.cells || []).map((p) => `${p.r},${p.c}`).join(';'),
      action.targetMultiplier || '',
    ].join('|');
    if (!forceRestart && hintState && hintState.sig === sig && hintState.boardSig === boardSig) {
      return;
    }
    startHintBlink(action, sig, boardSig);
  }

  function clearTaskSelection() {
    selectedTaskId = null;
    stopHintBlink();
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
        btn.setAttribute('aria-label', info.label);
        frag.appendChild(btn);
      }
    }
    board.appendChild(frag);
    lastPop = null;
  }

  // ---------- earth view ----------
  function renderEarth() {
    const view = game.worldView();
    const prog = view.progress;
    $('fogTitle').textContent = `${view.shortName} · 地球生态`;
    $('fogSub').textContent = `已点亮 ${prog.visible}/${prog.total} 格 · 已驱散 ${prog.cleared} 格`;
    $('fogCostTag').textContent = `下一格 ${prog.fogCost} 金币`;
    earthGrid.innerHTML = view.tiles
      .map((t) => {
        if (t.fog) {
          return `<button class="tile fog" type="button" data-r="${t.r}" data-c="${t.c}" aria-label="时间迷雾">
            <span class="tile-fog-ico">☁️</span>
            <span class="tile-fog-txt">时间迷雾</span>
            <span class="tile-fog-cost">${prog.fogCost}🪙</span>
          </button>`;
        }
        const badges = [];
        if (t.floraIcon) badges.push(`<span class="tile-sp" title="${t.floraName}">${t.floraIcon}</span>`);
        if (t.faunaIcon) badges.push(`<span class="tile-sp" title="${t.faunaName}">${t.faunaIcon}</span>`);
        return `<button class="tile biome-${t.biome}" type="button" data-r="${t.r}" data-c="${t.c}" aria-label="${t.biomeName}">
          <span class="tile-biome-ico">${t.biomeIcon}</span>
          <span class="tile-name">${t.biomeName}</span>
          ${badges.length ? `<span class="tile-badges">${badges.join('')}</span>` : ''}
          <span class="tile-edit">长按编辑</span>
        </button>`;
      })
      .join('');
    const rewards = { 0.25: 2, 0.5: 3, 1: 5 };
    const ms = [0.25, 0.5, 1]
      .map((th) => {
        const got = prog.milestones.includes(th);
        return `<span class="ms ${got ? 'got' : ''}">${Math.round(th * 100)}% · 宝石+${rewards[th]}${got ? ' ✓' : ''}</span>`;
      })
      .join('');
    $('fogMilestones').innerHTML = `<b>里程碑</b>${ms}`;
  }

  function cancelLongPress() {
    if (lpState && lpState.timer) clearTimeout(lpState.timer);
    lpState = null;
  }

  function handleLongPress(r, c) {
    const tile = game.tileAt(r, c);
    if (!tile) return;
    if (tile.fog) {
      showToast('先驱散这格时间迷雾才能编辑', 2000);
      return;
    }
    editing = { r, c };
    openModal('modalEdit');
  }

  function openFogConfirm(r, c) {
    const tile = game.tileAt(r, c);
    if (!tile || !tile.fog) return;
    pendingFog = { r, c };
    openModal('modalFog');
  }

  function renderFogConfirm() {
    if (!pendingFog) return;
    const cost = game.epochProgress().fogCost;
    $('fogConfirmText').textContent = `花费 ${cost} 金币，驱散这格时间迷雾？（当前金币 ${game.state.gold}）`;
    $('btnFogPay').textContent = `驱散（${cost} 金币）`;
  }

  // ---------- edit sheet ----------
  function biomeChips(tile) {
    const s = game.state;
    return BIOMES.map((b) => {
      const unlocked = s.catalog.biomes.includes(b.id);
      const selected = tile.biome === b.id;
      const cls = ['chip', selected ? 'selected' : '', unlocked ? '' : 'locked'].filter(Boolean).join(' ');
      const tag = selected ? '<em>当前</em>' : unlocked ? '' : `<em>🔒 ${b.cost}🪙</em>`;
      return `<button class="${cls}" type="button" data-kind="biome" data-id="${b.id}">
        <span class="chip-ico">${b.icon}</span><span class="chip-name">${b.name}</span>${tag}
      </button>`;
    }).join('');
  }

  function speciesChips(type, list, tile) {
    const s = game.state;
    const unlockedList = type === 'flora' ? s.catalog.flora : s.catalog.fauna;
    const currentId = tile[type];
    const noneSelected = !currentId;
    const none = `<button class="chip ${noneSelected ? 'selected' : ''}" type="button" data-kind="${type}" data-id="none">
      <span class="chip-ico">🚫</span><span class="chip-name">无</span>${noneSelected ? '<em>当前</em>' : ''}
    </button>`;
    const chips = list
      .map((item) => {
        const unlocked = unlockedList.includes(item.id);
        const compatible = isCompatible(type, item.id, tile.biome);
        const selected = currentId === item.id;
        const cls = [
          'chip',
          selected ? 'selected' : '',
          !compatible ? 'incompat' : '',
          unlocked && compatible ? '' : 'locked',
        ]
          .filter(Boolean)
          .join(' ');
        let tag = '';
        if (selected) tag = '<em>当前</em>';
        else if (!compatible) tag = '<em>不兼容</em>';
        else if (!unlocked) tag = `<em>🔒 ${item.cost}🪙</em>`;
        return `<button class="${cls}" type="button" data-kind="${type}" data-id="${item.id}">
          <span class="chip-ico">${item.icon}</span><span class="chip-name">${item.name}</span>${tag}
        </button>`;
      })
      .join('');
    return none + chips;
  }

  function renderEdit() {
    const body = $('editBody');
    if (!editing) {
      body.innerHTML = '';
      return;
    }
    const { r, c } = editing;
    const tile = game.tileAt(r, c);
    if (!tile || tile.fog) {
      body.innerHTML = '<h3>这块地还不能编辑</h3>';
      return;
    }
    const biome = getCatalogItem('biome', tile.biome);
    body.innerHTML = `
      <div class="sheet-head">
        <div>
          <h3>编辑地块</h3>
          <p>${biome.icon} ${biome.name} · 第 ${r + 1} 行 第 ${c + 1} 列</p>
        </div>
        <span class="sheet-badge">地貌 / 物种</span>
      </div>
      <div class="edit-sec">
        <h4>地貌 <small>切换后不兼容的物种会自动收回</small></h4>
        <div class="chips">${biomeChips(tile)}</div>
      </div>
      <div class="edit-sec">
        <h4>植物 <small>与当前地貌不兼容时不可选</small></h4>
        <div class="chips">${speciesChips('flora', FLORA, tile)}</div>
      </div>
      <div class="edit-sec">
        <h4>动物 <small>未解锁可花金币解锁</small></h4>
        <div class="chips">${speciesChips('fauna', FAUNA, tile)}</div>
      </div>
    `;
  }

  // ---------- sky view ----------
  function renderSky() {
    const sky = game.skyView();
    $('skyProgress').textContent = `已点亮 ${sky.ownedCount}/${sky.total} · 已摆放 ${sky.placedCount}`;
    const placed = sky.items.filter((item) => item.placed);
    $('skyScene').innerHTML = placed.length
      ? placed
          .map(
            (item) =>
              `<span class="sky-item" title="${item.name}" style="left:${item.x}%;top:${item.y}%;font-size:${item.size}px;width:${item.size + 20}px;height:${item.size + 20}px;">${item.icon}</span>`,
          )
          .join('')
      : '<span class="sky-empty">星空还空着，去点亮一件装饰吧</span>';
    $('skyList').innerHTML = sky.items
      .map((item) => {
        const cls = ['sky-card', item.owned ? 'owned' : '', item.placed ? 'placed' : '']
          .filter(Boolean)
          .join(' ');
        const action = item.owned
          ? `<em class="${item.placed ? 'on' : ''}">${item.placed ? '已摆放' : '未摆放'}</em>`
          : `<em class="price">🔒 ${item.cost} 金币</em>`;
        return `<button class="${cls}" type="button" data-sky="${item.id}">
          <span class="sky-card-ico">${item.icon}</span>
          <span class="sky-card-txt"><b>${item.name}</b><small>${item.desc}</small></span>
          ${action}
        </button>`;
      })
      .join('');
  }

  // ---------- timeline view ----------
  function renderTimeline() {
    const tl = game.timelineView();
    $('timelineList').innerHTML = tl.nodes
      .map((node, idx) => {
        const isCurrent = tl.current && tl.current.id === node.id;
        const stateCls = node.done ? 'done' : isCurrent ? 'current' : '';
        const mark = node.done ? '✓' : isCurrent ? '▶' : String(idx + 1);
        const go = node.done ? '已完成' : node.ready ? '提交' : '未集齐';
        const selCls = node.id === selectedTaskId ? 'selected' : '';
        return `<button class="task-item ${stateCls} ${node.done ? 'done' : node.ready ? 'ready' : ''} ${selCls}" type="button" data-task="${node.id}">
          <span class="state">${mark}</span>
          <span class="txt"><b>${node.text}</b><small>需求：${reqSummary(node.items)}</small></span>
          <span class="rw">+${node.gold} 金币</span>
          <span class="go">${go}</span>
        </button>`;
      })
      .join('');
  }

  // ---------- info modal ----------
  function renderInfo() {
    const info = game.worldInfo();
    const fig = (img) => `<figure class="info-fig">
      <img src="${img.src}" alt="${img.title}" loading="lazy" />
      <figcaption><b>${img.title}</b><span>${img.caption}</span></figcaption>
    </figure>`;
    const sources = info.sources
      .map(
        (s) => `<li>
          <b>${s.name}</b>
          <p>${s.quote}</p>
          ${s.url ? `<a href="${s.url}" target="_blank" rel="noopener">查看来源</a>` : ''}
        </li>`,
      )
      .join('');
    $('infoBody').innerHTML = `
      <div class="info-head">
        <span class="info-kicker">时间线情报 · ${info.epochName}</span>
        <h3>${info.title}</h3>
        <p class="info-time">🕰️ ${info.timeStatus}</p>
      </div>
      <p class="info-lead">${info.lead}</p>
      <div class="info-stats">
        <div><span>时间线节点</span><b>${info.progress.done}/${info.progress.total}</b></div>
        <div><span>地表点亮</span><b>${info.progress.visible}/${info.progress.tiles}</b></div>
        <div><span>驱散迷雾</span><b>${info.progress.cleared} 格</b></div>
        <div><span>星空装饰</span><b>${info.sky.owned}/${info.sky.total}</b></div>
      </div>
      <section class="info-card">
        <h4>此刻的世界</h4>
        <p>${info.worldStatus}</p>
        <p class="info-next">${info.nextText}</p>
        <ul class="info-facts">${info.facts.map((f) => `<li>${f}</li>`).join('')}</ul>
      </section>
      <section class="info-section">
        <h4>漫画科普 · ${info.shortName}</h4>
        <div class="info-figs">${info.images.map(fig).join('')}</div>
      </section>
      <section class="info-card">
        <h4>官方资料摘录</h4>
        <ul class="info-sources">${sources}</ul>
      </section>
      <section class="info-section">
        <h4>另一纪元 · ${info.other.name}</h4>
        <div class="info-figs">${info.other.images.map(fig).join('')}</div>
      </section>
    `;
  }

  // ---------- energy / shop / upgrade / tree ----------
  function renderTopup() {
    const s = game.state;
    $('eNow').textContent = s.energy;
    $('eMax').textContent = maxEnergyFor(s.level);
    $('topupList').innerHTML = CONFIG.topup
      .map(
        (opt) => `<button class="opt" type="button" data-cost="${opt.cost}">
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
        const sub = s.firstBuyUsed ? '宝石立即到账' : `首购双倍，可得 ${sku.gems * 2} 宝石`;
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
    $('upProd').textContent = '1 个';
    $('upCost').textContent = info.maxed ? '已满级' : `${info.cost} 金币`;

    let note = '';
    if (info.maxed) {
      note = '已达到最高等级 Lv.10。';
    } else if (info.reason === 'needMaxLevel') {
      const goldPart = s.gold >= info.cost ? '，金币已足够' : `，当前金币 ${s.gold}/${info.cost}`;
      note = `解锁世界树需先合成太阳系（当前最高等级 ${s.maxLevel}/6）${goldPart}。`;
    } else if (!info.canAfford) {
      note = `金币不足：当前 ${s.gold} / ${info.cost}。完成时间线节点与合成掉落可获得金币。`;
    } else if (info.level === 1) {
      note = `升级后解锁世界树与第二卷「生命的诞生」；能量上限保持 ${maxEnergyFor(2)}。`;
    } else {
      note = `升级后世界树等级 +1；母体每次产出 1 个子件，等级由倍数按钮决定（不超过该链最高级）；能量上限保持 ${maxEnergyFor(info.level + 1)}。`;
    }
    $('upNote').textContent = note;
    const btn = $('btnUpgrade');
    btn.disabled = !info.canUpgrade;
    btn.textContent = info.maxed ? '已满级' : `升级（${info.cost} 金币）`;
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
        disabled: inV1,
        go: inV1 ? '当前所在' : '回到第一卷',
        vol: 1,
      },
      {
        title: '第二卷 · 生命的诞生',
        badge: inV1 ? (unlocked ? '可进入' : '未解锁') : '当前所在',
        desc: unlocked
          ? '细胞、神经、血管三母体；合成线虫与环节动物。'
          : '完成第一卷并升级后开启。',
        stateClass: !inV1 ? 'current' : unlocked ? '' : 'locked',
        disabled: inV1 && !unlocked,
        go: !inV1 ? '当前所在' : unlocked ? '进入第二卷' : '未解锁',
        vol: 2,
      },
    ];
    $('treeList').innerHTML = nodes
      .map(
        (n) => `<div class="tree-node ${n.stateClass}">
          <h4>${n.title}<em>${n.badge}</em></h4>
          <p>${n.desc}</p>
          <button class="node-go" type="button" data-vol="${n.vol}" ${n.disabled ? 'disabled' : ''}>${n.go}</button>
        </div>`,
      )
      .join('');
  }

  // ---------- views & render ----------
  function setView(view) {
    activeView = view;
    for (const name of ['merge', 'earth', 'sky', 'timeline', 'codex']) {
      const sec = $(`view${name.charAt(0).toUpperCase()}${name.slice(1)}`);
      if (sec) sec.classList.toggle('active', name === view);
      const btn = document.querySelector(`#nav button[data-nav="${name}"]`);
      if (btn) btn.classList.toggle('active', name === view);
    }
    renderAll();
  }

  function renderWarehouse() {
    const view = game.warehouseView();
    const host = $('whList');
    const count = $('whCount');
    if (!host) return;
    count.textContent = `${view.used}/${view.capacity}`;
    if (!view.items.length) {
      host.innerHTML = '<span class="wh-empty">空 · 点击打开小仓库</span>';
      return;
    }
    host.innerHTML = view.items
      .map(
        (it) => `<button class="wh-chip${it.mother ? ' mother' : ''}" type="button" data-wh="${it.index}" title="取回：${it.name} Lv.${it.level}">
          <i>${it.icon}</i><b>${it.name}</b><span>×${it.count}</span>
        </button>`,
      )
      .join('');
  }

  function renderGauges() {
    const rv = game.rageView();
    const rageBar = $('rageBar');
    const rageFill = $('rageFill');
    const rageText = $('rageText');
    if (rageBar && rageFill && rageText) {
      rageBar.dataset.tier = String(rv.tier + 1);
      rageBar.classList.toggle('full', rv.full);
      rageBar.setAttribute('aria-valuenow', String(rv.rage));
      rageBar.setAttribute('aria-valuetext', `怒气 ${rv.rage}/${rv.max}`);
      rageFill.style.width = `${Math.max(0, Math.min(100, rv.percent * 100)).toFixed(1)}%`;
      const range = `${rv.minLevel}~${rv.maxLevel}级`;
      rageText.textContent = rv.full
        ? `怒气 ${rv.rage}/${rv.max} · 下次${rv.name} ${range}`
        : `怒气 ${rv.rage}/${rv.max} · 第${rv.pos}/${rv.cycle}次 · 暴击${range}`;
      const probs = rv.levels.map((lv, i) => `Lv.${lv} ${rv.weights[i]}%`).join(' / ');
      rageBar.title = `暴击怒气 ${rv.rage}/${rv.max} · 第${rv.pos}/${rv.cycle}次（${rv.name}）· ${probs}；满100后下一次产出必定暴击，超出母体链最高等级时按最高等级产出；每产出一个子部件按等级增加怒气`;
    }

    const mv = game.meteorView();
    const meteorBar = $('meteorBar');
    const meteorFill = $('meteorFill');
    const meteorText = $('meteorText');
    if (meteorBar && meteorFill && meteorText) {
      meteorBar.setAttribute('aria-valuenow', String(mv.progress));
      meteorBar.setAttribute('aria-valuetext', `外太空资源 ${mv.progress}/${mv.max}`);
      meteorFill.style.width = `${Math.max(0, Math.min(100, mv.percent * 100)).toFixed(1)}%`;
      if (mv.full) {
        meteorText.textContent = `☄️ 外太空资源 ${mv.progress}/${mv.max} · 今日流星已满`;
      } else if (mv.next) {
        meteorText.textContent = `☄️ 外太空资源 ${mv.progress}/${mv.max} · 下一流星 ${mv.next.at}`;
      } else {
        meteorText.textContent = `☄️ 外太空资源 ${mv.progress}/${mv.max}`;
      }
      const ticks = meteorBar.querySelectorAll('.gauge-tick');
      ticks.forEach((tick, i) => {
        const ms = mv.milestones[i];
        if (!ms) return;
        tick.classList.toggle('reached', ms.reached);
        tick.classList.toggle('claimed', ms.claimed);
      });
      meteorBar.title = `外太空资源 ${mv.progress}/${mv.max}（当日消耗能量累积，0点重置）· 500/750/1000 各降临一次流星，携带约 50~70 / 70~90 / 100~120 能量的子部件（至少 Lv.3，优先当前订单任务所需）`;
    }
  }

  function renderWarehouseModal() {
    const grid = $('whGrid');
    if (!grid) return;
    const view = game.warehouseView();
    const total = CONFIG.warehouse.max;
    const pieces = [];
    for (const it of view.items) {
      for (let k = 0; k < it.count; k += 1) pieces.push(it);
    }
    const slots = [];
    for (let i = 0; i < total; i += 1) {
      const piece = pieces[i];
      if (piece) {
        slots.push(`<button class="wh-slot filled${piece.mother ? ' mother' : ''}" type="button" data-wh-take="${piece.index}" title="取回：${piece.name} Lv.${piece.level}">
          <span class="ws-ico">${piece.icon}</span><span class="ws-name">${piece.name}</span>
        </button>`);
      } else if (i < view.capacity) {
        slots.push('<div class="wh-slot empty"><span>空位</span></div>');
      } else if (i === view.capacity && view.canExpand) {
        slots.push(`<button class="wh-slot next" type="button" data-wh-expand="1" title="扩建这个格子：花费 ${view.expandCost} 宝石">
          <span class="ws-cost">💎 ${view.expandCost}</span><span class="ws-name">扩建此格</span>
        </button>`);
      } else {
        slots.push('<div class="wh-slot locked" aria-disabled="true"><span>🔒</span></div>');
      }
    }
    grid.innerHTML = slots.join('');
    const badge = $('whModalCount');
    if (badge) badge.textContent = `${view.used}/${view.capacity}`;
    const sub = $('whModalSub');
    if (sub) {
      sub.textContent = `当前宝石 💎 ${view.gems} · 点击物品取回棋盘，点击 💎 格子扩建此格`;
    }
  }

  function renderCodex() {
    const view = game.codexView();
    const prog = $('codexProgress');
    if (prog) prog.textContent = `已解锁 ${view.got}/${view.total}`;
    const list = $('codexList');
    if (!list) return;
    const secs = view.chains
      .map((ch) => {
        const cards = [...ch.mothers, ...ch.levels]
          .map(
            (it) => `<div class="codex-card${it.unlocked ? ' on' : ' off'}${it.mother ? ' mother' : ''}">
              <span class="cc-ico">${it.unlocked ? it.icon : '❔'}</span>
              <b class="cc-name">${it.unlocked ? it.name : '？？？'}</b>
              <span class="cc-lv">${it.mother ? '母体 ' : ''}Lv.${it.level}${it.unlocked ? '' : ' · 未解锁'}</span>
            </div>`,
          )
          .join('');
        return `<section class="codex-sec">
          <div class="codex-sec-head">
            <b>${ch.title}</b>
            <span>${ch.volume === 2 ? '第二卷' : '第一卷'} · ${ch.got}/${ch.total}</span>
          </div>
          <div class="codex-grid">${cards}</div>
        </section>`;
      })
      .join('');
    const rs = view.recipes
      .map(
        (r) =>
          `<div class="codex-recipe-row">
            <i>${itemIcon(r.a, r.level)}</i><b>${r.aName}</b><em>+</em><i>${itemIcon(r.b, r.level)}</i><b>${r.bName}</b><em>→</em><span>${r.outName}（同级 · +${r.gain} 金币）</span>
          </div>`,
      )
      .join('');
    list.innerHTML = `${secs}<section class="codex-sec codex-recipe-sec">
      <div class="codex-sec-head"><b>同级合成配方</b><span>双方等级需一致，产出同级</span></div>
      ${rs}
    </section>`;
  }

  function renderAll() {
    renderTop();
    renderVolume();
    renderPanel();
    renderBoard();
    applyHintClasses();
    renderPartInfo();
    renderWarehouse();
    renderGauges();
    renderEarth();
    renderSky();
    renderTimeline();
    renderCodex();
    refreshOpenModal();
  }

  // ---------- events ----------
  // 母体两段式点击：首次点击选中，之后每次点击产出；选中保持，点其它部件切换/丢失选中
  board.addEventListener('contextmenu', (e) => e.preventDefault());

  board.addEventListener('click', (e) => {
    if (suppressBoardClick) {
      suppressBoardClick = false;
      return;
    }
    const btn = e.target.closest('.cell');
    if (!btn) return;
    const r = Number(btn.dataset.r);
    const c = Number(btn.dataset.c);
    const before = game.state.cells[cellIndex(r, c)];
    const wasMother = Boolean(before && before.mother);
    const res = game.clickCell(r, c);
    if (res && res.target) {
      lastPop = { r: res.target.r, c: res.target.c };
      const stillMotherSelected =
        wasMother && res.ok && game.selected && game.selected.r === r && game.selected.c === c;
      focused = stillMotherSelected ? { r, c } : { r: res.target.r, c: res.target.c };
    } else if (game.state.cells[cellIndex(r, c)]) {
      focused = { r, c };
    }
    processEvents(res.events || []);
    if (wasMother && res && res.ok && res.kind === 'selectMother' && before && !motherHintShown) {
      motherHintShown = true;
      const outLv = Math.max(1, Math.min(maxLevelOf(before.kind), game.currentMultiplier()));
      showToast(
        `母体已选中：后续每次点击产出「${itemName(before.kind, outLv)} Lv.${outLv}」；点其它部件会取消选中`,
        2600,
      );
    }
    renderAll();
    refreshHint(false);
  });

  // 棋盘部件按住拖动到小仓库：棋盘满时也可把部件移入仓库腾出空格
  function warehouseDropHit(x, y) {
    const wh = $('warehouse');
    if (!wh) return false;
    const rect = wh.getBoundingClientRect();
    return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
  }

  function clearDragVisual(ds) {
    if (ds.ghost) {
      ds.ghost.remove();
      ds.ghost = null;
    }
    if (ds.btn) ds.btn.classList.remove('dragging');
    const wh = $('warehouse');
    if (wh) wh.classList.remove('drop-target');
  }

  function moveGhost(ds, x, y) {
    if (!ds.ghost) return;
    ds.ghost.style.left = `${x}px`;
    ds.ghost.style.top = `${y}px`;
  }

  function startDragVisual(ds) {
    ds.moved = true;
    if (ds.btn) ds.btn.classList.add('dragging');
    const cell = game.state.cells[cellIndex(ds.r, ds.c)];
    const info = cellMarkup(cell);
    const ghost = document.createElement('div');
    ghost.className = 'drag-ghost';
    ghost.innerHTML = info.html;
    document.body.appendChild(ghost);
    ds.ghost = ghost;
    moveGhost(ds, ds.x, ds.y);
  }

  function endDrag(e, cancelled) {
    if (!dragState) return;
    const ds = dragState;
    dragState = null;
    clearDragVisual(ds);
    if (!ds.moved) return;
    suppressBoardClick = true;
    setTimeout(() => {
      suppressBoardClick = false;
    }, 350);
    if (cancelled) return;
    if (!warehouseDropHit(e.clientX, e.clientY)) return;
    const res = game.moveToWarehouse(ds.r, ds.c);
    if (res && res.ok) {
      focused = null;
      lastPop = null;
    }
    processEvents((res && res.events) || []);
    renderAll();
    refreshHint(false);
  }

  board.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    const btn = e.target.closest('.cell');
    if (!btn) return;
    const r = Number(btn.dataset.r);
    const c = Number(btn.dataset.c);
    const cell = game.state.cells[cellIndex(r, c)];
    if (!cell || cell.kind === 'frozen') return;
    dragState = { r, c, btn, x: e.clientX, y: e.clientY, moved: false, ghost: null };
  });

  window.addEventListener('pointermove', (e) => {
    if (!dragState) return;
    const ds = dragState;
    if (!ds.moved) {
      if (Math.hypot(e.clientX - ds.x, e.clientY - ds.y) <= 8) return;
      startDragVisual(ds);
    }
    moveGhost(ds, e.clientX, e.clientY);
    const wh = $('warehouse');
    if (wh) wh.classList.toggle('drop-target', warehouseDropHit(e.clientX, e.clientY));
  });

  window.addEventListener('pointerup', (e) => endDrag(e, false));
  window.addEventListener('pointercancel', (e) => endDrag(e, true));

  // 点击任务卡：未集齐 → 选中并开始提示；已集齐 → 提交
  const onTaskClick = (e) => {
    const card = e.target.closest('[data-task]');
    if (!card) return;
    const id = card.dataset.task;
    const tl = game.timelineView();
    const node = tl.nodes.find((n) => n.id === id);
    if (!node) return;
    if (node.canSubmit) {
      const res = game.submitTask(id);
      if (res.ok) {
        floatGold(card.getBoundingClientRect(), `+${res.gold} 🪙`);
        if (selectedTaskId === id) clearTaskSelection();
      }
      processEvents(res.events || []);
      renderAll();
      refreshHint(false);
      return;
    }
    selectedTaskId = id;
    if (activeView === 'timeline') setView('merge');
    else renderAll();
    refreshHint(true);
  };
  $('taskList').addEventListener('click', onTaskClick);
  $('timelineList').addEventListener('click', onTaskClick);

  const whEl = $('warehouse');
  if (whEl) {
    whEl.addEventListener('click', () => openModal('modalWarehouse'));
    whEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openModal('modalWarehouse');
      }
    });
  }

  const whList = $('whList');
  if (whList) {
    whList.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-wh]');
      if (!chip) return;
      e.stopPropagation();
      const res = game.takeFromWarehouse(Number(chip.dataset.wh));
      if (res && res.target) {
        lastPop = { r: res.target.r, c: res.target.c };
        focused = { r: res.target.r, c: res.target.c };
      }
      processEvents((res && res.events) || []);
      renderAll();
      refreshHint(false);
    });
  }

  const whGrid = $('whGrid');
  if (whGrid) {
    whGrid.addEventListener('click', (e) => {
      const slot = e.target.closest('[data-wh-expand],[data-wh-take]');
      if (!slot) return;
      let res = null;
      if (slot.dataset.whExpand) {
        res = game.expandWarehouse();
      } else {
        res = game.takeFromWarehouse(Number(slot.dataset.whTake));
      }
      if (res && res.target) {
        lastPop = { r: res.target.r, c: res.target.c };
        focused = { r: res.target.r, c: res.target.c };
      }
      processEvents((res && res.events) || []);
      renderAll();
      refreshHint(false);
    });
  }

  earthGrid.addEventListener('click', (e) => {
    const tileEl = e.target.closest('.tile');
    if (!tileEl) return;
    if (suppressEarthClick) {
      suppressEarthClick = false;
      return;
    }
    const r = Number(tileEl.dataset.r);
    const c = Number(tileEl.dataset.c);
    const tile = game.tileAt(r, c);
    if (!tile) return;
    if (tile.fog) {
      openFogConfirm(r, c);
      return;
    }
    const b = getCatalogItem('biome', tile.biome);
    const f = tile.flora ? getCatalogItem('flora', tile.flora) : null;
    const a = tile.fauna ? getCatalogItem('fauna', tile.fauna) : null;
    const parts = [b ? b.name : '', f ? f.name : '', a ? a.name : ''].filter(Boolean);
    showToast(`${parts.join(' · ')}（长按地块编辑）`, 1500);
  });

  earthGrid.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    const tileEl = e.target.closest('.tile');
    if (!tileEl) return;
    cancelLongPress();
    const r = Number(tileEl.dataset.r);
    const c = Number(tileEl.dataset.c);
    lpState = {
      r,
      c,
      x: e.clientX,
      y: e.clientY,
      fired: false,
      timer: setTimeout(() => {
        if (!lpState) return;
        lpState.fired = true;
        suppressEarthClick = true;
        handleLongPress(r, c);
        setTimeout(() => {
          suppressEarthClick = false;
        }, 400);
      }, 500),
    };
  });

  earthGrid.addEventListener('pointermove', (e) => {
    if (!lpState || lpState.fired) return;
    if (Math.hypot(e.clientX - lpState.x, e.clientY - lpState.y) > 8) cancelLongPress();
  });

  earthGrid.addEventListener('pointerup', () => {
    if (lpState && !lpState.fired) cancelLongPress();
  });
  earthGrid.addEventListener('pointercancel', cancelLongPress);
  earthGrid.addEventListener('pointerleave', () => {
    if (lpState && !lpState.fired) cancelLongPress();
  });
  earthGrid.addEventListener('contextmenu', (e) => e.preventDefault());

  $('editBody').addEventListener('click', (e) => {
    const btn = e.target.closest('.chip');
    if (!btn || !editing) return;
    const kind = btn.dataset.kind;
    const id = btn.dataset.id;
    const { r, c } = editing;
    const tile = game.tileAt(r, c);
    if (!tile || tile.fog) return;
    let res = null;
    if (kind === 'biome') {
      if (tile.biome === id) return;
      if (!game.state.catalog.biomes.includes(id)) {
        res = game.unlockCatalog('biome', id);
      } else {
        res = game.editTile(r, c, { biome: id });
      }
    } else {
      const type = kind;
      if (id === 'none') {
        if (tile[type] === null) return;
        res = game.editTile(r, c, { [type]: null });
      } else if (!isCompatible(type, id, tile.biome)) {
        const item = getCatalogItem(type, id);
        showToast(`「${item ? item.name : id}」与当前地貌不兼容`, 1800);
        return;
      } else {
        const list = type === 'flora' ? game.state.catalog.flora : game.state.catalog.fauna;
        if (!list.includes(id)) res = game.unlockCatalog(type, id);
        else if (tile[type] === id) res = game.editTile(r, c, { [type]: null });
        else res = game.editTile(r, c, { [type]: id });
      }
    }
    if (res) processEvents(res.events || []);
    renderAll();
  });

  $('btnFogPay').addEventListener('click', () => {
    if (!pendingFog) {
      closeModals();
      return;
    }
    const { r, c } = pendingFog;
    const res = game.clearFog(r, c);
    processEvents(res.events || []);
    pendingFog = null;
    closeModals();
    renderAll();
  });

  $('skyList').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-sky]');
    if (!btn) return;
    const id = btn.dataset.sky;
    const owned = game.state.sky.owned.includes(id);
    const res = owned ? game.toggleSky(id) : game.buySky(id);
    processEvents(res.events || []);
    renderAll();
  });

  $('treeList').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-vol]');
    if (!btn || btn.disabled) return;
    const res = game.enterVolume(Number(btn.dataset.vol));
    processEvents(res.events || []);
    if (res && res.ok) clearTaskSelection();
    closeModals();
    setView('merge');
  });

  $('nav').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-nav]');
    if (!btn) return;
    setView(btn.dataset.nav);
  });

  $('btnGold').addEventListener('click', () => setView('timeline'));
  $('btnEnergy').addEventListener('click', () => openModal('modalEnergy'));
  $('btnGem').addEventListener('click', () => openModal('modalShop'));
  $('btnShop').addEventListener('click', () => openModal('modalShop'));
  $('lvTag').addEventListener('click', () => openModal('modalUpgrade'));
  const btnMulti = $('btnMulti');
  if (btnMulti) {
    btnMulti.addEventListener('click', () => {
      const res = game.cycleMultiplier();
      processEvents((res && res.events) || []);
      renderAll();
      refreshHint(false);
    });
  }
  $('btnInfo').addEventListener('click', () => openModal('modalInfo'));
  $('btnInfoBig').addEventListener('click', () => openModal('modalInfo'));
  $('btnTree').addEventListener('click', () => openModal('modalTree'));

  $('volText').addEventListener('click', () => {
    const target = game.state.volume === 2 ? 1 : 2;
    if (target === 2 && !game.state.wtUnlocked) {
      openModal('modalTree');
      return;
    }
    const res = game.enterVolume(target);
    processEvents(res.events || []);
    if (res && res.ok) clearTaskSelection();
    setView('merge');
  });

  $('topupList').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cost]');
    if (!btn) return;
    const res = game.topUp(Number(btn.dataset.cost));
    processEvents(res.events || []);
    if (!res.ok && res.reason === 'noGems') openModal('modalShop');
    else renderAll();
  });

  $('skuList').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-sku]');
    if (!btn) return;
    const res = game.buySku(btn.dataset.sku);
    processEvents(res.events || []);
    renderAll();
  });

  $('btnUpgrade').addEventListener('click', () => {
    const res = game.upgrade();
    processEvents(res.events || []);
    renderAll();
  });

  mask.addEventListener('click', (e) => {
    if (e.target === mask) closeModals();
  });
  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', closeModals);
  });

  window.addEventListener('resize', fit);

  buildStars();
  fit();
  renderAll();
  setInterval(() => {
    game.tick();
    renderTop();
    renderGauges();
  }, 500);
}
