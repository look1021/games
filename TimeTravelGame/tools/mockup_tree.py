# -*- coding: utf-8 -*-
"""世界树五阶段与光点绘制。"""
import math
import random
from mockup_lib import C, rgba


def spark(c, x, y, r=3, color=None, alpha=1.0):
    color = color or C["gold"]
    c.ell(x, y, r, fill=rgba(color, 0.9 * alpha))
    c.line([(x - r * 2.2, y), (x + r * 2.2, y)], rgba(color, 0.45 * alpha), width=0.8)
    c.line([(x, y - r * 2.2), (x, y + r * 2.2)], rgba(color, 0.45 * alpha), width=0.8)


def draw_tree(c, cx, cy, w, h, stage):
    """stage: 0 黑暗种子、1 萌芽、2 幼苗、3 小树、4 世界树。"""
    if stage == 0:
        c.radial_light(cx, cy, min(w, h) * 0.26, C["gold"], 0.30)
        spark(c, cx, cy, 2.6)
        for i in range(5):
            a = i * 2.4
            rr = 18 + i * 8
            c.ell(cx + math.cos(a) * rr, cy + math.sin(a) * rr * 0.45, 1.0,
                  fill=rgba(C["gold"], 0.30))
        return
    base_y = cy + h * 0.33
    trunk_h = h * (0.28 + stage * 0.09)
    trunk_w = 3 + stage * 1.8
    c.radial_light(cx, cy, min(w, h) * 0.55, C["gold"], 0.10 + stage * 0.025)
    c.line([(cx, base_y), (cx, base_y - trunk_h)], rgba("#B99254", 0.95), width=trunk_w)
    if stage == 1:
        c.line([(cx, base_y - trunk_h * 0.45), (cx - 12, base_y - trunk_h * 0.70)], rgba("#B99254"), width=2)
        c.ell(cx - 15, base_y - trunk_h * 0.72, 10, 5, fill=rgba("#77C98C"))
        c.ell(cx + 8, base_y - trunk_h * 0.88, 10, 5, fill=rgba("#9AD99D"))
    else:
        rng = random.Random(100 + stage)
        branches = 4 + stage * 2
        for i in range(branches):
            side = -1 if i % 2 == 0 else 1
            yy = base_y - trunk_h * (0.28 + 0.65 * i / branches)
            length = w * (0.10 + 0.018 * stage) * (0.75 + rng.random() * 0.35)
            ex, ey = cx + side * length, yy - 12 - rng.random() * 18
            c.line([(cx, yy), (ex, ey)], rgba("#B99254", 0.95), width=max(1.5, trunk_w * 0.48))
            c.ell(ex, ey, 12 + stage * 3, 7 + stage * 2,
                  fill=rgba("#66B77F" if i % 3 else "#8ACF8D", 0.88))
        c.ell(cx, base_y - trunk_h - 4, 24 + stage * 8, 14 + stage * 5,
              fill=rgba("#76C489", 0.92))
        c.ell(cx - 8, base_y - trunk_h - 10, 15 + stage * 5, 8 + stage * 3,
              fill=rgba("#A1D993", 0.62))
        if stage >= 4:
            c.arc(cx, base_y - trunk_h * 0.70, w * 0.36, h * 0.32, 190, 350,
                  rgba(C["gold"], 0.65), width=1.4)
            for i in range(7):
                a = i * math.pi / 3.5
                spark(c, cx + math.cos(a) * w * 0.28, base_y - trunk_h * 0.78 + math.sin(a) * h * 0.20,
                      1.4, alpha=0.8)
    c.ell(cx, base_y + 3, w * 0.20, 4, fill=rgba(C["gold"], 0.16))
