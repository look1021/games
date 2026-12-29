#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Generate manga-style science illustrations for the timeline info modal.

Facts are drawn from public science references (NASA / USGS / OpenStax / Univ. of Chicago):
- Earth formed ~4.54 billion years ago from gas and dust around the young Sun.
- A giant impact ejected material that formed the Moon; Hadean Earth had a magma ocean.
- Oldest stromatolites ~3.48 Ga (Dresser Formation, Pilbara); free oxygen rose ~2.4 Ga.
All artwork is original and generated procedurally with Pillow.
"""
import math
import os
import random

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets")
W, H = 1200, 760
BLACK = (26, 22, 30)
PAPER = (247, 240, 224)
FONT_B = "/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc"
FONT_M = "/usr/share/fonts/opentype/noto/NotoSansCJK-Medium.ttc"


def font(sz, bold=True):
    return ImageFont.truetype(FONT_B if bold else FONT_M, sz, index=2)


def vgrad(w, h, top, bottom):
    img = Image.new("RGB", (w, h), top)
    d = ImageDraw.Draw(img)
    for y in range(h):
        t = y / max(1, h - 1)
        c = tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3))
        d.line([(0, y), (w, y)], fill=c)
    return img


def glow(img, cx, cy, r, color, strength=120):
    ov = Image.new("RGBA", img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    steps = 14
    for i in range(steps, 0, -1):
        rr = r * i / steps
        a = int(strength * (1 - i / (steps + 1)) ** 1.7)
        d.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], fill=color + (a,))
    img.paste(Image.alpha_composite(img.convert("RGBA"), ov).convert("RGB"), (0, 0))


def halftone(img, box, color=(120, 70, 150), step=9, rmax=2.4, alpha=150):
    x0, y0, x1, y1 = box
    ov = Image.new("RGBA", img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    for gy in range(y0, y1, step):
        t = 1 - (gy - y0) / max(1, y1 - y0)
        off = (step // 2) if ((gy - y0) // step) % 2 else 0
        for gx in range(x0 + off, x1, step):
            r = max(0.6, rmax * (0.3 + 0.7 * t))
            d.ellipse([gx - r, gy - r, gx + r, gy + r], fill=color + (alpha,))
    img.paste(Image.alpha_composite(img.convert("RGBA"), ov).convert("RGB"), (0, 0))


def panel_into(page, scene, x, y, radius=20, border=9):
    w, h = scene.size
    mask = Image.new("L", (w, h), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, w - 1, h - 1], radius=radius, fill=255)
    page.paste(scene, (x, y), mask)
    ImageDraw.Draw(page).rounded_rectangle(
        [x, y, x + w - 1, y + h - 1], radius=radius, outline=BLACK, width=border
    )


def stars(d, w, h, n=120, seed=3, ymax=None, color=(255, 250, 230)):
    rnd = random.Random(seed)
    for _ in range(n):
        x = rnd.uniform(0, w)
        y = rnd.uniform(0, ymax if ymax else h)
        r = rnd.choice([0.8, 1, 1.2, 1.5, 2])
        d.ellipse([x - r, y - r, x + r, y + r], fill=color)


def draw_sun(d, cx, cy, r, rays=16):
    for i in range(rays):
        a = i * 2 * math.pi / rays
        x1 = cx + math.cos(a) * r * 1.2
        y1 = cy + math.sin(a) * r * 1.2
        x2 = cx + math.cos(a) * r * 1.75
        y2 = cy + math.sin(a) * r * 1.75
        d.line([(x1, y1), (x2, y2)], fill=(255, 190, 60), width=5)
    d.ellipse([cx - r * 1.12, cy - r * 1.12, cx + r * 1.12, cy + r * 1.12], fill=(255, 150, 40))
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(255, 214, 90))
    d.ellipse([cx - r * 0.72, cy - r * 0.72, cx + r * 0.72, cy + r * 0.72], fill=(255, 246, 190))


def draw_planet(img, cx, cy, r, kind="lava", seed=1, outline=(30, 20, 24), ring=False):
    rnd = random.Random(seed)
    palettes = {
        "lava": ((90, 26, 18), (255, 96, 24)),
        "magma": ((150, 46, 18), (255, 186, 62)),
        "ocean": ((14, 64, 132), (84, 184, 236)),
        "rock": ((84, 82, 92), (172, 168, 178)),
        "proto": ((122, 62, 40), (236, 148, 74)),
        "ice": ((86, 132, 168), (214, 244, 255)),
    }
    inner, outer = palettes.get(kind, palettes["lava"])
    if kind in ("lava", "magma"):
        glow(img, cx, cy, r * 1.7, (255, 110, 30), 130)
    d = ImageDraw.Draw(img)
    for i in range(r, 0, -2):
        t = i / r
        c = tuple(int(outer[k] * (1 - t ** 1.4) + inner[k] * t ** 1.4) for k in range(3))
        d.ellipse([cx - i, cy - i, cx + i, cy + i], fill=c)
    mask = Image.new("L", img.size, 0)
    ImageDraw.Draw(mask).ellipse([cx - r, cy - r, cx + r, cy + r], fill=255)
    overlay = img.copy()
    od = ImageDraw.Draw(overlay)
    if kind in ("lava", "magma"):
        for _ in range(26):
            x = rnd.uniform(cx - r, cx + r)
            y = rnd.uniform(cy - r, cy + r)
            rad = rnd.uniform(2, 9)
            od.ellipse([x - rad, y - rad * 0.7, x + rad, y + rad * 0.7], fill=(44, 14, 14))
        for _ in range(18):
            x = rnd.uniform(cx - r * 0.85, cx + r * 0.85)
            y = rnd.uniform(cy - r * 0.85, cy + r * 0.85)
            x2 = x + rnd.uniform(-30, 30)
            y2 = y + rnd.uniform(-26, 26)
            od.line([(x, y), (x2, y2)], fill=(255, 236, 150), width=rnd.choice([2, 3]))
    elif kind == "ocean":
        for _ in range(22):
            x = rnd.uniform(cx - r, cx + r)
            y = rnd.uniform(cy - r, cy + r)
            rad = rnd.uniform(8, 26)
            od.ellipse([x - rad, y - rad * 0.6, x + rad, y + rad * 0.6], fill=(62, 160, 96))
        for _ in range(10):
            x = rnd.uniform(cx - r * 0.8, cx + r * 0.8)
            y = rnd.uniform(cy - r * 0.8, cy + r * 0.8)
            od.arc([x - 34, y - 12, x + 34, y + 14], 200, 340, fill=(255, 255, 255), width=4)
    elif kind == "rock":
        for _ in range(20):
            x = rnd.uniform(cx - r, cx + r)
            y = rnd.uniform(cy - r, cy + r)
            rad = rnd.uniform(4, 14)
            od.ellipse([x - rad, y - rad, x + rad, y + rad], fill=(64, 62, 72), outline=(36, 34, 42))
    else:
        for _ in range(16):
            x = rnd.uniform(cx - r, cx + r)
            y = rnd.uniform(cy - r, cy + r)
            od.arc([x - 24, y - 10, x + 24, y + 10], 20, 160, fill=(255, 200, 120), width=4)
    img.paste(overlay, (0, 0), mask)
    d = ImageDraw.Draw(img)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=outline, width=6)
    d.arc([cx - r + 8, cy - r + 8, cx + r - 8, cy + r - 8], 195, 290, fill=(255, 255, 255), width=max(3, r // 14))
    if ring:
        d.ellipse([cx - r * 1.65, cy - r * 0.34, cx + r * 1.65, cy + r * 0.34], outline=(248, 218, 160), width=7)


def draw_meteor(img, x0, y0, x1, y1, size=16, seed=0):
    glow(img, x1, y1, size * 3.4, (255, 170, 60), 150)
    d = ImageDraw.Draw(img)
    steps = 16
    for i in range(steps):
        t = i / (steps - 1)
        x = x0 + (x1 - x0) * t
        y = y0 + (y1 - y0) * t
        w = max(2, int(size * (0.25 + t * 0.9)))
        d.line([(x, y), (x + (x1 - x0) * 0.04, y + (y1 - y0) * 0.04)], fill=(255, 236, 170), width=w)
    d.ellipse([x1 - size, y1 - size, x1 + size, y1 + size], fill=(255, 248, 210), outline=(255, 130, 50), width=3)
    rnd = random.Random(seed)
    for _ in range(10):
        a = rnd.uniform(0, 2 * math.pi)
        dist = rnd.uniform(size * 1.2, size * 4)
        px, py = x1 + math.cos(a) * dist, y1 + math.sin(a) * dist
        r = rnd.uniform(2, 5)
        d.ellipse([px - r, py - r, px + r, py + r], fill=(255, 220, 140))


def speech(img, cx, cy, rx, ry, text, tail=None, sz=26, fill=(255, 255, 255)):
    d = ImageDraw.Draw(img)
    if tail:
        d.polygon(tail, fill=fill, outline=BLACK)
    d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=fill, outline=BLACK, width=5)
    if tail:
        d.polygon(tail, fill=fill)
    f = font(sz)
    bbox = d.multiline_textbbox((0, 0), text, font=f, spacing=6, align="center")
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    d.multiline_text((cx - tw / 2, cy - th / 2 - 4), text, font=f, fill=BLACK, spacing=6, align="center")


def caption(img, x, y, text, sz=23, bg=(255, 224, 104), maxw=520):
    d = ImageDraw.Draw(img)
    f = font(sz)
    lines, cur = [], ""
    for ch in text:
        if ch == "\n":
            lines.append(cur)
            cur = ""
            continue
        if d.textlength(cur + ch, font=f) > maxw:
            lines.append(cur)
            cur = ch
        else:
            cur += ch
    if cur:
        lines.append(cur)
    lh = sz + 9
    bw = max(d.textlength(ln, font=f) for ln in lines) + 30
    bh = lh * len(lines) + 18
    d.rectangle([x, y, x + bw, y + bh], fill=bg, outline=BLACK, width=4)
    for i, ln in enumerate(lines):
        d.text((x + 15, y + 10 + i * lh), ln, font=f, fill=BLACK)
    return bh


def sfx(img, cx, cy, text, sz=72, color=(255, 82, 62), angle=-10):
    f = font(sz)
    tmp = Image.new("RGBA", (int(sz * len(text) * 1.5 + 80), int(sz * 2.2)), (0, 0, 0, 0))
    td = ImageDraw.Draw(tmp)
    tw = td.textlength(text, font=f)
    td.text((40, 10), text, font=f, fill=color, stroke_width=8, stroke_fill=BLACK)
    tmp = tmp.rotate(angle, expand=True, resample=Image.BICUBIC)
    img.paste(tmp, (int(cx - tmp.width / 2), int(cy - tmp.height / 2)), tmp)


def page_base(kicker, title, accent=(214, 48, 42)):
    page = Image.new("RGB", (W, H), PAPER)
    d = ImageDraw.Draw(page)
    rnd = random.Random(9)
    for _ in range(140):
        x, y = rnd.uniform(0, W), rnd.uniform(0, H)
        r = rnd.uniform(0.6, 1.8)
        d.ellipse([x - r, y - r, x + r, y + r], fill=(226, 214, 190))
    d.polygon([(0, 0), (430, 0), (360, 86), (0, 86)], fill=accent)
    d.text((30, 14), kicker, font=font(22), fill=(255, 246, 224))
    d.text((452, 16), title, font=font(40), fill=BLACK)
    d.line([(452, 72), (W - 26, 72)], fill=BLACK, width=5)
    return page


def wave_band(d, x0, x1, y, amp=10, step=22, color=(255, 255, 255), width=4):
    pts = []
    for x in range(int(x0), int(x1), max(1, step // 2)):
        pts.append((x, y + math.sin(x / step) * amp))
    d.line(pts, fill=color, width=width, joint="curve")


def bubble_ring(d, x, y, r, color=(210, 246, 255), width=3):
    d.ellipse([x - r, y - r, x + r, y + r], outline=color, width=width)
    d.arc([x - r * 0.6, y - r * 0.6, x + r * 0.1, y], 190, 290, fill=(255, 255, 255), width=max(2, width - 1))


def space_bg(w, h, world="purple", seed=1):
    top, bot = ((16, 12, 54), (40, 20, 86)) if world == "purple" else ((26, 8, 12), (86, 24, 16))
    img = vgrad(w, h, top, bot)
    glow(img, w * 0.25, h * 0.3, max(w, h) * 0.55, (120, 70, 220) if world == "purple" else (255, 110, 40), 70)
    d = ImageDraw.Draw(img)
    stars(d, w, h, n=max(60, w * h // 6000), seed=seed)
    return img


def scene_disk(w, h, seed=4):
    img = space_bg(w, h, "purple", seed)
    d = ImageDraw.Draw(img)
    # swirling protoplanetary disk
    for i in range(9):
        rx, ry = 90 + i * 46, 34 + i * 20
        col = (255, 180 - i * 8, 120 + i * 8) if i < 4 else (150, 120, 220)
        d.arc([w * 0.36 - rx, h * 0.52 - ry, w * 0.36 + rx, h * 0.52 + ry], 190 + i * 6, 470 - i * 4, fill=col, width=10 - i // 2)
    glow(img, w * 0.36, h * 0.52, 150, (255, 200, 90), 190)
    d = ImageDraw.Draw(img)
    draw_sun(d, w * 0.36, h * 0.52, 56)
    rnd = random.Random(seed)
    for _ in range(90):
        a = rnd.uniform(0, 2 * math.pi)
        dist = rnd.uniform(80, min(w, h) * 0.56)
        x = w * 0.36 + math.cos(a) * dist * 1.5
        y = h * 0.52 + math.sin(a) * dist * 0.55
        r = rnd.uniform(1.5, 5)
        d.ellipse([x - r, y - r, x + r, y + r], fill=rnd.choice([(255, 220, 160), (230, 190, 140), (190, 160, 210)]))
    draw_planet(img, w * 0.78, h * 0.38, 42, "proto", seed=2)
    draw_planet(img, w * 0.7, h * 0.76, 24, "rock", seed=5)
    draw_meteor(img, w * 0.93, h * 0.08, w * 0.79, h * 0.34, 12, seed=7)
    draw_meteor(img, w * 0.6, h * 0.95, w * 0.7, h * 0.8, 8, seed=8)
    return img


def scene_collision(w, h, seed=11):
    img = space_bg(w, h, "purple", seed)
    glow(img, w * 0.52, h * 0.52, 170, (255, 236, 180), 240)
    d = ImageDraw.Draw(img)
    draw_planet(img, w * 0.38, h * 0.55, 58, "proto", seed=3)
    draw_planet(img, w * 0.68, h * 0.43, 38, "rock", seed=6)
    d = ImageDraw.Draw(img)
    # impact flash
    for i in range(14):
        a = i * 2 * math.pi / 14 + 0.2
        r1, r2 = 26, 76 + (i % 3) * 22
        d.polygon([
            (w * 0.52 + math.cos(a - 0.08) * r1, h * 0.5 + math.sin(a - 0.08) * r1),
            (w * 0.52 + math.cos(a) * r2, h * 0.5 + math.sin(a) * r2),
            (w * 0.52 + math.cos(a + 0.08) * r1, h * 0.5 + math.sin(a + 0.08) * r1),
        ], fill=(255, 246, 190))
    d.ellipse([w * 0.52 - 30, h * 0.5 - 30, w * 0.52 + 30, h * 0.5 + 30], fill=(255, 255, 235))
    rnd = random.Random(seed)
    for _ in range(40):
        a = rnd.uniform(0, 2 * math.pi)
        dist = rnd.uniform(60, 150)
        x, y = w * 0.52 + math.cos(a) * dist, h * 0.5 + math.sin(a) * dist
        r = rnd.uniform(2, 7)
        d.ellipse([x - r, y - r, x + r, y + r], fill=rnd.choice([(255, 210, 130), (200, 150, 120), (255, 240, 200)]))
    return img


def scene_moon(w, h, seed=17):
    img = space_bg(w, h, "warm", seed)
    draw_planet(img, w * 0.36, h * 0.58, 96, "lava", seed=9)
    d = ImageDraw.Draw(img)
    # debris ring -> proto moon
    d.arc([w * 0.36 - 190, h * 0.58 - 54, w * 0.36 + 190, h * 0.58 + 54], 150, 380, fill=(248, 214, 160), width=8)
    rnd = random.Random(seed)
    for _ in range(46):
        a = rnd.uniform(0, 2 * math.pi)
        x = w * 0.36 + math.cos(a) * rnd.uniform(110, 210)
        y = h * 0.58 + math.sin(a) * rnd.uniform(30, 62)
        r = rnd.uniform(2, 6)
        d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 226, 180))
    draw_planet(img, w * 0.78, h * 0.34, 30, "rock", seed=4)
    draw_meteor(img, w * 0.92, h * 0.86, w * 0.48, h * 0.62, 12, seed=5)
    return img


def scene_magma(w, h, seed=21):
    img = vgrad(w, h, (44, 10, 14), (148, 36, 16))
    glow(img, w * 0.5, h * 0.86, w * 0.7, (255, 120, 30), 150)
    d = ImageDraw.Draw(img)
    stars(d, w, h, n=36, seed=seed, ymax=h * 0.42, color=(255, 196, 150))
    for i, (mx, ms) in enumerate([(0.2, 10), (0.45, 7), (0.72, 12), (0.88, 8)]):
        draw_meteor(img, w * (mx + 0.18), -10, w * mx, h * 0.46, ms, seed=seed + i)
    d = ImageDraw.Draw(img)
    # magma ocean
    for i in range(9):
        y = h * 0.56 + i * 26
        col = (250 - i * 8, 120 - i * 9, 26)
        pts = [(x, y + math.sin(x / 46 + i) * 12) for x in range(0, w + 20, 20)]
        d.polygon([(0, h)] + pts + [(w, h)], fill=col)
    # volcano silhouettes
    for vx, vh in [(w * 0.22, 120), (w * 0.78, 150)]:
        base = h * 0.66
        d.polygon([(vx - 110, base), (vx - 26, base - vh), (vx + 26, base - vh), (vx + 110, base)], fill=(52, 18, 18), outline=BLACK)
        d.line([(vx - 16, base - vh), (vx, base - vh - 64), (vx + 12, base - vh)], fill=(255, 150, 40), width=9)
        rnd = random.Random(int(vx))
        for _ in range(7):
            cx, cy = vx + rnd.uniform(-46, 46), base - vh - rnd.uniform(40, 150)
            r = rnd.uniform(14, 30)
            d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(74, 44, 44))
    d.ellipse([w * 0.14, h * 0.5, w * 0.24, h * 0.56], outline=(255, 220, 140), width=4)
    return img


def scene_cool(w, h, seed=25):
    img = vgrad(w, h, (40, 46, 84), (98, 62, 72))
    glow(img, w * 0.32, h * 0.22, 160, (255, 200, 120), 110)
    d = ImageDraw.Draw(img)
    draw_planet(img, w * 0.36, h * 0.58, 90, "lava", seed=13)
    # steam clouds
    rnd = random.Random(seed)
    for _ in range(14):
        cx, cy = rnd.uniform(w * 0.12, w * 0.72), rnd.uniform(h * 0.14, h * 0.5)
        r = rnd.uniform(20, 50)
        for k in range(3):
            d.ellipse([cx - r + k * 18, cy - r * 0.6, cx + r + k * 18, cy + r * 0.6], fill=(232, 220, 218))
    # first ocean pool
    pts = [(x, h * 0.72 + math.sin(x / 40) * 8) for x in range(int(w * 0.52), int(w * 0.94), 16)]
    d.polygon([(w * 0.52, h)] + pts + [(w * 0.94, h)], fill=(36, 118, 170))
    for i in range(3):
        wave_band(d, w * 0.56, w * 0.9, h * (0.77 + i * 0.05), 5, 26, (150, 220, 250), 3)
    wave_band(d, w * 0.56, w * 0.9, h * 0.78, 5, 26, (190, 236, 255), 3)
    return img


def scene_storm(w, h, seed=29):
    img = vgrad(w, h, (20, 22, 52), (26, 58, 96))
    d = ImageDraw.Draw(img)
    draw_planet(img, w * 0.8, h * 0.22, 34, "rock", seed=12)
    # lightning
    for lx in (w * 0.34, w * 0.62):
        pts = [(lx, 20)]
        rnd = random.Random(int(lx))
        y = 20
        for _ in range(7):
            y += h * 0.055
            pts.append((lx + rnd.uniform(-26, 26), y))
        d.line(pts, fill=(255, 248, 180), width=7)
        d.line(pts, fill=(255, 255, 255), width=3)
    # sea
    for i in range(8):
        y = h * 0.58 + i * 24
        d.rectangle([0, y, w, y + 24], fill=(18 + i * 3, 72 + i * 8, 128 + i * 6))
    rnd = random.Random(seed)
    for _ in range(14):
        x, y = rnd.uniform(0, w), rnd.uniform(h * 0.56, h * 0.95)
        wave_band(d, x - 40, x + 40, y, 4, 20, (150, 210, 245), 2)
    for _ in range(80):
        x, y = rnd.uniform(w * 0.3, w * 0.68), rnd.uniform(40, h * 0.55)
        d.line([(x, y), (x - 8, y + 20)], fill=(150, 190, 230), width=2)
    return img


def scene_vent(w, h, seed=31):
    img = vgrad(w, h, (6, 44, 66), (4, 16, 30))
    d = ImageDraw.Draw(img)
    # light shafts from above
    for i in range(4):
        x = w * (0.18 + i * 0.2)
        d.polygon([(x - 30, 0), (x + 30, 0), (x + 90, h * 0.62), (x - 10, h * 0.62)], fill=(24, 86, 104))
    rnd = random.Random(seed)
    # seafloor
    floor = [(0, h)] + [(x, h * 0.84 + math.sin(x / 60) * 18) for x in range(0, w + 20, 20)] + [(w, h)]
    d.polygon(floor, fill=(26, 34, 44))
    # chimneys
    for cx, ch, cw in [(w * 0.3, h * 0.44, 54), (w * 0.58, h * 0.34, 44), (w * 0.78, h * 0.5, 38)]:
        base = h * 0.86
        d.polygon([(cx - cw, base), (cx - cw * 0.4, base - ch), (cx + cw * 0.4, base - ch), (cx + cw, base)],
                  fill=(38, 34, 40), outline=(90, 74, 66))
        glow(img, cx, base - ch + 10, cw * 1.6, (255, 150, 60), 120)
        d = ImageDraw.Draw(img)
        for k in range(7):
            py = base - ch - k * 22
            pr = 12 + k * 5
            d.ellipse([cx - pr + rnd.uniform(-8, 8), py - pr * 0.8, cx + pr, py + pr * 0.8], fill=(22, 26, 32))
    for _ in range(60):
        x, y = rnd.uniform(0, w), rnd.uniform(h * 0.2, h * 0.9)
        r = rnd.uniform(1.5, 4)
        d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 196, 110))
    # little vent worms
    for _ in range(12):
        x = rnd.uniform(w * 0.08, w * 0.92)
        y = h * rnd.uniform(0.84, 0.92)
        d.line([(x, y), (x + rnd.uniform(-8, 8), y - rnd.uniform(18, 40))], fill=(226, 74, 86), width=4)
        d.ellipse([x - 6, y - 46, x + 6, y - 32], fill=(255, 124, 132))
    return img


def scene_molecule(w, h, seed=35):
    img = vgrad(w, h, (8, 58, 82), (6, 24, 44))
    d = ImageDraw.Draw(img)
    # mineral ledge
    d.polygon([(0, h), (0, h * 0.72), (w * 0.3, h * 0.64), (w * 0.58, h * 0.74), (w, h * 0.62), (w, h)], fill=(54, 58, 66))
    for i in range(9):
        x = w * (0.06 + i * 0.1)
        d.polygon([(x, h * 0.7), (x + 28, h * 0.58), (x + 56, h * 0.72)], fill=(76, 82, 92), outline=(28, 32, 40))
    glow(img, w * 0.52, h * 0.6, w * 0.26, (255, 190, 90), 130)
    # protocell bubbles
    for cx, cy, r in [(w * 0.5, h * 0.6, 62), (w * 0.24, h * 0.5, 30), (w * 0.76, h * 0.48, 34), (w * 0.7, h * 0.78, 22)]:
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(120, 200, 220), outline=(228, 250, 255), width=5)
        d.ellipse([cx - r * 0.66, cy - r * 0.66, cx + r * 0.66, cy + r * 0.66], fill=(150, 222, 230))
        rnd = random.Random(int(cx))
        for _ in range(5):
            px, py = cx + rnd.uniform(-r * 0.4, r * 0.4), cy + rnd.uniform(-r * 0.4, r * 0.4)
            d.ellipse([px - 6, py - 6, px + 6, py + 6], fill=(42, 120, 88), outline=(20, 60, 44), width=2)
            if rnd.random() < 0.6:
                d.line([(px, py), (px + rnd.uniform(-22, 22), py + rnd.uniform(-22, 22))], fill=(240, 200, 110), width=2)
    rnd = random.Random(seed)
    for _ in range(26):
        x, y = rnd.uniform(0, w), rnd.uniform(0, h * 0.6)
        r = rnd.uniform(2, 5)
        d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 214, 130))
    return img


def scene_strom(w, h, seed=39):
    img = vgrad(w, h, (26, 116, 138), (10, 54, 86))
    d = ImageDraw.Draw(img)
    for i in range(5):
        x = w * (0.1 + i * 0.2)
        d.polygon([(x, 0), (x + 46, 0), (x + 120, h), (x + 10, h)], fill=(46, 136, 150))
    d.polygon([(0, h), (0, h * 0.84)] + [(x, h * 0.84 + math.sin(x / 44) * 12) for x in range(0, w + 20, 20)] + [(w, h)], fill=(168, 142, 92))
    for i, (cx, r) in enumerate([(w * 0.22, 86), (w * 0.52, 112), (w * 0.82, 78)]):
        cy = h * 0.82
        for k in range(4):
            rr = r - k * 16
            d.pieslice([cx - rr, cy - rr, cx + rr, cy + rr], 180, 360, fill=(52 + k * 12, 128 + k * 12, 92 + k * 8), outline=(20, 70, 54), width=3)
        d.rectangle([cx - r, cy - 4, cx + r, h * 0.86], fill=(40, 98, 76))
    rnd = random.Random(seed)
    for _ in range(40):
        x, y = rnd.uniform(0, w), rnd.uniform(h * 0.1, h * 0.9)
        r = rnd.uniform(2, 6)
        bubble_ring(d, x, y, r, (200, 244, 255), 2)
    return img


def scene_cyano(w, h, seed=43):
    img = vgrad(w, h, (60, 190, 190), (8, 66, 112))
    d = ImageDraw.Draw(img)
    for i in range(5):
        x = w * (0.08 + i * 0.2)
        d.polygon([(x, 0), (x + 54, 0), (x + 130, h), (x + 16, h)], fill=(120, 220, 212))
    rnd = random.Random(seed)
    # cyanobacteria filaments
    for row in range(4):
        base_y = h * (0.26 + row * 0.16)
        phase = rnd.uniform(0, 3)
        pts = []
        for k in range(18):
            x = w * 0.06 + k * w * 0.05
            y = base_y + math.sin(k * 0.7 + phase) * 26
            pts.append((x, y))
            d.ellipse([x - 14, y - 14, x + 14, y + 14], fill=(74, 200, 96), outline=(18, 86, 44), width=4)
            d.ellipse([x - 6, y - 7, x + 1, y], fill=(190, 255, 170))
        d.line(pts, fill=(18, 86, 44), width=4)
    for _ in range(32):
        x, y, r = rnd.uniform(0, w), rnd.uniform(0, h), rnd.uniform(4, 12)
        bubble_ring(d, x, y, r, (236, 255, 255), 3)
    return img


def scene_oxygen(w, h, seed=47):
    img = vgrad(w, h, (110, 196, 232), (16, 110, 168))
    d = ImageDraw.Draw(img)
    d.rectangle([0, h * 0.42, w, h], fill=(14, 94, 152))
    # sky clouds / sun
    draw_sun(d, w * 0.82, h * 0.18, 28)
    for cx, cy in [(w * 0.2, h * 0.16), (w * 0.48, h * 0.22)]:
        for k in range(3):
            d.ellipse([cx - 60 + k * 24, cy - 22, cx + 30 + k * 24, cy + 22], fill=(238, 250, 255))
    # sea bed with banded iron layers
    d.rectangle([0, h * 0.82, w, h], fill=(128, 74, 48))
    for i in range(4):
        y = h * 0.84 + i * 16
        for x in range(0, w, 90):
            d.rectangle([x, y, x + 64, y + 8], fill=(196, 86, 48))
    # cyanobacterial mats
    for cx in range(30, w, 92):
        pts = [(cx + k * 8, h * 0.82 - 10 - (k % 3) * 12) for k in range(8)]
        d.line(pts, fill=(42, 156, 74), width=10)
    # O2 bubbles rising
    rnd = random.Random(seed)
    for _ in range(26):
        x = rnd.uniform(0, w)
        y = rnd.uniform(h * 0.1, h * 0.78)
        r = rnd.uniform(5, 15)
        bubble_ring(d, x, y, r, (240, 255, 255), 3)
    for i in range(3):
        d.text((w * 0.08 + i * 190, h * 0.06), "O₂ ↑", font=font(34), fill=(255, 255, 255), stroke_width=4, stroke_fill=(20, 70, 110))
    return img


def scene_early(w, h, seed=51):
    img = vgrad(w, h, (24, 124, 156), (10, 40, 78))
    d = ImageDraw.Draw(img)
    d.polygon([(0, h)] + [(x, h * 0.82 + math.sin(x / 56) * 16) for x in range(0, w + 20, 20)] + [(w, h)], fill=(154, 132, 88))
    # sunlight rays
    for i in range(3):
        x = w * (0.2 + i * 0.26)
        d.polygon([(x - 24, 0), (x + 24, 0), (x + 80, h), (x + 8, h)], fill=(44, 148, 168))
    # trilobite
    cx, cy = w * 0.34, h * 0.66
    d.ellipse([cx - 80, cy - 46, cx + 80, cy + 46], fill=(140, 86, 52), outline=BLACK, width=5)
    for k in range(-3, 4):
        d.arc([cx + k * 18 - 20, cy - 40, cx + k * 18 + 20, cy + 40], 250, 290, fill=(60, 34, 24), width=4)
    d.arc([cx - 60, cy - 38, cx + 60, cy + 38], 200, 340, fill=(226, 176, 118), width=4)
    # worm
    pts = [(w * 0.56 + k * 12, h * 0.77 + math.sin(k * 0.9) * 18) for k in range(12)]
    d.line(pts, fill=(232, 112, 122), width=14, joint="curve")
    for x, y in pts[::3]:
        d.ellipse([x - 7, y - 7, x + 7, y + 7], fill=(255, 170, 176))
    # early fish
    fx, fy = w * 0.78, h * 0.52
    d.ellipse([fx - 66, fy - 26, fx + 46, fy + 26], fill=(96, 176, 206), outline=BLACK, width=5)
    d.polygon([(fx + 42, fy), (fx + 86, fy - 26), (fx + 86, fy + 26)], fill=(96, 176, 206), outline=BLACK)
    d.ellipse([fx - 34, fy - 10, fx - 20, fy + 4], fill=BLACK)
    rnd = random.Random(seed)
    for _ in range(22):
        x, y, r = rnd.uniform(0, w), rnd.uniform(0, h * 0.75), rnd.uniform(3, 10)
        bubble_ring(d, x, y, r, (220, 250, 255), 2)
    return img


def build_pages():
    pages = {}

    # ---------- Page 1: Earth is born ----------
    p = page_base("地球编年史 · 01", "星尘聚成地球", accent=(198, 44, 44))
    cv = [872, 324]
    panel_into(p, scene_disk(760, 560), 24, 86)
    speech(p, 236, 196, 158, 66, "引力把星尘\n拉到了一起！", tail=[(286, 250), (330, 302), (308, 238)], sz=24)
    sfx(p, 540, 352, "轰隆!!", 66, (255, 216, 96), -8)
    panel_into(p, scene_collision(376, 270), 800, 88)
    sfx(p, 1060, 300, "砰!", 52, (255, 230, 120), 8)
    caption(p, 812, 96, "小天体不断碰撞、吸积，原始地球越滚越大", sz=17, maxw=302)
    panel_into(p, scene_moon(376, 274), 800, 376)
    caption(p, 812, 384, "巨大撞击抛出的碎片，最终聚成了月球", sz=17, maxw=302)
    caption(p, 24, 666, "约 45.4 亿年前，地球由年轻太阳周围的气体与尘埃碰撞聚集形成。", sz=24, maxw=1100)
    pages["manga-earth-1"] = p

    # ---------- Page 2: Hadean magma ocean ----------
    p = page_base("地球编年史 · 02", "冥古宙的熔岩与陨石雨", accent=(176, 62, 30))
    panel_into(p, scene_magma(760, 560), 24, 86)
    speech(p, 238, 190, 158, 66, "这里热得\n能熔化岩石！", tail=[(262, 254), (240, 310), (290, 244)], sz=24)
    sfx(p, 540, 430, "轰——!!", 62, (255, 238, 150), -8)
    panel_into(p, scene_cool(376, 270), 800, 88)
    caption(p, 812, 96, "约 40 亿年前地表冷却，水汽凝结成最早的海洋", sz=17, maxw=302)
    panel_into(p, scene_storm(376, 274), 800, 376)
    sfx(p, 1060, 500, "噼啪!!", 44, (255, 250, 190), 6)
    caption(p, 812, 384, "雷电交加，原始大气逐渐形成", sz=17, maxw=302)
    caption(p, 24, 666, "冥古宙：岩浆海、陨石雨与火山活动是常态，原始海洋为生命准备了舞台。", sz=24, maxw=1100)
    pages["manga-earth-2"] = p

    # ---------- Page 3: Primordial ocean & hydrothermal vents ----------
    p = page_base("地球编年史 · 03", "原始海洋与海底热泉", accent=(20, 112, 128))
    panel_into(p, scene_vent(760, 560), 24, 86)
    speech(p, 236, 188, 162, 66, "这里可能是\n生命的摇篮！", tail=[(270, 250), (300, 310), (302, 240)], sz=24)
    sfx(p, 540, 470, "咕噜咕噜", 50, (255, 214, 120), -6)
    panel_into(p, scene_molecule(376, 270), 800, 88)
    caption(p, 812, 96, "有机分子在矿物表面聚集，形成能自我复制的原始细胞", sz=17, maxw=302)
    panel_into(p, scene_strom(376, 274), 800, 376)
    sfx(p, 1060, 512, "啵!", 42, (255, 240, 170), 8)
    caption(p, 812, 384, "最早的生命证据：约 35 亿年前的叠层石", sz=17, maxw=302)
    caption(p, 24, 666, "约 38 亿年前，原始海洋与海底热泉提供了能量与矿物，是生命起源的热门舞台。", sz=24, maxw=1100)
    pages["manga-life-1"] = p

    # ---------- Page 4: Cyanobacteria & the Great Oxidation ----------
    p = page_base("地球编年史 · 04", "蓝细菌与氧气革命", accent=(26, 118, 84))
    panel_into(p, scene_cyano(760, 560), 24, 86)
    speech(p, 238, 186, 160, 64, "氧气越来\n越多啦！", tail=[(262, 246), (288, 304), (290, 238)], sz=24)
    sfx(p, 540, 452, "啵啵啵", 54, (230, 255, 210), -7)
    panel_into(p, scene_oxygen(376, 270), 800, 88)
    caption(p, 812, 96, "约 24 亿年前，游离氧开始在大气中积累——大氧化事件", sz=17, maxw=302)
    panel_into(p, scene_early(376, 274), 800, 376)
    sfx(p, 1060, 512, "新世界!", 42, (255, 240, 170), 6)
    caption(p, 812, 384, "氧气改变地球，为复杂生命铺路", sz=17, maxw=302)
    caption(p, 24, 666, "蓝细菌用阳光和水制造氧气；大氧化事件改写了海洋、岩石与大气。", sz=24, maxw=1100)
    pages["manga-life-2"] = p

    return pages


def main():
    os.makedirs(OUT, exist_ok=True)
    for name, page in build_pages().items():
        path = os.path.join(OUT, name + ".png")
        page.save(path, optimize=True)
        print(name, page.size, os.path.getsize(path))


if __name__ == "__main__":
    main()
