/* 拾光·世界树 V2.1 — 合成界面可交互试玩原型
 * 规则基线：能量上限 40+4×(L-1)，每 60s +1，离线累计上限 8h；母体点击 -1 能量，产出 1+floor((L-1)/3)；
 * 宝石补能三档 10→10 / 20→24 / 40→56；升级 20×L 金币；能量 0 或棋盘满不扣能量并弹引导。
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
  var NAMES = { 1: "碎石子", 2: "星尘", 3: "陨石", 4: "原行星", 5: "行星", 6: "太阳系" };
  var SAVE_KEY = "lumenv21.prototype.v1";

  var state = {
    gold: CONFIG.initial.gold,
    energy: CONFIG.initial.energy,
    gems: CONFIG.initial.gems,
    level: CONFIG.initial.level,
    lastEnergyAt: Date.now(),
    firstBuyUsed: false,
    maxLevel: 1,
    cells: []
  };
  var selected = -1;
  var queue = [];           // 待结算的母体产出
  var queueTimer = null;
  var toastTimer = null;
  var returnToEnergy = false;

  /* ---------------- 存档 ---------------- */
  function save() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
  }
  function load() {
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      var s = JSON.parse(raw);
      if (!s || !Array.isArray(s.cells) || s.cells.length !== COLS * ROWS) return;
      Object.keys(state).forEach(function (k) { if (k in s) state[k] = s[k]; });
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
  function parseRows(rows) {
    var cells = [];
    for (var c = 0; c < COLS * ROWS; c++) cells.push({ t: "empty" });
    rows.forEach(function (line, r) {
      for (var x = 0; x < COLS; x++) {
        var ch = line.charAt(x);
        if (ch === "F") cells[cellIndex(r, x)] = { t: "frozen" };
        else if (ch === "M") cells[cellIndex(r, x)] = { t: "mother", cost: 1 };
      }
    });
    return cells;
  }
  if (!localStorage.getItem(SAVE_KEY)) state.cells = parseRows(ROWS_V1);
  load();
  if (!state.cells.length) state.cells = parseRows(ROWS_V1);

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
  function glyphStyle(kind) {
    var base = "width:46px;height:46px;position:relative;z-index:1;";
    switch (kind) {
      case "mother": return base + "background:linear-gradient(180deg,#fff3c4,#f2b53a);clip-path:polygon(58% 0,16% 56%,46% 56%,34% 100%,86% 40%,54% 40%);filter:drop-shadow(0 0 8px rgba(246,212,138,.9));";
      case "frozen": return base + "background:radial-gradient(circle at 40% 34%,#dff2ff,#7fb6e6 60%,#3f75b8);clip-path:polygon(28% 12%,72% 6%,92% 42%,80% 84%,44% 94%,10% 66%,14% 32%);opacity:.9;";
      case 1: return base + "background:radial-gradient(circle at 40% 32%,#cfd6e4,#7c88a3 62%,#4c556c);clip-path:polygon(28% 12%,72% 6%,92% 42%,80% 84%,44% 94%,10% 66%,14% 32%);";
      case 2: return base + "background:radial-gradient(circle,#fff6cf,#f4c858 62%,#b98524);clip-path:polygon(50% 0,61% 32%,95% 36%,69% 58%,78% 93%,50% 73%,22% 93%,31% 58%,5% 36%,39% 32%);filter:drop-shadow(0 0 6px rgba(246,212,138,.8));";
      case 3: return base + "background:radial-gradient(circle at 36% 30%,#e0a884,#9a5c3a 58%,#5c3320);clip-path:polygon(24% 16%,62% 6%,92% 30%,88% 72%,56% 94%,16% 78%,8% 42%);";
      case 4: return base + "background:radial-gradient(circle at 38% 32%,#ffd0a0,#e07a34 58%,#9a3f14);border-radius:50%;box-shadow:inset -6px -6px 10px rgba(0,0,0,.28);";
      case 5: return base + "background:radial-gradient(circle at 36% 30%,#c8f5e4,#3fae90 58%,#1b5f6e);border-radius:50%;box-shadow:inset -6px -6px 10px rgba(0,0,0,.28);";
      default: return base + "background:radial-gradient(circle,#fffbe0,#ffc23d 58%,#d9751a);border-radius:50%;box-shadow:0 0 12px rgba(255,196,70,.8);";
    }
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
      var html = "";
      var cls = "cell";
      if (cell.t === "empty") cls += " empty";
      else if (cell.t === "frozen") {
        cls += " frozen";
        html = '<span class="lv">冰冻</span><span class="cnt" style="color:#d7ecff">需 1 能量</span>' +
               '<span class="glyph" style="' + glyphStyle("frozen") + '"></span>';
      } else if (cell.t === "mother") {
        cls += " mother";
        var low = state.energy <= 0;
        var prod = production();
        html = '<span class="lv">母体</span><span class="cost">-1</span>' +
               '<span class="glyph" style="' + glyphStyle("mother") + (low ? ";opacity:.72" : "") + '"></span>' +
               '<span class="cnt' + (low ? " low" : "") + '">' + (low ? "--" : "×" + prod) + '</span>';
      } else if (cell.t === "item") {
        cls += " g" + cell.lv;
        if (selected === i) cls += " selected";
        html = '<span class="lv">' + NAMES[cell.lv] + '</span>' +
               '<span class="glyph" style="' + glyphStyle(cell.lv) + '"></span>' +
               (cell.pop ? '<span class="cnt">★</span>' : "");
      }
      if (el.className !== cls) el.className = cls;
      if (el.dataset.sig !== cls + (cell.t === "item" ? cell.lv : "")) {
        el.innerHTML = html;
        el.dataset.sig = cls + (cell.t === "item" ? cell.lv : "");
      } else if (cell.t === "mother" || cell.t === "frozen") {
        el.innerHTML = html;
      }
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
    // 任务进度
    var p = state.maxLevel;
    $("taskTag").textContent = p + "/6";
    $("taskBar").style.width = Math.round((p / 6) * 100) + "%";
    $("taskDesc").textContent = p >= 6 ? "已点亮「太阳系」，可继续合成获取金币" : "点亮冰冻碎石子，合成到「太阳系」";
    $("eNow").textContent = state.energy;
    $("eMax").textContent = cap;
    $("shopGem").textContent = state.gems;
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
        save();
        renderAll();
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
          state.cells[target] = { t: "item", lv: 1, pop: true };
          state.maxLevel = Math.max(state.maxLevel, 1);
          save(); renderAll();
          var el = cellEls[target];
          if (el) { el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop"); }
        }, delay);
      })(empties[k].i, k * CONFIG.energy.tapBufferMs);
    }
    toast("母体产出 ×" + prod + " 碎石子", 900);
    save(); renderAll();
    if (queue.length) queueTimer = setTimeout(drainQueue, CONFIG.energy.tapBufferMs);
  }

  function onCellClick(ev) {
    var idx = Number(ev.currentTarget.dataset.idx);
    var cell = state.cells[idx];
    if (!cell || cell.t === "empty") return;
    if (cell.t === "mother") { enqueueMotherTap(idx); return; }
    if (cell.t === "frozen") {
      if (state.energy <= 0) { toast("能量不足，用宝石补充能量吧"); openModal("modalEnergy"); return; }
      state.energy -= 1;
      if (state.energy >= maxEnergy()) state.lastEnergyAt = Date.now();
      state.cells[idx] = { t: "item", lv: 1, pop: true };
      state.maxLevel = Math.max(state.maxLevel, 1);
      save(); renderAll();
      var el = cellEls[idx]; el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop");
      return;
    }
    // 已解冻的部件：选中 → 点击同级合成
    if (selected === -1) { selected = idx; renderBoard(); return; }
    if (selected === idx) { selected = -1; renderBoard(); return; }
    var a = state.cells[selected];
    if (a && a.t === "item" && a.lv === cell.lv) {
      if (cell.lv >= 6) { toast("「太阳系」已是本卷最终形态"); selected = -1; renderBoard(); return; }
      var nl = cell.lv + 1;
      state.cells[selected] = { t: "empty" };
      state.cells[idx] = { t: "item", lv: nl, pop: true };
      state.maxLevel = Math.max(state.maxLevel, nl);
      var from = selected; selected = -1;
      if (nl === 6) {
        state.gold += 12;
        toast("合成「太阳系」成功！金币 +12", 1600);
      } else {
        toast("合成「" + NAMES[nl] + "」成功", 1000);
      }
      save(); renderAll();
      var ce = cellEls[idx]; ce.classList.remove("pop"); void ce.offsetWidth; ce.classList.add("pop");
      return;
    }
    if (a && a.t === "item" && a.lv !== cell.lv) {
      toast("需要两个同级的「" + NAMES[a.lv] + "」才能合成");
      selected = idx; renderBoard(); return;
    }
    selected = idx; renderBoard();
  }

  /* ---------------- 弹窗 ---------------- */
  function openModal(id) {
    $("mask").classList.remove("hidden");
    ["modalEnergy", "modalShop", "modalUpgrade"].forEach(function (m) { $(m).classList.toggle("hidden", m !== id); });
    if (id === "modalEnergy") renderTopup();
    if (id === "modalShop") renderShop();
    if (id === "modalUpgrade") renderUpgrade();
  }
  function closeModal() {
    $("mask").classList.add("hidden");
    ["modalEnergy", "modalShop", "modalUpgrade"].forEach(function (m) { $(m).classList.add("hidden"); });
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
    $("upLv").textContent = "Lv." + L + (L >= CONFIG.level.max ? "（已满级）" : " → Lv." + next);
    $("upCap").textContent = L >= CONFIG.level.max ? maxEnergy() + "（已满）" : maxEnergy() + " → " + (maxEnergy() + CONFIG.energy.maxPerLevel);
    $("upProd").textContent = L >= CONFIG.level.max ? "×" + production() : "×" + production() + " → ×" + CONFIG.level.production(next);
    $("upCost").textContent = L >= CONFIG.level.max ? "已满级" : cost + " 金币";
    var btn = $("btnUpgrade");
    btn.disabled = L >= CONFIG.level.max || state.gold < cost;
    btn.textContent = L >= CONFIG.level.max ? "已满级" : (state.gold < cost ? "金币不足（还差 " + (cost - state.gold) + "）" : "升级 · " + cost + " 金币");
  }

  /* ---------------- 绑定 ---------------- */
  function bind() {
    $("btnGold").addEventListener("click", function () { openModal("modalUpgrade"); });
    $("btnEnergy").addEventListener("click", function () { openModal("modalEnergy"); });
    $("btnGem").addEventListener("click", function () { openModal("modalShop"); });
    $("btnShop").addEventListener("click", function () { openModal("modalShop"); });
    $("mask").addEventListener("click", function (e) { if (e.target === $("mask")) closeModal(); });
    document.querySelectorAll("[data-close]").forEach(function (b) { b.addEventListener("click", closeModal); });
    $("btnUpgrade").addEventListener("click", function () {
      var L = state.level;
      if (L >= CONFIG.level.max) return;
      var cost = CONFIG.level.upgradeGold(L);
      if (state.gold < cost) { toast("金币不足"); return; }
      state.gold -= cost;
      state.level = L + 1;
      if (state.energy >= maxEnergy()) state.lastEnergyAt = Date.now();
      save(); renderAll();
      toast("升级成功！能量上限 +" + CONFIG.energy.maxPerLevel, 1400);
      openModal("modalUpgrade");
    });
    document.querySelectorAll(".nav-item").forEach(function (b) {
      b.addEventListener("click", function () {
        var k = b.dataset.nav;
        if (k === "merge") { closeModal(); return; }
        if (k === "tree") { toast("世界树系统将在后续版本开放"); return; }
        if (k === "shop") { openModal("modalShop"); }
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
