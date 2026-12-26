# -*- coding: utf-8 -*-
"""Pillow 绘制基元：所有坐标使用逻辑像素，由 Canvas 统一超采样。"""
import math
from functools import lru_cache
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

C = {
    "bg_deep": "#060A18", "bg_mid": "#0B1230", "bg_panel": "#131B3D", "bg_cell": "#101A3A",
    "gold": "#F6D48A", "gold_deep": "#D8B56A", "ice": "#8FC7FF", "ice_deep": "#4F7FD0",
    "energy": "#6FE3B5", "gem": "#B68CFF", "text": "#F4F1E8", "text_dim": "#9AA6C8",
    "danger": "#FF8A7A", "ink": "#221A0C"
}

FONT_PATHS = {
    ("sans", "regular"): "/usr/share/fonts/opentype/noto/NotoSansCJK-Medium.ttc",
    ("sans", "bold"): "/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc",
    ("serif", "regular"): "/usr/share/fonts/opentype/noto/NotoSerifCJK-Medium.ttc",
    ("serif", "bold"): "/usr/share/fonts/opentype/noto/NotoSerifCJK-SemiBold.ttc",
}


def rgb(color):
    if isinstance(color, tuple):
        return tuple(color[:3])
    color = color.lstrip("#")
    return tuple(int(color[i:i + 2], 16) for i in (0, 2, 4))


def rgba(color, alpha=1.0):
    return (*rgb(color), max(0, min(255, int(round(alpha * 255)))))


def mix(a, b, t):
    aa, bb = rgb(a), rgb(b)
    return tuple(round(aa[i] * (1 - t) + bb[i] * t) for i in range(3))


@lru_cache(maxsize=128)
def get_font(size, kind="sans", weight="bold", scale=2):
    path = FONT_PATHS.get((kind, weight), FONT_PATHS[("sans", "regular")])
    return ImageFont.truetype(path, max(1, int(round(size * scale))))


class Layer:
    def __init__(self, w, h):
        self.img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.img, "RGBA")


class Canvas:
    def __init__(self, w, h, s=2, bg=None):
        self.w, self.h, self.s = w, h, s
        base = rgb(bg or C["bg_deep"])
        self.img = Image.new("RGB", (w * s, h * s), base)
        self.d = ImageDraw.Draw(self.img, "RGBA")

    def _xy(self, values):
        return [int(round(v * self.s)) for v in values]

    def _target(self, layer):
        return layer.d if layer is not None else self.d

    def layer(self):
        return Layer(self.img.width, self.img.height)

    def compose(self, layer, blur=0, dx=0, dy=0):
        img = layer.img
        if blur:
            img = img.filter(ImageFilter.GaussianBlur(blur * self.s))
        self.img.paste(img, (int(dx * self.s), int(dy * self.s)), img)
        self.d = ImageDraw.Draw(self.img, "RGBA")

    def rect(self, x0, y0, x1, y1, fill=None, outline=None, width=1, layer=None):
        self._target(layer).rectangle(self._xy([x0, y0, x1, y1]), fill=fill, outline=outline,
                                     width=max(1, int(round(width * self.s))))

    def rrect(self, x0, y0, x1, y1, r, fill=None, outline=None, width=1, layer=None):
        self._target(layer).rounded_rectangle(self._xy([x0, y0, x1, y1]), radius=int(r * self.s),
                                             fill=fill, outline=outline,
                                             width=max(1, int(round(width * self.s))))

    def ell(self, cx, cy, rx, ry=None, fill=None, outline=None, width=1, layer=None):
        ry = rx if ry is None else ry
        self._target(layer).ellipse(self._xy([cx - rx, cy - ry, cx + rx, cy + ry]), fill=fill,
                                   outline=outline, width=max(1, int(round(width * self.s))))

    def poly(self, points, fill=None, outline=None, width=1, layer=None):
        pts = [(int(x * self.s), int(y * self.s)) for x, y in points]
        d = self._target(layer)
        d.polygon(pts, fill=fill)
        if outline:
            d.line(pts + [pts[0]], fill=outline, width=max(1, int(round(width * self.s))), joint="curve")

    def line(self, points, fill, width=1, layer=None):
        pts = [(int(x * self.s), int(y * self.s)) for x, y in points]
        self._target(layer).line(pts, fill=fill, width=max(1, int(round(width * self.s))), joint="curve")

    def arc(self, cx, cy, rx, ry, start, end, fill, width=1, layer=None):
        self._target(layer).arc(self._xy([cx - rx, cy - ry, cx + rx, cy + ry]), start=start, end=end,
                               fill=fill, width=max(1, int(round(width * self.s))))

    def text(self, x, y, value, size, fill, kind="sans", weight="bold", anchor="lm", layer=None):
        font = get_font(size, kind, weight, self.s)
        self._target(layer).text((int(x * self.s), int(y * self.s)), value, font=font, fill=fill,
                                anchor=anchor)

    def text_w(self, value, size, kind="sans", weight="bold"):
        font = get_font(size, kind, weight, self.s)
        box = font.getbbox(value)
        return (box[2] - box[0]) / self.s

    def grad_rrect(self, x0, y0, x1, y1, r, top, bottom, a_top=255, a_bot=255, outline=None, width=1):
        x, y = self._xy([x0, y0])
        w, h = max(1, int(round((x1 - x0) * self.s))), max(1, int(round((y1 - y0) * self.s)))
        grad = Image.new("RGBA", (w, h))
        gd = ImageDraw.Draw(grad)
        topc, botc = rgb(top), rgb(bottom)
        for yy in range(h):
            t = yy / max(1, h - 1)
            col = tuple(round(topc[i] * (1 - t) + botc[i] * t) for i in range(3))
            gd.line([(0, yy), (w, yy)], fill=(*col, round(a_top * (1 - t) + a_bot * t)))
        mask = Image.new("L", (w, h), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, w - 1, h - 1), radius=int(r * self.s), fill=255)
        self.img.paste(grad, (x, y), mask)
        self.d = ImageDraw.Draw(self.img, "RGBA")
        if outline:
            self.rrect(x0, y0, x1, y1, r, outline=outline, width=width)

    def radial_light(self, cx, cy, radius, color, strength=0.4, power=2.0):
        # numpy 生成局部径向光斑，避免逐像素 Python 循环。
        r = max(1, int(radius * self.s))
        yy, xx = np.mgrid[-r:r + 1, -r:r + 1]
        dist = np.sqrt(xx * xx + yy * yy) / r
        alpha = np.where(dist < 1, 255 * strength * np.maximum(0, 1 - dist) ** power, 0)
        arr = np.zeros((2 * r + 1, 2 * r + 1, 4), dtype=np.uint8)
        arr[..., :3] = np.array(rgb(color), dtype=np.uint8)
        arr[..., 3] = np.clip(alpha, 0, 255).astype(np.uint8)
        light = Image.fromarray(arr, "RGBA")
        self.img.paste(light, (int(cx * self.s) - r, int(cy * self.s) - r), light)
        self.d = ImageDraw.Draw(self.img, "RGBA")

    def save(self, path, size=None):
        img = self.img
        if size:
            img = img.resize(size, Image.Resampling.LANCZOS)
        img.convert("RGB").save(path)
