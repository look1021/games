# -*- coding: utf-8 -*-
"""风格图绘制基础库：色板、字体、Canvas 包装（逻辑坐标 + 超采样）。"""
import math
from PIL import Image, ImageDraw, ImageFont, ImageFilter

FONT_DIR = "/usr/share/fonts/opentype/noto-cjk-otf/"
FONT_FILES = {
    ("sans", "bold"): FONT_DIR + "NotoSansCJKsc-Bold.otf",
    ("sans", "regular"): FONT_DIR + "NotoSansCJKsc-Regular.otf",
    ("serif", "bold"): FONT_DIR + "NotoSerifCJKsc-Bold.otf",
    ("serif", "regular"): FONT_DIR + "NotoSerifCJKsc-Regular.otf",
}

# 色板（与文档 §4.2 一致）
C = {
    "bg_deep": (6, 10, 24),
    "bg_mid": (11, 18, 48),
    "bg_panel": (19, 27, 61),
    "bg_cell": (16, 26, 58),
    "gold": (246, 212, 138),
    "gold_deep": (216, 181, 106),
    "ice": (143, 199, 255),
    "ice_deep": (79, 127, 208),
    "energy": (111, 227, 181),
    "gem": (182, 140, 255),
    "text": (244, 241, 232),
    "text_dim": (154, 166, 200),
    "danger": (255, 138, 122),
    "ink": (34, 26, 12),
    "dark": (10, 16, 38),
    "purple_deep": (92, 63, 158),
}

_font_cache = {}


def get_font(kind, weight, size):
    key = (kind, weight, int(round(size)))
    if key not in _font_cache:
        _font_cache[key] = ImageFont.truetype(FONT_FILES[(kind, weight)], key[2])
    return _font_cache[key]


def rgba(c, a=255):
    """把 (r,g,b) 或 (r,g,b,a) 与透明度 a(0..1 或 0..255) 合成为 4 元组。"""
    if len(c) == 3:
        r, g, b = c
        a0 = 255
    else:
        r, g, b, a0 = c
    if a <= 1.0 and isinstance(a, float):
        a = a * 255
    return (r, g, b, int(max(0, min(255, a0 * a / 255.0))))


def mix(c1, c2, t):
    return tuple(int(round(c1[i] + (c2[i] - c1[i]) * t)) for i in range(3))


class Canvas:
    """逻辑坐标画布：内部按 s 倍超采样。"""

    def __init__(self, w, h, s=2, bg=C["bg_deep"]):
        self.w, self.h, self.s = w, h, s
        self.img = Image.new("RGBA", (int(w * s), int(h * s)), rgba(bg, 1.0))

    # ---- 坐标换算 ----
    def P(self, x, y):
        return (x * self.s, y * self.s)

    def box(self, x0, y0, x1, y1):
        s = self.s
        return [x0 * s, y0 * s, x1 * s, y1 * s]

    # ---- 图层 ----
    def layer(self):
        return Image.new("RGBA", self.img.size, (0, 0, 0, 0))

    def compose(self, layer, blur=0, opacity=1.0):
        lay = layer
        if blur:
            lay = lay.filter(ImageFilter.GaussianBlur(blur * self.s))
        if opacity < 1.0:
            r, g, b, a = lay.split()
            a = a.point(lambda v: int(v * opacity))
            lay = Image.merge("RGBA", (r, g, b, a))
        self.img = Image.alpha_composite(self.img, lay)

    def draw_layer(self, layer):
        return ImageDraw.Draw(layer)

    # ---- 基础图元（半透明颜色自动走图层 alpha 合成，避免直接覆写像素）----
    def _d(self, layer, *colors):
        if layer is None:
            need = any(c is not None and len(c) == 4 and c[3] < 255 for c in colors)
            if need:
                lay = self.layer()
                return ImageDraw.Draw(lay), lay
            return ImageDraw.Draw(self.img), None
        return ImageDraw.Draw(layer), None

    def _flush(self, lay):
        if lay is not None:
            self.img = Image.alpha_composite(self.img, lay)

    def rrect(self, x0, y0, x1, y1, r, fill=None, outline=None, width=1.0, layer=None):
        d, lay = self._d(layer, fill, outline)
        s = self.s
        d.rounded_rectangle([x0 * s, y0 * s, x1 * s, y1 * s], radius=r * s,
                            fill=fill, outline=outline,
                            width=max(1, int(round(width * s))) if outline else 0)
        self._flush(lay)

    def rect(self, x0, y0, x1, y1, fill=None, layer=None):
        d, lay = self._d(layer, fill)
        d.rectangle([x0 * self.s, y0 * self.s, x1 * self.s, y1 * self.s], fill=fill)
        self._flush(lay)

    def ell(self, cx, cy, rx, ry=None, fill=None, outline=None, width=1.0, layer=None):
        ry = rx if ry is None else ry
        d, lay = self._d(layer, fill, outline)
        s = self.s
        d.ellipse([(cx - rx) * s, (cy - ry) * s, (cx + rx) * s, (cy + ry) * s],
                  fill=fill, outline=outline,
                  width=max(1, int(round(width * s))) if outline else 0)
        self._flush(lay)

    def poly(self, pts, fill=None, outline=None, width=1.0, layer=None):
        d, lay = self._d(layer, fill, outline)
        s = self.s
        p = [(x * s, y * s) for x, y in pts]
        d.polygon(p, fill=fill, outline=outline)
        if outline and width > 1:
            d.line(p + [p[0]], fill=outline, width=int(round(width * s)), joint="curve")
        self._flush(lay)

    def line(self, pts, fill, width=2.0, layer=None):
        d, lay = self._d(layer, fill)
        s = self.s
        p = [(x * s, y * s) for x, y in pts]
        d.line(p, fill=fill, width=max(1, int(round(width * s))), joint="curve")
        self._flush(lay)

    def arc(self, cx, cy, rx, ry, start, end, fill, width=2.0, layer=None):
        d, lay = self._d(layer, fill)
        s = self.s
        d.arc([(cx - rx) * s, (cy - ry) * s, (cx + rx) * s, (cy + ry) * s],
              start, end, fill=fill, width=max(1, int(round(width * s))))
        self._flush(lay)

    def text(self, x, y, s_txt, size, color, kind="sans", weight="regular",
             anchor="la", layer=None, spacing=4):
        d, lay = self._d(layer, color)
        f = get_font(kind, weight, size * self.s)
        d.text((x * self.s, y * self.s), s_txt, font=f, fill=color,
               anchor=anchor, spacing=spacing * self.s)
        self._flush(lay)

    def text_w(self, s_txt, size, kind="sans", weight="regular"):
        f = get_font(kind, weight, size * self.s)
        return f.getlength(s_txt) / self.s

    # ---- 渐变 / 光效 ----
    def grad_rrect(self, x0, y0, x1, y1, r, c_top, c_bot, a_top=255, a_bot=255,
                   vertical=True, layer=None):
        """圆角矩形内渐变（vertical=True 纵向，否则横向）。"""
        import numpy as np
        s = self.s
        bx0, by0, bx1, by1 = [int(round(v * s)) for v in (x0, y0, x1, y1)]
        w, h = bx1 - bx0, by1 - by0
        # 渐变数组
        if vertical:
            t = np.linspace(0, 1, h)[:, None]
        else:
            t = np.linspace(0, 1, w)[None, :]
        t = np.broadcast_to(t, (h, w))
        ct = np.array(c_top, dtype=float)
        cb = np.array(c_bot, dtype=float)
        arr = np.zeros((h, w, 4), dtype=float)
        for i in range(3):
            arr[:, :, i] = ct[i] + (cb[i] - ct[i]) * t
        arr[:, :, 3] = a_top + (a_bot - a_top) * t
        grad = Image.fromarray(np.clip(arr, 0, 255).astype("uint8"), "RGBA")
        # 圆角 mask
        mask = Image.new("L", (w, h), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, w - 1, h - 1], radius=r * s, fill=255)
        grad.putalpha(Image.composite(grad.getchannel("A"), Image.new("L", (w, h), 0), mask))
        target = layer if layer is not None else self.img
        tmp = Image.new("RGBA", target.size, (0, 0, 0, 0))
        tmp.paste(grad, (bx0, by0))
        self.img = Image.alpha_composite(self.img, tmp)

    def glow_ellipse(self, cx, cy, rx, ry, color, strength=0.55, steps=10, layer=None):
        """径向柔光：多层同心椭圆叠加。"""
        target = layer if layer is not None else self.layer()
        for i in range(steps, 0, -1):
            t = i / steps
            a = strength * (1 - t) ** 1.6
            if a <= 0.004:
                continue
            self.ell(cx, cy, rx * t, ry * t, fill=rgba(color, a), layer=target)
        if layer is None:
            self.compose(target, blur=10)

    def radial_light(self, cx, cy, r, color, strength=0.5, power=2.0):
        """基于 numpy 的柔和径向光（叠加到主画布）。"""
        import numpy as np
        s = self.s
        x0 = max(0, int((cx - r) * s)); x1 = min(self.img.size[0], int((cx + r) * s) + 1)
        y0 = max(0, int((cy - r) * s)); y1 = min(self.img.size[1], int((cy + r) * s) + 1)
        if x1 <= x0 or y1 <= y0:
            return
        yy, xx = np.mgrid[y0:y1, x0:x1]
        dist = np.sqrt((xx - cx * s) ** 2 + (yy - cy * s) ** 2) / (r * s)
        alpha = np.clip(1 - dist, 0, 1) ** power * strength
        arr = np.zeros((y1 - y0, x1 - x0, 4), dtype="uint8")
        arr[:, :, 0], arr[:, :, 1], arr[:, :, 2] = color
        arr[:, :, 3] = (alpha * 255).astype("uint8")
        self.img.alpha_composite(Image.fromarray(arr, "RGBA"), dest=(x0, y0))

    # ---- 输出 ----
    def save(self, path, out_size=None):
        img = self.img
        if out_size is not None:
            img = img.resize(out_size, Image.LANCZOS)
        img.convert("RGB").save(path, "PNG", optimize=True)
