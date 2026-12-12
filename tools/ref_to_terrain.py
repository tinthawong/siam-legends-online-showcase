"""จัดประเภทพื้นของภาพอ้างอิง (art/ref/ref-1920x1408.png) ทุกช่อง 32×32 เป็นตัวอักษรพื้น (ร่างให้คนตรวจ — ไม่ได้ใช้กับเกม)

    python tools/ref_to_terrain.py

ตัวอักษร: G หญ้า · S ทราย · W น้ำ · D ทางดิน · P นาข้าว · F ป่าทึบ/หินผา · C ลานหิน · M โคลนชายเลน · R พื้นหิน(ลานบอส) · L บึงบัว
วิธี: สี HSV ต่อพิกเซล → สัดส่วนต่อช่อง + ความหลากหลายของพิกเซล (ช่องที่ทึบ/ลายหนาแน่น = ป่า) · ตำแหน่งโซนใช้ช่วยตัดสินเฉพาะชนิดที่สีคล้ายกัน
(บึงบัว/นา ทรายหาด/ลานหิน/ดิน, โคลน/ป่า, ลานบอส/ดิน) · ช่องที่เป็นอาคาร/ท่าเรือ (สีไม้) เอาชนิดที่พบมากสุดของช่องรอบข้าง
ผลลัพธ์: maps/ref-terrain-draft.txt (44 บรรทัด × 60 ตัว) · art/ref/debug-terrain.png · ตารางจำนวนช่องต่อชนิดต่อโซน
ไม่เขียนทับพื้นของแมพปัจจุบัน (maps/ban-pak-ao.ground.json / shared/data/maps/ban-pak-ao.json)

รหัสตรรกะที่เกมใช้ (ตัดสินใจไว้ ยังไม่ได้ใช้จริง — ดู LOGIC_OF): C→D เดินได้, R→D เดินได้, M→G เดินได้ที่ระดับพื้น (ส่วนที่โกงกางขวางมาจาก props/blocked), L→W เดินไม่ได้
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
T = 32
LETTERS = "GSWDPFCMRL"
NAMES = {"G": "หญ้า", "S": "ทราย", "W": "น้ำ", "D": "ทางดิน", "P": "นาข้าว", "F": "ป่า/หินผา", "C": "ลานหิน", "M": "โคลนชายเลน", "R": "พื้นหินลานบอส", "L": "บึงบัว"}
# รหัสภาพ → รหัสตรรกะเดิมของเกม (shared/map.ts: G W S D P F)
LOGIC_OF = {"G": "G", "S": "S", "W": "W", "D": "D", "P": "P", "F": "F", "C": "D", "M": "G", "R": "D", "L": "W"}
# ป้ายพื้นของ assemble_ban_pak_ao.py → รหัสภาพ (ใช้เทียบกับร่าง) · h = หาดน้ำตื้นเดินลุยได้ → W (ภาพอ้างอิงเป็นน้ำตื้น)
CURRENT_TO_LETTER = {".": "G", "j": "F", "d": "D", "c": "C", "b": "S", "e": "S", "h": "W", "m": "M", "r": "R", "p": "P", "L": "L", "W": "W"}

# โซนโดยประมาณ (ช่อง 64 px: col0,row0,col1,row1 รวมขอบ) ตามที่ผู้ใช้ให้มา — ข้อมูลช่วยตัดสิน ไม่ใช่การบังคับ
ZONES = {
    "บึงบัว": (1, 3, 10, 8), "นาข้าว": (8, 1, 12, 5), "ทุ่งหญ้า": (14, 2, 29, 8), "ลานหินกลางหมู่บ้าน": (10, 7, 18, 11),
    "ท่าเรือซ้ายล่าง": (1, 10, 11, 15), "ชายเลน": (20, 8, 30, 15), "ลานบอส": (18, 14, 30, 21),
}


def zone_cells(z):
    c0, r0, c1, r1 = z
    return range(c0 * 2, c1 * 2 + 2), range(r0 * 2, r1 * 2 + 2)


def in_zone(name, x, y):
    xs, ys = zone_cells(ZONES[name])
    return x in xs and y in ys


def load_hsv(path):
    im = Image.open(path).convert("RGB")
    h = np.asarray(im.convert("HSV")).astype(np.float32)
    return np.asarray(im), h[..., 0] * 360 / 255, h[..., 1] / 255, h[..., 2] / 255


def cell_frac(mask, W, H):
    return mask.reshape(H, T, W, T).mean(axis=(1, 3))


def classify(path):
    rgb, hue, sat, val = load_hsv(path)
    GH, GW = hue.shape[0] // T, hue.shape[1] // T
    f = lambda m: cell_frac(m, GW, GH)
    water = f((hue > 165) & (hue < 235) & (sat > 0.35) & (val > 0.35))
    pad = f((hue > 85) & (hue < 150) & (sat > 0.45) & (val > 0.35))
    pink = f((hue > 295) & (hue < 355) & (sat > 0.25) & (val > 0.55))
    lawn = f((hue > 65) & (hue < 100) & (sat > 0.55) & (val > 0.6))
    dark = f((hue > 70) & (hue < 175) & (val < 0.42))
    green = f((hue > 60) & (hue < 175) & (sat > 0.35))      # เขียวทุกเฉด (หญ้า+ใบไม้)
    rock = f((sat < 0.18) & (val > 0.25) & (val < 0.75))
    sand = f((hue > 28) & (hue < 58) & (sat > 0.15) & (sat < 0.5) & (val > 0.72))
    dirt = f((hue > 20) & (hue < 42) & (sat > 0.45) & (sat < 0.78) & (val > 0.5) & (val < 0.85))
    cobble = f((hue > 25) & (hue < 60) & (sat < 0.24) & (sat > 0.05) & (val > 0.55) & (val < 0.88))
    wood = f((hue > 10) & (hue < 38) & (sat > 0.5) & (val < 0.55))
    mud = f((hue > 18) & (hue < 70) & (sat < 0.42) & (val < 0.47) & (val > 0.12))
    rockg = f((hue > 22) & (hue < 42) & (sat > 0.28) & (sat < 0.55) & (val > 0.42) & (val < 0.72))
    # ความหลากหลายของพิกเซล: ส่วนเบี่ยงเบนมาตรฐานของความสว่าง (ลายหนาแน่นสูง = ป่า/ต้นไม้)
    g = val.reshape(GH, T, GW, T)
    tex = g.std(axis=(1, 3))
    lab = np.full((GH, GW), "G", dtype="<U1")
    for y in range(GH):
        for x in range(GW):
            if water[y, x] >= 0.5:
                if in_zone("นาข้าว", x, y) and pad[y, x] >= 0.12:
                    lab[y, x] = "P"
                elif in_zone("บึงบัว", x, y) and (pad[y, x] >= 0.06 or pink[y, x] >= 0.008):
                    lab[y, x] = "L"
                else:
                    lab[y, x] = "W"
                continue
            if water[y, x] >= 0.22 and in_zone("นาข้าว", x, y) and pad[y, x] >= 0.2:
                lab[y, x] = "P"
                continue
            score = {
                "F": dark[y, x] * 1.25 + 0.5 * rock[y, x] + (0.25 if tex[y, x] > 0.2 else 0.0),
                "G": lawn[y, x] * 1.1 + 0.25 * max(0.0, green[y, x] - dark[y, x] - 0.2),
                "S": sand[y, x] * 1.0,
                "D": dirt[y, x] * 1.0,
                "C": cobble[y, x] * 1.05,
                "M": mud[y, x] * 1.1,
                "R": rockg[y, x] * 0.8,
                "B": wood[y, x] * 1.2,
            }
            k = max(score, key=score.get)
            if score[k] < 0.3:                      # ไม่มีชนิดไหนเด่น: พื้นที่ไม่ใช่ป่าทึบ → หญ้า (ป่าต้องมืดและลายหนาแน่นจริง)
                k = "G"
            # ชนิดที่สีคล้ายกัน: ใช้โซนช่วย
            if k in "SCD" and in_zone("ลานหินกลางหมู่บ้าน", x, y) and (cobble[y, x] > 0.12 or sand[y, x] > 0.25):
                k = "C"
            if k in "DR" and in_zone("ลานบอส", x, y) and rockg[y, x] > 0.15:
                k = "R"
            if k == "F" and in_zone("ชายเลน", x, y) and mud[y, x] > 0.25 and dark[y, x] < 0.45:
                k = "M"
            lab[y, x] = k
    # อาคาร/ท่าเรือ (B) → ชนิดที่พบมากสุดรอบข้าง (ไม่รวม B) ไม่มี = D
    for _ in range(3):
        nb = lab.copy()
        for y in range(GH):
            for x in range(GW):
                if lab[y, x] != "B":
                    continue
                around = [lab[yy, xx] for yy in range(max(0, y - 1), min(GH, y + 2)) for xx in range(max(0, x - 1), min(GW, x + 2)) if lab[yy, xx] != "B"]
                if around:
                    nb[y, x] = max(set(around), key=around.count)
        lab = nb
    lab[lab == "B"] = "D"
    # กรองจุดโดดเดี่ยว: ช่องที่ไม่มีเพื่อนบ้าน 8 ทิศชนิดเดียวกันเลย → ชนิดที่พบมากสุดรอบข้าง
    out = lab.copy()
    for y in range(GH):
        for x in range(GW):
            around = [lab[yy, xx] for yy in range(max(0, y - 1), min(GH, y + 2)) for xx in range(max(0, x - 1), min(GW, x + 2)) if (yy, xx) != (y, x)]
            if lab[y, x] not in around and len(around) >= 5:
                out[y, x] = max(set(around), key=around.count)
    return rgb, out


def zone_table(lab, title):
    print(title)
    head = "โซน".ljust(18) + "".join(f"{c:>5}" for c in LETTERS) + "   รวม"
    print(head)
    for name in ZONES:
        xs, ys = zone_cells(ZONES[name])
        cells = [lab[y, x] for y in ys for x in xs if 0 <= y < lab.shape[0] and 0 <= x < lab.shape[1]]
        print(name.ljust(16) + "".join(f"{cells.count(c):>5}" for c in LETTERS) + f"{len(cells):>7}")


def debug_image(rgb, lab, out):
    colors = {"G": (60, 220, 60), "S": (255, 230, 120), "W": (40, 120, 255), "D": (230, 150, 40), "P": (0, 230, 200), "F": (0, 100, 0),
              "C": (200, 200, 200), "M": (120, 70, 150), "R": (200, 90, 60), "L": (250, 90, 200)}
    base = Image.fromarray(rgb).convert("RGBA")
    ov = Image.new("RGBA", base.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    try:
        font = ImageFont.truetype("arialbd.ttf", 15)
    except OSError:
        font = ImageFont.load_default()
    for y in range(lab.shape[0]):
        for x in range(lab.shape[1]):
            d.rectangle([x * T, y * T, x * T + T - 1, y * T + T - 1], fill=colors[lab[y, x]] + (95,))
            if x % 2 == 0 and y % 2 == 0:
                d.text((x * T + 9, y * T + 6), lab[y, x], fill=(255, 255, 255, 255), font=font, stroke_width=2, stroke_fill=(0, 0, 0, 255))
    Image.alpha_composite(base, ov).convert("RGB").save(out)


def current_letters():
    """ป้ายพื้นของแมพปัจจุบัน (maps/ban-pak-ao.ground.json) แปลงเป็นรหัสภาพ"""
    import json
    rows = json.loads((ROOT / "maps/ban-pak-ao.ground.json").read_text(encoding="utf-8"))["rows"]
    return np.array([[CURRENT_TO_LETTER.get(c, "G") for c in r] for r in rows], dtype="<U1")


if __name__ == "__main__":
    rgb, lab = classify(ROOT / "art/ref/ref-1920x1408.png")
    (ROOT / "maps/ref-terrain-draft.txt").write_text("\n".join("".join(r) for r in lab) + "\n", encoding="utf-8")
    debug_image(rgb, lab, ROOT / "art/ref/debug-terrain.png")
    zone_table(lab, "ร่างจากภาพอ้างอิง: จำนวนช่อง 32 px ต่อชนิดพื้นต่อโซน")
    print("เขียน maps/ref-terrain-draft.txt และ art/ref/debug-terrain.png")
