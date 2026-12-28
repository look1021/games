/* 拾光·世界树 V2.3 — 合成界面可交互试玩原型
 * V2.1 基线：能量上限 40+4×(L-1)，每 60s +1，离线累计上限 8h；母体点击 -1 能量，产出 1+floor((L-1)/3)；
 *            宝石补能 10→10 / 20→24 / 40→56；升级 20×L 金币。
 * V2.2 新增：金币两来源（任务奖励 + 合成掉落：Lv2 30%→1、Lv3 50%→2、Lv4/5/6 必得 2/4/8）；
 *            第一卷点亮太阳系 Lv6 且金币 20（任务 6×1 + 必得 2+4+8=14）→ 升级即开放世界树；
 *            第二卷起任务奖励金币，不以金币作为卷进度门槛；
 *            第二卷多母体（细胞/神经/血管）各自只产对应子件，物种按配方匹配子件合成（线虫=细胞+神经，环节动物=线虫+血管）。
 * V2.3 规则：子部件不能移动，只能与同种同级或配方匹配部件合并；
 *            冰冻格不能被点亮/消耗能量解冻，也不能移入移出物品，只能被同等级部件（碎石子 Lv1）合并解除冰冻（合并后得到星尘 Lv2）。
 */
(function () {
  "use strict";

  var CONFIG = {
    initial: { gold: 0, energy: 30, gems: 30, level: 1 },
    energy: { maxBase: 40, maxPerLevel: 4, regenMs: 60000, offlineCapMs: 8 * 3600 * 1000, tapBufferMs: 120, tapBufferMax: 3 },
    level: { max: 10, upgradeGold: function (L) { return 20 * L; }, production: function (L) { return 1 + Math.floor((L - 1) / 3); } },
    topup: [{ gems: 10, energy: 10 }, { gems: 20, energy: 24 }, { gems: 40, energy: 56 }],
    skus: [
      { id: "gem_60", gems: 60, price: 6 },
      { id: "gem_330", gems: 330, price: 30 },
      { id: "gem_760", gems: 760, price: 128 },
      { id: "gem_1460", gems: 1460, price: 648 }
    ]
  };

  var COLS = 7, ROWS = 9;
  var ROWS_V1 = [
    "....FFF",
    "....MFF",
    "....FFF",
    "....FFF",
    "....FFF",
    "...FFFF",
    "....FFF",
    "..FFFFF",
    "...FFFF"
  ];
  var NAMES_DUST = { 1: "碎石子", 2: "星尘", 3: "陨石", 4: "原行星", 5: "行星", 6: "太阳系" };
  var RECIPES = [
    { a: "cell", b: "nerve", out: "worm", name: "线虫", gold: 3 },
    { a: "worm", b: "vessel", out: "annelid", name: "环节动物", gold: 8 }
  ];
  var TASKS_V1 = [
    { id: "v1-1", lv: 1, gold: 1, title: "用母体产出 1 块碎石子（Lv1）" },
    { id: "v1-2", lv: 2, gold: 1, title: "合成星尘（Lv2）" },
    { id: "v1-3", lv: 3, gold: 1, title: "合成陨石（Lv3）" },
    { id: "v1-4", lv: 4, gold: 1, title: "合成原行星（Lv4）" },
    { id: "v1-5", lv: 5, gold: 1, title: "合成行星（Lv5）" },
    { id: "v1-6", lv: 6, gold: 1, title: "合成太阳系（Lv6）" }
  ];
  var TASKS_V2 = [
    { id: "v2-1", gold: 5, title: "用细胞母体产出「细胞」", keys: ["make:cell"] },
    { id: "v2-2", gold: 5, title: "用神经母体产出「神经」", keys: ["make:nerve"] },
    { id: "v2-3", gold: 10, title: "合成「线虫」（细胞 + 神经）", keys: ["make:worm"] },
    { id: "v2-4", gold: 5, title: "用血管母体产出「血管」", keys: ["make:vessel"] },
    { id: "v2-5", gold: 15, title: "合成「环节动物」（线虫 + 血管）", keys: ["make:annelid"] }
  ];
  var SAVE_KEY = "lumenv22.prototype.v1";

  var state = {
    gold: CONFIG.initial.gold,
    energy: CONFIG.initial.energy,
    gems: CONFIG.initial.gems,
    level: CONFIG.initial.level,
    lastEnergyAt: Date.now(),
    firstBuyUsed: false,
    maxLevel: 1,
    volume: 1,
    done: {},
    wtUnlocked: false,
    cells: [],
    vol1Backup: null
  };
  var selected = -1;
  var queue = [];
  var queueTimer = null;
  var toastTimer = null;
  var returnToEnergy = false;

  /* ---------------- 存档 ---------------- */
  function save() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
  }
  function validCells(c) { return Array.isArray(c) && c.length === COLS * ROWS; }
  function load() {
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      var s = JSON.parse(raw);
      if (!s || !validCells(s.cells)) return;
      Object.keys(state).forEach(function (k) { if (k in s) state[k] = s[k]; });
      if (!validCells(state.cells)) state.cells = buildVol1();
      if (state.vol1Backup && !validCells(state.vol1Backup)) state.vol1Backup = null;
      // 离线能量：按经过时间累计，最多 8 小时，且不超过当前上限
      var now = Date.now();
      var elapsed = Math.min(Math.max(0, now - (state.lastEnergyAt || now)), CONFIG.energy.offlineCapMs);
      var gained = Math.floor(elapsed / CONFIG.energy.regenMs);
      var cap = maxEnergy();
      if (state.energy >= cap) { state.energy = cap; state.lastEnergyAt = now; }
      else if (gained > 0) { state.energy = Math.min(cap, state.energy + gained); state.lastEnergyAt = now - (elapsed % CONFIG.energy.regenMs); }
      if (state.energy >= cap) state.lastEnergyAt = now;
    } catch (e) { /* ignore */ }
  }

  function maxEnergy() { return CONFIG.energy.maxBase + CONFIG.energy.maxPerLevel * (state.level - 1); }
  function production() { return CONFIG.level.production(state.level); }
  function cellIndex(r, c) { return r * COLS + c; }
  function buildVol1() {
    var cells = [];
    for (var i = 0; i < COLS * ROWS; i++) cells.push({ t: "empty" });
    ROWS_V1.forEach(function (line, r) {
      for (var x = 0; x < COLS; x++) {
        var ch = line.charAt(x);
        if (ch === "F") cells[cellIndex(r, x)] = { t: "frozen" };
        else if (ch === "M") cells[cellIndex(r, x)] = { t: "mother", kind: "dust" };
      }
    });
    return cells;
  }
  function buildVol2() {
    var cells = [];
    for (var i = 0; i < COLS * ROWS; i++) cells.push({ t: "empty" });
    cells[cellIndex(1, 1)] = { t: "mother", kind: "cell" };
    cells[cellIndex(3, 4)] = { t: "mother", kind: "nerve" };
    cells[cellIndex(6, 5)] = { t: "mother", kind: "vessel" };
    return cells;
  }
  if (!validCells(state.cells)) state.cells = buildVol1();
  load();

  /* ---------------- 工具 ---------------- */
  function $(id) { return document.getElementById(id); }
  function clampEnergy() {
    var cap = maxEnergy();
    if (state.energy > cap) state.energy = cap;
    if (state.energy < 0) state.energy = 0;
    if (state.energy >= cap) state.lastEnergyAt = Date.now();
  }
  function fmtCd(ms) {
    var s = Math.max(0, Math.ceil(ms / 1000));
    var m = Math.floor(s / 60), ss = s % 60;
    return (m < 10 ? "0" : "") + m + ":" + (ss < 10 ? "0" : "") + ss;
  }
  function toast(text, ms) {
    var el = $("toast");
    el.textContent = text;
    el.classList.remove("hidden");
    el.style.animation = "none";
    void el.offsetWidth;
    el.style.animation = "";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.add("hidden"); }, ms || 1800);
  }
  function itemName(kind, lv) {
    if (kind === "dust") return NAMES_DUST[lv] || "碎石子";
    if (kind === "cell") return lv > 1 ? "细胞 Lv" + lv : "细胞";
    if (kind === "nerve") return lv > 1 ? "神经 Lv" + lv : "神经";
    if (kind === "vessel") return lv > 1 ? "血管 Lv" + lv : "血管";
    if (kind === "worm") return "线虫";
    if (kind === "annelid") return "环节动物";
    return "部件";
  }
  function maxLvOf(kind) { return kind === "dust" ? 6 : (kind === "worm" || kind === "annelid") ? 1 : 3; }

  function glyphStyle(kind, lv) {
    var base = "width:46px;height:46px;position:relative;z-index:1;";
    if (kind === "cell") return base + "background:radial-gradient(circle at 38% 34%,#e1fcec,#66cd90 56%,#29794f);border-radius:50%;box-shadow:inset -5px -5px 9px rgba(0,0,0,.25),inset 0 0 0 5px rgba(255,255,255,.14);";
    if (kind === "nerve") return base + "background:linear-gradient(180deg,#fff0bd,#e0a92e);clip-path:polygon(46% 0,62% 0,56% 34%,86% 26%,88% 40%,58% 48%,52% 100%,36% 100%,42% 52%,10% 62%,8% 48%,40% 40%);filter:drop-shadow(0 0 5px rgba(246,212,138,.7));";
    if (kind === "vessel") return base + "background:linear-gradient(90deg,#ff96a4,#c62f4a 58%,#7d1528);clip-path:polygon(14% 6%,86% 6%,86% 94%,14% 94%,14% 62%,34% 50%,14% 38%);";
    if (kind === "worm") return base + "background:linear-gradient(90deg,#ffb9cb,#e0567a);border-radius:50% 50% 42% 58%/62% 38% 62% 38%;box-shadow:inset -4px -4px 8px rgba(0,0,0,.22);transform:rotate(-18deg);";
    if (kind === "annelid") return base + "background:repeating-linear-gradient(90deg,#c470d8 0 8px,#9442b2 8px 12px);border-radius:46%/52%;";
    switch (lv) {
      case 1: return base + "background:radial-gradient(circle at 40% 32%,#cfd6e4,#7c88a3 62%,#4c556c);clip-path:polygon(28% 12%,72% 6%,92% 42%,80% 84%,44% 94%,10% 66%,14% 32%);";
      case 2: return base + "background:radial-gradient(circle,#fff6cf,#f4c858 62%,#b98524);clip-path:polygon(50% 0,61% 32%,95% 36%,69% 58%,78% 93%,50% 73%,22% 93%,31% 58%,5% 36%,39% 32%);filter:drop-shadow(0 0 6px rgba(246,212,138,.8));";
      case 3: return base + "background:radial-gradient(circle at 36% 30%,#e0a884,#9a5c3a 58%,#5c3320);clip-path:polygon(24% 16%,62% 6%,92% 30%,88% 72%,56% 94%,16% 78%,8% 42%);";
      case 4: return base + "background:radial-gradient(circle at 38% 32%,#ffd0a0,#e07a34 58%,#9a3f14);border-radius:50%;box-shadow:inset -6px -6px 10px rgba(0,0,0,.28);";
      case 5: return base + "background:radial-gradient(circle at 36% 30%,#c8f5e4,#3fae90 58%,#1b5f6e);border-radius:50%;box-shadow:inset -6px -6px 10px rgba(0,0,0,.28);";
      default: return base + "background:radial-gradient(circle,#fffbe0,#ffc23d 58%,#d9751a);border-radius:50%;box-shadow:0 0 12px rgba(255,196,70,.8);";
    }
  }
  var MOTHER_GLYPH = "width:46px;height:46px;position:relative;z-index:1;background:linear-gradient(180deg,#fff3c4,#f2b53a);clip-path:polygon(58% 0,16% 56%,46% 56%,34% 100%,86% 40%,54% 40%);filter:drop-shadow(0 0 8px rgba(246,212,138,.9));";

  /* ---------------- 任务 / 金币 ---------------- */
  function tasksOfVolume() { return state.volume === 1 ? TASKS_V1 : TASKS_V2; }
  function emitMake(kind, lv) {
    tasksOfVolume().forEach(function (t) {
      if (state.done[t.id]) return;
      var ok = false;
      if (t.lv) ok = kind === "dust" && lv >= t.lv;
      else if (t.keys) ok = t.keys.indexOf("make:" + kind) >= 0;
      if (!ok) return;
      state.done[t.id] = true;
      if (t.gold > 0) {
        state.gold += t.gold;
        toast("任务完成：" + t.title + "  金币 +" + t.gold, 1800);
      } else {
        toast("任务完成：" + t.title, 1500);
      }
    });
  }
  function dropGold(nl) {
    var g = 0;
    if (nl >= 4) g = nl === 4 ? 2 : nl === 5 ? 4 : 8;
    else if (nl === 2) { if (Math.random() < 0.30) g = 1; }
    else if (nl === 3) { if (Math.random() < 0.50) g = 2; }
    if (g > 0) state.gold += g;
    return g;
  }

  /* ---------------- 渲染 ---------------- */
  var boardEl = $("board");
  var cellEls = [];
  function buildBoard() {
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        var d = document.createElement("div");
        d.className = "cell empty";
        d.dataset.idx = String(cellIndex(r, c));
        d.addEventListener("click", onCellClick);
        boardEl.appendChild(d);
        cellEls.push(d);
      }
    }
  }
  function renderBoard() {
    for (var i = 0; i < cellEls.length; i++) {
      var el = cellEls[i], cell = state.cells[i];
      if (!cell) continue;
      var html = "", cls = "cell";
      if (cell.t === "empty") cls += " empty";
      else if (cell.t === "frozen") {
        cls += " frozen";
        html = '<span class="lv">冰冻</span><span class="cnt" style="color:#d7ecff">同级合并</span>' +
               '<span class="glyph" style="' + glyphStyle("dust", 1) + '"></span>';
      } else if (cell.t === "mother") {
        var kind = cell.kind || "dust";
        cls += " mother" + (kind === "cell" ? " cellm" : kind === "nerve" ? " nerve" : kind === "vessel" ? " vessel" : "");
        var low = state.energy <= 0;
        var prod = production();
        var mname = kind === "dust" ? "母体" : itemName(kind, 1);
        html = '<span class="lv">' + mname + '</span><span class="cost">-1</span>' +
               '<span class="glyph" style="' + (kind === "dust" ? MOTHER_GLYPH : glyphStyle(kind, 1)) + (low ? ";opacity:.72" : "") + '"></span>' +
               '<span class="cnt' + (low ? " low" : "") + '">' + (low ? "--" : "×" + prod) + '</span>';
      } else if (cell.t === "item") {
        cls += " g" + cell.lv;
        if (selected === i) cls += " selected";
        html = '<span class="lv">' + itemName(cell.kind, cell.lv) + '</span>' +
               '<span class="glyph" style="' + glyphStyle(cell.kind, cell.lv) + '"></span>' +
               (cell.pop ? '<span class="cnt">★</span>' : "");
      }
      el.className = cls;
      el.innerHTML = html;
    }
  }
  function renderTop() {
    var cap = maxEnergy();
    $("goldVal").textContent = state.gold;
    $("lvTag").textContent = "Lv." + state.level;
    $("energyVal").textContent = state.energy + "/" + cap;
    $("gemVal").textContent = state.gems;
    var el = $("energyCd");
    if (state.energy >= cap) el.textContent = "能量已满";
    else {
      var now = Date.now();
      var passed = Math.max(0, now - state.lastEnergyAt);
      el.textContent = fmtCd(CONFIG.energy.regenMs - (passed % CONFIG.energy.regenMs)) + " 后 +1";
    }
    // 卷信息
    if (state.volume === 1) {
      $("volName").textContent = "第一卷 · 星球诞生";
      $("volSub").textContent = "1-1 星云凝聚 / 3 小卷";
      $("volText").textContent = "1-1 / 3 小卷";
    } else {
      $("volName").textContent = "第二卷 · 生命的诞生";
      $("volSub").textContent = "2-1 细胞的诞生 / 3 小卷";
      $("volText").textContent = "2-1 / 3 小卷";
    }
    // 任务进度
    var tasks = tasksOfVolume();
    var doneN = tasks.filter(function (t) { return state.done[t.id]; }).length;
    var cur = tasks.filter(function (t) { return !state.done[t.id]; })[0];
    $("taskTag").textContent = doneN + "/" + tasks.length;
    $("taskDesc").textContent = cur ? cur.title : "本卷任务已全部完成";
    $("taskBar").style.width = Math.round((doneN / tasks.length) * 100) + "%";
    $("eNow").textContent = state.energy;
    $("eMax").textContent = cap;
    $("shopGem").textContent = state.gems;
    $("taskGold").textContent = state.gold;
    var btn = $("btnNextVol");
    if (btn) btn.textContent = state.volume === 1 ? "进入第二卷 · 生命的诞生" : "返回第一卷";
  }
  function renderAll() { renderBoard(); renderTop(); }

  /* ---------------- 能量恢复 ---------------- */
  function tick() {
    var cap = maxEnergy(), now = Date.now();
    if (state.energy >= cap) {
      state.lastEnergyAt = now;
    } else {
      var elapsed = now - state.lastEnergyAt;
      if (elapsed >= CONFIG.energy.regenMs) {
        var gain = Math.floor(elapsed / CONFIG.energy.regenMs);
        state.energy = Math.min(cap, state.energy + gain);
        state.lastEnergyAt = state.energy >= cap ? now : state.lastEnergyAt + gain * CONFIG.energy.regenMs;
        save(); renderAll();
        return;
      }
    }
    renderTop();
  }

  /* ---------------- 棋盘交互 ---------------- */
  function emptyCellsFrom(originIdx) {
    var or = Math.floor(originIdx / COLS), oc = originIdx % COLS;
    var list = [];
    for (var i = 0; i < state.cells.length; i++) {
      if (state.cells[i].t === "empty") {
        var r = Math.floor(i / COLS), c = i % COLS;
        list.push({ i: i, d: Math.abs(r - or) + Math.abs(c - oc), r: r, c: c });
      }
    }
    list.sort(function (a, b) { return a.d - b.d || a.r - b.r || a.c - b.c; });
    return list;
  }
  function enqueueMotherTap(idx) {
    if (queue.length >= CONFIG.energy.tapBufferMax) return;
    queue.push(idx);
    if (!queueTimer) drainQueue();
  }
  function drainQueue() {
    queueTimer = null;
    if (!queue.length) return;
    var idx = queue.shift();
    var cell = state.cells[idx];
    if (!cell || cell.t !== "mother") { if (queue.length) queueTimer = setTimeout(drainQueue, CONFIG.energy.tapBufferMs); return; }
    if (state.energy <= 0) { queue.length = 0; renderAll(); toast("能量不足，用宝石补充能量吧"); openModal("modalEnergy"); return; }
    var empties = emptyCellsFrom(idx);
    if (!empties.length) { queue.length = 0; renderAll(); toast("棋盘已满，先合成腾出空格"); return; }
    var prod = Math.min(production(), empties.length);
    var kind = cell.kind || "dust";
    state.energy -= 1;
    if (state.energy >= maxEnergy()) state.lastEnergyAt = Date.now();
    for (var k = 0; k < prod; k++) {
      (function (target, delay) {
        setTimeout(function () {
          if (state.cells[target].t !== "empty") {
            var alt = emptyCellsFrom(idx).filter(function (e) { return state.cells[e.i].t === "empty"; })[0];
            if (!alt) return;
            target = alt.i;
          }
          state.cells[target] = { t: "item", kind: kind, lv: 1, pop: true };
          if (kind === "dust") state.maxLevel = Math.max(state.maxLevel, 1);
          emitMake(kind, 1);
          save(); renderAll();
          var el2 = cellEls[target];
          if (el2) { el2.classList.remove("pop"); void el2.offsetWidth; el2.classList.add("pop"); }
        }, delay);
      })(empties[k].i, k * CONFIG.energy.tapBufferMs);
    }
    toast("母体产出 ×" + prod + " " + itemName(kind, 1), 900);
    save(); renderAll();
    if (queue.length) queueTimer = setTimeout(drainQueue, CONFIG.energy.tapBufferMs);
  }

  function findRecipe(k1, k2) {
    for (var i = 0; i < RECIPES.length; i++) {
      var r = RECIPES[i];
      if ((r.a === k1 && r.b === k2) || (r.a === k2 && r.b === k1)) return r;
    }
    return null;
  }

  function onCellClick(ev) {
    var idx = Number(ev.currentTarget.dataset.idx);
    var cell = state.cells[idx];
    if (!cell || cell.t === "empty") {
      if (selected !== -1) { selected = -1; renderBoard(); toast("部件不能移动，只能与同种同级或配方匹配部件合并", 1500); }
      return;
    }
    if (cell.t === "mother") { enqueueMotherTap(idx); return; }
    if (cell.t === "frozen") {
      // 冰冻格不能被点亮（不消耗能量解冻），也不能移动物品；只能由同等级部件合并解除（冰冻内容视为 碎石子 Lv1）
      if (selected === -1) { toast("冰冻格不能点亮：需用同等级部件合并解冻（碎石子 Lv1）", 1600); return; }
      var fs = state.cells[selected];
      if (!fs || fs.t !== "item") { selected = -1; renderBoard(); return; }
      if (fs.kind === "dust" && fs.lv === 1) {
        state.cells[selected] = { t: "empty" };
        state.cells[idx] = { t: "item", kind: "dust", lv: 2, pop: true };
        state.maxLevel = Math.max(state.maxLevel, 2);
        var fgold = dropGold(2);
        emitMake("dust", 2);
        selected = -1;
        toast("合并解除冰冻：合成「星尘」（Lv2）" + (fgold > 0 ? " · 金币 +" + fgold : ""), 1500);
        save(); renderAll();
        var fel = cellEls[idx]; fel.classList.remove("pop"); void fel.offsetWidth; fel.classList.add("pop");
        return;
      }
      toast("冰冻格需要与同等级部件合并解冻：碎石子 Lv1");
      return;
    }
    // 部件：选中 → 同级合成 / 配方合成
    if (selected === -1) { selected = idx; renderBoard(); return; }
    if (selected === idx) { selected = -1; renderBoard(); return; }
    var a = state.cells[selected];
    if (!a || a.t !== "item") { selected = idx; renderBoard(); return; }

    // 1) 同种同级 → 升级
    if (a.kind === cell.kind && a.lv === cell.lv && a.lv < maxLvOf(a.kind)) {
      var nl = cell.lv + 1;
      state.cells[selected] = { t: "empty" };
      state.cells[idx] = { t: "item", kind: cell.kind, lv: nl, pop: true };
      if (cell.kind === "dust") state.maxLevel = Math.max(state.maxLevel, nl);
      var g = cell.kind === "dust" ? dropGold(nl) : 0;
      emitMake(cell.kind, nl);
      selected = -1;
      if (g > 0) toast("合成「" + itemName(cell.kind, nl) + "」成功 · 金币 +" + g, 1400);
      else toast("合成「" + itemName(cell.kind, nl) + "」成功", 1000);
      save(); renderAll();
      var ce = cellEls[idx]; ce.classList.remove("pop"); void ce.offsetWidth; ce.classList.add("pop");
      return;
    }

    // 2) 不同子件 → 按配方匹配合成物种
    if (a.kind !== cell.kind && a.lv === 1 && cell.lv === 1) {
      var r = findRecipe(a.kind, cell.kind);
      if (r) {
        state.cells[selected] = { t: "empty" };
        state.cells[idx] = { t: "item", kind: r.out, lv: 1, pop: true };
        state.gold += r.gold;
        emitMake(r.out, 1);
        selected = -1;
        toast("合成「" + r.name + "」成功 · 金币 +" + r.gold, 1600);
        save(); renderAll();
        var re = cellEls[idx]; re.classList.remove("pop"); void re.offsetWidth; re.classList.add("pop");
        return;
      }
      toast("「" + itemName(a.kind, a.lv) + "」与「" + itemName(cell.kind, cell.lv) + "」无法合成\n线虫 = 细胞 + 神经；环节动物 = 线虫 + 血管", 1900);
      selected = idx; renderBoard(); return;
    }

    if (a.kind === cell.kind && a.lv !== cell.lv) {
      toast("需要两个同级的「" + itemName(a.kind, a.lv) + "」才能合成");
    } else if (a.lv > 1 || cell.lv > 1) {
      toast("配方合成需要 Lv1 的基础子件");
    }
    selected = idx; renderBoard();
  }

  /* ---------------- 弹窗 ---------------- */
  function openModal(id) {
    $("mask").classList.remove("hidden");
    ["modalEnergy", "modalShop", "modalUpgrade", "modalTasks", "modalTree"].forEach(function (m) {
      $(m).classList.toggle("hidden", m !== id);
    });
    if (id === "modalEnergy") renderTopup();
    if (id === "modalShop") renderShop();
    if (id === "modalUpgrade") renderUpgrade();
    if (id === "modalTasks") renderTasks();
    if (id === "modalTree") renderTree();
  }
  function closeModal() {
    $("mask").classList.add("hidden");
    ["modalEnergy", "modalShop", "modalUpgrade", "modalTasks", "modalTree"].forEach(function (m) {
      $(m).classList.add("hidden");
    });
    if (returnToEnergy) { returnToEnergy = false; openModal("modalEnergy"); }
  }
  function renderTopup() {
    var cap = maxEnergy(), box = $("topupList");
    box.innerHTML = "";
    CONFIG.topup.forEach(function (t) {
      var real = Math.min(t.energy, cap - state.energy);
      var lack = state.gems < t.gems;
      var b = document.createElement("button");
      b.className = "opt" + (lack ? " disabled" : "");
      b.innerHTML = '<span class="ico-gem"></span>' +
        '<span class="opt-main"><b>' + t.gems + ' 宝石 → +' + t.energy + ' 能量</b>' +
        '<small>' + (real > 0 ? "本次实际增加 +" + real + "（不超过上限 " + cap + "）" : "能量已满，无需补充") + '</small></span>' +
        '<span class="price">' + (lack ? "宝石不足 · 去充值" : (real > 0 ? "补充" : "已满")) + '</span>';
      b.addEventListener("click", function () {
        if (lack) { returnToEnergy = true; openModal("modalShop"); return; }
        if (real <= 0) { toast("能量已满"); return; }
        state.gems -= t.gems;
        state.energy = Math.min(cap, state.energy + t.energy);
        if (state.energy >= cap) state.lastEnergyAt = Date.now();
        save(); renderAll();
        toast("能量 +" + real);
        openModal("modalEnergy");
      });
      box.appendChild(b);
    });
  }
  function renderShop() {
    var box = $("skuList");
    box.innerHTML = "";
    CONFIG.skus.forEach(function (s) {
      var dbl = !state.firstBuyUsed;
      var b = document.createElement("button");
      b.className = "opt";
      b.innerHTML = '<span class="ico-gem"></span>' +
        '<span class="opt-main"><b>' + s.gems + ' 宝石' + (dbl ? '<span class="tag">首购双倍</span>' : '') + '</b>' +
        '<small>宝石可用于补充能量' + (dbl ? '，本次到账 ' + s.gems * 2 + ' 宝石' : '') + '</small></span>' +
        '<span class="price">¥' + s.price + '</span>';
      b.addEventListener("click", function () {
        var got = dbl ? s.gems * 2 : s.gems;
        state.gems += got;
        state.firstBuyUsed = true;
        save(); renderAll();
        toast("模拟购买成功：宝石 +" + got, 1600);
        renderShop();
      });
      box.appendChild(b);
    });
  }
  function renderUpgrade() {
    var L = state.level, next = Math.min(CONFIG.level.max, L + 1);
    var cost = CONFIG.level.upgradeGold(L);
    var gateLv = L === 1 && state.maxLevel < 6;
    $("upLv").textContent = "Lv." + L + (L >= CONFIG.level.max ? "（已满级）" : " → Lv." + next);
    $("upCap").textContent = L >= CONFIG.level.max ? maxEnergy() + "（已满）" : maxEnergy() + " → " + (maxEnergy() + CONFIG.energy.maxPerLevel);
    $("upProd").textContent = L >= CONFIG.level.max ? "×" + production() : "×" + production() + " → ×" + CONFIG.level.production(next);
    $("upCost").textContent = L >= CONFIG.level.max ? "已满级" : cost + " 金币";
    var note = $("upNote");
    if (L === 1 && !state.wtUnlocked) {
      note.textContent = gateLv
        ? "第一卷门槛：先点亮太阳系（Lv6，当前 Lv" + state.maxLevel + "）；点亮时任务奖励 + 高等级必得掉落刚好攒够 20 金币，升级后开放世界树。"
        : "已点亮太阳系：升级后开放世界树界面（第一卷收尾）。";
      note.className = "up-note warn";
    } else {
      note.textContent = "第二卷起升级金币来自任务奖励，不再以金币作为卷进度门槛。";
      note.className = "up-note";
    }
    var btn = $("btnUpgrade");
    var blocked = L >= CONFIG.level.max || gateLv || state.gold < cost;
    btn.disabled = blocked;
    if (L >= CONFIG.level.max) btn.textContent = "已满级";
    else if (gateLv) btn.textContent = "需先点亮太阳系（Lv6）";
    else if (state.gold < cost) btn.textContent = "金币不足（还差 " + (cost - state.gold) + "）";
    else if (L === 1) btn.textContent = "升级 · " + cost + " 金币 · 开放世界树";
    else btn.textContent = "升级 · " + cost + " 金币";
  }
  function renderTasks() {
    var v = state.volume, tasks = tasksOfVolume(), box = $("taskList");
    $("taskVolTag").textContent = v === 1 ? "第一卷" : "第二卷";
    $("taskSub").textContent = v === 1
      ? "任务奖励 6×1 + Lv4/5/6 必得 2/4/8 = 20 金币，刚好满足 Lv1→Lv2 升级费（20×1）；升级即开放世界树"
      : "第二卷起任务奖励金币，不再以金币作为卷进度门槛 · 物种需用匹配的子件合成";
    box.innerHTML = "";
    var curShown = false;
    tasks.forEach(function (t) {
      var done = !!state.done[t.id];
      var cur = !done && !curShown;
      if (cur) curShown = true;
      var d = document.createElement("div");
      d.className = "task-item" + (done ? " done" : "") + (cur ? " current" : "");
      d.innerHTML = '<span class="tick">' + (done ? "✓" : "") + '</span>' +
        '<span class="t-main">' + t.title + '</span>' +
        '<span class="t-gold">+' + t.gold + ' 金币</span>';
      box.appendChild(d);
    });
    $("taskGold").textContent = state.gold;
  }
  function renderTree() {
    var box = $("treeList");
    box.innerHTML = "";
    if (!state.wtUnlocked) {
      var lock = document.createElement("div");
      lock.className = "tree-node locked";
      lock.innerHTML = '<span class="n-ico">锁</span><span class="n-main"><b>世界树尚未开放</b><small>完成第一卷：点亮太阳系（Lv6）并升级领地后开放</small></span><span class="n-state">未开放</span>';
      box.appendChild(lock);
      $("btnNextVol").classList.add("hidden");
      return;
    }
    $("btnNextVol").classList.remove("hidden");
    var nodes = [
      { cls: "", ico: "细", name: "细胞母体", desc: "只产出「细胞」，可同级合成 细胞 Lv2/Lv3", state: "已激活" },
      { cls: "neuron", ico: "神", name: "神经母体", desc: "只产出「神经」，可同级合成 神经 Lv2/Lv3", state: "已激活" },
      { cls: "vessel", ico: "血", name: "血管母体", desc: "只产出「血管」，可同级合成 血管 Lv2/Lv3", state: "已激活" },
      { cls: "species", ico: "虫", name: "线虫", desc: "配方：细胞 Lv1 + 神经 Lv1 → 线虫", state: state.done["v2-3"] ? "已合成" : "未合成" },
      { cls: "species", ico: "环", name: "环节动物", desc: "配方：线虫 Lv1 + 血管 Lv1 → 环节动物", state: state.done["v2-5"] ? "已合成" : "未合成" }
    ];
    nodes.forEach(function (n) {
      var d = document.createElement("div");
      d.className = "tree-node " + n.cls;
      d.innerHTML = '<span class="n-ico">' + n.ico + '</span><span class="n-main"><b>' + n.name + '</b><small>' + n.desc + '</small></span><span class="n-state">' + n.state + '</span>';
      box.appendChild(d);
    });
  }

  /* ---------------- 卷切换 ---------------- */
  function enterVolume(v) {
    if (v === state.volume) { closeModal(); return; }
    if (v === 2) {
      state.vol1Backup = state.cells;
      state.cells = buildVol2();
      state.volume = 2;
    } else {
      state.cells = state.vol1Backup || buildVol1();
      state.vol1Backup = null;
      state.volume = 1;
    }
    selected = -1;
    queue.length = 0;
    save(); renderAll(); closeModal();
    toast(v === 2 ? "进入第二卷 · 生命的诞生" : "返回第一卷 · 星球诞生", 1400);
  }

  /* ---------------- 事件绑定 ---------------- */
  function bind() {
    $("btnGold").addEventListener("click", function () { openModal("modalUpgrade"); });
    $("btnEnergy").addEventListener("click", function () { openModal("modalEnergy"); });
    $("btnGem").addEventListener("click", function () { openModal("modalShop"); });
    $("btnShop").addEventListener("click", function () { openModal("modalShop"); });
    $("panel").addEventListener("click", function () { openModal("modalTasks"); });
    $("mask").addEventListener("click", function (e) { if (e.target === $("mask")) closeModal(); });
    document.querySelectorAll("[data-close]").forEach(function (b) { b.addEventListener("click", closeModal); });
    $("btnNextVol").addEventListener("click", function () { enterVolume(state.volume === 1 ? 2 : 1); });
    $("btnUpgrade").addEventListener("click", function () {
      var L = state.level;
      if (L >= CONFIG.level.max) return;
      var cost = CONFIG.level.upgradeGold(L);
      if (L === 1 && state.maxLevel < 6) { toast("需先点亮太阳系（Lv6）"); return; }
      if (state.gold < cost) { toast("金币不足"); return; }
      state.gold -= cost;
      state.level = L + 1;
      if (state.energy >= maxEnergy()) state.lastEnergyAt = Date.now();
      if (L === 1 && !state.wtUnlocked) {
        state.wtUnlocked = true;
        save(); renderAll();
        toast("升级成功！世界树界面已开放", 1600);
        openModal("modalTree");
        return;
      }
      save(); renderAll();
      toast("升级成功！能量上限 +" + CONFIG.energy.maxPerLevel, 1400);
      openModal("modalUpgrade");
    });
    document.querySelectorAll(".nav-item").forEach(function (b) {
      b.addEventListener("click", function () {
        var k = b.dataset.nav;
        if (k === "merge") { closeModal(); return; }
        if (k === "tree") {
          if (!state.wtUnlocked) { toast("世界树尚未开放：完成第一卷并升级后解锁", 1600); return; }
          openModal("modalTree"); return;
        }
        if (k === "shop") openModal("modalShop");
      });
    });
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "hidden") save(); else tick();
    });
    window.addEventListener("pagehide", save);
  }

  function fit() {
    var stage = $("stage");
    var s = Math.min(window.innerWidth / 720, window.innerHeight / 1280);
    stage.style.transform = "scale(" + s + ")";
  }

  function initStars() {
    var box = $("stars"), html = "";
    var rnd = 1234567;
    function rand() { rnd = (rnd * 1103515245 + 12345) % 2147483648; return rnd / 2147483648; }
    for (var i = 0; i < 90; i++) {
      var x = Math.round(rand() * 720), y = Math.round(rand() * 1280);
      var r = rand() < 0.85 ? 1 : 2, o = (0.25 + rand() * 0.6).toFixed(2);
      html += '<i style="left:' + x + 'px;top:' + y + 'px;width:' + r + 'px;height:' + r + 'px;opacity:' + o + '"></i>';
    }
    box.innerHTML = html;
  }

  clampEnergy();
  initStars();
  buildBoard();
  bind();
  fit();
  window.addEventListener("resize", fit);
  renderAll();
  setInterval(tick, 500);
})();
