# -*- coding: utf-8 -*-
"""世界树 5 阶段绘制（§7.8）：seed / sprout / sapling / young / world。"""
import math
from PIL import Image, ImageDraw
from mockup_lib import C, rgba, mix

GOLD = C["gold"]
GOLD_D = C["gold_deep"]
LEAF = (111, 227, 181)
LEAF_D = (58, 156, 132)
TRUNK = (196, 154, 96)
TRUNK_D = (120, 86, 58)


def rot_ellipse(c, cx, cy, rx, ry, angle, fill, outline=None, w=1.0):
    """在逻辑坐标绘制旋转椭圆（用于叶片）。"""
    s = c.s
    pad = 4
    tw = int((rx * 2 + pad * 2) * s)
    th = int((ry * 2 + pad * 2) * s)
    layer = Image.new("RGBA", (tw, th), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.ellipse([pad * s, pad * s, tw - pad * s, th - pad * s], fill=fill,
              outline=outline, width=int(w * s) if outline else 0)
    layer = layer.rotate(angle, resample=Image.BICUBIC, expand=True)
    base = Image.new("RGBA", c.img.size, (0, 0, 0, 0))
    base.paste(layer, (int(cx * s - layer.size[0] / 2), int(cy * s - layer.size[1] / 2)), layer)
    c.img = Image.alpha_composite(c.img, base)


def leaf(c, x, y, length, angle_deg, fill=LEAF, vein=True):
    """叶片：从 (x,y) 沿 angle 方向伸出。"""
    a = math.radians(angle_deg)
    lx = x + length * 0.55 * math.cos(a)
    ly = y + length * 0.55 * math.sin(a)
    rot_ellipse(c, lx, ly, length * 0.56, length * 0.26, -angle_deg, rgba(fill, 0.96))
    if vein:
        c.line([(x, y), (x + length * 0.86 * math.cos(a), y + length * 0.86 * math.sin(a))],
               rgba(mix(fill, (255, 255, 255), 0.35), 0.6), width=max(0.8, length * 0.055))


def spark(c, x, y, r, color=GOLD, alpha=0.95):
    c.ell(x, y, r, r, fill=rgba(color, alpha))
    c.line([(x - r * 2.1, y), (x + r * 2.1, y)], rgba(color, alpha * 0.6), width=max(0.7, r * 0.35))
    c.line([(x, y - r * 2.1), (x, y + r * 2.1)], rgba(color, alpha * 0.6), width=max(0.7, r * 0.35))


def glow_dot(c, x, y, r, color=GOLD, strength=0.6):
    c.radial_light(x, y, r * 3.6, color, strength=strength, power=2.2)
    c.ell(x, y, r, r, fill=rgba(mix(color, (255, 255, 255), 0.55), 1.0))


def draw_tree(c, cx, cy, w, h, stage):
    """在 (cx,cy) 为中心的 w×h 区域内绘制世界树阶段 0..4。"""
    k = h / 150.0  # 以 150 逻辑高为设计基准
    base_y = cy + h * 0.38

    if stage == 0:
        # 黑暗种子：暗底 + 中心一粒金白光点
        c.radial_light(cx, cy, w * 0.48, (18, 24, 58), strength=0.55, power=1.6)
        glow_dot(c, cx, cy, 5.2 * k, GOLD, 0.6)
        for i in range(8):
            a = math.radians(i * 45 + 10)
            rr = (24 + (i % 2) * 9) * k
            c.ell(cx + rr * math.cos(a), cy + rr * math.sin(a), 0.9 * k, 0.9 * k,
                  fill=rgba(C["gold"], 0.55))
        return

    c.radial_light(cx, cy + 4 * k, w * 0.46, (20, 30, 70), strength=0.5, power=1.6)

    # 土丘
    if stage >= 1:
        c.ell(cx, base_y + 2 * k, 30 * k, 7 * k, fill=rgba((36, 44, 82), 0.95))
        c.ell(cx, base_y + 1 * k, 22 * k, 4.5 * k, fill=rgba((54, 64, 108), 0.9))

    if stage == 1:
        glow_dot(c, cx, base_y - 8 * k, 2.4 * k, GOLD, 0.55)
        # 种皮两瓣
        rot_ellipse(c, cx - 11 * k, base_y - 1 * k, 9 * k, 5.5 * k, 24, TRUNK_D)
        rot_ellipse(c, cx + 9 * k, base_y - 2 * k, 8 * k, 5 * k, -28, TRUNK_D)
        # 短芽
        c.line([(cx, base_y - 2 * k), (cx - 1.5 * k, base_y - 20 * k)], TRUNK, width=3.2 * k)
        leaf(c, cx - 1.5 * k, base_y - 20 * k, 20 * k, -152, LEAF)
        leaf(c, cx - 0.5 * k, base_y - 17 * k, 19 * k, -28, mix(LEAF, GOLD, 0.22))
        # 金色须光
        for sgn, ln in ((-1, 16), (-1, 10), (1, 14)):
            c.line([(cx, base_y - 4 * k), (cx + sgn * ln * k * 0.7, base_y - (10 + ln * 0.4) * k)],
                   rgba(GOLD, 0.45), width=1.1 * k)
        spark(c, cx - 4 * k, base_y - 26 * k, 2.2 * k)
        spark(c, cx + 22 * k, base_y - 15 * k, 1.6 * k, C["ice"])

    elif stage == 2:
        c.line([(cx, base_y), (cx + 1 * k, base_y - 22 * k), (cx - 2 * k, base_y - 42 * k)],
               TRUNK, width=3.6 * k)
        for (lx, ly, ang, ln, col) in (
            (cx - 1 * k, base_y - 30 * k, -150, 21 * k, LEAF),
            (cx - 1 * k, base_y - 33 * k, -32, 21 * k, mix(LEAF, GOLD, 0.18)),
            (cx - 2 * k, base_y - 42 * k, -115, 19 * k, mix(LEAF, C["ice"], 0.25)),
            (cx - 2 * k, base_y - 42 * k, -60, 19 * k, LEAF),
        ):
            leaf(c, lx, ly, ln, ang, col)
        glow_dot(c, cx - 2 * k, base_y - 44 * k, 2.0 * k, (190, 240, 200), 0.35)
        for (dx, dy, r, col) in ((-20, -24, 1.5, GOLD), (19, -38, 1.6, GOLD), (8, -52, 1.4, C["ice"])):
            spark(c, cx + dx * k, base_y + dy * k, r * k, col)

    elif stage == 3:
        c.line([(cx, base_y), (cx + 2 * k, base_y - 26 * k), (cx, base_y - 48 * k)],
               TRUNK, width=5.0 * k)
        c.line([(cx, base_y - 26 * k), (cx - 20 * k, base_y - 46 * k), (cx - 28 * k, base_y - 62 * k)],
               TRUNK_D, width=3.0 * k)
        c.line([(cx, base_y - 30 * k), (cx + 22 * k, base_y - 48 * k), (cx + 29 * k, base_y - 64 * k)],
               TRUNK_D, width=3.0 * k)
        for (ex, ey, r, col) in (
            (cx - 27 * k, base_y - 64 * k, 15 * k, LEAF_D),
            (cx - 11 * k, base_y - 58 * k, 14 * k, LEAF),
            (cx + 10 * k, base_y - 58 * k, 14 * k, LEAF),
            (cx + 28 * k, base_y - 66 * k, 15 * k, mix(LEAF, C["ice"], 0.3)),
            (cx + 1 * k, base_y - 72 * k, 18 * k, mix(LEAF, GOLD, 0.16)),
        ):
            c.ell(ex, ey, r, r * 0.86, fill=rgba(col, 0.92))
        for (dx, dy, r, col) in ((-26, -70, 1.6, GOLD), (4, -82, 1.8, GOLD), (24, -74, 1.5, C["ice"]),
                                 (-6, -56, 1.4, GOLD)):
            spark(c, cx + dx * k, base_y + dy * k, r * k, col)

    elif stage >= 4:
        c.radial_light(cx, base_y - 66 * k, 74 * k, GOLD, strength=0.32, power=2.0)
        c.line([(cx, base_y), (cx + 2 * k, base_y - 30 * k), (cx, base_y - 58 * k)], TRUNK, width=8.0 * k)
        c.line([(cx - 3 * k, base_y - 6 * k), (cx - 14 * k, base_y - 30 * k), (cx - 32 * k, base_y - 54 * k)],
               TRUNK_D, width=4.5 * k)
        c.line([(cx + 4 * k, base_y - 6 * k), (cx + 15 * k, base_y - 30 * k), (cx + 34 * k, base_y - 54 * k)],
               TRUNK_D, width=4.5 * k)
        c.line([(cx, base_y - 40 * k), (cx + 1 * k, base_y - 78 * k)], TRUNK, width=5.0 * k)
        # 冠冕圆环
        c.ell(cx, base_y - 72 * k, 52 * k, 30 * k, outline=rgba(GOLD, 0.6), width=2.0 * k)
        c.ell(cx, base_y - 72 * k, 42 * k, 23 * k, outline=rgba(GOLD, 0.28), width=1.2 * k)
        for (ex, ey, r, col) in (
            (cx - 36 * k, base_y - 60 * k, 18 * k, LEAF_D),
            (cx - 20 * k, base_y - 76 * k, 20 * k, LEAF),
            (cx + 22 * k, base_y - 77 * k, 20 * k, mix(LEAF, GOLD, 0.2)),
            (cx + 38 * k, base_y - 60 * k, 17 * k, mix(LEAF, C["ice"], 0.3)),
            (cx, base_y - 88 * k, 22 * k, mix(LEAF, GOLD, 0.25)),
            (cx - 14 * k, base_y - 58 * k, 16 * k, LEAF),
            (cx + 14 * k, base_y - 58 * k, 16 * k, LEAF),
        ):
            c.ell(ex, ey, r, r * 0.85, fill=rgba(col, 0.94))
        for (dx, dy, r, col) in ((-30, -78, 2.2, GOLD), (2, -98, 2.4, GOLD), (34, -72, 2.0, GOLD),
                                 (-10, -66, 1.8, C["ice"]), (16, -84, 2.0, GOLD), (-38, -54, 1.6, GOLD)):
            spark(c, cx + dx * k, base_y + dy * k, r * k, col)
