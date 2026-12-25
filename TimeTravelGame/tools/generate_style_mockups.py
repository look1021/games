# -*- coding: utf-8 -*-
"""生成《拾光·世界树》V2 界面风格图（style/01..06）。运行：python3 tools/generate_style_mockups.py"""
import os
import sys
import math
import random
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mockup_lib import Canvas, C, rgba, mix, get_font
from mockup_icons import icon, Tile, ic_snow
from mockup_tree import draw_tree, spark
from mockup_ui import (space_bg, glass, pill, gold_button, topbar, plus_badge, volume_bar, hint_bar,
                       bottom_nav, status_text, board, grid_cell, cell_rect, nav_glyph)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STYLE_DIR = os.path.join(ROOT, "style")
os.makedirs(STYLE_DIR, exist_ok=True)

# 第一卷初始棋盘（§8.2）
ROWS_V1 = ["....FFF", "....MFF", "....FFF", "....FFF", "....FFF", "...FFFF", "....FFF", "..FFFFF", "...FFFF"]


def finish_portrait(c, name, title, desc, right="720×1280 · 2× 超采样"):
    """720×1280 逻辑画布 → 1080×1920 + 72px 说明条。"""
    art = c.img.resize((1080, 1920), Image.LANCZOS)
    out = Image.new("RGB", (1080, 1992), (4, 6, 15))
    out.paste(art.convert("RGB"), (0, 0))
    add_caption(out, 1080, 1920, 72, title, desc, right=right)
    out.save(os.path.join(STYLE_DIR, name), "PNG", optimize=True)
    print("saved", name, out.size)


def finish_landscape(c, name, art_w, art_h, title, desc, right=""):
    art = c.img.resize((art_w, art_h), Image.LANCZOS)
    out = Image.new("RGB", (art_w, art_h + 72), (4, 6, 15))
    out.paste(art.convert("RGB"), (0, 0))
    add_caption(out, art_w, art_h, 72, title, desc, right=right, base=26)
    out.save(os.path.join(STYLE_DIR, name), "PNG", optimize=True)
    print("saved", name, out.size)


def add_caption(img, w, y0, h, title, desc, right="", base=30):
    d = ImageDraw.Draw(img)
    d.rectangle([0, y0, w, y0 + h], fill=(4, 6, 15))
    d.line([(0, y0), (w, y0)], fill=(40, 50, 84), width=1)
    f1 = get_font("sans", "bold", base)
    d.text((base, y0 + h / 2), title, font=f1, fill=rgba(C["gold"], 1.0), anchor="lm")
    tw = f1.getlength(title)
    d.line([(base + tw + 12, y0 + 14), (base + tw + 12, y0 + h - 14)], fill=rgba(C["gold"], 0.35), width=2)
    desc_x = base + tw + 26
    rw = 0
    if right:
        f3 = get_font("sans", "regular", base - 10)
        rw = f3.getlength(right)
        d.text((w - base, y0 + h / 2), right, font=f3, fill=rgba(C["text_dim"], 0.85), anchor="rm")
    limit = w - base - (rw + 18 if right else 0) - desc_x
    fs = base - 6
    f2 = get_font("sans", "regular", fs)
    while fs > 16 and f2.getlength(desc) > limit:
        fs -= 1
        f2 = get_font("sans", "regular", fs)
    if f2.getlength(desc) > limit:
        t = desc
        while t and f2.getlength(t + "…") > limit:
            t = t[:-1]
        desc = t + "…"
    d.text((desc_x, y0 + h / 2), desc, font=f2, fill=rgba(C["text"], 0.86), anchor="lm")


def cells_from_rows(rows):
    cells = {}
    for r, row in enumerate(rows):
        for ci, ch in enumerate(row):
            if ch == "F":
                cells[(r, ci)] = dict(kind="frozen", icon_name="rock")
            elif ch == "M":
                cells[(r, ci)] = dict(kind="mother", icon_name="lightning")
    return cells


def task_card(c, x0, y0, w=340, h=96, icon_name="earth", title="地球图案", progress="0/1",
              sub="合出 Lv5 地球，自动提交", reward="金币80 · 宝石20", label="地球"):
    c.rrect(x0, y0, x0 + w, y0 + h, 20, fill=rgba((11, 18, 48), 0.72), outline=rgba(C["gold"], 0.18), width=1.0)
    # 成果图案区
    icx, icy = x0 + 54, y0 + 48
    c.radial_light(icx, icy, 48, C["ice"], strength=0.22)
    icon(c, icon_name, icx, icy, 84)
    # 奖励条（叠加在图案底部 26px 之上）
    bx0, bx1 = icx - 50, icx + 50
    by0, by1 = y0 + 64, y0 + 90
    c.rrect(bx0, by0, bx1, by1, 13, fill=rgba(C["gold"], 0.20), outline=rgba(C["gold"], 0.55), width=1.0)
    c.text((bx0 + bx1) / 2, (by0 + by1) / 2, reward, 12.5, rgba(C["gold"], 0.98), weight="bold", anchor="mm")
    # 右侧信息
    c.text(x0 + 176, y0 + 24, title, 20, C["text"], weight="bold", anchor="lm")
    c.text(x0 + 176, y0 + 54, progress, 20, C["gold"], weight="bold", anchor="lm")
    c.text(x0 + 176, y0 + 78, sub, 12, rgba(C["text_dim"], 0.9), anchor="lm")


def tree_panel(c, stage=0, title="世界树 · 黑暗种子", x0=24, y0=132, x1=328, y1=332):
    glass(c, x0, y0, x1, y1, r=24, alpha=0.82)
    c.text(x0 + 20, y0 + 20, title, 16, C["gold"], weight="bold", anchor="lm")
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2 + 4
    draw_tree(c, cx, cy, 236, 104, stage)
    for i in range(5):
        dx = cx - 32 + i * 16
        if i <= stage:
            c.ell(dx, y1 - 16, 4, 4, fill=C["gold"])
        else:
            c.ell(dx, y1 - 16, 4, 4, fill=rgba(C["text_dim"], 0.35))


def task_panel(c, tasks):
    glass(c, 340, 132, 696, 332, r=24, alpha=0.82)
    if not tasks:
        c.text(518, 224, "本卷任务全部完成", 18, rgba(C["text_dim"], 0.9), anchor="mm")
        icon(c, "check", 518, 262, 26)
        return
    for i, t in enumerate(tasks[:2]):
        task_card(c, 348, 140 + i * 104, **t)


# ============================================================
# 02 合成界面（第一卷引导 T4：目标式自由合成）
# ============================================================
def scene_merge():
    c = Canvas(720, 1280, s=2)
    space_bg(c, seed=11)
    topbar(c, gold=0, energy=27, emax=40, gems=30, level=1, countdown="00:42 后 +1")
    volume_bar(c, "第一卷", "星球诞生", cur=1, total=3, done=0)
    tree_panel(c, stage=0, title="世界树 · 黑暗种子")
    task_panel(c, [dict(icon_name="earth", title="地球图案", progress="0/1",
                        sub="合出 Lv5 地球，自动提交", reward="金币80 · 宝石20")])

    cells = cells_from_rows(ROWS_V1)
    # 引导进度：T1 点击母体 → (1,3) 碎石子；T4 又生成 2 个碎石子；合成消耗部分冰冻格
    cells.pop((1, 5))
    cells.pop((0, 5))
    cells.pop((2, 5))
    cells.pop((3, 5))
    cells[(1, 3)] = dict(kind="part", icon_name="rock", level=1)
    cells[(0, 3)] = dict(kind="part", icon_name="rock", level=1)
    cells[(1, 4)] = dict(kind="mother", icon_name="lightning")
    cells[(1, 5)] = dict(kind="part", icon_name="stardust", level=2, selected=True)
    # 母体脉动金框
    x0, y0, x1, y1 = cell_rect(1, 4)
    lay = c.layer()
    c.rrect(x0 - 3, y0 - 3, x1 + 3, y1 + 3, 20, outline=rgba(C["gold"], 0.9), width=3.2, layer=lay)
    c.compose(lay, blur=7)

    board(c, cells)
    hint_bar(c, "继续合成：两块同类同级升一级。做出 Lv3「宇宙大爆炸」！")
    bottom_nav(c, active="merge", cards_unlocked=False)
    status_text(c, "Lv.1 · 产出 ×1")
    finish_portrait(c, "02-merge-scene.png",
                    "02 · 合成界面 MergeScene",
                    "引导 T4：母体闪电已解冻 · 选中 Lv2 星尘 · 26 个冰冻格",
                    "逻辑 720×1280 · 2× 超采样")


# ============================================================
# 03 卡片界面（第一卷完成：4 张卡全部点亮）
# ============================================================
def mini_star(c, cx, cy, r, color, alpha=1.0):
    pts = []
    for i in range(10):
        ang = math.radians(-90 + i * 36)
        rr = r if i % 2 == 0 else r * 0.45
        pts.append((cx + rr * math.cos(ang), cy + rr * math.sin(ang)))
    c.poly(pts, fill=rgba(color, alpha))


def card_tile(c, x, y, name, sub, icon_name, stars, glow_color, collected=True, index=0):
    w, h = 324, 430
    # 投影 + 柔光
    lay = c.layer()
    c.rrect(x, y + 6, x + w, y + h + 6, 20, fill=rgba((0, 0, 0), 0.42), layer=lay)
    c.compose(lay, blur=12)
    lay = c.layer()
    c.rrect(x, y, x + w, y + h, 20, outline=rgba(C["gold"], 0.28), width=2.2, layer=lay)
    c.compose(lay, blur=6)
    # 卡底
    c.grad_rrect(x, y, x + w, y + h, 20, (26, 35, 76), (13, 19, 46))
    c.rrect(x, y, x + w, y + h, 20, outline=rgba(C["gold"], 0.78), width=1.6)
    # 图区
    ix0, iy0, ix1, iy1 = x + 16, y + 16, x + 308, y + 292
    c.grad_rrect(ix0, iy0, ix1, iy1, 16, (9, 15, 38), (19, 27, 61))
    c.rrect(ix0, iy0, ix1, iy1, 16, outline=rgba(C["gold"], 0.20), width=1.0)
    rng = random.Random(100 + index)
    for _ in range(26):
        sx = rng.uniform(ix0 + 8, ix1 - 8)
        sy = rng.uniform(iy0 + 8, iy1 - 8)
        c.ell(sx, sy, rng.uniform(0.5, 1.1), rng.uniform(0.5, 1.1),
              fill=rgba(rng.choice([(255, 255, 255), C["gold"], C["ice"]]), rng.uniform(0.2, 0.7)))
    c.radial_light(x + 162, y + 154, 150, glow_color, strength=0.30, power=2.0)
    icon(c, icon_name, x + 162, y + 154, 180, alpha=1.0 if collected else 0.35)
    if not collected:
        icon(c, "lock", x + 162, y + 154, 48)
    # 稀有度星标
    for k in range(3):
        mini_star(c, ix1 - 16 - (2 - k) * 20, iy0 + 20, 8.5,
                  C["gold"] if k < stars else rgba(C["text_dim"], 0.38))
    # 名称 / 副标题
    c.text(x + 162, y + 324, name if collected else "？？？", 24, C["text"] if collected else rgba(C["text_dim"], 0.8),
           kind="serif", weight="bold", anchor="mm")
    c.text(x + 162, y + 358, sub, 14, rgba(C["text_dim"], 0.9), anchor="mm")
    # 碎片进度 3 点 + 3/3
    for k in range(3):
        cx = x + 162 - 36 + k * 36
        if collected or k < 2:
            c.ell(cx, y + 384, 8, 8, fill=rgba(C["gold"], 0.95))
            c.ell(cx, y + 384, 3, 3, fill=rgba(C["ink"], 0.8))
        else:
            c.ell(cx, y + 384, 8, 8, fill=rgba(C["text_dim"], 0.22), outline=rgba(C["text_dim"], 0.5), width=1.2)
    c.text(x + 296, y + 384, "3/3" if collected else "2/3", 14, rgba(C["gold"], 0.95), weight="bold", anchor="rm")
    # 底部状态条
    c.rrect(x + 16, y + 404, x + w - 16, y + 426, 11, fill=rgba(C["gold"], 0.10),
            outline=rgba(C["gold"], 0.22), width=0.8)
    c.text(x + 162, y + 415, "已收集 · 点击查看碎片" if collected else "碎片 2/3 · 待收集",
           13, rgba(C["gold"], 0.95) if collected else rgba(C["text_dim"], 0.9), anchor="mm")


def card_scene_ui(c, gold=248, energy=36, emax=48, gems=110, level=3, active_tab=0):
    topbar(c, gold=gold, energy=energy, emax=emax, gems=gems, level=level,
           countdown="00:24 后 +1", level_ready=True)
    c.text(24, 115, "卡片图鉴", 24, C["text"], kind="serif", weight="bold", anchor="lm")
    # 卷页签
    tabs = [("第一卷 4/4", True), ("第二卷 0/8", False)]
    tx = 176
    for i, (label, on) in enumerate(tabs):
        tw = c.text_w(label, 15, weight="bold") + 36
        x0, x1 = tx, tx + tw
        if i == active_tab:
            c.grad_rrect(x0, 97, x1, 133, 18, mix(C["gold"], (255, 255, 255), 0.15), C["gold_deep"])
            c.text((x0 + x1) / 2, 115, label, 15, C["ink"], weight="bold", anchor="mm")
        else:
            c.rrect(x0, 97, x1, 133, 18, fill=rgba(C["bg_panel"], 0.6), outline=rgba(C["text_dim"], 0.3), width=1.0)
            c.text((x0 + x1) / 2, 115, label, 15, rgba(C["text_dim"], 0.85), weight="bold", anchor="mm")
        tx = x1 + 10


def scene_cards():
    c = Canvas(720, 1280, s=2)
    space_bg(c, seed=23)
    # 顶部淡金雾光
    c.radial_light(360, 60, 420, C["gold"], strength=0.08, power=2.0)
    card_scene_ui(c)
    cards = [
        ("宇宙大爆炸", "1-1 小卷 · 宇宙大爆炸", "bigbang", 3, (255, 160, 100), (24, 144)),
        ("太阳系", "1-2 小卷 · 银河系与太阳系", "solar", 2, C["gold"], (372, 144)),
        ("银河系", "1-2 小卷 · 银河系与太阳系", "galaxy", 3, C["gem"], (24, 598)),
        ("地球", "1-3 小卷 · 地球生成", "earth", 3, C["ice"], (372, 598)),
    ]
    for i, (name, sub, ic, stars, glow, (x, y)) in enumerate(cards):
        card_tile(c, x, y, name, sub, ic, stars, glow, collected=True, index=i)
    bottom_nav(c, active="cards", cards_unlocked=True)
    status_text(c, "Lv.3 · 产出 ×1")
    finish_portrait(c, "03-card-scene.png",
                    "03 · 卡片界面 CardScene",
                    "第一卷完成：4 卡全亮 · 2 列网格 · 稀有度星标",
                    "逻辑 720×1280 · 2× 超采样")


# ============================================================
# 04 卡片详情弹窗（地球卡）
# ============================================================
def frag_tile(c, x0, y0, w, h, name, sub, icon_name, redundant, glow_color):
    x1, y1 = x0 + w, y0 + h
    c.rrect(x0, y0, x1, y1, 20, fill=rgba((11, 18, 48), 0.80), outline=rgba(C["gold"], 0.24), width=1.0)
    c.radial_light(x0 + w / 2, y0 + 70, 66, glow_color, strength=0.26, power=2.0)
    icon(c, icon_name, x0 + w / 2, y0 + 72, 96)
    c.text(x0 + w / 2, y0 + 142, name, 16, C["text"], weight="bold", anchor="mm")
    c.text(x0 + w / 2, y0 + 166, sub, 13, rgba(C["text_dim"], 0.85), anchor="mm")
    # 冗余角标（右上角）
    if redundant > 0:
        bx1, by0 = x1 - 8, y0 + 8
        c.rrect(bx1 - 44, by0, bx1, by0 + 26, 13, fill=rgba(C["gem"], 0.26), outline=rgba(C["gem"], 0.7), width=1.0)
        c.text(bx1 - 22, by0 + 13, f"×{redundant}", 13, rgba(mix(C["gem"], (255, 255, 255), 0.25), 1.0),
               weight="bold", anchor="mm")
    else:
        bx1, by0 = x1 - 8, y0 + 8
        c.rrect(bx1 - 44, by0, bx1, by0 + 26, 13, fill=rgba(C["text_dim"], 0.10), outline=rgba(C["text_dim"], 0.35), width=1.0)
        c.text(bx1 - 22, by0 + 13, "×0", 13, rgba(C["text_dim"], 0.7), weight="bold", anchor="mm")


def scene_card_detail():
    c = Canvas(720, 1280, s=2)
    space_bg(c, seed=37)
    # 底层遮罩
    c.rrect(0, 0, 720, 1280, 1, fill=rgba((4, 7, 18), 0.78))
    # 弹窗面板
    x0, y0, x1, y1 = 24, 64, 696, 1216
    lay = c.layer()
    c.rrect(x0, y0 + 8, x1, y1 + 8, 28, fill=rgba((0, 0, 0), 0.5), layer=lay)
    c.compose(lay, blur=16)
    c.grad_rrect(x0, y0, x1, y1, 28, (24, 33, 74), (13, 20, 48), a_top=250, a_bot=250)
    lay = c.layer()
    c.rrect(x0, y0, x1, y1, 28, outline=rgba(C["gold"], 0.5), width=2.4, layer=lay)
    c.compose(lay, blur=8)
    c.rrect(x0, y0, x1, y1, 28, outline=rgba(C["gold"], 0.55), width=1.2)
    c.radial_light(360, y0, 320, C["gold"], strength=0.10, power=2.0)

    # 顶部栏
    icon(c, "arrow_left", 62, 96, 26)
    c.text(360, 96, "地球", 26, C["text"], kind="serif", weight="bold", anchor="mm")
    icon(c, "close", 658, 96, 22)

    # 主图
    ix0, iy0, ix1, iy1 = 64, 144, 656, 520
    c.grad_rrect(ix0, iy0, ix1, iy1, 20, (8, 13, 36), (22, 31, 70))
    c.rrect(ix0, iy0, ix1, iy1, 20, outline=rgba(C["gold"], 0.22), width=1.0)
    rng = random.Random(55)
    for _ in range(46):
        sx = rng.uniform(ix0 + 10, ix1 - 10)
        sy = rng.uniform(iy0 + 10, iy1 - 10)
        c.ell(sx, sy, rng.uniform(0.5, 1.2), rng.uniform(0.5, 1.2),
              fill=rgba(rng.choice([(255, 255, 255), C["ice"], C["gold"]]), rng.uniform(0.2, 0.65)))
    c.radial_light(360, 318, 230, C["ice"], strength=0.34, power=2.0)
    c.radial_light(360, 318, 150, C["energy"], strength=0.10, power=2.2)
    icon(c, "earth", 360, 318, 260)
    c.grad_rrect(ix0, iy1 - 150, ix1, iy1, 18, (8, 13, 36), (8, 13, 36), a_top=0, a_bot=185)
    c.text(88, 468, "地球", 30, C["text"], kind="serif", weight="bold", anchor="lm")
    c.text(88, 500, "第 1-3 小卷 · 地球生成", 14, rgba(C["gold"], 0.92), anchor="lm")

    # 描述
    c.text(64, 556, "一颗蓝色的星球，", 18, rgba(C["text"], 0.94), anchor="lm")
    c.text(64, 584, "安静地等待第一个生命的醒来。", 18, rgba(C["text"], 0.94), anchor="lm")

    # 碎片区标题行
    c.text(64, 650, "时间线碎片", 20, C["gold"], weight="bold", anchor="lm")
    c.text(656, 650, "冗余碎片：3", 18, C["gem"], weight="bold", anchor="rm")

    # 3 个碎片格
    frags = [
        ("熔融地表", "时间线碎片 1/3", "lava", 2, (255, 150, 90)),
        ("原始海洋", "时间线碎片 2/3", "ocean", 1, C["ice"]),
        ("原始大气", "时间线碎片 3/3", "atmo", 0, C["ice"]),
    ]
    for i, (name, sub, ic, red, glow) in enumerate(frags):
        frag_tile(c, 64 + i * 204, 676, 184, 208, name, sub, ic, red, glow)

    # 底部操作区
    c.text(64, 946, "冗余碎片 3/3", 18, C["text"], weight="bold", anchor="lm")
    c.text(64, 976, "3 个冗余碎片可合成 1 个未集齐碎片", 14, rgba(C["text_dim"], 0.9), anchor="lm")
    # 装饰：3 个小冗余碎片点
    for k in range(3):
        c.ell(84 + k * 26, 1016, 9, 9, fill=rgba(C["gem"], 0.9))
        c.ell(84 + k * 26, 1016, 3.4, 3.4, fill=rgba((255, 255, 255), 0.7))
    gold_button(c, 392, 1064, 656, 1136, "冗余碎片合成", size=22, r=36)
    c.text(524, 1158, "已集齐本卷，将折算 20 金币 + 5 宝石（默认）", 12, rgba(C["text_dim"], 0.9), anchor="mm")
    finish_portrait(c, "04-card-detail.png",
                    "04 · 卡片详情弹窗 CardDetailModal",
                    "地球卡：主图 · 3 碎片 · 冗余 3/3 · 冗余碎片合成按钮",
                    "")


# ============================================================
# 05 背景界面（第一卷地图 100% 揭示，camStart = (540,110)）
# ============================================================
def scene_map():
    c = Canvas(720, 1280, s=2)
    space_bg(c, seed=41, star_count=170)
    CAMX, CAMY = 540, 110

    def mx(x):
        return x - CAMX

    def my(y):
        return y - CAMY

    # 星云团
    c.radial_light(mx(770), my(520), 300, C["gem"], strength=0.18, power=2.0)
    c.radial_light(mx(1160), my(880), 340, C["ice"], strength=0.14, power=2.0)
    c.radial_light(mx(680), my(1120), 300, C["gold"], strength=0.10, power=2.0)
    c.radial_light(mx(1000), my(300), 260, C["purple_deep"], strength=0.14, power=2.0)

    # 装饰星座线
    rng = random.Random(77)
    for _ in range(5):
        x0 = rng.uniform(20, 640)
        y0 = rng.uniform(200, 880)
        pts = [(x0, y0)]
        for _ in range(4):
            x0 += rng.uniform(24, 56)
            y0 += rng.uniform(-36, 36)
            pts.append((x0, y0))
        c.line(pts, rgba(C["ice"], 0.14), width=1.1)
        for p in pts:
            c.ell(p[0], p[1], 2.0, 2.0, fill=rgba(C["ice"], 0.55))

    # 地标（地图坐标 → 视口）
    LM = [
        ("bigbang", 626, 780, 124, (255, 165, 105), "1-1 宇宙大爆炸", "宇宙大爆炸"),
        ("galaxy", 802, 600, 112, C["gem"], "1-2 银河系", "银河系"),
        ("solar", 980, 790, 122, C["gold"], "1-2 太阳系", "太阳系"),
        ("earth", 1168, 650, 116, C["ice"], "1-3 地球", "地球"),
    ]
    # 地标连线（已点亮的时间线）
    path = [(mx(x), my(y)) for _, x, y, _, _, _, _ in LM]
    c.line(path, rgba(C["gold"], 0.22), width=1.4)

    for name, x, y, size, glow, chip, title in LM:
        vx, vy = mx(x), my(y)
        c.radial_light(vx, vy, size * 1.25, glow, strength=0.30, power=2.0)
        icon(c, name, vx, vy, size)
        # 名称胶囊
        tw = c.text_w(chip, 14, weight="bold") + 30
        cx0, cy0 = vx - tw / 2, vy + size * 0.5 + 12
        c.rrect(cx0, cy0, cx0 + tw, cy0 + 30, 15, fill=rgba(C["bg_panel"], 0.88),
                outline=rgba(C["gold"], 0.42), width=1.0)
        c.text(vx, cy0 + 15, chip, 14, rgba(C["gold"], 0.98), weight="bold", anchor="mm")

    # 底部时间轴（地图 y≈1010）
    ty = my(1010)
    pts = [(16, ty + 4), (110, ty - 4), (230, ty + 5), (360, ty - 3), (490, ty + 5), (610, ty - 4), (706, ty + 2)]
    lay = c.layer()
    c.line(pts, rgba(C["gold"], 0.85), width=5.0, layer=lay)
    c.compose(lay, blur=8)
    c.line(pts, rgba(C["gold"], 0.95), width=2.4)
    nodes = [(160, "1-1 宇宙大爆炸"), (360, "1-2 银河系与太阳系"), (560, "1-3 地球生成")]
    for nx, label in nodes:
        ny = ty - 2
        lay = c.layer()
        c.ell(nx, ny, 13, 13, fill=rgba(C["gold"], 0.85), layer=lay)
        c.compose(lay, blur=8)
        pts2 = [(nx, ny - 9), (nx + 9, ny), (nx, ny + 9), (nx - 9, ny)]
        c.poly(pts2, fill=C["gold"], outline=rgba(C["ink"], 0.95), width=1.2)
        c.text(nx, ny + 34, label, 13.5, rgba(C["gold"], 0.96), weight="bold", anchor="mm")
        c.text(nx, ny + 54, "已完成", 11.5, rgba(C["text_dim"], 0.85), anchor="mm")
    # 时间轴两端渐隐装饰
    c.line([(40, ty + 2), (96, ty + 2)], rgba(C["gold"], 0.0), width=1)

    # 叠加 UI
    topbar(c, gold=248, energy=36, emax=48, gems=110, level=3, countdown="00:24 后 +1", dim=True)
    c.text(24, 115, "背景地图", 24, C["text"], weight="bold", anchor="lm")
    tabs = [("第一卷 星球诞生", True), ("第二卷 生命的诞生", False), ("第三卷 · 敬请期待", False)]
    tx = 170
    for label, on in tabs:
        tw = c.text_w(label, 15, weight="bold") + 32
        x0, x1 = tx, tx + tw
        if on:
            c.grad_rrect(x0, 97, x1, 133, 18, mix(C["gold"], (255, 255, 255), 0.15), C["gold_deep"])
            c.text((x0 + x1) / 2, 115, label, 15, C["ink"], weight="bold", anchor="mm")
        else:
            c.rrect(x0, 97, x1, 133, 18, fill=rgba(C["bg_panel"], 0.62),
                    outline=rgba(C["text_dim"], 0.28), width=1.0)
            c.text((x0 + x1) / 2, 115, label, 15, rgba(C["text_dim"], 0.85), weight="bold", anchor="mm")
        tx = x1 + 8
    # 揭示进度胶囊
    c.rrect(560, 146, 696, 178, 16, fill=rgba(C["bg_panel"], 0.82), outline=rgba(C["gold"], 0.35), width=1.0)
    c.ell(578, 162, 4, 4, fill=C["gold"])
    c.text(686, 162, "揭示 100%", 14, rgba(C["gold"], 0.98), weight="bold", anchor="rm")

    # 热点气泡示例（点击太阳系）
    bx0, by0, bx1, by1 = 386, 556, 580, 596
    lay = c.layer()
    c.rrect(bx0, by0 + 4, bx1, by1 + 4, 20, fill=rgba((0, 0, 0), 0.4), layer=lay)
    c.compose(lay, blur=8)
    c.rrect(bx0, by0, bx1, by1, 20, fill=rgba(C["bg_panel"], 0.96), outline=rgba(C["gold"], 0.5), width=1.0)
    c.poly([(472, by1 - 1), (492, by1 - 1), (482, by1 + 10)], fill=rgba(C["bg_panel"], 0.96))
    c.text((bx0 + bx1) / 2, (by0 + by1) / 2, "太阳系 · 卡片：太阳系", 13.5, C["text"], anchor="mm")

    # 首次拖动提示
    glass(c, 258, 1090, 462, 1128, r=19, alpha=0.92, shadow=False, glow=False, border=rgba(C["ice"], 0.28))
    icon(c, "hand", 282, 1109, 24)
    c.text(302, 1109, "拖动查看时间线", 15, C["text"], anchor="lm")
    bottom_nav(c, active="map", cards_unlocked=True)
    status_text(c, "Lv.3 · 产出 ×1")
    finish_portrait(c, "05-map-scene.png",
                    "05 · 背景界面 MapScene",
                    "第一卷地图 100% 揭示 · 4 地标 + 时间轴 + 卷页签",
                    "720×1280 · 2× 超采样")


# ============================================================
# 01 风格总览（横向 1600×1320）
# ============================================================
def wrap_cjk(c, text, size, maxw, weight="regular", kind="sans"):
    lines, cur = [], ""
    for ch in text:
        if ch == "\n":
            lines.append(cur)
            cur = ""
            continue
        if c.text_w(cur + ch, size, kind=kind, weight=weight) > maxw and cur:
            lines.append(cur)
            cur = ch
        else:
            cur += ch
    if cur:
        lines.append(cur)
    return lines


def scene_guide():
    c = Canvas(1600, 1320, s=2)
    space_bg(c, seed=5, star_count=160)
    c.radial_light(1500, 60, 620, C["gold"], strength=0.10, power=2.0)
    c.radial_light(80, 1180, 520, C["gem"], strength=0.10, power=2.0)
    c.radial_light(800, 700, 700, C["purple_deep"], strength=0.08, power=2.2)

    # 页眉
    c.text(56, 62, "《拾光·世界树》V2 · 界面风格规范", 40, C["gold"], kind="serif", weight="bold", anchor="lm")
    c.text(56, 108, "深空夜幕 · 曦金微光 · 冰封星尘 · 玻璃拟态 · Canvas 2D 程序化绘制", 19,
           rgba(C["text_dim"], 0.95), anchor="lm")
    c.text(1544, 68, "Style Guide · V2.1", 17, rgba(C["gold"], 0.9), weight="bold", anchor="rm")
    c.text(1544, 96, "逻辑 720×1280（9:16）· 图标零外部素材", 14, rgba(C["text_dim"], 0.85), anchor="rm")
    c.line([(56, 136), (1544, 136)], rgba(C["gold"], 0.22), width=1.2)

    def heading(x, y, text):
        c.text(x, y, text, 20, C["gold"], weight="bold", anchor="lm")

    # ---------- 01 色板 ----------
    glass(c, 56, 152, 776, 400, r=24, alpha=0.62)
    heading(80, 184, "01  色板 Color Tokens")
    sw = [("--bg-deep", "#060A18", C["bg_deep"]), ("--bg-mid", "#0B1230", C["bg_mid"]),
          ("--bg-panel", "#131B3D", C["bg_panel"]), ("--gold", "#F6D48A", C["gold"]),
          ("--gold-deep", "#D8B56A", C["gold_deep"]), ("--ice", "#8FC7FF", C["ice"]),
          ("--ice-deep", "#4F7FD0", C["ice_deep"]), ("--energy", "#6FE3B5", C["energy"]),
          ("--gem", "#B68CFF", C["gem"]), ("--text", "#F4F1E8", C["text"]),
          ("--text-dim", "#9AA6C8", C["text_dim"]), ("--danger", "#FF8A7A", C["danger"])]
    for i, (nm, hx, col) in enumerate(sw):
        col_i, row = i % 6, i // 6
        x = 80 + col_i * 112
        y = 208 + row * 94
        c.rrect(x, y, x + 100, y + 46, 12, fill=rgba(col, 1.0), outline=rgba((255, 255, 255), 0.20), width=1.0)
        c.text(x, y + 58, nm, 12.5, rgba(C["text"], 0.95), weight="bold", anchor="lm")
        c.text(x, y + 74, hx, 11.5, rgba(C["text_dim"], 0.9), anchor="lm")

    # ---------- 02 字体 ----------
    glass(c, 800, 152, 1544, 400, r=24, alpha=0.62)
    heading(828, 184, "02  字体与层级 Typography")
    typo = [
        ("世界树 · 星球诞生", 34, C["gold"], "serif", "bold", "Noto Serif CJK SC Bold · 30–34 · 标题 / 卷名 / 卡名"),
        ("地球图案 0/1   Lv.3   1,280   ×2", 24, C["text"], "serif", "bold", "Noto Sans CJK SC Bold · 22–26 · 资源 / 按钮 / 任务"),
        ("继续合成：两块同类同级升一级。", 18, C["text"], "sans", "regular", "Noto Sans CJK SC Regular · 18–22 · 正文 / 提示"),
        ("00:42 后 +1  ·  冗余碎片：3  ·  已收集 · 点击查看碎片", 15, C["text_dim"], "sans", "regular", "14–16 · 角标 / 倒计时 / 冗余数"),
    ]
    for i, (txt, sz, col, kind, wt, note) in enumerate(typo):
        y = 220 + i * 46
        c.text(830, y, txt, sz, rgba(col, 0.98), kind=kind, weight=wt, anchor="lm")
        c.text(1518, y + 12, note, 12, rgba(C["text_dim"], 0.85), anchor="rm")

    # ---------- 03 组件 ----------
    glass(c, 56, 416, 1544, 650, r=24, alpha=0.62)
    heading(80, 446, "03  玻璃组件 Glass Components")
    # 玻璃面板样例
    glass(c, 84, 468, 330, 630, r=24, alpha=0.84)
    c.text(102, 488, "世界树 · 黑暗种子", 15, C["gold"], weight="bold", anchor="lm")
    draw_tree(c, 207, 572, 196, 86, 0)
    # 按钮样例
    gold_button(c, 356, 472, 620, 540, "冗余碎片合成", size=22, r=34)
    gold_button(c, 356, 554, 620, 616, "冗余碎片合成（不可用）", size=18, r=31, enabled=False)
    # 胶囊样例（资源）：能量 / 宝石图标左侧带 28×28 金色「+」徽标
    icon(c, "coin", 660, 492, 28)
    c.text(682, 492, "1,280", 19, C["text"], weight="bold", anchor="lm")
    c.rrect(764, 480, 814, 506, 13, fill=rgba(C["gold"], 0.16), outline=rgba(C["gold"], 0.35), width=0.8)
    c.text(789, 493, "Lv.3", 13, C["gold"], weight="bold", anchor="mm")
    plus_badge(c, 840, 492, 28)
    icon(c, "energy", 878, 492, 28)
    c.text(896, 492, "36/48", 19, C["text"], weight="bold", anchor="lm")
    plus_badge(c, 990, 492, 28)
    icon(c, "gem", 1028, 492, 28)
    c.text(1046, 492, "110", 19, C["text"], weight="bold", anchor="lm")
    glass(c, 1104, 468, 1214, 514, r=23, alpha=0.86, shadow=False, glow=True, glow_a=0.35,
          border=rgba(C["gold"], 0.72), bw=1.5)
    icon(c, "cart", 1134, 491, 26)
    c.text(1155, 491, "商店", 16, C["gold"], weight="bold", anchor="lm")

    # 页签样例
    c.grad_rrect(660, 524, 797, 558, 17, mix(C["gold"], (255, 255, 255), 0.15), C["gold_deep"])
    c.text(728, 541, "第一卷 星球诞生", 15, C["ink"], weight="bold", anchor="mm")
    c.rrect(805, 524, 957, 558, 17, fill=rgba(C["bg_panel"], 0.68),
            outline=rgba(C["text_dim"], 0.32), width=1.0)
    c.text(881, 541, "第二卷 生命的诞生", 15, rgba(C["text_dim"], 0.85), weight="bold", anchor="mm")
    # 冗余角标样例
    c.rrect(973, 524, 1017, 550, 13, fill=rgba(C["gem"], 0.26), outline=rgba(C["gem"], 0.7), width=1.0)
    c.text(995, 537, "×2", 13, rgba(mix(C["gem"], (255, 255, 255), 0.25), 1.0), weight="bold", anchor="mm")
    c.rrect(1025, 524, 1099, 550, 13, fill=rgba(C["gold"], 0.20), outline=rgba(C["gold"], 0.55), width=1.0)
    c.text(1062, 537, "0/1", 13, C["gold"], weight="bold", anchor="mm")

    # 导航按钮样例
    for k, (key, label, on) in enumerate((("merge", "合成", True), ("cards", "卡片", False), ("map", "背景", False))):
        x0, y0 = 1222 + k * 112, 472
        x1, y1 = x0 + 96, y0 + 96
        if on:
            lay = c.layer()
            c.rrect(x0, y0, x1, y1, 24, outline=rgba(C["gold"], 0.65), width=3, layer=lay)
            c.compose(lay, blur=9)
            c.grad_rrect(x0, y0, x1, y1, 24, mix(C["gold"], (255, 255, 255), 0.16), C["gold_deep"])
            nav_glyph(c, key, x0 + 48, y0 + 38, 40, rgba(C["ink"], 1.0))
            c.text(x0 + 48, y0 + 78, label, 14, rgba(C["ink"], 1.0), weight="bold", anchor="mm")
        else:
            glass(c, x0, y0, x1, y1, r=24, alpha=0.78)
            nav_glyph(c, key, x0 + 48, y0 + 38, 40, rgba(C["text"], 0.92))
            c.text(x0 + 48, y0 + 78, label, 14, rgba(C["text_dim"], 0.95), weight="bold", anchor="mm")
    c.text(684, 572, "面板：填充 rgba(19,27,61,.82) · 1px 金边 rgba(246,212,138,.35) · 外发光 blur 12 · 圆角 24", 13,
           rgba(C["text_dim"], 0.9), anchor="lm")
    c.text(684, 592, "按钮：金色渐变 #F6D48A→#D8B56A · 深色字 #221A0C · 圆角 36 · 外发光；不可用：灰蓝 + text-dim", 13,
           rgba(C["text_dim"], 0.9), anchor="lm")
    c.text(684, 612, "投影：黑色 alpha .42 · y+5 · blur 12　|　遮罩 rgba(4,7,18,.72)　|　热区 ≥ 44×44", 13,
           rgba(C["text_dim"], 0.9), anchor="lm")
    c.text(684, 632, "+ 徽标：能量 / 宝石胶囊图标左侧 28×28 金色圆（热区 44×44）；点 + 分别打开补能窗 / 宝石商店", 13,
           rgba(C["gold"], 0.92), anchor="lm")

    # ---------- 04 图标库 + 棋盘格状态 ----------
    glass(c, 56, 666, 1000, 1024, r=24, alpha=0.62)
    heading(80, 696, "04  图标库 Icon Set（全部 Canvas 2D 路径绘制）")
    icons_1 = ["coin", "energy", "gem", "cart", "snow", "star", "check", "close", "lock", "hand",
               "arrow_left", "info", "rock", "stardust"]
    icons_2 = ["bigbang", "solar", "galaxy", "lightning", "earth", "molecule", "prokaryote",
               "cyanobacteria", "trilobite", "fish", "vent", "lava", "ocean", "atmo"]
    for row, names in enumerate((icons_1, icons_2)):
        cy = 744 + row * 122
        for i, nm in enumerate(names):
            cx = 82 + i * 66 + 28
            icon(c, nm, cx, cy, 48)
            c.text(cx, cy + 42, nm, 10.5, rgba(C["text_dim"], 0.88), anchor="mm")
    c.text(82, 944, wrap_cjk(c, "图标规范：扁平 + 双层高光 + 1.5px 深色描边（#0A1026 α.5）；主色 ≤ 3；尺寸档：资源 34 / 棋盘 52 / 任务 60 / 卡片主图 180 / 碎片 96 / 引导手 64；首次绘制后离屏缓存复用。", 13.5, 880)[0], 13.5, rgba(C["text_dim"], 0.9), anchor="lm")
    lines = wrap_cjk(c, "图标规范：扁平 + 双层高光 + 1.5px 深色描边（#0A1026 α.5）；主色 ≤ 3；尺寸档：资源 34 / 棋盘 52 / 任务 60 / 卡片主图 180 / 碎片 96 / 引导手 64；首次绘制后离屏缓存复用。", 13.5, 880)
    for i, ln in enumerate(lines[1:]):
        c.text(82, 966 + i * 22, ln, 13.5, rgba(C["text_dim"], 0.9), anchor="lm")

    # 棋盘格状态
    glass(c, 1024, 666, 1544, 1024, r=24, alpha=0.62)
    heading(1048, 696, "05  棋盘格状态 Cell States")
    states = [
        (5, 13, dict(kind="empty"), "空格"),
        (5, 14, dict(kind="frozen", icon_name="rock"), "冰冻格·碎石"),
        (5, 15, dict(kind="part", icon_name="rock", level=1), "子部件 Lv1"),
        (5, 16, dict(kind="part", icon_name="stardust", level=2, selected=True), "选中态 Lv2"),
        (7, 13, dict(kind="part", icon_name="bigbang", level=3), "Lv3 金星标"),
        (7, 14, dict(kind="mother", icon_name="lightning", level=4), "母体 · 产出 ×2"),
        (7, 15, dict(kind="part", icon_name="solar", level=4), "Lv4 2 星"),
        (7, 16, dict(kind="part", icon_name="earth", level=5), "Lv5 成品 3 星"),
    ]
    for r, ci, kw, label in states:
        grid_cell(c, r, ci, **kw)
        x0, y0, x1, y1 = cell_rect(r, ci)
        c.text((x0 + x1) / 2, y1 + 15, label, 11, rgba(C["text"], 0.9), anchor="mm")
    # Lv3 金星标/高亮示例（母体脉动）
    x0, y0, x1, y1 = cell_rect(7, 14)
    lay = c.layer()
    c.rrect(x0 - 3, y0 - 3, x1 + 3, y1 + 3, 20, outline=rgba(C["gold"], 0.8), width=3, layer=lay)
    c.compose(lay, blur=7)

    # ---------- 06 世界树 5 阶段 ----------
    glass(c, 56, 1040, 1000, 1300, r=24, alpha=0.62)
    heading(80, 1070, "06  世界树 5 阶段 Tree Stages（左上固定面板，随卷推进）")
    stages = [("0 黑暗种子", "第一卷起点"), ("1 萌芽", "第一卷完成"), ("2 幼苗", "第二卷完成"),
              ("3 小树", "第三卷"), ("4 世界树", "第五卷")]
    for i, (nm, sub) in enumerate(stages):
        cx = 148 + i * 186
        c.rrect(cx - 80, 1092, cx + 80, 1214, 20, fill=rgba(C["bg_cell"], 0.72),
                outline=rgba(C["ice"], 0.14), width=1.0)
        draw_tree(c, cx, 1152, 138, 98, i)
        c.text(cx, 1240, nm, 16, rgba(C["gold"], 0.98), weight="bold", anchor="mm")
        c.text(cx, 1264, sub, 12.5, rgba(C["text_dim"], 0.88), anchor="mm")

    # ---------- 07 动效规范 ----------
    glass(c, 1024, 1040, 1544, 1300, r=24, alpha=0.62)
    heading(1048, 1070, "07  形状与动效 Motion")
    motion = [
        "圆角：大面板 24 · 卡片 20 · 棋盘格 18 · 按钮 22/36 · 胶囊全圆",
        "点击缩放 0.92→1.0（90ms ease-out）",
        "场景切换：淡入 + 横移 24px（180ms）",
        "合成闪光 260ms + 粒子 6–10 颗（不阻塞输入）",
        "任务奖励飞行 500ms · 卡片入场每张延迟 40ms",
        "引导手指呼吸 1.2s 循环 · 错误点击气泡抖动 200ms",
        "黑雾揭示羽化 900ms · 冗余合成飞入汇聚 500ms",
    ]
    for i, ln in enumerate(motion):
        c.ell(1058, 1104 + i * 28, 3, 3, fill=C["gold"])
        c.text(1072, 1104 + i * 28, ln, 14, rgba(C["text"], 0.9), anchor="lm")

    finish_landscape(c, "01-style-guide.png", 1600, 1320,
                     "01 · 风格总览 Style Guide",
                     "色板 Tokens · 字体层级 · 玻璃组件 · 图标库 · 棋盘格状态 · 世界树 5 阶段 · 动效规范",
                     right="§4 视觉规范 · 2× 超采样")


# ============================================================
# 06 引导分镜（第一卷强制引导 T0–T3，4 帧 360×640）
# ============================================================
def tutorial_frame(cells, hint, holes, hand=None, energy=30, seed=13, arrow=None):
    """单帧 720×1280 引导画面（高亮挖空 + 金框 + 手指）。"""
    c = Canvas(720, 1280, s=2)
    space_bg(c, seed=seed, star_count=80)
    topbar(c, gold=0, energy=energy, emax=40, gems=30, level=1, countdown="01:00 后 +1")
    volume_bar(c, "第一卷", "星球诞生", cur=1, total=3, done=0)
    tree_panel(c, stage=0, title="世界树 · 黑暗种子")
    task_panel(c, [dict(icon_name="earth", title="地球图案", progress="0/1",
                        sub="合出 Lv5 地球，自动提交", reward="金币80 · 宝石20")])
    board(c, cells)
    bottom_nav(c, active="merge", cards_unlocked=False)
    status_text(c, "Lv.1 · 产出 ×1")

    # 引导遮罩（§4.2 rgba(4,7,18,.72)，风格图取 .62 让底层画面可辨）
    s = c.s
    lay = c.layer()
    d = ImageDraw.Draw(lay)
    d.rectangle([0, 0, 720 * s, 1280 * s], fill=rgba((4, 7, 18), 0.62))
    for (x0, y0, x1, y1) in holes:
        d.rounded_rectangle([x0 * s, y0 * s, x1 * s, y1 * s], radius=24 * s, fill=(0, 0, 0, 0))
    c.compose(lay)

    # 高亮外发光 + 金边
    for (x0, y0, x1, y1) in holes:
        gl = c.layer()
        c.rrect(x0 - 1, y0 - 1, x1 + 1, y1 + 1, 24, outline=rgba(C["gold"], 0.85), width=3.2, layer=gl)
        c.compose(gl, blur=7)
        c.rrect(x0, y0, x1, y1, 24, outline=rgba(C["gold"], 0.95), width=2.2)

    # 两格之间的合成指向箭头
    if arrow:
        (ax0, ay0), (ax1, ay1) = arrow
        c.line([(ax0, ay0), (ax1 - 12, ay1)], rgba(C["gold"], 0.95), width=3.2)
        c.poly([(ax1 - 14, ay1 - 8), (ax1 + 2, ay1), (ax1 - 14, ay1 + 8)], fill=rgba(C["gold"], 0.98))

    # 提示条（遮罩之上）
    hint_bar(c, hint)
    # 引导手指（64×64，食指指尖落在 hand 坐标）
    if hand:
        tx, ty = hand
        icon(c, "hand", tx, ty + 27, 64)
    return c


def scene_tutorial():
    c = Canvas(1600, 860, s=2)
    space_bg(c, seed=61, star_count=120)
    c.radial_light(800, 30, 720, C["gold"], strength=0.08, power=2.0)
    c.text(60, 44, "引导分镜 Tutorial Flow · 第一卷「星球诞生」T0–T3", 24, C["gold"],
           kind="serif", weight="bold", anchor="lm")
    c.text(1540, 46, "对应 §8.5 引导步骤表 · 遮罩 rgba(4,7,18,.62) · 高亮框 96–104px · 手指 64×64", 13.5,
           rgba(C["text_dim"], 0.9), anchor="rm")

    base = cells_from_rows(ROWS_V1)

    # F1 · T0 唤醒种子（母体仍冰冻）
    c1 = dict(base)
    c1[(1, 4)] = dict(kind="frozen", icon_name="lightning")
    f1 = tutorial_frame(c1, "黑暗里，有一粒种子。轻触它，唤醒第一道闪电。",
                        holes=[(124, 184, 228, 288)], hand=(176, 240), energy=30, seed=13)

    # F2 · T1 点击母体闪电（已解封）
    c2 = cells_from_rows(ROWS_V1)
    f2 = tutorial_frame(c2, "闪电解封了！轻触它，消耗 1 能量生成碎石子。",
                        holes=[(398, 422, 486, 510)], hand=(442, 472), energy=30, seed=14)

    # F3 · T2 选中碎石子
    c3 = dict(base)
    c3[(1, 3)] = dict(kind="part", icon_name="rock", level=1)
    f3 = tutorial_frame(c3, "碎石子出现了。轻触它选中。",
                        holes=[(316, 422, 404, 510)], hand=(360, 472), energy=29, seed=15)

    # F4 · T3 冰冻格解冻合成 Lv2 星尘
    c4 = dict(base)
    c4[(1, 3)] = dict(kind="part", icon_name="rock", level=1, selected=True)
    f4 = tutorial_frame(c4, "再点那块被冰封的碎石子——冰碎即合成 Lv2 星尘！",
                        holes=[(316, 422, 404, 510), (480, 422, 568, 510)],
                        hand=(524, 472), energy=29, seed=16,
                        arrow=((414, 466), (472, 466)))

    frames = [
        (f1, "T0", "T0 · 唤醒种子",
         "轻触世界树面板中央的金色种子 → 闪电解封棋盘母体 (1,4)，能量保持 30/40。"),
        (f2, "T1", "T1 · 点击母体闪电",
         "消耗 1 能量（30→29），在距母体最近的空格 (1,3) 生成 Lv1「碎石子」。"),
        (f3, "T2", "T2 · 选中碎石子",
         "点击 (1,3) 碎石子：金框高亮 + 图标上浮 2px，静候第二次点击。"),
        (f4, "T3", "T3 · 冰冻格解冻合成",
         "点 (1,5) 冰封碎石子：冰壳碎裂并直接合成 Lv2「星尘」，1-1 进度 +1。"),
    ]
    XS, Y = [60, 450, 840, 1230], 84
    for i, (fr, tag, title, body) in enumerate(frames):
        x = XS[i]
        # 投影
        lay = c.layer()
        c.rrect(x, Y + 6, x + 360, Y + 646, 14, fill=rgba((0, 0, 0), 0.45), layer=lay)
        c.compose(lay, blur=12)
        # 帧图（720×1280 → 360×640，圆角裁切）
        small = fr.img.resize((720, 1280), Image.LANCZOS)
        mask = Image.new("L", (720, 1280), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, 719, 1279], radius=24, fill=255)
        c.img.paste(small, (x * 2, Y * 2), mask)
        c.rrect(x, Y, x + 360, Y + 640, 12, outline=rgba(C["gold"], 0.32), width=1.2)
        # 帧间箭头
        if i < 3:
            ax, ay = x + 375, 404
            c.poly([(ax - 7, ay - 9), (ax + 8, ay), (ax - 7, ay + 9)], fill=rgba(C["gold"], 0.92))
        # 帧下说明
        by = 744
        c.rrect(x, by, x + 46, by + 28, 14, fill=rgba(C["gold"], 0.18),
                outline=rgba(C["gold"], 0.60), width=1.0)
        c.text(x + 23, by + 14, tag, 14, C["gold"], weight="bold", anchor="mm")
        c.text(x + 56, by + 14, title, 16.5, C["text"], weight="bold", anchor="lm")
        for k, ln in enumerate(wrap_cjk(c, body, 13.2, 352)[:3]):
            c.text(x, 790 + k * 21, ln, 13.2, rgba(C["text_dim"], 0.95), anchor="lm")

    finish_landscape(c, "06-tutorial-flow.png", 1600, 860,
                     "06 · 引导分镜 Tutorial Flow",
                     "第一卷引导 T0–T3：唤醒种子 → 闪电解封 → 选中碎石子 → 冰冻格解冻合成星尘",
                     right="对应 §8.5 / §10.2 · 2× 超采样")


if __name__ == "__main__":
    scene_guide()
    scene_merge()
    scene_cards()
    scene_card_detail()
    scene_map()
    scene_tutorial()
    print("输出目录:", STYLE_DIR)
