# -*- coding: utf-8 -*-
"""界面通用组件（按文档 §6 逻辑坐标实现）。"""
import math
import random
from PIL import Image, ImageDraw
from mockup_lib import Canvas, C, rgba, mix, get_font
from mockup_icons import icon, Tile, ic_snow
from mockup_tree import draw_tree, spark


# ---------------- 背景 ----------------
def space_bg(c, seed=7, star_count=110):
    import numpy as np
    w, h = c.img.size
    ys = np.linspace(0, 1, h)
    stops = [(0.0, C["bg_deep"]), (0.48, C["bg_mid"]), (1.0, C["bg_panel"])]
    arr = np.zeros((h, w, 4), dtype=np.uint8)
    col = np.zeros((h, 3))
    for i in range(len(stops) - 1):
        t0, c0 = stops[i]
        t1, c1 = stops[i + 1]
        m = (ys >= t0) & (ys <= t1)
        f = ((ys[m] - t0) / (t1 - t0))[:, None]
        col[m] = np.array(c0)[None, :] + (np.array(c1) - np.array(c0))[None, :] * f
    arr[:, :, :3] = col[:, None, :].astype(np.uint8)
    arr[:, :, 3] = 255
    c.img = Image.fromarray(arr, "RGBA")
    # 星云光
    c.radial_light(c.w * 0.84, c.h * 0.09, 430, C["gold"], strength=0.10, power=2.0)
    c.radial_light(c.w * 0.08, c.h * 0.64, 520, C["gem"], strength=0.13, power=2.0)
    c.radial_light(c.w * 0.92, c.h * 0.84, 430, C["ice"], strength=0.10, power=2.0)
    # 星点
    rng = random.Random(seed)
    for i in range(star_count):
        x = rng.uniform(0, c.w)
        y = rng.uniform(0, c.h)
        r = rng.choice([0.5, 0.6, 0.7, 0.8, 1.0, 1.2, 1.6])
        a = rng.uniform(0.18, 0.72)
        colr = rng.choice([(255, 255, 255), C["gold"], C["ice"], C["ice"]])
        c.ell(x, y, r, r, fill=rgba(colr, a))
    # 少量十字亮星
    for _ in range(9):
        x = rng.uniform(16, c.w - 16)
        y = rng.uniform(16, c.h * 0.9)
        r = rng.uniform(1.6, 2.6)
        colr = rng.choice([C["gold"], C["ice"], (255, 255, 255)])
        c.ell(x, y, r, r, fill=rgba(colr, 0.9))
        c.line([(x - r * 3.4, y), (x + r * 3.4, y)], rgba(colr, 0.35), width=0.8)
        c.line([(x, y - r * 3.4), (x, y + r * 3.4)], rgba(colr, 0.35), width=0.8)


# ---------------- 面板 / 胶囊 / 按钮 ----------------
def glass(c, x0, y0, x1, y1, r=24, alpha=0.82, fill=None, border=None, bw=1.0,
          shadow=True, glow=True, glow_a=0.18):
    if shadow:
        lay = c.layer()
        c.rrect(x0, y0 + 5, x1, y1 + 5, r, fill=rgba((0, 0, 0), 0.42), layer=lay)
        c.compose(lay, blur=12)
    if glow:
        lay = c.layer()
        c.rrect(x0, y0, x1, y1, r, outline=rgba(C["gold"], glow_a), width=2.4, layer=lay)
        c.compose(lay, blur=6)
    f = fill if fill is not None else rgba(C["bg_panel"], alpha)
    b = border if border is not None else rgba(C["gold"], 0.35)
    c.rrect(x0, y0, x1, y1, r, fill=f, outline=b, width=bw)
    if x1 - x0 > 24:
        c.line([(x0 + r, y0 + 1.3), (x1 - r, y0 + 1.3)], rgba((255, 255, 255), 0.07), width=1.1)


def pill(c, x0, y0, x1, y1, fill=None, outline=None, bw=1.0, shadow=False):
    if shadow:
        lay = c.layer()
        c.rrect(x0, y0 + 4, x1, y1 + 4, (y1 - y0) / 2, fill=rgba((0, 0, 0), 0.35), layer=lay)
        c.compose(lay, blur=10)
    c.rrect(x0, y0, x1, y1, (y1 - y0) / 2,
            fill=fill if fill is not None else rgba(C["bg_panel"], 0.82),
            outline=outline if outline is not None else rgba(C["gold"], 0.30), width=bw)


def gold_button(c, x0, y0, x1, y1, label, size=22, r=None, enabled=True, sub=None):
    r = (y1 - y0) / 2 if r is None else r
    if enabled:
        lay = c.layer()
        c.rrect(x0, y0, x1, y1, r, outline=rgba(C["gold"], 0.55), width=3, layer=lay)
        c.compose(lay, blur=9)
        c.grad_rrect(x0, y0, x1, y1, r, mix(C["gold"], (255, 255, 255), 0.18), C["gold_deep"],
                     a_top=255, a_bot=255)
        c.line([(x0 + r, y0 + 1.5), (x1 - r, y0 + 1.5)], rgba((255, 255, 255), 0.55), width=1.2)
        ty = (y0 + y1) / 2 if sub is None else (y0 + y1) / 2 - 7
        c.text((x0 + x1) / 2, ty, label, size, rgba(C["ink"], 1.0), weight="bold", anchor="mm")
        if sub:
            c.text((x0 + x1) / 2, ty + size * 0.82, sub, 12, rgba(C["ink"], 0.72), anchor="mm")
    else:
        c.rrect(x0, y0, x1, y1, r, fill=rgba((60, 70, 100), 0.62),
                outline=rgba(C["ice"], 0.25), width=1.0)
        c.text((x0 + x1) / 2, (y0 + y1) / 2, label, size, rgba(C["text_dim"], 0.85), weight="bold", anchor="mm")


# ---------------- 顶部资源栏 ----------------
def plus_badge(c, cx, cy, d=28, alpha=1.0):
    """金色圆形「+」徽标（能量 / 宝石胶囊图标左侧，基准 28×28）。"""
    r = d / 2.0
    # 外发光
    lay = c.layer()
    c.ell(cx, cy, r + 1.0, r + 1.0, outline=rgba(C["gold"], 0.40 * alpha), width=2.6, layer=lay)
    c.compose(lay, blur=3)
    # 下投影
    lay = c.layer()
    c.ell(cx, cy + 1.4, r, r, fill=rgba((0, 0, 0), 0.38 * alpha), layer=lay)
    c.compose(lay, blur=3)
    # 纵向渐变金底 + 细高光边
    c.grad_rrect(cx - r, cy - r, cx + r, cy + r, r,
                 mix(C["gold"], (255, 255, 255), 0.22), C["gold_deep"],
                 a_top=int(255 * alpha), a_bot=int(255 * alpha))
    c.rrect(cx - r, cy - r, cx + r, cy + r, r, outline=rgba((255, 255, 255), 0.35 * alpha), width=0.9)
    c.arc(cx, cy, r * 0.68, r * 0.68, 205, 325, rgba((255, 255, 255), 0.55 * alpha), width=1.3)
    # 「+」 深色线 2.4
    arm = d * 0.23
    w = 2.4 if d >= 26 else 2.0
    ink = rgba(C["ink"], alpha)
    c.line([(cx - arm, cy), (cx + arm, cy)], ink, width=w)
    c.line([(cx, cy - arm), (cx, cy + arm)], ink, width=w)


def topbar(c, gold=0, energy=27, emax=40, gems=30, level=1, countdown="00:42 后 +1",
           energy_low=False, level_ready=False, dim=False):
    a = 0.72 if dim else 1.0
    # 金币胶囊
    glass(c, 24, 18, 196, 82, r=32, alpha=0.82 * a, shadow=False, glow=False)
    icon(c, "coin", 57, 50, 34)
    c.text(82, 50, f"{gold}", 22, rgba(C["text"], a), weight="bold", anchor="lm")
    bx0, bx1 = 136, 188
    if level_ready:
        c.rrect(bx0, 36, bx1, 64, 14, fill=rgba(C["gold"], 0.95))
        c.text((bx0 + bx1) / 2, 50, f"Lv.{level}", 14, C["ink"], weight="bold", anchor="mm")
    else:
        c.rrect(bx0, 36, bx1, 64, 14, fill=rgba(C["gold"], 0.16), outline=rgba(C["gold"], 0.35), width=0.8)
        c.text((bx0 + bx1) / 2, 50, f"Lv.{level}", 14, rgba(C["gold"], 0.95), weight="bold", anchor="mm")
    # 能量胶囊（左端 + 徽标 → 补能窗）
    glass(c, 204, 18, 412, 82, r=32, alpha=0.82 * a, shadow=False, glow=False)
    plus_badge(c, 220, 50, 28, alpha=a)
    icon(c, "energy", 260, 50, 30, alpha=a)
    c.text(276, 41, f"{energy}/{emax}", 22, rgba(C["danger"] if energy_low else C["text"], a),
           weight="bold", anchor="lm")
    c.text(276, 65, countdown if energy < emax else "能量已满", 13, rgba(C["text_dim"], 0.85 * a), anchor="lm")
    # 宝石胶囊（左端 + 徽标 → 宝石商店）
    glass(c, 420, 18, 580, 82, r=32, alpha=0.82 * a, shadow=False, glow=False)
    plus_badge(c, 436, 50, 28, alpha=a)
    icon(c, "gem", 472, 50, 30, alpha=a)
    c.text(492, 50, f"{gems}", 22, rgba(C["text"], a), weight="bold", anchor="lm")
    # 购物车按钮
    glass(c, 588, 18, 696, 82, r=32, alpha=0.86 * a, shadow=False, glow=True, glow_a=0.35,
          border=rgba(C["gold"], 0.72), bw=1.5)
    icon(c, "cart", 624, 50, 32)
    c.text(650, 50, "商店", 18, rgba(C["gold"], 0.98), weight="bold", anchor="lm")


# ---------------- 卷标题行 / 提示条 ----------------
def volume_bar(c, prefix="第一卷", name="星球诞生", cur=1, total=3, done=0, y=109):
    pw = c.text_w(prefix + " ", 18, weight="bold")
    c.text(24, y, prefix, 18, C["gold"], weight="bold", anchor="lm")
    c.text(24 + pw, y, " · " + name, 18, C["text"], weight="bold", anchor="lm")
    # 右侧进度
    segs = ["第一", "第二", "第三"]
    dots_x1 = 696
    for i in range(3):
        cx = dots_x1 - 6 - i * 16
        if i < done:
            c.ell(cx, y, 4.5, 4.5, fill=C["gold"])
        elif i == done:
            c.ell(cx, y, 4.5, 4.5, outline=C["gold"], width=1.6)
        else:
            c.ell(cx, y, 4.5, 4.5, fill=rgba(C["text_dim"], 0.35))
    c.text(dots_x1 - 48 - 10, y, f"1-{cur} / {total} 小卷", 16, rgba(C["text_dim"], 0.9), anchor="rm")


def hint_bar(c, text, ic="info", y0=1090, y1=1128, x0=76, x1=644, ic_color=None):
    glass(c, x0, y0, x1, y1, r=(y1 - y0) / 2, alpha=0.92, shadow=False, glow=False,
          border=rgba(C["ice"], 0.28))
    if ic:
        icon(c, ic, x0 + 28, (y0 + y1) / 2, 17, alpha=1.0)
        if ic_color or ic == "info":
            pass
        c.text(x0 + 44, (y0 + y1) / 2, text, 16, C["text"], anchor="lm")
    else:
        c.text((x0 + x1) / 2, (y0 + y1) / 2, text, 16, C["text"], anchor="mm")


# ---------------- 底部导航 ----------------
def nav_glyph(c, key, cx, cy, size, color):
    """导航图标（单色，适配激活态深色）。"""
    s = size / 2.0
    if key == "merge":
        for dx, dy in ((-0.26 * s, -0.26 * s), (0.26 * s, -0.26 * s), (-0.26 * s, 0.26 * s)):
            c.rrect(cx + dx - 0.2 * s, cy + dy - 0.2 * s, cx + dx + 0.2 * s, cy + dy + 0.2 * s, 0.1 * s, fill=color)
        pts = [(cx + 0.26 * s, cy + 0.05 * s), (cx + 0.46 * s, cy + 0.26 * s),
               (cx + 0.26 * s, cy + 0.47 * s), (cx + 0.06 * s, cy + 0.26 * s)]
        c.poly(pts, fill=color)
    elif key == "cards":
        c.rrect(cx - 0.42 * s, cy - 0.5 * s, cx + 0.3 * s, cy + 0.44 * s, 0.14 * s, fill=color)
        c.poly([(cx + 0.42 * s, cy - 0.3 * s), (cx + 0.42 * s, cy + 0.46 * s),
                (cx + 0.14 * s, cy + 0.58 * s), (cx - 0.1 * s, cy + 0.44 * s), (cx + 0.26 * s, cy + 0.34 * s)],
               fill=rgba(color[:3] + (160,) if len(color) == 4 else color, 1.0))
        c.ell(cx - 0.06 * s, cy - 0.04 * s, 0.15 * s, 0.15 * s, fill=rgba(C["bg_deep"], 0.85))
    elif key == "map":
        c.poly([(cx - 0.52 * s, cy - 0.34 * s), (cx - 0.16 * s, cy - 0.46 * s), (cx - 0.16 * s, cy + 0.34 * s),
                (cx - 0.52 * s, cy + 0.46 * s)], fill=color)
        c.poly([(cx - 0.1 * s, cy - 0.46 * s), (cx + 0.22 * s, cy - 0.36 * s), (cx + 0.22 * s, cy + 0.44 * s),
                (cx - 0.1 * s, cy + 0.34 * s)], fill=rgba(color[:3] + (170,) if len(color) == 4 else color, 1.0))
        c.poly([(cx + 0.28 * s, cy - 0.36 * s), (cx + 0.56 * s, cy - 0.46 * s), (cx + 0.56 * s, cy + 0.34 * s),
                (cx + 0.28 * s, cy + 0.44 * s)], fill=color)


def bottom_nav(c, active="merge", cards_unlocked=True, y0=1158, badge_cards=False):
    items = [("merge", "合成"), ("cards", "卡片"), ("map", "背景")]
    for i, (key, label) in enumerate(items):
        if key == "cards" and not cards_unlocked:
            continue
        x0 = 24 + i * 108
        x1 = x0 + 96
        y1 = y0 + 96
        cx = (x0 + x1) / 2
        if key == active:
            lay = c.layer()
            c.rrect(x0, y0, x1, y1, 24, outline=rgba(C["gold"], 0.65), width=3, layer=lay)
            c.compose(lay, blur=9)
            c.grad_rrect(x0, y0, x1, y1, 24, mix(C["gold"], (255, 255, 255), 0.16), C["gold_deep"])
            c.line([(x0 + 24, y0 + 1.5), (x1 - 24, y0 + 1.5)], rgba((255, 255, 255), 0.5), width=1.1)
            ink = rgba(C["ink"], 1.0)
            nav_glyph(c, key, cx, y0 + 38, 40, ink)
            c.text(cx, y0 + 78, label, 14, ink, weight="bold", anchor="mm")
        else:
            glass(c, x0, y0, x1, y1, r=24, alpha=0.78, shadow=True, glow=False)
            nav_glyph(c, key, cx, y0 + 38, 40, rgba(C["text"], 0.92))
            c.text(cx, y0 + 78, label, 14, rgba(C["text_dim"], 0.95), weight="bold", anchor="mm")
        if key == "cards" and badge_cards:
            c.ell(x1 - 12, y0 + 12, 6, 6, fill=C["danger"], outline=rgba(C["bg_deep"], 0.9), width=1.5)


def status_text(c, text="Lv.3 · 产出 ×1"):
    c.text(696, 1226, text, 14, rgba(C["text_dim"], 0.9), anchor="rm")


# ---------------- 棋盘 ----------------
def cell_rect(r, ci):
    x0 = 76 + ci * 82
    y0 = 346 + r * 82
    return x0, y0, x0 + 76, y0 + 76


def grid_cell(c, r, ci, kind="empty", icon_name=None, level=1, selected=False,
              highlight=False, pulse=False, alpha_icon=1.0):
    x0, y0, x1, y1 = cell_rect(r, ci)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2

    if highlight or pulse:
        lay = c.layer()
        c.rrect(x0 - 3, y0 - 3, x1 + 3, y1 + 3, 20, outline=rgba(C["gold"], 0.95 if pulse else 0.75),
                width=3.2, layer=lay)
        c.compose(lay, blur=7)

    if kind == "empty":
        c.rrect(x0, y0, x1, y1, 18, fill=rgba(C["bg_cell"], 0.72), outline=rgba(C["ice"], 0.10), width=1.0)
        c.line([(x0 + 14, y0 + 1.2), (x1 - 14, y0 + 1.2)], rgba((255, 255, 255), 0.05), width=1.0)
        return

    if kind == "frozen":
        c.grad_rrect(x0, y0, x1, y1, 18, C["ice_deep"], C["ice"], a_top=150, a_bot=110)
        c.rrect(x0, y0, x1, y1, 18, outline=rgba(C["ice"], 0.62), width=1.0)
        c.line([(x0 + 12, y0 + 14), (x1 - 14, y0 + 6)], rgba((255, 255, 255), 0.16), width=5.0)
        if icon_name:
            icon(c, icon_name, cx, cy, 52, alpha=0.5 * alpha_icon)
        t = Tile(c, cx, cy, 34)
        ic_snow(t, rgba((232, 244, 255), 0.62))
        t.stamp()
        c.line([(x0 + 18, y0 + 58), (x0 + 28, y0 + 44), (x0 + 34, y0 + 52)], rgba((255, 255, 255), 0.35), width=1.2)
        c.line([(x1 - 22, y0 + 18), (x1 - 30, y0 + 30), (x1 - 22, y0 + 36)], rgba((255, 255, 255), 0.30), width=1.2)
        return

    # part / mother
    if kind == "part":
        if selected:
            lay = c.layer()
            c.rrect(x0 - 2, y0 - 2, x1 + 2, y1 + 2, 20, outline=rgba(C["gold"], 0.9), width=4, layer=lay)
            c.compose(lay, blur=8)
        fillc = rgba(mix(C["bg_panel"], (255, 255, 255), 0.06), 0.95) if selected else rgba(C["bg_panel"], 0.92)
        c.rrect(x0, y0, x1, y1, 18, fill=fillc,
                outline=rgba(C["gold"], 1.0 if selected else 0.26), width=2.2 if selected else 1.0)
        if level >= 3:
            c.radial_light(cx, cy, 40, C["gold"], strength=0.22, power=2.0)
        iy = cy - (2 if selected else 0)
        icon(c, icon_name, cx, iy, 54 if selected else 52, alpha=alpha_icon)
        if level >= 3:
            n = min(3, level - 2)
            for k in range(n):
                sx = x1 - 8 - k * 8
                sy = y0 + 10
                c.ell(sx, sy, 2.4, 2.4, fill=C["gold"])
        return

    if kind == "mother":
        lay = c.layer()
        c.rrect(x0, y0, x1, y1, 18, outline=rgba(C["gold"], 0.75), width=3.4, layer=lay)
        c.compose(lay, blur=7)
        c.rrect(x0, y0, x1, y1, 18, fill=rgba(C["bg_panel"], 0.96), outline=rgba(C["gold"], 0.88), width=1.6)
        c.radial_light(cx, cy, 44, C["gold"], strength=0.24, power=2.0)
        icon(c, icon_name, cx, cy - 2, 52, alpha=alpha_icon)
        # 左上「母体」标
        c.rrect(x0 + 5, y0 + 5, x0 + 41, y0 + 24, 9, fill=rgba(C["gold"], 0.94))
        c.text(x0 + 23, y0 + 14.5, "母体", 12, C["ink"], weight="bold", anchor="mm")
        # 右上 -1 能量标
        c.rrect(x1 - 37, y0 + 5, x1 - 5, y0 + 24, 9, fill=rgba(C["bg_deep"], 0.72),
                outline=rgba(C["gold"], 0.45), width=0.8)
        c.text(x1 - 21, y0 + 14.5, "-1", 12, C["gold"], weight="bold", anchor="mm")
        # 底部居中产出预览 ×N
        prod = 1 + (level - 1) // 3
        c.rrect(cx - 15, y1 - 18, cx + 15, y1 - 4, 7, fill=rgba(C["bg_deep"], 0.86),
                outline=rgba(C["gold"], 0.45), width=0.8)
        c.text(cx, y1 - 11, f"×{prod}", 12, rgba(C["gold"], 0.98), weight="bold", anchor="mm")


def board(c, cells, mother_cell=None):
    """cells: dict {(r,c): (kind, icon, level, selected)}"""
    c.rrect(64, 334, 656, 1090, 28, fill=rgba((8, 13, 34), 0.55), outline=rgba(C["ice"], 0.12), width=1.0)
    for r in range(9):
        for ci in range(7):
            info = cells.get((r, ci))
            if info is None:
                grid_cell(c, r, ci, "empty")
            else:
                kw = dict(info)
                grid_cell(c, r, ci, **kw)
