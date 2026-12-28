/* 拾光·世界树 V2.3 — 界面渲染与交互（DOM 层） */

import { CONFIG, maxEnergyFor, productionFor } from "./config.js";
import { itemName } from "./data.js";

const $ = (id) => document.getElementById(id);
const MODAL_IDS = ["modalEnergy", "modalShop", "modalUpgrade", "modalTasks", "modalTree"];

const MOTHER_GLYPH =
  "width:46px;height:46px;position:relative;z-index:1;" +
  "background:linear-gradient(180deg,#fff3c4,#f2b53a);" +
  "clip-path:polygon(58% 0,16% 56%,46% 56%,34% 100%,86% 40%,54% 40%);" +
  "filter:drop-shadow(0 0 8px rgba(246,212,138,.9));";

function glyphStyle(kind, lv) {
  const base = "width:46px;height:46px;position:relative;z-index:1;";
  if (kind === "cell") {
    return base + "background:radial-gradient(circle at 38% 34%,#e1fcec,#66cd90 56%,#29794f);border-radius:50%;box-shadow:inset -5px -5px 9px rgba(0,0,0,.25),inset 0 0 0 5px rgba(255,255,255,.14);";
  }
  if (kind === "nerve") {
    return base + "background:linear-gradient(180deg,#fff0bd,#e0a92e);clip-path:polygon(46% 0,62% 0,56% 34%,86% 26%,88% 40%,58% 48%,52% 100%,36% 100%,42% 52%,10% 62%,8% 48%,40% 40%);filter:drop-shadow(0 0 5px rgba(246,212,138,.7));";
  }
  if (kind === "vessel") {
    return base + "background:linear-gradient(90deg,#ff96a4,#c62f4a 58%,#7d1528);clip-path:polygon(14% 6%,86% 6%,86% 94%,14% 94%,14% 62%,34% 50%,14% 38%);";
  }
  if (kind === "worm") {
    return base + "background:linear-gradient(90deg,#ffb9cb,#e0567a);border-radius:50% 50% 42% 58%/62% 38% 62% 38%;box-shadow:inset -4px -4px 8px rgba(0,0,0,.22);transform:rotate(-18deg);";
  }
  if (kind === "annelid") {
    return base + "background:repeating-linear-gradient(90deg,#c470d8 0 8px,#9442b2 8px 12px);border-radius:46%/52%;";
  }
  switch (lv) {
    case 1:
      return base + "background:radial-gradient(circle at 40% 32%,#cfd6e4,#7c88a3 62%,#4c556c);clip-path:polygon(28% 12%,72% 6%,92% 42%,80% 84%,44% 94%,10% 66%,14% 32%);";
    case 2:
      return base + "background:radial-gradient(circle,#fff6cf,#f4c858 62%,#b98524);clip-path:polygon(50% 0,61% 32%,95% 36%,69% 58%,78% 93%,50% 73%,22% 93%,31% 58%,5% 36%,39% 32%);filter:drop-shadow(0 0 6px rgba(246,212,138,.8));";
    case 3:
      return base + "background:radial-gradient(circle at 36% 30%,#e0a884,#9a5c3a 58%,#5c3320);clip-path:polygon(24% 16%,62% 6%,92% 30%,88% 72%,56% 94%,16% 78%,8% 42%);";
    case 4:
      return base + "background:radial-gradient(circle at 38% 32%,#ffd0a0,#e07a34 58%,#9a3f14);border-radius:50%;box-shadow:inset -6px -6px 10px rgba(0,0,0,.28);";
    case 5:
      return base + "background:radial-gradient(circle at 36% 30%,#c8f5e4,#3fae90 58%,#1b5f6e);border-radius:50%;box-shadow:inset -6px -6px 10px rgba(0,0,0,.28);";
    default:
      return base + "background:radial-gradient(circle,#fffbe0,#ffc23d 58%,#d9751a);border-radius:50%;box-shadow:0 0 12px rgba(255,196,70,.8);";
  }
}

function fmtCd(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(s / 60);
  const ss = s % 60;
  return (m < 10 ? "0" : "") + m + ":" + (ss < 10 ? "0" : "") + ss;
}

export function initUI(game) {
  const cellEls = [];
  let returnToEnergy = false;

  /* ---------------- toast 队列 ---------------- */
  const toastEl = $("toast");
  const toastQueue = [];
  let toastTimer = null;
  let toastShowing = false;

  function enqueueToast(text, ms) {
    toastQueue.push({ text, ms: ms || 1800 });
    if (!toastShowing) nextToast();
  }

  function nextToast() {
    if (!toastQueue.length) {
      toastShowing = false;
      toastEl.classList.add("hidden");
      return;
    }
    toastShowing = true;
    const item = toastQueue.shift();
    toastEl.textContent = item.text;
    toastEl.classList.remove("hidden");
    toastEl.style.animation = "none";
    void toastEl.offsetWidth;
    toastEl.style.animation = "";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(nextToast, item.ms);
  }

  function openModal(id) {
    $("mask").classList.remove("hidden");
    MODAL_IDS.forEach((m) => $(m).classList.toggle("hidden", m !== id));
    if (id === "modalEnergy") renderTopup();
    else if (id === "modalShop") renderShop();
    else if (id === "modalUpgrade") renderUpgrade();
    else if (id === "modalTasks") renderTasks();
    else if (id === "modalTree") renderTree();
  }

  function closeModal() {
    $("mask").classList.add("hidden");
    MODAL_IDS.forEach((m) => $(m).classList.add("hidden"));
    if (returnToEnergy) {
      returnToEnergy = false;
      openModal("modalEnergy");
    }
  }

  function handleEvents(events) {
    for (const ev of events || []) {
      if (ev.type === "toast") enqueueToast(ev.text, ev.ms);
      else if (ev.type === "modal") openModal(ev.modal);
    }
  }

  function popCells(indices) {
    for (const i of indices || []) {
      const el = cellEls[i];
      if (!el) continue;
      el.classList.remove("pop");
      void el.offsetWidth;
      el.classList.add("pop");
    }
  }

  /* ---------------- 渲染 ---------------- */
  const boardEl = $("board");

  function buildBoard() {
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 7; c++) {
        const d = document.createElement("div");
        d.className = "cell empty";
        d.dataset.idx = String(r * 7 + c);
        d.addEventListener("click", onCellClick);
        boardEl.appendChild(d);
        cellEls.push(d);
      }
    }
  }

  function renderBoard() {
    const s = game.state;
    for (let i = 0; i < cellEls.length; i++) {
      const el = cellEls[i];
      const cell = s.cells[i];
      if (!cell) continue;
      let html = "";
      let cls = "cell";
      if (cell.t === "empty") {
        cls += " empty";
      } else if (cell.t === "frozen") {
        cls += " frozen";
        html =
          '<span class="lv">冰冻</span><span class="cnt" style="color:#d7ecff">同级合并</span>' +
          '<span class="glyph" style="' + glyphStyle("dust", 1) + '"></span>';
      } else if (cell.t === "mother") {
        const kind = cell.kind || "dust";
        cls +=
          " mother" +
          (kind === "cell" ? " cellm" : kind === "nerve" ? " nerve" : kind === "vessel" ? " vessel" : "");
        const low = s.energy <= 0;
        const prod = productionFor(s.level);
        const mname = kind === "dust" ? "母体" : itemName(kind, 1) + "母体";
        html =
          '<span class="lv">' + mname + '</span><span class="cost">-1</span>' +
          '<span class="glyph" style="' +
          (kind === "dust" ? MOTHER_GLYPH : glyphStyle(kind, 1)) +
          (low ? ";opacity:.72" : "") + '"></span>' +
          '<span class="cnt' + (low ? " low" : "") + '">' + (low ? "--" : "×" + prod) + "</span>";
      } else if (cell.t === "item") {
        cls += " g" + cell.lv;
        if (game.selected === i) cls += " selected";
        html =
          '<span class="lv">' + itemName(cell.kind, cell.lv) + "</span>" +
          '<span class="glyph" style="' + glyphStyle(cell.kind, cell.lv) + '"></span>';
      }
      el.className = cls;
      el.innerHTML = html;
    }
  }

  function renderTop() {
    const s = game.state;
    const cap = maxEnergyFor(s.level);
    $("goldVal").textContent = s.gold;
    $("lvTag").textContent = "Lv." + s.level;
    $("energyVal").textContent = s.energy + "/" + cap;
    $("gemVal").textContent = s.gems;

    const cdEl = $("energyCd");
    if (s.energy >= cap) cdEl.textContent = "能量已满";
    else cdEl.textContent = fmtCd(game.msToNextEnergy()) + " 后 +1";

    if (s.volume === 1) {
      $("volName").textContent = "第一卷 · 星球诞生";
      $("volSub").textContent = "1-1 星云凝聚 / 3 小卷";
      $("volText").textContent = "1-1 / 3 小卷";
    } else {
      $("volName").textContent = "第二卷 · 生命的诞生";
      $("volSub").textContent = "2-1 细胞的诞生 / 3 小卷";
      $("volText").textContent = "2-1 / 3 小卷";
    }

    const p = game.progress();
    $("taskTag").textContent = p.doneCount + "/" + p.total;
    $("taskDesc").textContent = p.current
      ? p.current.title
      : "本卷任务已全部完成";
    $("taskBar").style.width = Math.round((p.doneCount / p.total) * 100) + "%";

    $("eNow").textContent = s.energy;
    $("eMax").textContent = cap;
    $("shopGem").textContent = s.gems;
    $("taskGold").textContent = s.gold;
  }

  function renderAll() {
    renderBoard();
    renderTop();
  }

  /* ---------------- 棋盘交互 ---------------- */
  const tapQueue = [];
  let tapTimer = null;

  function enqueueMotherTap(idx) {
    if (tapQueue.length >= CONFIG.energy.tapBufferMax) return;
    tapQueue.push(idx);
    if (!tapTimer) drainTapQueue();
  }

  function drainTapQueue() {
    tapTimer = null;
    if (!tapQueue.length) return;
    const idx = tapQueue.shift();
    const res = game.tapMother(idx);
    renderAll();
    handleEvents(res.events);
    if (res.ok) popCells(res.targets);
    else tapQueue.length = 0;
    if (tapQueue.length) tapTimer = setTimeout(drainTapQueue, CONFIG.energy.tapBufferMs);
  }

  function onCellClick(ev) {
    const idx = Number(ev.currentTarget.dataset.idx);
    const cell = game.state.cells[idx];
    if (cell && cell.t === "mother") {
      enqueueMotherTap(idx);
      return;
    }
    const res = game.clickCell(idx);
    renderAll();
    handleEvents(res.events);
    popCells(res.pop);
  }

  /* ---------------- 弹窗渲染 ---------------- */
  function renderTopup() {
    const s = game.state;
    const cap = maxEnergyFor(s.level);
    const box = $("topupList");
    box.innerHTML = "";
    CONFIG.topup.forEach((t, index) => {
      const real = Math.min(t.energy, cap - s.energy);
      const lack = s.gems < t.gems;
      const b = document.createElement("button");
      b.className = "opt" + (lack ? " disabled" : "");
      b.innerHTML =
        '<span class="ico-gem"></span>' +
        '<span class="opt-main"><b>' + t.gems + " 宝石 → +" + t.energy + " 能量</b>" +
        "<small>" +
        (real > 0
          ? "本次实际增加 +" + real + "（不超过上限 " + cap + "）"
          : "能量已满，无需补充") +
        "</small></span>" +
        '<span class="price">' + (lack ? "宝石不足 · 去充值" : real > 0 ? "补充" : "已满") + "</span>";
      b.addEventListener("click", () => {
        const res = game.topUp(index);
        if (res.reason === "gems") {
          returnToEnergy = true;
          openModal("modalShop");
          return;
        }
        renderAll();
        handleEvents(res.events);
        renderTopup();
      });
      box.appendChild(b);
    });
  }

  function renderShop() {
    const s = game.state;
    const box = $("skuList");
    box.innerHTML = "";
    CONFIG.skus.forEach((sku) => {
      const dbl = !s.firstBuyUsed;
      const b = document.createElement("button");
      b.className = "opt";
      b.innerHTML =
        '<span class="ico-gem"></span>' +
        '<span class="opt-main"><b>' + sku.gems + " 宝石" +
        (dbl ? '<span class="tag">首购双倍</span>' : "") + "</b>" +
        "<small>宝石可用于补充能量" + (dbl ? "，本次到账 " + sku.gems * 2 + " 宝石" : "") + "</small></span>" +
        '<span class="price">¥' + sku.price + "</span>";
      b.addEventListener("click", () => {
        const res = game.buySku(sku.id);
        renderAll();
        handleEvents(res.events);
        renderShop();
      });
      box.appendChild(b);
    });
  }

  function renderUpgrade() {
    const s = game.state;
    const info = game.upgradeInfo();
    const L = info.level;
    $("upLv").textContent = "Lv." + L + (info.maxed ? "（已满级）" : " → Lv." + info.next);
    $("upCap").textContent = info.maxed
      ? maxEnergyFor(L) + "（已满）"
      : maxEnergyFor(L) + " → " + maxEnergyFor(L + 1);
    $("upProd").textContent = info.maxed
      ? "×" + productionFor(L)
      : "×" + productionFor(L) + " → ×" + productionFor(L + 1);
    $("upCost").textContent = info.maxed ? "已满级" : info.cost + " 金币";

    const note = $("upNote");
    if (L === 1 && !s.wtUnlocked) {
      note.textContent = info.gateLv
        ? "第一卷门槛：先点亮太阳系（Lv6，当前 Lv" + info.maxLevel +
          "）；点亮时任务奖励（6×1）+ 高等级必得掉落（2+4+8）刚好攒够 20 金币，升级后开放世界树。"
        : "已点亮太阳系：升级后开放世界树界面（第一卷收尾）。";
      note.className = "up-note warn";
    } else {
      note.textContent = "第二卷起升级金币来自任务奖励，不再以金币作为卷进度门槛。";
      note.className = "up-note";
    }

    const btn = $("btnUpgrade");
    btn.disabled = !info.canUpgrade;
    if (info.maxed) btn.textContent = "已满级";
    else if (info.gateLv) btn.textContent = "需先点亮太阳系（Lv6）";
    else if (info.reason === "gold") btn.textContent = "金币不足（还差 " + (info.cost - s.gold) + "）";
    else if (info.openTreeOnUpgrade) btn.textContent = "升级 · " + info.cost + " 金币 · 开放世界树";
    else btn.textContent = "升级 · " + info.cost + " 金币";
  }

  function renderTasks() {
    const v = game.state.volume;
    const list = game.tasksView();
    $("taskVolTag").textContent = v === 1 ? "第一卷" : "第二卷";
    $("taskSub").textContent = v === 1
      ? "任务奖励 6×1 + Lv4/5/6 必得 2/4/8 = 20 金币，刚好满足 Lv1→Lv2 升级费（20×1）；升级即开放世界树"
      : "第二卷起任务奖励金币，不再以金币作为卷进度门槛 · 物种需用匹配的子件合成";
    const box = $("taskList");
    box.innerHTML = "";
    let currentShown = false;
    for (const [task, done] of list) {
      const current = !done && !currentShown;
      if (current) currentShown = true;
      const d = document.createElement("div");
      d.className = "task-item" + (done ? " done" : "") + (current ? " current" : "");
      d.innerHTML =
        '<span class="tick">' + (done ? "✓" : "") + "</span>" +
        '<span class="t-main">' + task.title + "</span>" +
        '<span class="t-gold">+' + task.gold + " 金币</span>";
      box.appendChild(d);
    }
    $("taskGold").textContent = game.state.gold;
  }

  function renderTree() {
    const s = game.state;
    const box = $("treeList");
    box.innerHTML = "";
    if (!s.wtUnlocked) {
      const lock = document.createElement("div");
      lock.className = "tree-node locked";
      lock.innerHTML =
        '<span class="n-ico">锁</span><span class="n-main"><b>世界树尚未开放</b><small>完成第一卷：点亮太阳系（Lv6）并升级领地后开放</small></span><span class="n-state">未开放</span>';
      box.appendChild(lock);
      $("btnNextVol").classList.add("hidden");
      return;
    }
    $("btnNextVol").classList.remove("hidden");
    $("btnNextVol").textContent =
      s.volume === 1 ? "进入第二卷 · 生命的诞生" : "返回第一卷";
    const nodes = [
      { cls: "", ico: "细", name: "细胞母体", desc: "只产出「细胞」，可同级合成 细胞 Lv2/Lv3", state: "已激活" },
      { cls: "neuron", ico: "神", name: "神经母体", desc: "只产出「神经」，可同级合成 神经 Lv2/Lv3", state: "已激活" },
      { cls: "vessel", ico: "血", name: "血管母体", desc: "只产出「血管」，可同级合成 血管 Lv2/Lv3", state: "已激活" },
      { cls: "species", ico: "虫", name: "线虫", desc: "配方：细胞 Lv1 + 神经 Lv1 → 线虫", state: s.done["v2-3"] ? "已合成" : "未合成" },
      { cls: "species", ico: "环", name: "环节动物", desc: "配方：线虫 Lv1 + 血管 Lv1 → 环节动物", state: s.done["v2-5"] ? "已合成" : "未合成" }
    ];
    for (const n of nodes) {
      const d = document.createElement("div");
      d.className = "tree-node " + n.cls;
      d.innerHTML =
        '<span class="n-ico">' + n.ico + "</span>" +
        '<span class="n-main"><b>' + n.name + "</b><small>" + n.desc + "</small></span>" +
        '<span class="n-state">' + n.state + "</span>";
      box.appendChild(d);
    }
  }

  /* ---------------- 事件绑定 ---------------- */
  function bind() {
    $("btnGold").addEventListener("click", () => openModal("modalUpgrade"));
    $("btnEnergy").addEventListener("click", () => openModal("modalEnergy"));
    $("btnGem").addEventListener("click", () => openModal("modalShop"));
    $("btnShop").addEventListener("click", () => openModal("modalShop"));
    $("panel").addEventListener("click", () => openModal("modalTasks"));
    $("mask").addEventListener("click", (e) => {
      if (e.target === $("mask")) closeModal();
    });
    document.querySelectorAll("[data-close]").forEach((b) => {
      b.addEventListener("click", closeModal);
    });
    $("btnNextVol").addEventListener("click", () => {
      const res = game.enterVolume(game.state.volume === 1 ? 2 : 1);
      closeModal();
      renderAll();
      handleEvents(res.events);
    });
    $("btnUpgrade").addEventListener("click", () => {
      const res = game.upgrade();
      renderAll();
      handleEvents(res.events);
      if (!res.ok) renderUpgrade();
    });
    document.querySelectorAll(".nav-item").forEach((b) => {
      b.addEventListener("click", () => {
        const k = b.dataset.nav;
        if (k === "merge") {
          closeModal();
          return;
        }
        if (k === "tree") {
          if (!game.state.wtUnlocked) {
            enqueueToast("世界树尚未开放：完成第一卷并升级后解锁", 1600);
            return;
          }
          openModal("modalTree");
          return;
        }
        if (k === "shop") openModal("modalShop");
      });
    });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") game.save();
      else {
        game.tick();
        renderAll();
      }
    });
    window.addEventListener("pagehide", () => game.save());
  }

  /* ---------------- 初始化 ---------------- */
  function fit() {
    const s = Math.min(window.innerWidth / 720, window.innerHeight / 1280);
    $("stage").style.transform = "scale(" + s + ")";
  }

  function initStars() {
    const box = $("stars");
    let html = "";
    let seed = 1234567;
    const rand = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let i = 0; i < 90; i++) {
      const x = Math.round(rand() * 720);
      const y = Math.round(rand() * 1280);
      const r = rand() < 0.85 ? 1 : 2;
      const o = (0.25 + rand() * 0.6).toFixed(2);
      html +=
        '<i style="left:' + x + "px;top:" + y + "px;width:" + r + "px;height:" + r +
        "px;opacity:" + o + '"></i>';
    }
    box.innerHTML = html;
  }

  buildBoard();
  bind();
  fit();
  initStars();
  window.addEventListener("resize", fit);
  renderAll();
  setInterval(() => {
    if (game.tick()) renderAll();
    else renderTop();
  }, 500);
}
