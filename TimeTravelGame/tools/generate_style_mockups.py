# -*- coding: utf-8 -*-
"""生成《拾光·世界树》V2.1 的 6 张界面风格图。运行：python3 tools/generate_style_mockups.py"""
import os
import sys
import math
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mockup_lib import Canvas, C, rgba, get_font
from mockup_icons import icon
from mockup_tree import draw_tree, spark
from mockup_ui import (space_bg, glass, pill, gold_button, topbar, plus_badge, volume_bar,
                       hint_bar, bottom_nav, status_text, board, grid_cell, cell_rect, nav_glyph)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STYLE_DIR = os.path.join(ROOT, "style")
os.makedirs(STYLE_DIR, exist_ok=True)

ROWS_V1 = ["....FFF", "....MFF", "....FFF", "....FFF", "....FFF", "...FFFF", "....FFF", "..FFFFF", "...FFFF"]


def finish_portrait(c, filename, title, desc, right="720×1280 · 2× 超采样"):
    art = c.img.resize((1080, 1920), Image.Resampling.LANCZOS).convert("RGB")
    out = Image.new("RGB", (1080, 1992), (4, 6, 15))
    out.paste(art, (0, 0))
    d = ImageDraw.Draw(out)
    d.line([(0, 1920), (1080, 1920)], fill=(65, 66, 92), width=1)
    d.text((28, 1955), title, font=get_font(23, weight="bold", scale=1), fill=(244, 241, 232), anchor="lm")
    d.text((420, 1955), desc, font=get_font(15, weight="regular", scale=1), fill=(154, 166, 200), anchor="lm")
    d.text((1050, 1955), right, font=get_font(14, weight="regular", scale=1), fill=(154, 166, 200), anchor="rm")
    path = os.path.join(STYLE_DIR, filename)
    out.save(path)
    print("saved", filename, out.size)


def cells_from_rows(rows):
    cells = {}
    for r, row in enumerate(rows):
        for ci, ch in enumerate(row):
            if ch == "F":
                cells[(r, ci)] = dict(kind="frozen", icon_name="rock")
            elif ch == "M":
                cells[(r, ci)] = dict(kind="frozen", icon_name="lightning")
    return cells


def tree_panel(c, stage=0):
    glass(c, 40, 136, 280, 312, r=22, alpha=0.80)
    c.text(58, 158, "世界树 · 黑暗种子" if stage == 0 else "世界树 · 萌芽", 15,
           rgba(C["gold"], 0.92), weight="bold", anchor="lm")
    draw_tree(c, 160, 232, 190, 118, stage)
    for i in range(5):
        c.ell(128 + i * 16, 294, 3.2, fill=rgba(C["gold"] if i <= stage else C["text_dim"], 0.9 if i <= stage else 0.22))


def task_panel(c):
    glass(c, 292, 136, 680, 312, r=22, alpha=0.80)
    icon(c, "earth", 360, 220, 104)
    c.text(430, 180, "地球图案", 23, C["text"], weight="bold", anchor="lm")
    c.text(430, 218, "0/1", 22, C["gold"], weight="bold", anchor="lm")
    c.text(430, 250, "合出 Lv5 地球，自动提交", 14, rgba(C["text_dim"], 0.85), weight="regular", anchor="lm")
    c.rrect(308, 270, 664, 300, 12, fill=rgba(C["gold"], 0.15))
    c.text(486, 285, "金币 80  ·  宝石 20  ·  能量 10", 13, C["gold"], weight="bold", anchor="mm")


def scene_guide():
    c = Canvas(1600, 1392, s=1)
    space_bg(c, seed=11, star_count=170)
    c.text(40, 48, "《拾光·世界树》V2 · 界面风格规范", 32, C["gold"], kind="serif", weight="bold", anchor="lm")
    c.text(40, 82, "深空夜幕 · 曦金微光 · 冰封星尘 · 玻璃拟态 · Canvas 2D 程序化绘制", 16,
           rgba(C["text_dim"], 0.9), weight="regular", anchor="lm")
    c.text(1544, 48, "Style Guide · V2.1", 17, rgba(C["gold"], 0.9), anchor="rm")
    c.text(1544, 80, "逻辑 720×1280 · 图标零外部素材", 13, rgba(C["text_dim"], 0.8), weight="regular", anchor="rm")

    glass(c, 36, 100, 806, 396, r=24, alpha=0.70, shadow=False)
    c.text(60, 128, "01 色板 Color Tokens", 19, C["gold"], weight="bold", anchor="lm")
    tokens = [("bg-deep", C["bg_deep"]), ("bg-mid", C["bg_mid"]), ("bg-panel", C["bg_panel"]),
              ("gold", C["gold"]), ("gold-deep", C["gold_deep"]), ("ice", C["ice"]),
              ("ice-deep", C["ice_deep"]), ("energy", C["energy"]), ("gem", C["gem"]),
              ("text", C["text"]), ("text-dim", C["text_dim"]), ("danger", C["danger"])]
    for i, (name, col) in enumerate(tokens):
        x, y = 64 + (i % 6) * 122, 160 + (i // 6) * 108
        c.rrect(x, y, x + 102, y + 56, 12, fill=rgba(col, 1), outline=rgba(C["text"], 0.12), width=0.8)
        c.text(x, y + 72, "--" + name, 12, rgba(C["text"], 0.9), weight="bold", anchor="lm")
        c.text(x, y + 90, col, 10, rgba(C["text_dim"], 0.8), weight="regular", anchor="lm")

    glass(c, 830, 100, 1564, 396, r=24, alpha=0.70, shadow=False)
    c.text(854, 128, "02 字体与层级 Typography", 19, C["gold"], weight="bold", anchor="lm")
    c.text(854, 172, "世界树 · 星球诞生", 30, C["gold"], kind="serif", weight="bold", anchor="lm")
    c.text(1508, 172, "Noto Serif CJK · 30–34", 12, rgba(C["text_dim"], 0.7), weight="regular", anchor="rm")
    c.text(854, 220, "地球图案 0/1   Lv.3   1,280   ×2", 22, C["text"], weight="bold", anchor="lm")
    c.text(1508, 220, "Noto Sans CJK Bold · 22–26", 12, rgba(C["text_dim"], 0.7), weight="regular", anchor="rm")
    c.text(854, 272, "继续合成：两块同类同级升一级。", 18, rgba(C["text"], 0.9), weight="regular", anchor="lm")
    c.text(1508, 272, "正文 / 提示 · 18–22", 12, rgba(C["text_dim"], 0.7), weight="regular", anchor="rm")
    c.text(854, 326, "00:42 后 +1 · 冗余碎片：3 · 已收集 · 点击查看碎片", 15,
           rgba(C["text_dim"], 0.9), weight="regular", anchor="lm")
    c.text(1508, 326, "角标 / 倒计时 · 14–16", 12, rgba(C["text_dim"], 0.7), weight="regular", anchor="rm")

    glass(c, 36, 420, 1564, 668, r=24, alpha=0.70, shadow=False)
    c.text(60, 446, "03 玻璃组件 Glass Components", 19, C["gold"], weight="bold", anchor="lm")
    glass(c, 60, 462, 280, 568, r=20, alpha=0.82, shadow=False)
    c.text(76, 482, "世界树 · 黑暗种子", 13, C["gold"], anchor="lm")
    draw_tree(c, 170, 530, 150, 70, 0)
    gold_button(c, 310, 462, 590, 518, "冗余碎片合成", size=20)
    gold_button(c, 310, 534, 590, 584, "冗余碎片合成（不可用）", enabled=False, size=15)

    icon(c, "coin", 640, 488, 28)
    c.text(662, 488, "1,280", 19, C["text"], anchor="lm")
    c.rrect(738, 476, 788, 502, 13, fill=rgba(C["gold"], 0.16), outline=rgba(C["gold"], 0.35), width=0.8)
    c.text(763, 489, "Lv.3", 13, C["gold"], anchor="mm")
    plus_badge(c, 824, 488, 28)
    icon(c, "energy", 862, 488, 28)
    c.text(880, 488, "36/48", 19, C["text"], anchor="lm")
    plus_badge(c, 976, 488, 28)
    icon(c, "gem", 1014, 488, 28)
    c.text(1032, 488, "110", 19, C["text"], anchor="lm")
    glass(c, 1100, 464, 1208, 512, r=24, alpha=0.86, shadow=False, glow=True, glow_a=0.3)
    icon(c, "cart", 1128, 488, 24)
    c.text(1150, 488, "商店", 16, C["gold"], anchor="lm")
    for k, (name, label) in enumerate([("merge", "合成"), ("cards", "卡片"), ("map", "背景")]):
        x0 = 1230 + k * 104
        active = k == 0
        if active:
            c.grad_rrect(x0, 456, x0 + 88, 552, 20, C["gold"], C["gold_deep"])
        else:
            glass(c, x0, 456, x0 + 88, 552, r=20, alpha=0.82, shadow=False, glow=False)
        nav_glyph(c, name, x0 + 44, 486, active)
        c.text(x0 + 44, 528, label, 14, C["ink"] if active else C["text_dim"], anchor="mm")
    pill(c, 640, 532, 800, 562, "第一卷 星球诞生", True, 14)
    pill(c, 812, 532, 972, 562, "第二卷 生命的诞生", False, 14)
    pill(c, 984, 532, 1030, 562, "×2", False, 13)
    pill(c, 1042, 532, 1092, 562, "0/1", False, 13)
    notes = [
        "面板：rgba(19,27,61,.82) · 1px 金边 · 外发光 blur 12 · 圆角 24",
        "按钮：#F6D48A→#D8B56A · 深色字 #221A0C · 不可用灰蓝",
        "热区不小于 44×44 · 遮罩 rgba(4,7,18,.72)",
        "+ 徽标：能量 / 宝石图标左侧 28×28 金色圆；点 + 分别打开补能窗 / 宝石商店"
    ]
    for i, line in enumerate(notes):
        c.text(310, 606 + i * 18, line, 12, rgba(C["gold"] if i == 3 else C["text_dim"], 0.88),
               weight="regular", anchor="lm")

    glass(c, 36, 692, 1016, 1058, r=24, alpha=0.70, shadow=False)
    c.text(60, 720, "04 图标库 Icon Set（全部 Canvas 2D 路径绘制）", 19, C["gold"], weight="bold", anchor="lm")
    names1 = ["coin", "energy", "gem", "cart", "snow", "star", "check", "close", "lock", "hand", "arrow_left", "info", "rock"]
    names2 = ["stardust", "bigbang", "solar", "galaxy", "earth", "lightning", "molecule", "prokaryote",
              "cyanobacteria", "trilobite", "fish", "vent", "ocean"]
    for row, names in enumerate([names1, names2]):
        for i, name in enumerate(names):
            x, y = 72 + i * 72, 790 + row * 126
            icon(c, name, x, y, 42)
            c.text(x, y + 38, name, 10, rgba(C["text_dim"], 0.78), weight="regular", anchor="mm")
    c.text(60, 1022, "扁平 + 双层高光 + 深色细描边；资源 30 / 棋盘 52 / 任务 60 / 卡片主图 180。", 13,
           rgba(C["text_dim"], 0.85), weight="regular", anchor="lm")

    glass(c, 1040, 692, 1564, 1058, r=24, alpha=0.70, shadow=False)
    c.text(1064, 720, "05 棋盘格状态 Cell States", 19, C["gold"], weight="bold", anchor="lm")
    states = [
        dict(kind="empty"), dict(kind="frozen", icon_name="rock"),
        dict(kind="part", icon_name="rock", level=1), dict(kind="part", icon_name="stardust", level=2, selected=True),
        dict(kind="part", icon_name="bigbang", level=3), dict(kind="mother", icon_name="lightning", level=4),
        dict(kind="part", icon_name="solar", level=4), dict(kind="part", icon_name="earth", level=5)
    ]
    labels = ["空格", "冰冻格", "子部件 Lv1", "选中态 Lv2", "Lv3 里程碑", "母体 · 产出 ×2", "Lv4 太阳系", "Lv5 地球"]
    # 使用临时局部坐标绘制，再贴到面板。
    for i, (data, label) in enumerate(zip(states, labels)):
        cell = Canvas(76, 76, s=1, bg=C["bg_deep"])
        # 临时将棋盘原点平移到当前格。
        import mockup_ui
        old_x, old_y = mockup_ui.BOARD_X, mockup_ui.BOARD_Y
        mockup_ui.BOARD_X, mockup_ui.BOARD_Y = 0, 0
        grid_cell(cell, 0, 0, **data)
        mockup_ui.BOARD_X, mockup_ui.BOARD_Y = old_x, old_y
        x, y = 1070 + (i % 4) * 120, 760 + (i // 4) * 140
        c.img.paste(cell.img, (x, y))
        c.d = __import__("PIL.ImageDraw", fromlist=["ImageDraw"]).Draw(c.img, "RGBA")
        c.text(x + 38, y + 96, label, 11, rgba(C["text_dim"], 0.86), weight="regular", anchor="mm")

    glass(c, 36, 1082, 1016, 1338, r=24, alpha=0.70, shadow=False)
    c.text(60, 1110, "06 世界树 5 阶段 Tree Stages", 19, C["gold"], weight="bold", anchor="lm")
    stage_names = ["0 黑暗种子", "1 萌芽", "2 幼苗", "3 小树", "4 世界树"]
    for i in range(5):
        x = 56 + i * 190
        glass(c, x, 1138, x + 174, 1308, r=18, alpha=0.55, shadow=False, glow=False)
        draw_tree(c, x + 87, 1210, 140, 116, i)
        c.text(x + 87, 1286, stage_names[i], 13, C["gold"] if i == 0 else rgba(C["text"], 0.88), anchor="mm")

    glass(c, 1040, 1082, 1564, 1338, r=24, alpha=0.70, shadow=False)
    c.text(1064, 1110, "07 形状与动效 Motion", 19, C["gold"], weight="bold", anchor="lm")
    motion = ["点击缩放 0.92→1.0（90ms）", "界面切换 180ms · 合成闪光 260ms",
              "母体回弹 140ms · 弧线飞行 180ms", "多产错开 120ms · 落点金光 220ms",
              "+ 点击回弹 90ms · 金圈闪 180ms", "地图黑雾羽化退散 900ms"]
    for i, line in enumerate(motion):
        c.text(1068, 1150 + i * 30, "• " + line, 13, rgba(C["text_dim"], 0.9), weight="regular", anchor="lm")

    c.rect(0, 1350, 1600, 1392, fill=rgba((4, 6, 15), 1))
    c.text(28, 1371, "01 · 风格总览 Style Guide", 20, C["gold"], anchor="lm")
    c.text(360, 1371, "V2.1：左侧「+」入口 · 母体产出预览 · 60 秒能量恢复", 14,
           rgba(C["text_dim"], 0.9), weight="regular", anchor="lm")
    path = os.path.join(STYLE_DIR, "01-style-guide.png")
    c.img.convert("RGB").save(path)
    print("saved 01-style-guide.png", c.img.size)


def scene_merge():
    c = Canvas(720, 1280, s=2)
    space_bg(c, seed=21, star_count=95)
    topbar(c, gold=0, energy=27, emax=40, gems=30, level=1, countdown="00:42 后 +1")
    volume_bar(c, "第一卷", "星球诞生", cur=1, total=3, done=0)
    tree_panel(c, 0)
    task_panel(c)
    cells = cells_from_rows(ROWS_V1)
    cells.pop((1, 4), None)
    for key in [(0, 5), (1, 5), (2, 5), (3, 5)]:
        cells.pop(key, None)
    cells[(1, 4)] = dict(kind="mother", icon_name="lightning", level=1)
    cells[(0, 4)] = dict(kind="part", icon_name="rock", level=1)
    cells[(1, 5)] = dict(kind="part", icon_name="rock", level=1)
    cells[(1, 3)] = dict(kind="part", icon_name="stardust", level=2, selected=True)
    board(c, cells)
    hint_bar(c, "继续合成：两块同类同级升一级。做出 Lv3「宇宙大爆炸」！")
    bottom_nav(c, active="merge", cards_unlocked=False)
    status_text(c, "Lv.1 · 产出 ×1")
    finish_portrait(c, "02-merge-scene.png", "02 · 合成界面 MergeScene",
                    "能量 27/40 · 左侧「+」· 母体 ×1 · 选中 Lv2 星尘")


def draw_card(c, x, y, title, sub, icon_name, stars=3, progress="3/3"):
    glass(c, x, y, x + 318, y + 350, r=22, alpha=0.82)
    c.rrect(x + 18, y + 18, x + 300, y + 216, 18, fill=rgba(C["bg_deep"], 0.62),
            outline=rgba(C["ice"], 0.12), width=0.8)
    icon(c, icon_name, x + 159, y + 116, 142)
    c.text(x + 282, y + 34, "★" * stars + "☆" * (3 - stars), 15, C["gold"], anchor="rm")
    c.text(x + 159, y + 252, title, 24, C["text"], kind="serif", weight="bold", anchor="mm")
    c.text(x + 159, y + 282, sub, 13, rgba(C["text_dim"], 0.82), weight="regular", anchor="mm")
    for i in range(3):
        c.ell(x + 130 + i * 28, y + 308, 6, fill=rgba(C["gold"], 0.9))
        c.text(x + 130 + i * 28, y + 308, str(i + 1), 8, C["ink"], anchor="mm")
    c.text(x + 282, y + 308, progress, 13, C["gold"], anchor="rm")
    c.rrect(x + 18, y + 322, x + 300, y + 340, 9, fill=rgba(C["gold"], 0.14))
    c.text(x + 159, y + 331, "已收集 · 点击查看碎片", 11, rgba(C["gold"], 0.9), weight="regular", anchor="mm")


def card_scene_ui(c, active_tab=0):
    topbar(c, gold=248, energy=36, emax=48, gems=110, level=3, countdown="00:24 后 +1", level_ready=True)
    c.text(24, 122, "卡片图鉴", 24, C["text"], kind="serif", weight="bold", anchor="lm")
    pill(c, 160, 100, 284, 136, "第一卷 4/4", active_tab == 0, 14)
    pill(c, 296, 100, 420, 136, "第二卷 0/8", active_tab == 1, 14)


def scene_cards():
    c = Canvas(720, 1280, s=2)
    space_bg(c, seed=31, star_count=85)
    card_scene_ui(c)
    draw_card(c, 36, 160, "宇宙大爆炸", "1-1 小卷 · 宇宙大爆炸", "bigbang")
    draw_card(c, 366, 160, "太阳系", "1-2 小卷 · 银河系与太阳系", "solar", stars=2)
    draw_card(c, 36, 530, "银河系", "1-2 小卷 · 银河系与太阳系", "galaxy")
    draw_card(c, 366, 530, "地球", "1-3 小卷 · 地球生成", "earth")
    bottom_nav(c, active="cards", cards_unlocked=True)
    status_text(c, "Lv.3 · 产出 ×1")
    finish_portrait(c, "03-card-scene.png", "03 · 卡片界面 CardScene",
                    "第一卷 4 卡全亮 · 能量 36/48 · 左侧「+」")


def scene_card_detail():
    c = Canvas(720, 1280, s=2)
    space_bg(c, seed=41, star_count=65)
    c.rect(0, 0, 720, 1280, fill=rgba((4, 7, 18), 0.70))
    glass(c, 40, 70, 680, 1160, r=28, alpha=0.96, glow=True, glow_a=0.24)
    icon(c, "arrow_left", 76, 104, 26)
    c.text(360, 104, "地球", 27, C["text"], kind="serif", weight="bold", anchor="mm")
    icon(c, "close", 644, 104, 26)
    c.rrect(68, 140, 652, 510, 22, fill=rgba(C["bg_deep"], 0.72), outline=rgba(C["ice"], 0.16), width=1)
    c.radial_light(360, 320, 180, C["ice"], 0.16)
    icon(c, "earth", 360, 320, 240)
    c.text(76, 548, "地球", 27, C["text"], kind="serif", weight="bold", anchor="lm")
    c.text(76, 580, "第 1-3 小卷 · 地球生成", 14, rgba(C["text_dim"], 0.85), weight="regular", anchor="lm")
    c.text(76, 626, "一颗蓝色的星球，", 17, rgba(C["text"], 0.88), weight="regular", anchor="lm")
    c.text(76, 654, "安静地等待第一个生命的醒来。", 17, rgba(C["text"], 0.88), weight="regular", anchor="lm")
    c.text(76, 708, "时间线碎片", 19, C["gold"], weight="bold", anchor="lm")
    c.text(644, 708, "冗余碎片：3", 16, C["gem"], anchor="rm")
    frag_data = [("熔融地表", "lava", "×2", "1/3"), ("原始海洋", "ocean", "×1", "2/3"), ("原始大气", "atmo", "×0", "3/3")]
    for i, (name, ic, badge, prog) in enumerate(frag_data):
        x = 72 + i * 200
        glass(c, x, 738, x + 176, 916, r=18, alpha=0.66, shadow=False, glow=False)
        icon(c, ic, x + 88, 810, 82)
        c.text(x + 88, 866, name, 16, C["text"], anchor="mm")
        c.text(x + 88, 892, "时间线碎片 " + prog, 12, rgba(C["text_dim"], 0.8), weight="regular", anchor="mm")
        c.rrect(x + 126, 748, x + 164, 772, 12, fill=rgba(C["bg_panel"], 0.9),
                outline=rgba(C["gem"], 0.5), width=0.8)
        c.text(x + 145, 760, badge, 11, C["gem"], anchor="mm")
    c.text(76, 958, "冗余碎片 3/3", 19, C["text"], anchor="lm")
    c.text(76, 988, "3 个冗余碎片可合成 1 个未集齐碎片", 14, rgba(C["text_dim"], 0.85), weight="regular", anchor="lm")
    for i in range(3):
        icon(c, "gem", 88 + i * 34, 1024, 22)
    gold_button(c, 330, 1040, 640, 1100, "冗余碎片合成", size=21)
    c.text(640, 1122, "已集齐本卷时按规则折算金币与宝石", 12, rgba(C["text_dim"], 0.72), weight="regular", anchor="rm")
    finish_portrait(c, "04-card-detail.png", "04 · 卡片详情 CardDetailModal",
                    "地球卡 · 3 碎片 · 冗余 3/3 · 冗余合成")


def scene_map():
    c = Canvas(720, 1280, s=2)
    space_bg(c, seed=51, star_count=120)
    c.radial_light(240, 500, 240, C["gem"], 0.16)
    c.radial_light(540, 480, 220, C["gold"], 0.10)
    topbar(c, gold=248, energy=36, emax=48, gems=110, level=3, countdown="00:24 后 +1")
    c.text(24, 122, "背景地图", 24, C["text"], kind="serif", weight="bold", anchor="lm")
    pill(c, 160, 100, 304, 136, "第一卷 星球诞生", True, 14)
    pill(c, 316, 100, 460, 136, "第二卷 生命的诞生", False, 14)
    pill(c, 472, 100, 606, 136, "第三卷 · 敬请期待", False, 14)
    pill(c, 560, 154, 696, 188, "揭示 100%", True, 14)
    # 时间线连接。
    points = [(150, 610), (315, 390), (490, 600), (610, 400)]
    for a, b in zip(points[:-1], points[1:]):
        c.line([a, b], rgba(C["gold"], 0.28), width=1.4)
    data = [("bigbang", "1-1 宇宙大爆炸"), ("galaxy", "1-2 银河系"), ("solar", "太阳系 · 卡片：太阳系"), ("earth", "1-3 地球")]
    for (x, y), (ic, label) in zip(points, data):
        c.radial_light(x, y, 85, C["gold"] if ic != "galaxy" else C["gem"], 0.18)
        icon(c, ic, x, y, 116)
        w = max(120, c.text_w(label, 14) + 28)
        c.rrect(x - w / 2, y + 72, x + w / 2, y + 102, 15, fill=rgba(C["bg_panel"], 0.86),
                outline=rgba(C["gold"], 0.35), width=0.8)
        c.text(x, y + 87, label, 14, C["gold"], anchor="mm")
    # 底部时间轴。
    c.line([(40, 872), (680, 872)], rgba(C["gold"], 0.45), width=1.4)
    timeline = [(120, "1-1 宇宙大爆炸"), (360, "1-2 银河系与太阳系"), (600, "1-3 地球生成")]
    for x, label in timeline:
        c.poly([(x, 865), (x + 7, 872), (x, 879), (x - 7, 872)], fill=rgba(C["gold"], 0.95))
        c.text(x, 906, label, 14, C["text"], anchor="mm")
        c.text(x, 930, "已完成", 12, rgba(C["text_dim"], 0.78), weight="regular", anchor="mm")
    glass(c, 230, 1040, 490, 1090, r=25, alpha=0.75, shadow=False, glow=False)
    icon(c, "hand", 268, 1065, 25)
    c.text(294, 1065, "拖动查看时间线", 16, C["gold"], weight="regular", anchor="lm")
    bottom_nav(c, active="map", cards_unlocked=True)
    status_text(c, "Lv.3 · 产出 ×1")
    finish_portrait(c, "05-map-scene.png", "05 · 背景界面 MapScene",
                    "地图 100% 揭示 · 4 地标 · 能量 36/48 · 左侧「+」")


def hole_for_cell(r, ci, pad=8):
    x0, y0, x1, y1 = cell_rect(r, ci)
    return x0 - pad, y0 - pad, x1 + pad, y1 + pad


def tutorial_frame(cells, hint, holes, hand=None, energy=30, seed=13, arrow=None, stage=0):
    c = Canvas(720, 1280, s=2)
    space_bg(c, seed=seed, star_count=80)
    topbar(c, gold=0, energy=energy, emax=40, gems=30, level=1, countdown="01:00 后 +1")
    volume_bar(c, "第一卷", "星球诞生", cur=1, total=3, done=0)
    tree_panel(c, stage)
    task_panel(c)
    board(c, cells)
    hint_bar(c, hint)
    bottom_nav(c, active="merge", cards_unlocked=False)
    status_text(c, "Lv.1 · 产出 ×1")
    lay = c.layer()
    c.rect(0, 0, 720, 1280, fill=rgba((4, 7, 18), 0.64), layer=lay)
    for hole in holes:
        c.rrect(*hole, 20, fill=(0, 0, 0, 0), layer=lay)
    c.compose(lay)
    for hole in holes:
        c.rrect(*hole, 20, outline=rgba(C["gold"], 0.95), width=2)
        c.rrect(hole[0] - 3, hole[1] - 3, hole[2] + 3, hole[3] + 3, 23,
                outline=rgba(C["gold"], 0.22), width=2)
    if arrow:
        c.line([arrow[0], arrow[1]], rgba(C["gold"], 0.9), width=3)
        x, y = arrow[1]
        c.poly([(x, y), (x - 12, y - 7), (x - 12, y + 7)], fill=rgba(C["gold"], 0.95))
    if hand:
        icon(c, "hand", hand[0], hand[1], 64)
    return c


def scene_tutorial():
    base = cells_from_rows(ROWS_V1)
    base.pop((1, 4), None)
    base[(1, 4)] = dict(kind="mother", icon_name="lightning", level=1)
    c1 = cells_from_rows(ROWS_V1)
    f1 = tutorial_frame(c1, "黑暗里，有一粒种子。轻触它，唤醒第一道闪电。",
                        holes=[(104, 172, 216, 284)], hand=(160, 238), energy=30, seed=61)
    f2 = tutorial_frame(base, "闪电解封了！轻触它，消耗 1 能量生成碎石子。",
                        holes=[hole_for_cell(1, 4)], hand=(436, 474), energy=30, seed=62)
    c3 = dict(base)
    c3[(1, 3)] = dict(kind="part", icon_name="rock", level=1)
    f3 = tutorial_frame(c3, "碎石子出现了。轻触它选中。",
                        holes=[hole_for_cell(1, 3)], hand=(354, 474), energy=29, seed=63)
    c4 = dict(c3)
    c4[(1, 3)] = dict(kind="part", icon_name="rock", level=1, selected=True)
    f4 = tutorial_frame(c4, "再点那块被冰封的碎石子——冰碎即合成 Lv2 星尘！",
                        holes=[hole_for_cell(1, 3), hole_for_cell(1, 5)], hand=(518, 474), energy=29, seed=64,
                        arrow=((406, 460), (472, 460)))
    frames = [
        (f1, "T0 · 唤醒种子", "轻触世界树种子，解封闪电母体；\n能量保持 30/40。"),
        (f2, "T1 · 点击母体闪电", "有效点击消耗 1 能量（30→29），\n在最近空格生成 Lv1 碎石子。"),
        (f3, "T2 · 选中碎石子", "点击新生成的碎石子，金框高亮；\n等待选择合成目标。"),
        (f4, "T3 · 冰冻格解冻合成", "点击冰冻碎石子，冰壳碎裂；\n直接合成 Lv2 星尘。")
    ]
    out = Image.new("RGB", (1600, 932), (4, 6, 15))
    bg = Canvas(1600, 932, s=1)
    space_bg(bg, seed=71, star_count=120)
    out = bg.img.convert("RGB")
    d = ImageDraw.Draw(out)
    d.text((36, 34), "引导分镜 Tutorial Flow · 第一卷「星球诞生」T0–T3",
           font=get_font(25, kind="serif", weight="bold", scale=1), fill=(246, 212, 138), anchor="lm")
    d.text((1560, 36), "遮罩挖空 · 金色高亮 · 左侧「+」· 能量 30/40→29/40",
           font=get_font(13, weight="regular", scale=1), fill=(154, 166, 200), anchor="rm")
    for i, (frame, title, caption) in enumerate(frames):
        x = 36 + i * 390
        thumb = frame.img.resize((352, 626), Image.Resampling.LANCZOS).convert("RGB")
        out.paste(thumb, (x, 64))
        d.rounded_rectangle((x, 64, x + 352, 690), radius=12, outline=(108, 96, 68), width=2)
        d.text((x + 12, 724), title, font=get_font(17, weight="bold", scale=1), fill=(244, 241, 232), anchor="lm")
        # 按语义断行，避免数值或部件名被拆开。
        for line_no, line in enumerate(caption.split("\n")):
            d.text((x + 12, 758 + line_no * 22), line,
                   font=get_font(12, weight="regular", scale=1), fill=(154, 166, 200), anchor="lm")
        if i < 3:
            ax = x + 372
            d.polygon([(ax, 360), (ax + 12, 370), (ax, 380)], fill=(246, 212, 138))
    d.rectangle((0, 886, 1600, 932), fill=(4, 6, 15))
    d.text((28, 909), "06 · 引导分镜 Tutorial Flow", font=get_font(20, weight="bold", scale=1), fill=(246, 212, 138), anchor="lm")
    d.text((390, 909), "T0 唤醒种子 → T1 母体产子 → T2 选中 → T3 冰冻合成；无效操作不扣资源",
           font=get_font(14, weight="regular", scale=1), fill=(154, 166, 200), anchor="lm")
    path = os.path.join(STYLE_DIR, "06-tutorial-flow.png")
    out.save(path)
    print("saved 06-tutorial-flow.png", out.size)


def main():
    scene_guide()
    scene_merge()
    scene_cards()
    scene_card_detail()
    scene_map()
    scene_tutorial()
    print("输出目录:", STYLE_DIR)


if __name__ == "__main__":
    main()
