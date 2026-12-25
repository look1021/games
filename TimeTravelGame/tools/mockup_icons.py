# -*- coding: utf-8 -*-
"""程序化图标：与文档 §4.5 图标清单一致的风格。"""
import math
from PIL import Image, ImageDraw
from mockup_lib import C, rgba, mix, get_font


class Tile:
    """以归一化坐标 (-1..1) 绘制图标，再盖印到画布逻辑坐标 (cx, cy) 上。"""

    def __init__(self, c, cx, cy, size):
        self.c = c
        self.cx, self.cy = cx, cy
        n = size * c.s
        self.r = n / 2.0
        self.pad = n * 0.42
        self.t = int(math.ceil(n + 2 * self.pad))
        self.o = self.t / 2.0
        self.img = Image.new("RGBA", (self.t, self.t), (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.img)

    # --- 归一化坐标基础图元 ---
    def pt(self, u, v):
        return (self.o + u * self.r, self.o + v * self.r)

    def poly(self, pts, fill=None, outline=None, w=0.0):
        p = [self.pt(*q) for q in pts]
        self.d.polygon(p, fill=fill)
        if outline is not None and w:
            self.d.line(p + [p[0]], fill=outline, width=max(1, int(w * self.r)), joint="curve")

    def ell(self, u, v, ru, rv, fill=None, outline=None, w=0.0):
        x, y = self.pt(u, v)
        self.d.ellipse([x - ru * self.r, y - rv * self.r, x + ru * self.r, y + rv * self.r],
                       fill=fill, outline=outline,
                       width=max(1, int(w * self.r)) if outline is not None else 0)

    def line(self, pts, fill, w=0.1, cap=True):
        p = [self.pt(*q) for q in pts]
        W = max(1, int(w * self.r))
        self.d.line(p, fill=fill, width=W, joint="curve")
        if cap:
            rr = W / 2.0
            for x, y in (p[0], p[-1]):
                self.d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=fill)

    def arc(self, u, v, rx, ry, a0, a1, fill, w=0.1):
        x, y = self.pt(u, v)
        self.d.arc([x - rx * self.r, y - ry * self.r, x + rx * self.r, y + ry * self.r],
                   a0, a1, fill=fill, width=max(1, int(w * self.r)))

    def rrect(self, u0, v0, u1, v1, rad, fill=None, outline=None, w=0.0):
        x0, y0 = self.pt(u0, v0)
        x1, y1 = self.pt(u1, v1)
        self.d.rounded_rectangle([x0, y0, x1, y1], radius=rad * self.r, fill=fill,
                                 outline=outline,
                                 width=max(1, int(w * self.r)) if outline is not None else 0)

    def star(self, u, v, ro, ri, n, fill, rot=-90.0):
        pts = []
        for i in range(n * 2):
            ang = math.radians(rot + i * 180.0 / n)
            rr = ro if i % 2 == 0 else ri
            pts.append((u + rr * math.cos(ang), v + rr * math.sin(ang)))
        self.poly(pts, fill=fill)

    def glow(self, u, v, rr, color, strength=0.45, steps=8):
        for i in range(steps, 0, -1):
            a = strength * (1 - i / steps) ** 1.5
            if a > 0.003:
                self.ell(u, v, rr * i / steps, rr * i / steps, fill=rgba(color, a))

    def stamp(self, alpha=1.0):
        img = self.img
        if alpha < 1.0:
            r, g, b, a = img.split()
            a = a.point(lambda v: int(v * alpha))
            img = Image.merge("RGBA", (r, g, b, a))
        x = int(round(self.cx * self.c.s - self.t / 2.0))
        y = int(round(self.cy * self.c.s - self.t / 2.0))
        base = Image.new("RGBA", self.c.img.size, (0, 0, 0, 0))
        base.paste(img, (x, y))
        self.c.img = Image.alpha_composite(self.c.img, base)


INK = rgba(C["dark"], 0.55)


# ================= 通用/资源图标 =================
def ic_coin(t):
    t.glow(0, 0, 0.98, C["gold"], 0.35)
    t.ell(0, 0, 0.82, 0.82, fill=C["gold_deep"], outline=INK, w=0.07)
    t.ell(-0.02, -0.04, 0.68, 0.68, fill=C["gold"])
    t.ell(-0.02, -0.04, 0.52, 0.52, outline=rgba(C["gold_deep"], 0.9), w=0.06)
    t.star(-0.02, -0.04, 0.34, 0.14, 4, C["gold_deep"])
    t.arc(-0.02, -0.04, 0.84, 0.84, 200, 320, rgba((255, 255, 255), 0.55), w=0.07)


def ic_energy(t):
    t.glow(0, 0, 0.95, C["energy"], 0.4)
    pts = [(0.22, -0.85), (-0.42, 0.08), (-0.04, 0.08), (-0.22, 0.85),
           (0.46, -0.1), (0.06, -0.1), (0.4, -0.85)]
    t.poly(pts, fill=rgba(mix(C["energy"], (255, 255, 255), 0.45), 1.0), outline=INK, w=0.06)
    t.poly([(0.18, -0.72), (-0.18, 0.0), (0.12, 0.0), (0.06, 0.5), (0.32, -0.14), (0.14, -0.14), (0.28, -0.72)],
           fill=rgba((255, 255, 255), 0.55))


def ic_gem(t):
    t.glow(0, 0, 0.95, C["gem"], 0.4)
    top = [(-0.62, -0.35), (-0.32, -0.68), (0.32, -0.68), (0.62, -0.35)]
    left = [(-0.62, -0.35), (0.0, 0.8), (-0.95, 0.0)]
    right = [(0.62, -0.35), (0.95, 0.0), (0.0, 0.8)]
    t.poly([(-0.95, 0.0), (-0.62, -0.35), (0.62, -0.35), (0.95, 0.0), (0.0, 0.8)],
           fill=C["gem"], outline=INK, w=0.06)
    t.poly([(-0.62, -0.35), (-0.32, -0.68), (0.32, -0.68), (0.62, -0.35)], fill=mix(C["gem"], (255, 255, 255), 0.35),
           outline=INK, w=0.05)
    t.poly([(-0.62, -0.35), (-0.95, 0.0), (0.0, 0.8)], fill=mix(C["gem"], C["purple_deep"], 0.45), outline=rgba(C["dark"], 0.3), w=0.04)
    t.poly([(-0.32, -0.68), (-0.2, -0.35), (0.2, -0.35), (0.32, -0.68)], fill=rgba((255, 255, 255), 0.35))
    t.line([(-0.2, -0.35), (0.0, 0.8), (0.2, -0.35)], rgba((255, 255, 255), 0.5), w=0.04, cap=False)


def ic_cart(t):
    t.glow(0, 0, 0.95, C["gold"], 0.28)
    col = C["gold"]
    t.line([(-0.75, -0.62), (-0.48, -0.62), (-0.28, 0.3), (0.6, 0.3)], col, w=0.12)
    t.line([(-0.2, -0.38), (0.78, -0.38), (0.62, 0.14), (-0.1, 0.14)], col, w=0.12)
    t.ell(-0.08, 0.62, 0.14, 0.14, fill=col, outline=INK, w=0.05)
    t.ell(0.52, 0.62, 0.14, 0.14, fill=col, outline=INK, w=0.05)
    t.line([(-0.02, -0.28), (0.56, -0.28)], rgba(C["ink"], 0.45), w=0.06, cap=False)
    t.line([(0.0, -0.16), (0.58, -0.16)], rgba(C["ink"], 0.45), w=0.06, cap=False)


def ic_snow(t, color=None):
    col = color or C["ice"]
    for k in range(6):
        a = math.radians(k * 60 - 90)
        ca, sa = math.cos(a), math.sin(a)
        t.line([(0, 0), (0.82 * ca, 0.82 * sa)], col, w=0.11)
        for f, ln in ((0.45, 0.28), (0.68, 0.22)):
            bx, by = f * ca, f * sa
            for sgn in (-1, 1):
                a2 = a + sgn * math.radians(55)
                t.line([(bx, by), (bx + ln * math.cos(a2), by + ln * math.sin(a2))], col, w=0.09)
    t.ell(0, 0, 0.13, 0.13, fill=col)


def ic_star(t, color=None):
    t.star(0, 0, 0.85, 0.36, 5, color or C["gold"])


def ic_check(t, color=None):
    t.line([(-0.62, 0.02), (-0.14, 0.5), (0.66, -0.46)], color or C["gold"], w=0.2)


def ic_close(t, color=None):
    t.line([(-0.55, -0.55), (0.55, 0.55)], color or C["text"], w=0.18)
    t.line([(-0.55, 0.55), (0.55, -0.55)], color or C["text"], w=0.18)


def ic_lock(t, color=None):
    col = color or C["text_dim"]
    t.arc(0, -0.22, 0.42, 0.48, 180, 360, col, w=0.16)
    t.line([(-0.42, -0.22), (-0.42, 0.05)], col, w=0.16, cap=False)
    t.line([(0.42, -0.22), (0.42, 0.05)], col, w=0.16, cap=False)
    t.rrect(-0.62, -0.02, 0.62, 0.72, 0.16, fill=col)
    t.ell(0, 0.3, 0.11, 0.11, fill=rgba(C["bg_deep"], 0.95))
    t.line([(0, 0.34), (0, 0.52)], rgba(C["bg_deep"], 0.95), w=0.09, cap=False)


def ic_hand(t):
    """引导手型：食指向上。"""
    fillc = (255, 248, 232, 255)
    out = rgba(C["gold"], 0.95)
    t.rrect(-0.16, -0.86, 0.14, 0.1, 0.15, fill=fillc, outline=out, w=0.09)
    t.rrect(-0.34, -0.18, 0.44, 0.62, 0.22, fill=fillc, outline=out, w=0.09)
    t.rrect(-0.52, -0.08, -0.2, 0.34, 0.14, fill=fillc, outline=out, w=0.08)
    t.line([(-0.06, 0.5), (-0.06, 0.86)], out, w=0.1)
    t.line([(0.14, 0.5), (0.14, 0.82)], out, w=0.1)
    for i, x in enumerate((0.12, 0.28)):
        t.arc(x - 0.04, -0.02, 0.12, 0.16, 250, 90, rgba(C["gold_deep"], 0.8), w=0.06)


def ic_arrow_left(t, color=None):
    col = color or C["text"]
    t.line([(0.05, -0.6), (-0.5, 0), (0.05, 0.6)], col, w=0.16)
    t.line([(-0.5, 0), (0.62, 0)], col, w=0.16)


def ic_info(t, color=None):
    col = color or C["text_dim"]
    t.ell(0, 0, 0.8, 0.8, outline=col, w=0.12)
    t.ell(0, -0.38, 0.1, 0.1, fill=col)
    t.line([(0, -0.1), (0, 0.46)], col, w=0.14)


# ================= 第一卷图标 =================
def ic_rock(t):
    t.glow(0, 0.1, 0.9, C["ice"], 0.18)
    t.poly([(-0.88, 0.46), (-0.66, -0.24), (-0.12, -0.56), (0.24, -0.02), (0.12, 0.56), (-0.5, 0.68)],
           fill=(124, 141, 179, 255), outline=INK, w=0.05)
    t.poly([(-0.66, -0.24), (-0.12, -0.56), (0.24, -0.02), (-0.22, 0.06)],
           fill=(171, 187, 219, 255))
    t.poly([(-0.5, 0.68), (0.12, 0.56), (0.24, -0.02), (-0.22, 0.06), (-0.3, 0.44)],
           fill=(96, 111, 150, 255))
    t.poly([(0.06, 0.56), (0.28, -0.06), (0.76, -0.34), (0.94, 0.18), (0.68, 0.62)],
           fill=(102, 117, 155, 255), outline=INK, w=0.05)
    t.poly([(0.28, -0.06), (0.76, -0.34), (0.94, 0.18), (0.5, 0.18)],
           fill=(147, 165, 201, 255))
    t.line([(-0.56, -0.18), (-0.2, -0.42)], rgba((255, 255, 255), 0.45), w=0.05)


def ic_stardust(t):
    t.glow(0, 0, 0.98, C["gem"], 0.5)
    for rr, a0, a1, col in ((0.78, 20, 200, C["gem"]), (0.56, 110, 300, mix(C["gem"], (255, 255, 255), 0.4)),
                            (0.36, 200, 20, C["ice"])):
        t.arc(0, 0, rr, rr * 0.72, a0, a1, rgba(col, 0.9), w=0.1)
    t.star(0, 0, 0.42, 0.14, 4, (255, 246, 255, 255))
    for u, v, r in ((0.62, -0.46, 0.07), (-0.7, 0.38, 0.06), (-0.46, -0.56, 0.05), (0.56, 0.52, 0.05)):
        t.ell(u, v, r, r, fill=(255, 255, 255, 230))


def ic_bigbang(t):
    t.glow(0, 0, 1.0, (255, 190, 110), 0.55)
    for k in range(12):
        a = math.radians(k * 30 + 12)
        ln = 0.92 if k % 2 == 0 else 0.66
        t.line([(0.28 * math.cos(a), 0.28 * math.sin(a)), (ln * math.cos(a), ln * math.sin(a))],
               rgba(mix(C["gold"], (255, 255, 255), 0.25), 0.9), w=0.085)
    t.ell(0, 0, 0.78, 0.78, outline=rgba(C["gem"], 0.75), w=0.07)
    t.ell(0, 0, 0.56, 0.56, fill=(255, 154, 90, 255), outline=rgba(C["gold"], 0.9), w=0.06)
    t.ell(0, 0, 0.4, 0.4, fill=(255, 217, 138, 255))
    t.ell(0, 0, 0.22, 0.22, fill=(255, 250, 235, 255))


def ic_solar(t):
    t.glow(0, 0, 1.0, C["gold"], 0.4)
    # 轨道
    orbit = Image.new("RGBA", t.img.size, (0, 0, 0, 0))
    od = ImageDraw.Draw(orbit)
    cxy = t.pt(0, 0)
    for rx, ry, ang in ((0.9, 0.36, -18), (0.62, 0.24, 14)):
        od.ellipse([cxy[0] - rx * t.r, cxy[1] - ry * t.r, cxy[0] + rx * t.r, cxy[1] + ry * t.r],
                   outline=rgba(C["ice"], 0.55), width=max(1, int(0.05 * t.r)))
    orbit = orbit.rotate(0, center=cxy, resample=Image.BICUBIC)
    t.img = Image.alpha_composite(t.img, orbit)
    t.d = ImageDraw.Draw(t.img)
    # 太阳
    t.ell(0, 0, 0.34, 0.34, fill=C["gold"], outline=INK, w=0.05)
    t.ell(-0.04, -0.05, 0.23, 0.23, fill=(255, 236, 180, 255))
    for k in range(8):
        a = math.radians(k * 45)
        t.line([(0.42 * math.cos(a), 0.42 * math.sin(a)), (0.5 * math.cos(a), 0.5 * math.sin(a))],
               rgba(C["gold"], 0.9), w=0.06)
    t.ell(0.68, -0.26, 0.12, 0.12, fill=C["ice"], outline=INK, w=0.04)
    t.ell(-0.5, 0.26, 0.1, 0.1, fill=(111, 227, 181, 255), outline=INK, w=0.04)
    t.ell(0.22, 0.24, 0.07, 0.07, fill=C["text"])


def ic_earth(t):
    t.glow(0, 0, 0.98, C["ice"], 0.45)
    t.ell(0, 0, 0.82, 0.82, fill=(52, 112, 196, 255), outline=INK, w=0.05)
    # 海洋高光
    t.ell(-0.18, -0.24, 0.55, 0.5, fill=(76, 146, 226, 255))
    # 大陆
    for (u, v, ru, rv, rot, col) in (
        (-0.26, -0.12, 0.3, 0.19, -20, (95, 211, 154, 255)),
        (-0.1, 0.34, 0.22, 0.26, 18, (88, 201, 146, 255)),
        (0.42, -0.2, 0.18, 0.14, 10, (111, 227, 181, 255)),
        (0.34, 0.36, 0.12, 0.1, -12, (95, 211, 154, 255)),
    ):
        t.ell(u, v, ru, rv, fill=col)
    # 云
    for (u, v, ru, rv) in ((-0.42, -0.4, 0.26, 0.07), (0.2, -0.44, 0.3, 0.06), (0.4, 0.14, 0.24, 0.055),
                           (-0.28, 0.14, 0.22, 0.05)):
        t.ell(u, v, ru, rv, fill=rgba((244, 241, 232), 0.85))
    t.arc(-0.05, -0.05, 0.84, 0.84, 195, 320, rgba((255, 255, 255), 0.35), w=0.06)


def ic_galaxy(t):
    t.glow(0, 0, 1.0, C["gem"], 0.45)
    for arm in range(3):
        base = arm * 120 + 15
        pts = []
        for i in range(26):
            th = i / 25.0 * 1.9 * math.pi
            rr = 0.1 + 0.74 * (i / 25.0)
            ang = math.radians(base) + th
            pts.append((rr * math.cos(ang), rr * 0.72 * math.sin(ang)))
        t.line(pts, rgba(C["gem"], 0.85), w=0.12)
        pts2 = [(p[0] * 0.82, p[1] * 0.82) for p in pts]
        t.line(pts2, rgba(mix(C["gem"], C["ice"], 0.55), 0.75), w=0.06)
    t.ell(0, 0, 0.26, 0.24, fill=rgba(mix(C["gold"], (255, 255, 255), 0.4), 0.95))
    t.ell(0, 0, 0.12, 0.11, fill=(255, 250, 235, 255))


def ic_lightning(t):
    t.glow(0, 0, 1.0, C["gold"], 0.55)
    pts = [(0.22, -0.88), (-0.44, 0.08), (-0.04, 0.08), (-0.22, 0.88),
           (0.46, -0.08), (0.06, -0.08), (0.42, -0.88)]
    t.poly(pts, fill=(255, 246, 218, 255), outline=rgba(C["gold"], 0.95), w=0.06)
    t.poly([(0.14, -0.7), (-0.16, 0.0), (0.12, 0.0), (0.06, 0.46), (0.3, -0.12), (0.12, -0.12), (0.3, -0.7)],
           fill=rgba((255, 255, 255), 0.6))
    # 小电弧
    t.line([(-0.7, -0.5), (-0.56, -0.34), (-0.7, -0.22), (-0.58, -0.04)], rgba(C["gold"], 0.7), w=0.05)
    t.line([(0.68, 0.34), (0.56, 0.48), (0.68, 0.58)], rgba(C["gold"], 0.7), w=0.05)


# ================= 第二卷图标 =================
def ic_molecule(t, color=None):
    col = color or C["ice"]
    pts = [(0.62 * math.cos(math.radians(60 * k - 30)), 0.62 * math.sin(math.radians(60 * k - 30))) for k in range(6)]
    for i in range(6):
        t.line([pts[i], pts[(i + 1) % 6]], rgba(col, 0.85), w=0.075, cap=False)
    for i, (u, v) in enumerate(pts):
        c = C["gold"] if i % 2 == 0 else col
        t.ell(u, v, 0.17, 0.17, fill=c, outline=INK, w=0.04)
    t.ell(0, -0.62, 0.14, 0.14, fill=C["energy"], outline=INK, w=0.04)
    t.line([(0, -0.62), (0, -0.94)], rgba(col, 0.85), w=0.07)


def ic_prokaryote(t):
    t.glow(0, 0, 0.95, C["energy"], 0.35)
    t.ell(0, 0, 0.68, 0.46, fill=(54, 150, 128, 255), outline=INK, w=0.05)
    t.ell(-0.06, -0.04, 0.52, 0.33, fill=(111, 227, 181, 255))
    t.ell(0.08, 0.02, 0.18, 0.14, fill=(38, 106, 94, 255))
    t.ell(0.08, 0.02, 0.07, 0.055, fill=(244, 241, 232, 255))
    for (u, v, r) in ((-0.34, -0.16, 0.045), (-0.22, 0.18, 0.035), (0.38, -0.2, 0.04)):
        t.ell(u, v, r, r, fill=rgba((255, 255, 255), 0.6))
    tail = [(0.66 + 0.2 * math.sin(k * 0.9) * (k / 6.0), 0.06 - 0.1 * k / 5.0 + 0.34 * (k / 6.0) ** 1.5) for k in range(7)]
    t.line(tail, C["energy"], w=0.07)


def ic_cyanobacteria(t):
    t.glow(0, 0, 0.9, C["energy"], 0.3)
    chain = [(-0.7, 0.24), (-0.44, -0.12), (-0.12, -0.3), (0.2, -0.16), (0.46, 0.1), (0.72, 0.26),
             (0.56, 0.56), (0.24, 0.5), (-0.06, 0.28), (-0.36, 0.38)]
    for i, (u, v) in enumerate(chain):
        col = (95, 211, 154, 255) if i % 2 == 0 else (111, 227, 181, 255)
        t.ell(u, v, 0.2, 0.2, fill=col, outline=INK, w=0.045)
        t.ell(u - 0.05, v - 0.06, 0.08, 0.07, fill=rgba((255, 255, 255), 0.4))


def ic_trilobite(t):
    t.glow(0, 0, 0.9, C["gold"], 0.3)
    body = mix(C["gold_deep"], (140, 96, 52), 0.35)
    t.ell(0, 0.04, 0.44, 0.68, fill=body, outline=INK, w=0.05)
    t.ell(0, -0.34, 0.5, 0.36, fill=mix(C["gold"], (170, 120, 62), 0.45), outline=INK, w=0.05)
    t.ell(0, 0.04, 0.16, 0.62, fill=rgba(mix(C["gold"], (255, 240, 200), 0.5), 0.8))
    for v in (-0.18, 0.06, 0.3, 0.52):
        rr = 0.4 - abs(v) * 0.2
        t.line([(-rr, v), (rr, v)], rgba(C["dark"], 0.45), w=0.045, cap=False)
    t.ell(-0.2, -0.44, 0.08, 0.07, fill=(30, 24, 16, 255))
    t.ell(0.2, -0.44, 0.08, 0.07, fill=(30, 24, 16, 255))
    t.line([(-0.3, -0.62), (-0.56, -0.86)], body, w=0.06)
    t.line([(0.3, -0.62), (0.56, -0.86)], body, w=0.06)


def ic_fish(t, color=None):
    col = color or C["ice"]
    t.glow(0, 0, 0.92, col, 0.3)
    t.poly([(-0.86, 0.0), (-0.36, -0.44), (0.42, -0.32), (0.78, 0.0), (0.42, 0.32), (-0.36, 0.44)],
           fill=mix(col, (200, 225, 255), 0.35), outline=INK, w=0.05)
    t.poly([(-0.86, 0.0), (-0.62, -0.36), (-0.36, -0.42)], fill=col, outline=INK, w=0.04)
    t.poly([(-0.86, 0.0), (-0.62, 0.36), (-0.36, 0.42)], fill=col, outline=INK, w=0.04)
    t.poly([(-0.08, -0.4), (0.12, -0.72), (0.3, -0.32)], fill=col, outline=INK, w=0.04)
    t.ell(0.48, -0.1, 0.1, 0.1, fill=(244, 241, 232, 255), outline=INK, w=0.035)
    t.ell(0.5, -0.1, 0.05, 0.05, fill=(20, 24, 40, 255))
    for u in (0.02, 0.2):
        t.arc(u, 0.0, 0.14, 0.26, -60, 60, rgba(C["dark"], 0.35), w=0.04)


def ic_vent(t):
    t.glow(0, -0.55, 0.95, (255, 160, 110), 0.42)
    t.poly([(-0.62, 0.82), (-0.36, -0.3), (-0.14, -0.44), (0.12, -0.4), (0.34, -0.26), (0.66, 0.82)],
           fill=(56, 66, 96, 255), outline=INK, w=0.05)
    t.poly([(-0.36, -0.3), (-0.14, -0.44), (0.12, -0.4), (0.2, 0.82), (-0.3, 0.82)],
           fill=(78, 90, 122, 255))
    t.poly([(-0.34, -0.3), (0.14, -0.38), (0.24, -0.22), (-0.26, -0.14)], fill=(255, 138, 90, 255))
    for (u, v, r, a) in ((-0.1, -0.62, 0.2, 0.45), (0.18, -0.72, 0.15, 0.34), (-0.26, -0.78, 0.12, 0.28)):
        t.ell(u, v, r, r, fill=rgba((200, 215, 240), a))
    t.ell(-0.04, -0.34, 0.3, 0.12, fill=rgba((255, 180, 120), 0.55))


# ================= 碎片图标（地球卡 3 碎片 + 通用占位） =================
def ic_lava(t):
    t.glow(0, 0, 0.9, (255, 150, 90), 0.4)
    t.ell(0, 0.05, 0.8, 0.72, fill=(70, 58, 72, 255), outline=INK, w=0.06)
    for pts in ([(-0.5, -0.2), (-0.1, 0.02), (-0.34, 0.4)], [(0.1, 0.02), (0.5, -0.24), (0.62, 0.14), (0.22, 0.5)],
                [(-0.1, 0.02), (0.1, 0.02), (0.22, 0.5), (-0.02, 0.66)]):
        t.line(pts, (255, 168, 96, 255), w=0.11)
    t.ell(-0.28, -0.36, 0.26, 0.14, fill=rgba((255, 220, 160), 0.35))


def ic_ocean(t):
    t.glow(0, 0, 0.9, C["ice"], 0.4)
    t.ell(0, 0, 0.82, 0.82, fill=(44, 104, 180, 255), outline=INK, w=0.06)
    for i, yy in enumerate((-0.34, 0.02, 0.38)):
        pts = [(-0.66 + k * 0.12, yy + (0.11 if (k // 2) % 2 == 0 else -0.11)) for k in range(12)]
        pts = [(min(0.66, max(-0.66, p[0])), p[1]) for p in pts]
        t.line(pts, rgba((190, 235, 255), 0.85 - i * 0.12), w=0.1)
    t.ell(-0.3, -0.46, 0.22, 0.1, fill=rgba((255, 255, 255), 0.35))


def ic_atmo(t):
    t.glow(0, 0, 0.9, C["ice"], 0.35)
    t.ell(0, 0, 0.8, 0.8, outline=rgba(C["ice"], 0.75), w=0.1)
    for (u, v, ru, rv) in ((-0.24, -0.1, 0.36, 0.2), (0.28, -0.02, 0.34, 0.18), (0.02, 0.26, 0.4, 0.17)):
        t.ell(u, v, ru, rv, fill=rgba((226, 238, 255), 0.86))
    t.line([(-0.5, 0.52), (0.5, 0.52)], rgba(C["ice"], 0.6), w=0.07)


def ic_frag_unknown(t):
    t.ell(0, 0, 0.8, 0.8, fill=rgba(C["bg_cell"], 0.9), outline=rgba(C["text_dim"], 0.5), w=0.07)
    f = get_font("sans", "bold", 0.9 * t.r)
    x, y = t.pt(0, -0.04)
    t.d.text((x, y), "?", font=f, fill=rgba(C["text_dim"], 0.85), anchor="mm")


ICON_DRAW = {
    "coin": ic_coin, "energy": ic_energy, "gem": ic_gem, "cart": ic_cart, "snow": ic_snow,
    "lava": ic_lava, "ocean": ic_ocean, "atmo": ic_atmo, "frag_unknown": ic_frag_unknown,
    "star": ic_star, "check": ic_check, "close": ic_close, "lock": ic_lock, "hand": ic_hand,
    "arrow_left": ic_arrow_left, "info": ic_info,
    "rock": ic_rock, "stardust": ic_stardust, "bigbang": ic_bigbang, "solar": ic_solar,
    "earth": ic_earth, "galaxy": ic_galaxy, "lightning": ic_lightning,
    "molecule": ic_molecule, "prokaryote": ic_prokaryote, "cyanobacteria": ic_cyanobacteria,
    "trilobite": ic_trilobite, "fish": ic_fish, "vent": ic_vent,
}


def icon(c, name, cx, cy, size, alpha=1.0):
    t = Tile(c, cx, cy, size)
    ICON_DRAW[name](t)
    t.stamp(alpha)
    return t
