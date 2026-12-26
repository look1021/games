# -*- coding: utf-8 -*-
"""程序化图标库：扁平、双层高光、深色细描边。"""
import math
from mockup_lib import C, rgba, mix


class Tile:
    def __init__(self, c, cx, cy, size, alpha=1.0):
        self.c, self.cx, self.cy, self.u, self.alpha = c, cx, cy, size / 2.0, alpha

    def col(self, color, a=1.0):
        return rgba(color, self.alpha * a)

    def p(self, x, y):
        return self.cx + x * self.u, self.cy + y * self.u

    def ell(self, x, y, rx, ry=None, fill=None, outline=None, width=1):
        ry = rx if ry is None else ry
        cx, cy = self.p(x, y)
        self.c.ell(cx, cy, rx * self.u, ry * self.u, fill=fill, outline=outline, width=width)

    def rect(self, x0, y0, x1, y1, r=0, fill=None, outline=None, width=1):
        cx0, cy0 = self.p(x0, y0)
        cx1, cy1 = self.p(x1, y1)
        if r:
            self.c.rrect(cx0, cy0, cx1, cy1, r * self.u, fill=fill, outline=outline, width=width)
        else:
            self.c.rect(cx0, cy0, cx1, cy1, fill=fill, outline=outline, width=width)

    def poly(self, points, fill=None, outline=None, width=1):
        self.c.poly([self.p(x, y) for x, y in points], fill=fill, outline=outline, width=width)

    def line(self, points, fill, width=1):
        self.c.line([self.p(x, y) for x, y in points], fill, width=width)

    def arc(self, x, y, rx, ry, start, end, fill, width=1):
        cx, cy = self.p(x, y)
        self.c.arc(cx, cy, rx * self.u, ry * self.u, start, end, fill, width=width)


def ic_snow(t):
    for a in range(0, 180, 60):
        r = math.radians(a)
        dx, dy = math.cos(r) * 0.82, math.sin(r) * 0.82
        t.line([(-dx, -dy), (dx, dy)], t.col(C["ice"], 0.9), 1.4)
    t.ell(0, 0, 0.15, fill=t.col(C["text"], 0.9))


def icon(c, name, cx, cy, size, alpha=1.0):
    t = Tile(c, cx, cy, size, alpha)
    dark = t.col("#0A1026", 0.55)
    if name == "coin":
        c.radial_light(cx, cy, size * 0.8, C["gold"], 0.18 * alpha)
        t.ell(0, 0.08, 0.76, fill=t.col(C["gold_deep"]), outline=dark)
        t.ell(0, -0.04, 0.72, fill=t.col(C["gold"]), outline=dark)
        t.ell(0, -0.04, 0.5, outline=t.col("#FFF0BA", 0.7), width=1)
        t.poly([(0, -0.42), (0.11, -0.12), (0.42, -0.12), (0.18, 0.06), (0.27, 0.36),
                (0, 0.18), (-0.27, 0.36), (-0.18, 0.06), (-0.42, -0.12), (-0.11, -0.12)],
               fill=t.col("#B8893E", 0.8))
    elif name in ("energy", "lightning"):
        if name == "lightning":
            c.radial_light(cx, cy, size * 0.9, C["gold"], 0.3 * alpha)
        t.poly([(0.10, -0.88), (-0.55, 0.10), (-0.08, 0.10), (-0.26, 0.88), (0.60, -0.22),
                (0.10, -0.22), (0.40, -0.88)], fill=t.col(C["energy"] if name == "energy" else C["gold"]),
               outline=dark)
        t.line([(-0.25, -0.05), (-0.06, 0.34)], t.col("#FFFFFF", 0.65), 1.2)
    elif name == "gem":
        c.radial_light(cx, cy, size * 0.8, C["gem"], 0.22 * alpha)
        t.poly([(-0.9, -0.25), (-0.48, -0.76), (0.48, -0.76), (0.9, -0.25), (0, 0.86)],
               fill=t.col(C["gem"]), outline=dark)
        t.poly([(-0.9, -0.25), (-0.28, -0.25), (0, 0.86)], fill=t.col("#8F65DE", 0.7))
        t.poly([(-0.48, -0.76), (-0.28, -0.25), (0.28, -0.25), (0.48, -0.76)],
               fill=t.col("#D5B9FF", 0.72))
        t.line([(-0.28, -0.25), (0, 0.86), (0.28, -0.25)], t.col("#E6D7FF", 0.65), 0.8)
    elif name == "cart":
        t.line([(-0.82, -0.62), (-0.55, -0.62), (-0.25, 0.28), (0.55, 0.28), (0.78, -0.36), (-0.43, -0.36)],
               t.col(C["gold"]), 2.2)
        t.ell(-0.12, 0.62, 0.14, fill=t.col(C["gold"]))
        t.ell(0.52, 0.62, 0.14, fill=t.col(C["gold"]))
    elif name == "snow":
        ic_snow(t)
    elif name == "star":
        pts = []
        for i in range(10):
            a = -math.pi / 2 + i * math.pi / 5
            rr = 0.82 if i % 2 == 0 else 0.37
            pts.append((math.cos(a) * rr, math.sin(a) * rr))
        t.poly(pts, fill=t.col(C["gold"]), outline=dark)
    elif name == "check":
        t.ell(0, 0, 0.8, fill=t.col(C["energy"], 0.16), outline=t.col(C["energy"], 0.8), width=1.4)
        t.line([(-0.42, 0), (-0.10, 0.34), (0.50, -0.38)], t.col(C["energy"]), 3)
    elif name == "close":
        t.line([(-0.48, -0.48), (0.48, 0.48)], t.col(C["text_dim"]), 2.2)
        t.line([(0.48, -0.48), (-0.48, 0.48)], t.col(C["text_dim"]), 2.2)
    elif name == "lock":
        t.rect(-0.58, -0.08, 0.58, 0.72, 0.12, fill=t.col(C["text_dim"], 0.75))
        t.arc(0, -0.12, 0.40, 0.52, 180, 360, t.col(C["text_dim"]), 2.4)
        t.ell(0, 0.28, 0.10, fill=t.col(C["bg_deep"]))
    elif name == "hand":
        t.ell(0.12, 0.38, 0.52, 0.40, fill=t.col(C["gold"], 0.20))
        t.rect(-0.20, -0.78, 0.16, 0.30, 0.18, fill=t.col(C["text"]), outline=dark)
        t.rect(-0.48, 0.02, 0.50, 0.64, 0.22, fill=t.col(C["text"]), outline=dark)
        t.line([(-0.40, 0.22), (-0.68, 0.02), (-0.48, -0.18), (-0.18, 0.02)], t.col(C["text"]), 4)
    elif name == "arrow_left":
        t.line([(0.55, 0), (-0.55, 0)], t.col(C["text_dim"]), 2)
        t.line([(-0.55, 0), (-0.15, -0.38)], t.col(C["text_dim"]), 2)
        t.line([(-0.55, 0), (-0.15, 0.38)], t.col(C["text_dim"]), 2)
    elif name == "info":
        t.ell(0, 0, 0.75, outline=t.col(C["ice"]), width=1.6)
        t.ell(0, -0.35, 0.07, fill=t.col(C["ice"]))
        t.line([(0, -0.08), (0, 0.44)], t.col(C["ice"]), 2)
    elif name == "rock":
        t.poly([(-0.86, 0.42), (-0.62, -0.32), (-0.10, -0.60), (0.18, 0.26), (-0.12, 0.70)],
               fill=t.col("#9EAAC4"), outline=dark)
        t.poly([(-0.05, 0.56), (0.16, -0.42), (0.70, -0.22), (0.88, 0.46), (0.30, 0.70)],
               fill=t.col("#71809F"), outline=dark)
        t.poly([(-0.62, -0.32), (-0.10, -0.60), (-0.20, -0.10)], fill=t.col("#D2DAEA", 0.8))
    elif name == "stardust":
        c.radial_light(cx, cy, size * 0.9, C["gem"], 0.26 * alpha)
        for i in range(9):
            a = i * 2.399
            rr = 0.15 + i * 0.075
            x, y = math.cos(a) * rr, math.sin(a) * rr
            t.ell(x, y, 0.17 if i < 3 else 0.09, fill=t.col(C["gold"] if i % 3 == 0 else C["gem"], 0.9))
        t.arc(0, 0, 0.78, 0.52, 20, 260, t.col(C["ice"], 0.55), 1.1)
    elif name == "bigbang":
        c.radial_light(cx, cy, size, C["gold"], 0.36 * alpha)
        t.ell(0, 0, 0.25, fill=t.col("#FFF6D9"))
        for i in range(16):
            a = i * math.pi / 8
            r0, r1 = 0.38, 0.90 if i % 2 == 0 else 0.67
            t.line([(math.cos(a) * r0, math.sin(a) * r0), (math.cos(a) * r1, math.sin(a) * r1)],
                   t.col(C["gold"] if i % 2 == 0 else C["gem"]), 2)
        t.ell(0, 0, 0.67, outline=t.col(C["gold"], 0.5), width=1)
    elif name == "solar":
        c.radial_light(cx, cy, size * 0.8, C["gold"], 0.22 * alpha)
        t.ell(0, 0, 0.34, fill=t.col(C["gold"]), outline=dark)
        t.ell(-0.10, -0.10, 0.14, fill=t.col("#FFF1BC", 0.75))
        t.ell(0, 0, 0.78, 0.38, outline=t.col(C["ice"], 0.65), width=1)
        t.ell(0, 0, 0.95, 0.64, outline=t.col(C["gem"], 0.45), width=1)
        t.ell(0.67, -0.18, 0.10, fill=t.col(C["energy"]))
        t.ell(-0.62, 0.40, 0.08, fill=t.col(C["ice"]))
    elif name == "earth":
        c.radial_light(cx, cy, size * 0.85, C["ice"], 0.20 * alpha)
        t.ell(0, 0, 0.78, fill=t.col("#3C91D9"), outline=dark)
        t.poly([(-0.52, -0.28), (-0.20, -0.50), (0.05, -0.28), (-0.08, 0.02), (-0.40, 0.12)],
               fill=t.col("#79C78B"))
        t.poly([(0.22, -0.42), (0.55, -0.22), (0.42, 0.18), (0.12, 0.42), (0.02, 0.12)],
               fill=t.col("#6EBF7F"))
        t.arc(0, 0, 0.63, 0.30, 190, 335, t.col("#FFFFFF", 0.65), 2)
        t.arc(0.02, 0.25, 0.48, 0.20, 15, 150, t.col("#FFFFFF", 0.55), 2)
    elif name == "galaxy":
        c.radial_light(cx, cy, size, C["gem"], 0.25 * alpha)
        for j in range(3):
            pts = []
            for i in range(28):
                a = i * 0.28 + j * 2.1
                rr = 0.03 + i * 0.026
                pts.append((math.cos(a) * rr, math.sin(a) * rr * 0.70))
            t.line(pts, t.col(C["gem"] if j % 2 else C["ice"], 0.75), 2.2)
        t.ell(0, 0, 0.18, fill=t.col("#FFF1C2"))
    elif name == "molecule":
        for x, y in [(-0.48, 0.25), (0.42, 0.38), (0.10, -0.48)]:
            t.ell(x, y, 0.22, fill=t.col(C["energy"]), outline=dark)
        t.line([(-0.48, 0.25), (0.10, -0.48), (0.42, 0.38), (-0.48, 0.25)], t.col(C["text"], 0.75), 2)
    elif name == "prokaryote":
        t.ell(0, 0, 0.76, 0.48, fill=t.col(C["energy"], 0.55), outline=dark)
        t.ell(-0.12, 0, 0.22, fill=t.col(C["gem"], 0.75))
        t.arc(0.72, 0.1, 0.42, 0.55, 250, 70, t.col(C["energy"]), 1.4)
    elif name == "cyanobacteria":
        for i in range(6):
            t.ell(-0.62 + i * 0.25, math.sin(i) * 0.15, 0.18, fill=t.col("#63C98A"), outline=dark)
    elif name == "trilobite":
        t.ell(0, 0, 0.48, 0.82, fill=t.col("#B38B55"), outline=dark)
        for yy in [-0.45, -0.20, 0.05, 0.30, 0.52]:
            t.line([(-0.42, yy), (0.42, yy)], t.col("#E0BA7C", 0.7), 1)
        t.ell(0, -0.48, 0.36, 0.25, fill=t.col("#D1A66A"))
    elif name == "fish":
        t.ell(-0.10, 0, 0.62, 0.36, fill=t.col(C["ice"]), outline=dark)
        t.poly([(0.42, 0), (0.90, -0.42), (0.84, 0.42)], fill=t.col(C["ice_deep"]))
        t.ell(-0.42, -0.08, 0.06, fill=t.col(C["bg_deep"]))
    elif name == "vent":
        t.poly([(-0.45, 0.75), (-0.28, -0.45), (0.25, -0.45), (0.48, 0.75)], fill=t.col("#3C465F"), outline=dark)
        t.ell(0, -0.48, 0.30, 0.12, fill=t.col("#FF8A7A"))
        for x in [-0.25, 0.05, 0.32]:
            t.arc(x, -0.80, 0.25, 0.40, 120, 300, t.col(C["text_dim"], 0.4), 2)
    elif name in ("lava", "ocean", "atmo"):
        if name == "lava":
            t.poly([(-0.8, 0.65), (-0.25, -0.55), (0.1, -0.15), (0.42, -0.72), (0.82, 0.65)], fill=t.col("#8C5B52"))
            t.line([(-0.25, -0.45), (-0.05, 0.15), (0.30, 0.65)], t.col(C["danger"]), 3)
        elif name == "ocean":
            for yy in [-0.42, 0, 0.42]:
                t.arc(-0.38, yy, 0.42, 0.20, 180, 360, t.col(C["ice"]), 2)
                t.arc(0.38, yy, 0.42, 0.20, 0, 180, t.col(C["ice"]), 2)
        else:
            t.ell(0, 0.12, 0.72, 0.48, fill=t.col(C["ice"], 0.22), outline=t.col(C["ice"]), width=1.4)
            t.ell(-0.30, -0.18, 0.30, fill=t.col(C["text"], 0.75))
            t.ell(0.10, -0.30, 0.38, fill=t.col(C["text"], 0.85))
            t.ell(0.42, -0.12, 0.28, fill=t.col(C["text"], 0.75))
    else:
        t.ell(0, 0, 0.65, fill=t.col(C["text_dim"], 0.5), outline=dark)
