# -*- coding: utf-8 -*-
"""常驻 HUD、棋盘与通用组件。"""
import math
import random
from PIL import Image, ImageDraw
from mockup_lib import Canvas, C, rgba, mix
from mockup_icons import icon, ic_snow, Tile

BOARD_X, BOARD_Y, CELL, GAP = 70, 340, 76, 6


def space_bg(c, seed=7, star_count=90, dim=False):
    # 纵向三段夜幕渐变。
    top, mid, bot = (6, 10, 24), (11, 18, 48), (19, 27, 61)
    d = ImageDraw.Draw(c.img, "RGBA")
    for yy in range(c.img.height):
        t = yy / max(1, c.img.height - 1)
        if t < 0.55:
            k = t / 0.55
            col = tuple(round(top[i] * (1 - k) + mid[i] * k) for i in range(3))
        else:
            k = (t - 0.55) / 0.45
            col = tuple(round(mid[i] * (1 - k) + bot[i] * k) for i in range(3))
        d.line([(0, yy), (c.img.width, yy)], fill=(*col, 255))
    c.d = ImageDraw.Draw(c.img, "RGBA")
    c.radial_light(c.w * 0.20, c.h * 0.26, c.w * 0.48, C["gem"], 0.07, 1.6)
    c.radial_light(c.w * 0.84, c.h * 0.45, c.w * 0.42, C["ice"], 0.055, 1.7)
    c.radial_light(c.w * 0.48, c.h * 0.88, c.w * 0.46, C["gold"], 0.035, 1.8)
    rng = random.Random(seed)
    for _ in range(star_count):
        x, y = rng.uniform(0, c.w), rng.uniform(0, c.h)
        r = rng.choice([0.45, 0.55, 0.7, 0.9, 1.2])
        a = rng.uniform(0.22, 0.78) * (0.5 if dim else 1)
        c.ell(x, y, r, fill=rgba(C["text"] if rng.random() < 0.8 else C["gold"], a))


def glass(c, x0, y0, x1, y1, r=24, alpha=0.82, shadow=True, glow=True, glow_a=0.18,
          border=None, bw=1.0):
    if shadow:
        lay = c.layer()
        c.rrect(x0, y0 + 5, x1, y1 + 5, r, fill=rgba((0, 0, 0), 0.42), layer=lay)
        c.compose(lay, blur=6)
    if glow:
        lay = c.layer()
        c.rrect(x0, y0, x1, y1, r, outline=rgba(C["gold"], glow_a), width=3, layer=lay)
        c.compose(lay, blur=6)
    c.rrect(x0, y0, x1, y1, r, fill=rgba(C["bg_panel"], alpha),
            outline=border or rgba(C["gold"], 0.35), width=bw)
    c.line([(x0 + r, y0 + 1), (x1 - r, y0 + 1)], rgba((255, 255, 255), 0.10), width=0.8)


def pill(c, x0, y0, x1, y1, text_value, active=False, size=16):
    c.rrect(x0, y0, x1, y1, (y1 - y0) / 2,
            fill=rgba(C["gold"], 0.95) if active else rgba(C["bg_panel"], 0.82),
            outline=rgba(C["gold"], 0.75 if active else 0.26), width=1)
    c.text((x0 + x1) / 2, (y0 + y1) / 2, text_value, size,
           C["ink"] if active else rgba(C["text_dim"], 0.95), weight="bold", anchor="mm")


def gold_button(c, x0, y0, x1, y1, label, enabled=True, size=22):
    if enabled:
        lay = c.layer()
        c.rrect(x0, y0, x1, y1, (y1 - y0) / 2, outline=rgba(C["gold"], 0.28), width=4, layer=lay)
        c.compose(lay, blur=7)
        c.grad_rrect(x0, y0, x1, y1, (y1 - y0) / 2, C["gold"], C["gold_deep"])
        c.text((x0 + x1) / 2, (y0 + y1) / 2, label, size, C["ink"], weight="bold", anchor="mm")
    else:
        c.rrect(x0, y0, x1, y1, (y1 - y0) / 2, fill=rgba("#34415E", 0.75),
                outline=rgba(C["text_dim"], 0.22), width=1)
        c.text((x0 + x1) / 2, (y0 + y1) / 2, label, size, rgba(C["text_dim"], 0.75), anchor="mm")


def plus_badge(c, cx, cy, d=28, alpha=1.0):
    """能量、宝石胶囊图标左侧的金色圆形加号。"""
    r = d / 2.0
    lay = c.layer()
    c.ell(cx, cy, r + 1.0, outline=rgba(C["gold"], 0.38 * alpha), width=2.6, layer=lay)
    c.compose(lay, blur=3)
    lay = c.layer()
    c.ell(cx, cy + 1.4, r, fill=rgba((0, 0, 0), 0.38 * alpha), layer=lay)
    c.compose(lay, blur=3)
    c.grad_rrect(cx - r, cy - r, cx + r, cy + r, r,
                 mix(C["gold"], (255, 255, 255), 0.22), C["gold_deep"],
                 a_top=int(255 * alpha), a_bot=int(255 * alpha))
    c.rrect(cx - r, cy - r, cx + r, cy + r, r, outline=rgba((255, 255, 255), 0.35 * alpha), width=0.9)
    c.arc(cx, cy, r * 0.68, r * 0.68, 205, 325, rgba((255, 255, 255), 0.55 * alpha), width=1.3)
    arm = d * 0.23
    ink = rgba(C["ink"], alpha)
    c.line([(cx - arm, cy), (cx + arm, cy)], ink, width=2.4)
    c.line([(cx, cy - arm), (cx, cy + arm)], ink, width=2.4)


def topbar(c, gold=0, energy=27, emax=40, gems=30, level=1, countdown="00:42 后 +1",
           energy_low=False, level_ready=False, dim=False):
    a = 0.45 if dim else 1.0
    glass(c, 24, 18, 196, 82, r=32, alpha=0.82 * a, shadow=False, glow=False)
    icon(c, "coin", 52, 50, 32, alpha=a)
    c.text(78, 50, str(gold), 22, rgba(C["text"], a), weight="bold", anchor="lm")
    c.rrect(132, 36, 184, 64, 14, fill=rgba(C["gold"], 0.16 * a),
            outline=rgba(C["gold"], 0.35 * a), width=0.8)
    c.text(158, 50, f"Lv.{level}", 14, rgba(C["gold"], a), weight="bold", anchor="mm")

    glass(c, 204, 18, 412, 82, r=32, alpha=0.82 * a, shadow=False, glow=False)
    plus_badge(c, 220, 50, 28, alpha=a)
    icon(c, "energy", 260, 50, 30, alpha=a)
    c.text(276, 41, f"{energy}/{emax}", 22,
           rgba(C["danger"] if energy_low else C["text"], a), weight="bold", anchor="lm")
    c.text(276, 65, countdown if energy < emax else "能量已满", 13,
           rgba(C["text_dim"], 0.85 * a), anchor="lm")

    glass(c, 420, 18, 580, 82, r=32, alpha=0.82 * a, shadow=False, glow=False)
    plus_badge(c, 436, 50, 28, alpha=a)
    icon(c, "gem", 472, 50, 30, alpha=a)
    c.text(492, 50, str(gems), 22, rgba(C["text"], a), weight="bold", anchor="lm")

    glass(c, 596, 18, 696, 82, r=30, alpha=0.86 * a, shadow=False, glow=True,
          glow_a=0.30 * a, border=rgba(C["gold"], 0.68 * a), bw=1.3)
    icon(c, "cart", 626, 50, 27, alpha=a)
    c.text(648, 50, "商店", 17, rgba(C["gold"], a), weight="bold", anchor="lm")


def volume_bar(c, volume_name, subtitle, cur=1, total=3, done=0, dim=False):
    a = 0.45 if dim else 1.0
    c.text(24, 113, f"{volume_name} · {subtitle}", 18, rgba(C["gold"], a), weight="bold", anchor="lm")
    c.text(696, 113, f"{cur}-{done + 1} / {total} 小卷", 14, rgba(C["text_dim"], a), anchor="rm")
    for i in range(3):
        c.ell(552 + i * 18, 114, 4, fill=rgba(C["gold"] if i < done else C["text_dim"], (0.9 if i < done else 0.25) * a))


def hint_bar(c, text_value):
    glass(c, 40, 1100, 680, 1152, r=24, alpha=0.88, shadow=False, glow=False)
    icon(c, "info", 70, 1126, 24)
    c.text(94, 1126, text_value, 17, rgba(C["text"], 0.95), weight="regular", anchor="lm")


def nav_glyph(c, name, cx, cy, active):
    col = rgba(C["ink"] if active else C["text_dim"], 0.95)
    if name == "merge":
        for dx, dy in [(-10, -10), (10, -10), (-10, 10), (10, 10)]:
            c.rrect(cx + dx - 7, cy + dy - 7, cx + dx + 7, cy + dy + 7, 3, fill=col)
    elif name == "cards":
        c.rrect(cx - 14, cy - 17, cx + 10, cy + 17, 4, outline=col, width=2)
        c.line([(cx - 7, cy - 8), (cx + 4, cy - 8)], col, width=2)
        c.line([(cx - 7, cy), (cx + 4, cy)], col, width=2)
    else:
        c.poly([(cx - 17, cy - 13), (cx - 5, cy - 17), (cx + 6, cy - 13), (cx + 17, cy - 17),
                (cx + 17, cy + 14), (cx + 6, cy + 18), (cx - 5, cy + 14), (cx - 17, cy + 18)],
               outline=col, width=1.6)
        c.line([(cx - 5, cy - 16), (cx - 5, cy + 14)], col, width=1.2)
        c.line([(cx + 6, cy - 12), (cx + 6, cy + 18)], col, width=1.2)


def bottom_nav(c, active="merge", cards_unlocked=False):
    items = [("merge", "合成"), ("cards", "卡片"), ("map", "背景")]
    for i, (key, label) in enumerate(items):
        if key == "cards" and not cards_unlocked:
            continue
        x0 = 24 + i * 116
        act = key == active
        if act:
            c.grad_rrect(x0, 1152, x0 + 96, 1248, 24, C["gold"], C["gold_deep"])
        else:
            glass(c, x0, 1152, x0 + 96, 1248, r=24, alpha=0.82, shadow=False, glow=False)
        nav_glyph(c, key, x0 + 48, 1183, act)
        c.text(x0 + 48, 1223, label, 15, C["ink"] if act else rgba(C["text_dim"], 0.9),
               weight="bold", anchor="mm")


def status_text(c, value):
    c.text(696, 1226, value, 15, rgba(C["text_dim"], 0.82), anchor="rm")


def cell_rect(r, ci):
    x0 = BOARD_X + ci * (CELL + GAP)
    y0 = BOARD_Y + r * (CELL + GAP)
    return x0, y0, x0 + CELL, y0 + CELL


def grid_cell(c, r, ci, kind="empty", icon_name=None, level=1, selected=False, alpha_icon=1.0):
    x0, y0, x1, y1 = cell_rect(r, ci)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    if kind == "empty":
        c.rrect(x0, y0, x1, y1, 18, fill=rgba(C["bg_cell"], 0.85),
                outline=rgba(C["ice"], 0.08), width=0.8)
        return
    if kind == "mother":
        c.radial_light(cx, cy, 50, C["gold"], 0.18)
        c.rrect(x0, y0, x1, y1, 18, fill=rgba("#2B2544", 0.95),
                outline=rgba(C["gold"], 0.82), width=1.5)
        icon(c, icon_name or "lightning", cx, cy - 2, 52, alpha=alpha_icon)
        c.rrect(x0 + 5, y0 + 5, x0 + 41, y0 + 24, 9, fill=rgba(C["gold"], 0.94))
        c.text(x0 + 23, y0 + 14.5, "母体", 12, C["ink"], weight="bold", anchor="mm")
        c.rrect(x1 - 37, y0 + 5, x1 - 5, y0 + 24, 9, fill=rgba(C["bg_deep"], 0.72),
                outline=rgba(C["gold"], 0.45), width=0.8)
        c.text(x1 - 21, y0 + 14.5, "-1", 12, C["gold"], weight="bold", anchor="mm")
        prod = 1 + (level - 1) // 3
        preview_col = C["gold"] if alpha_icon >= 0.99 else C["danger"]
        c.rrect(cx - 15, y1 - 18, cx + 15, y1 - 4, 7, fill=rgba(C["bg_deep"], 0.86),
                outline=rgba(preview_col, 0.45), width=0.8)
        c.text(cx, y1 - 11, f"×{prod}", 12, rgba(preview_col, 0.98), weight="bold", anchor="mm")
        return
    if kind == "frozen":
        c.rrect(x0, y0, x1, y1, 18, fill=rgba(C["ice_deep"], 0.34),
                outline=rgba(C["ice"], 0.60), width=1)
        icon(c, icon_name or "rock", cx, cy, 50, alpha=0.55)
        c.rrect(x0, y0, x1, y1, 18, fill=rgba(C["ice"], 0.13))
        t = Tile(c, x0 + 17, y0 + 17, 20, 0.75)
        ic_snow(t)
        c.line([(x0 + 8, y0 + 50), (x0 + 48, y0 + 10)], rgba(C["text"], 0.20), width=2)
        return
    c.rrect(x0, y0, x1, y1, 18, fill=rgba("#172345", 0.96),
            outline=rgba(C["gold"] if selected else C["ice"], 0.85 if selected else 0.16),
            width=1.8 if selected else 0.8)
    if selected:
        c.radial_light(cx, cy, 48, C["gold"], 0.18)
    icon(c, icon_name or "rock", cx, cy - 2, 52)
    c.text(x1 - 8, y1 - 7, f"Lv{level}", 11, rgba(C["gold"] if selected else C["text_dim"], 0.9),
           weight="bold", anchor="rm")


def board(c, cells):
    for r in range(9):
        for ci in range(7):
            grid_cell(c, r, ci)
    for (r, ci), data in cells.items():
        grid_cell(c, r, ci, **data)
