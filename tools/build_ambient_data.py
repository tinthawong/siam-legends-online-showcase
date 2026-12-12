#!/usr/bin/env python3
# สร้างข้อมูลแมพมีชีวิต (client/src/ambient/types.ts AmbData) จากสีภาพพื้นแบบออฟไลน์
#   ใช้: python tools/build_ambient_data.py <แมพ> [--debug <ภาพซ้อน.png>]
#   อ่าน client/public/maps/<แมพ>/ground.webp + shared/data/maps/<แมพ>.json (ช่อง G)
#   เขียน shared/data/ambient/<แมพ>.json : glints (ผิวน้ำ) · falls (น้ำตก) · foam (ฟอง/แก่ง) · ground (พื้นหญ้า)
#   ผลคงที่ทุกครั้ง (seed ตายตัว) · ตอนรันเกมไม่ต้องอ่านพิกเซลเลย
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

try:
    from scipy import ndimage as ndi
except ImportError:
    raise SystemExit("ต้องมี scipy (pip install scipy)")

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SEED = 20261121

# เกณฑ์สี (HSV ของ PIL 0-255)
WATER_H = (117, 142)   # 165-200 องศา
WATER_S = 89           # >= 0.35
WATER_V = 89           # >= 0.35
FOAM_S = 51            # <= 0.20
FOAM_V = 199           # >= 0.78
FOAM_V_BLUE = 215      # ฟองอมฟ้า >= 0.84
ROCK_S = 46            # < 0.18
ROCK_V = (64, 191)     # 0.25-0.75
ROCK_WIN = 15          # หน้าต่างเฉลี่ย
ROCK_S_AVG = 85        # S เฉลี่ย < 0.33 = หิน/ทราย (หญ้า ~0.5)
ROCK_V_STD = 26        # แสงต่างกันมาก = ลายหิน
FALL_V = 170          # สายน้ำตก ขาวอมฟ้า
FALL_H = (125, 160)
FALL_S = 110
FALL_TOP = 0.32       # น้ำตกอยู่ช่วงบนของแมพ
MIN_WATER_AREA = 1500
FOAM_NEAR = 10         # ฟองต้องอยู่ใกล้น้ำไม่เกิน 10px
GROUND_FROM_WATER = 6  # จุดพื้นห่างน้ำอย่างน้อย 6px

GLINT_TARGET = 480
GROUND_TARGET = 640


# ---------- เครื่องมือภาพขาวดำ ----------
def _disk(r):
    y, x = np.ogrid[-r:r + 1, -r:r + 1]
    return (x * x + y * y) <= r * r


def dilate(m, r):
    if r <= 0:
        return m.copy()
    return ndi.binary_dilation(m, structure=_disk(r))


def erode(m, r):
    return ~dilate(~m, r)


def opening(m, r):
    return dilate(erode(m, r), r)


def closing(m, r):
    return erode(dilate(m, r), r)


def label(m):
    return ndi.label(m)


def drop_small(m, min_area):
    lab, n = label(m)
    if n == 0:
        return m
    areas = np.bincount(lab.ravel())
    keep = areas >= min_area
    keep[0] = False
    return keep[lab]


def dist_from(m):
    """ระยะ (px) จากพิกเซลที่ m=True ใกล้สุด"""
    return ndi.distance_transform_edt(~m)


# ---------- สุ่มจุดกระจายสม่ำเสมอ ----------
def spread_points(mask, target, rng, min_gap_ratio=0.55):
    """แบ่งตารางให้ได้ ~target ช่อง สุ่ม 1 จุดต่อช่องที่มีพิกเซลพอ + กันจุดชิดกันเกิน"""
    area = int(mask.sum())
    if area == 0:
        return []
    H, W = mask.shape
    best = []
    cell = max(4.0, (area / target) ** 0.5)
    for _ in range(12):
        c = int(round(cell))
        pts = []
        for gy in range(0, H, c):
            for gx in range(0, W, c):
                sub = mask[gy:gy + c, gx:gx + c]
                ys, xs = np.nonzero(sub)
                if len(ys) < max(3, c * c // 8):
                    continue
                i = rng.integers(len(ys))
                pts.append((gx + int(xs[i]), gy + int(ys[i])))
        # กันจุดชิดกันข้ามขอบช่อง
        gap = c * min_gap_ratio
        kept = []
        grid = {}
        for p in pts:
            k = (p[0] // c, p[1] // c)
            ok = True
            for ox in (-1, 0, 1):
                for oy in (-1, 0, 1):
                    for q in grid.get((k[0] + ox, k[1] + oy), ()):
                        if (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 < gap * gap:
                            ok = False
                            break
                    if not ok:
                        break
                if not ok:
                    break
            if ok:
                kept.append(p)
                grid.setdefault(k, []).append(p)
        best = kept
        if abs(len(kept) - target) <= target * 0.08:
            break
        cell *= (len(kept) / target) ** 0.5 if kept else 0.8
    best.sort(key=lambda p: (p[1], p[0]))
    return [[int(x), int(y)] for x, y in best]


# ---------- วิเคราะห์ ----------
def analyse(map_id):
    img_path = os.path.join(ROOT, "client", "public", "maps", map_id, "ground.webp")
    map_path = os.path.join(ROOT, "shared", "data", "maps", map_id + ".json")
    rgb = Image.open(img_path).convert("RGB")
    hsv = np.asarray(rgb.convert("HSV")).astype(np.int16)
    Hh, S, V = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    H, W = S.shape

    # น้ำสีฟ้าเขียว
    water = (Hh >= WATER_H[0]) & (Hh <= WATER_H[1]) & (S >= WATER_S) & (V >= WATER_V)
    water = closing(opening(water, 2), 3)
    water = drop_small(water, MIN_WATER_AREA)
    near_water = dilate(water, FOAM_NEAR)

    # ฟองขาว (เฉพาะติดน้ำ)
    #   + ฟองขาวอมฟ้า (สีน้ำทับ S สูงขึ้น) ต้องสว่างกว่า
    foam_raw = ((S <= FOAM_S) & (V >= FOAM_V)) | ((Hh >= FALL_H[0]) & (Hh <= FALL_H[1]) & (S <= FALL_S) & (V >= FOAM_V_BLUE))
    foam_raw &= near_water
    foam = closing(foam_raw, 2)
    foam = opening(foam, 1)

    # --- น้ำตก: ฟองที่เป็นแท่งตั้งช่วงบนแมพ (ปิดช่องแนวตั้งให้สายน้ำเป็นก้อนเดียว)
    #   สายน้ำตกเป็นขาวอมฟ้า (S สูงกว่าฟอง) และอยู่บนหน้าผาไกลจากผิวน้ำ = ใช้หน้ากากแยก ไม่จำกัดระยะจากน้ำ
    fall_white = (V >= FALL_V) & ((S <= FOAM_S) | ((Hh >= FALL_H[0]) & (Hh <= FALL_H[1]) & (S <= FALL_S)))
    fall_white[int(H * FALL_TOP):] = False
    fall_white = drop_small(opening(fall_white, 2), 150)
    fall_mask = ndi.binary_closing(fall_white, structure=np.ones((31, 9), bool))
    # ต้องลงถึงผิวน้ำ (ฐานน้ำตก)
    lab, n = label(fall_mask)
    touch = set(np.unique(lab[dilate(water, 24) & fall_mask]).tolist()) - {0}
    lab[~np.isin(lab, list(touch))] = 0
    foam_for_fall = fall_white
    falls = []
    fall_zone = np.zeros_like(water)
    for i, sl in enumerate(ndi.find_objects(lab), 1):
        if sl is None:
            continue
        y0, y1 = sl[0].start, sl[0].stop
        x0, x1 = sl[1].start, sl[1].stop
        h, w = y1 - y0, x1 - x0
        comp = lab[sl] == i
        # น้ำตก = สูง > กว้าง · เริ่มใกล้ขอบบน · พื้นที่ฟองมากพอ
        if h < 100 or y0 > H * 0.2 or h < w * 1.1 or int((foam_for_fall[sl] & comp).sum()) < 1500:
            continue
        # จุดกระเซ็น = แถวล่างที่ฟองกว้างสุด (ครึ่งล่างของสายน้ำ) · x = กลางฟองแถวนั้น
        fsub = foam_for_fall[sl] & comp
        rows = fsub.sum(1)
        lo = h // 2
        wide = np.nonzero(rows[lo:] >= rows[lo:].max() * 0.7)[0]
        r = lo + int(wide[-1]) if len(wide) else h - 1
        xs = np.nonzero(fsub[r])[0]
        sx = x0 + int(np.median(xs)) if len(xs) else (x0 + x1) // 2
        falls.append({"x": int(x0), "y": int(y0), "w": int(w), "h": int(h), "splash": [int(sx), int(y0 + r)]})
        fall_zone[y0:y1, x0:x1] = True
    falls.sort(key=lambda f: f["x"])

    # --- ฟอง/แก่ง: ก้อนฟองนอกน้ำตก
    foam_rest = foam & ~dilate(fall_zone, 6)
    foam_rest = ndi.binary_closing(foam_rest, structure=_disk(4)) & near_water
    lab, n = label(foam_rest)
    patches = []
    for i, sl in enumerate(ndi.find_objects(lab), 1):
        if sl is None:
            continue
        a = int((lab[sl] == i).sum())
        if a < 60:
            continue
        y0, y1 = sl[0].start, sl[0].stop
        x0, x1 = sl[1].start, sl[1].stop
        patches.append((a, [int(x0), int(y0), int(x1 - x0), int(y1 - y0)]))
    patches.sort(key=lambda p: -p[0])
    foam_out = [p[1] for p in patches[:60]]
    foam_out.sort(key=lambda b: (b[1], b[0]))

    rng = np.random.default_rng(SEED)

    # --- ประกายผิวน้ำ: ในน้ำ (หดขอบ) ไม่ทับฟอง/น้ำตก
    glint_mask = erode(water, 3) & ~dilate(foam, 4) & ~fall_zone
    glints = spread_points(glint_mask, GLINT_TARGET, rng)

    # --- ประกายพื้น: ช่อง G ของแมพ ไม่ใช่น้ำ/หินเทา/ฟอง ห่างน้ำ >= 6px
    with open(map_path, encoding="utf-8") as f:
        mp = json.load(f)
    tile = int(mp.get("tile", 32))
    walk = np.zeros((H, W), bool)
    for ty, row in enumerate(mp["terrain"]):
        for tx, ch in enumerate(row):
            if ch == "G":
                walk[ty * tile:(ty + 1) * tile, tx * tile:(tx + 1) * tile] = True
    walk = walk[:H, :W]
    rock = (S < ROCK_S) & (V > ROCK_V[0]) & (V < ROCK_V[1])
    #   หินในภาพวาดอมน้ำตาล (S ไม่ต่ำพอ) = ดูความอิ่มสีเฉลี่ย + ความต่างแสงรอบตัวด้วย (หินลายแตก · หญ้าเรียบ)
    Sf, Vf = S.astype(np.float32), V.astype(np.float32)
    s_avg = ndi.uniform_filter(Sf, ROCK_WIN)
    v_avg = ndi.uniform_filter(Vf, ROCK_WIN)
    v_std = np.sqrt(np.maximum(ndi.uniform_filter(Vf * Vf, ROCK_WIN) - v_avg * v_avg, 0))
    rock |= (s_avg < ROCK_S_AVG) | (v_std > ROCK_V_STD)
    rock = dilate(opening(rock, 1), 4)
    dark = V < 50  # ร่องเงาซอกหิน
    gmask = walk & ~rock & ~dark & ~dilate(foam, 4) & (dist_from(water) >= GROUND_FROM_WATER)
    gmask = opening(gmask, 3)
    ground = spread_points(gmask, GROUND_TARGET, rng)

    return {"glints": glints, "falls": falls, "foam": foam_out, "ground": ground}, rgb, (water, foam, gmask)


def write_json(path, data):
    # กระชับ: จุดละบรรทัด
    def arr(name, items):
        body = ",\n".join(json.dumps(it, separators=(",", ":")) for it in items)
        return f'"{name}":[\n{body}\n]' if items else f'"{name}":[]'
    out = "{\n" + ",\n".join(arr(k, data[k]) for k in ("glints", "falls", "foam", "ground")) + "\n}\n"
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="") as f:
        f.write(out)
    return len(out.encode("utf-8"))


def debug_overlay(path, rgb, data, masks):
    water, foam, gmask = masks
    im = rgb.copy().convert("RGBA")
    ov = Image.new("RGBA", im.size, (0, 0, 0, 0))
    a = np.zeros((im.size[1], im.size[0], 4), np.uint8)
    a[water] = (0, 80, 255, 60)
    a[foam] = (255, 0, 255, 110)
    ov = Image.fromarray(a, "RGBA")
    im = Image.alpha_composite(im, ov)
    d = ImageDraw.Draw(im)
    for x, y in data["glints"]:
        d.ellipse((x - 3, y - 3, x + 3, y + 3), fill=(255, 255, 0, 255))
    for x, y in data["ground"]:
        d.ellipse((x - 3, y - 3, x + 3, y + 3), fill=(255, 40, 40, 255))
    for x, y, w, h in data["foam"]:
        d.rectangle((x, y, x + w, y + h), outline=(255, 255, 255, 255), width=2)
    for fl in data["falls"]:
        d.rectangle((fl["x"], fl["y"], fl["x"] + fl["w"], fl["y"] + fl["h"]), outline=(0, 255, 0, 255), width=4)
        sx, sy = fl["splash"]
        d.ellipse((sx - 9, sy - 9, sx + 9, sy + 9), outline=(0, 255, 0, 255), width=4)
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    im.convert("RGB").save(path)


def main():
    args = sys.argv[1:]
    if not args:
        raise SystemExit("ใช้: python tools/build_ambient_data.py <แมพ> [--debug ภาพ.png]")
    map_id = args[0]
    dbg = args[args.index("--debug") + 1] if "--debug" in args else None
    data, rgb, masks = analyse(map_id)
    out = os.path.join(ROOT, "shared", "data", "ambient", map_id + ".json")
    size = write_json(out, data)
    print(f"{map_id}: glints={len(data['glints'])} falls={len(data['falls'])} foam={len(data['foam'])} ground={len(data['ground'])} -> {out} ({size} B)")
    for fl in data["falls"]:
        print("  fall", fl)
    if dbg:
        debug_overlay(dbg, rgb, data, masks)
        print("  debug", dbg)


if __name__ == "__main__":
    main()
