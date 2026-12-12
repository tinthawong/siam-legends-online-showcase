"""ตัดชิ้นส่วนแมพจาก sheet พื้นชมพู 3 ภาพ → client/public/sprites/props/<ชุด>/<ชื่อ>.png + props.json + hires (ภาพละเอียด) ที่ sprites/props/hires/<ชื่อ>.png
    python tools/slice_jc_props.py jc  <sheet-ซากวัด.png> <sheet-อาคาร.png> <sheet-ต้นไม้.png>      (เมืองโบราณร้าง jc-*)
    python tools/slice_jc_props.py red <sheet-หินทะเลทราย.png> <sheet-หมู่บ้าน.png> <sheet-ต้นไม้ซาวันนา.png>   (ทุ่งดินแดง red-*)
ขนาดในเกมที่ scale 1 = ครึ่งหนึ่งของความกว้างภาพที่ตัดจาก sheet (ตรงกับระยะห่างของรั้ว/กำแพงในผัง map-builder ของผู้ใช้) · ตาราง BASE ด้านล่างไม่ใช้ค่ากว้างคงที่แล้ว
ลำดับชิ้นในแต่ละ sheet (แถวบน→ล่าง ซ้าย→ขวา) ตามตาราง SHEETS ด้านล่าง · ภาพเกมย่อลงเหลือความกว้าง BASE (พิกเซลเกมที่ scale 1) · hires = ภาพตัดเต็มความละเอียด
(ใช้ตอน scale ≠ 1 ให้คมไม่แตก ดู hiresFileOf ใน shared/map.ts) · anchor = กึ่งกลางฐาน (w//2, h−1)
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
SET = sys.argv[1]
DIL = int(next((a.split("=")[1] for a in sys.argv if a.startswith("--dilate=")), 5))
OUT = ROOT / "client/public/sprites/props" / SET
HI = ROOT / "client/public/sprites/props/hires"
# (ชื่อ, ความกว้างในเกมที่ scale 1) · None = ไม่ใช้ในผังตอนนี้ (ตัดเก็บไว้)
JC_SHEETS = [
    [  # ซากวัด: 5 / 3 / 6
        [("jc-pillar-small", 30), ("jc-pillar-med", 34), ("jc-pillar-tall", 38), ("jc-pillar-fallen-1", 60), ("jc-pillar-fallen-2", 60)],
        [("jc-rubble-s", 30), ("jc-rubble-m", 44), ("jc-rubble-l", 62)],
        [("jc-basin", 44), ("jc-well", 44), ("jc-trough", 50), ("jc-stairs-small", 44), ("jc-lantern", 28), ("jc-boulder", 40)],
    ],
    [  # อาคาร: 5 / 5 / 4
        [("jc-complex-main", 150), ("jc-temple-stairs", 84), ("jc-tower-med-1", 70), ("jc-tower-tall", 58), ("jc-tower-med-2", 60)],
        [("jc-tower-small", 50), ("jc-collapsed-mound", 80), ("jc-chamber-1", 84), ("jc-chamber-2", 84), ("jc-gateway", 84)],
        [("jc-wall-straight", 76), ("jc-wall-corner", 60), ("jc-stairs-large", 84), ("jc-tower-small-2", 58)],
    ],
    [  # ต้นไม้/พุ่ม: 4 / 5 / 5
        [("jc-tree-strangler-1", 110), ("jc-tree-strangler-2", 104), ("jc-tree-tall-1", 70), ("jc-tree-tall-2", 70)],
        [("jc-tree-mid", 90), ("jc-palm-1", 60), ("jc-palm-2", 60), ("jc-bush-1", 46), ("jc-bush-2", 46)],
        [("jc-fern", 44), ("jc-grass", 36), ("jc-vines", 64), ("jc-root-wall", 76), ("jc-log", 72)],
    ],
]
RED_SHEETS = [
    [  # หินทะเลทราย: 6 / 6 / 2
        [("red-boulder-4", 0), ("red-boulder-3", 0), ("red-boulder-2", 0), ("red-boulder-1", 0), ("red-rockpile-1", 0), ("red-rockpile-2", 0)],
        [("red-termite-1", 0), ("red-termite-2", 0), ("red-pillar-1", 0), ("red-pillar-2", 0), ("red-mesa-1", 0), ("red-mesa-2", 0)],
        [("red-arch", 0), ("decor-red-cracked-bones", 0)],
    ],
    [  # หมู่บ้าน: 4 / 3 / 3 + 5 + 3 → แถวละตามภาพ 4 / 4 / 5 / 3
        [("red-hut-ruined", 0), ("red-hut-thatched", 0), ("red-well", 0), ("red-cart-hay", 0)],
        [("red-cart-empty", 0), ("red-haystack-3", 0), ("red-haystack-2", 0), ("red-scarecrow", 0)],
        [("red-fence-straight", 0), ("red-fence-corner", 0), ("red-fence-gate", 0), ("red-jar-large", 0), ("red-jar-small", 0)],
        [("red-trough", 0), ("red-signpost", 0), ("decor-red-campfire-pit", 0)],
    ],
    [  # ต้นไม้ซาวันนา: 3 / 4 / 4
        [("red-tree-big", 0), ("red-tree-mid", 0), ("red-tree-small", 0)],
        [("red-dead-big", 0), ("red-dead-small", 0), ("red-thorn-1", 0), ("red-thorn-2", 0)],
        [("red-grass-1", 0), ("red-grass-2", 0), ("red-shrub-red", 0), ("red-log", 0)],
    ],
]
KC_SHEETS = [
    [  # หินปูนคาสต์ (พื้นเทา ไม่ใช่ชมพู): 4 / 4
        [("karst-pillar-1", 0), ("karst-pillar-2", 0), ("karst-pillar-3", 0), ("karst-cluster-1", 0)],
        [("karst-cluster-2", 0), ("karst-arch", 0), ("karst-ledge", 0), ("karst-boulder", 0)],
    ],
    [  # ผลึกมรกต/หินงอก (พื้นชมพู): 4 / 4 / 4
        [("crystal-small", 0), ("crystal-medium", 0), ("crystal-large", 0), ("crystal-rock", 0)],
        [("stalagmite-1", 0), ("stalagmite-2", 0), ("stalagmite-3", 0), ("stalactite-1", 0)],
        [("stalactite-2", 0), ("rock-crystal-1", 0), ("rock-crystal-2", 0), ("crystal-flat", 0)],
    ],
]
SHEETS = {"jc": JC_SHEETS, "red": RED_SHEETS, "kc": KC_SHEETS}[SET]
FLAT = {"jc-grass", "jc-rubble-s", "jc-fern", "jc-bush-1", "jc-bush-2", "red-grass-1", "red-grass-2", "red-thorn-1", "red-thorn-2", "red-shrub-red", "decor-red-cracked-bones", "decor-red-campfire-pit", "red-log"}   # ของเตี้ย เงาแคบกว่า


def cut_sheet(path, rows):
    im = Image.open(path).convert("RGBA")
    a = np.asarray(im).astype(np.int32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    bg = (r > 200) & (b > 200) & (g < 90)
    if bg.mean() < 0.05:   # พื้นไม่ใช่ชมพู (เช่นเทา): ลามจากขอบภาพตามสีมุม
        corner = a[2:6, 2:6, :3].reshape(-1, 3).mean(0)
        near = np.abs(a[..., :3] - corner).sum(-1) < 60
        lbl_, _ = ndimage.label(near)
        edge_ids = set(np.unique(np.concatenate([lbl_[0], lbl_[-1], lbl_[:, 0], lbl_[:, -1]]))) - {0}
        bg = np.isin(lbl_, list(edge_ids))
    fg = ~bg
    spill = fg & (r - g > 60) & (b - g > 60)
    a[..., 0] = np.where(spill, g + (r - g) // 4, r)
    a[..., 2] = np.where(spill, g + (b - g) // 4, b)
    rgba = np.dstack([a[..., 0], a[..., 1], a[..., 2], np.where(bg, 0, 255)]).astype(np.uint8)
    lab, n = ndimage.label(ndimage.binary_dilation(fg, iterations=DIL))
    comps = []
    for l in range(1, n + 1):
        ys, xs = np.nonzero((lab == l) & fg)
        if len(ys) < 400: continue
        comps.append((l, ys.mean(), xs.mean(), ys.min(), ys.max()))
    comps.sort(key=lambda c: c[1])
    # แบ่งแถวตามจำนวนชิ้นที่คาดไว้: เรียงตามแกน y แล้วหยิบทีละแถว
    need = sum(len(x) for x in rows)
    if len(comps) != need: sys.exit(f"{path}: พบ {len(comps)} ชิ้น คาดว่า {need} (ปรับ dilation/ภาพ)")
    out, k = [], 0
    for row in rows:
        part = sorted(comps[k:k + len(row)], key=lambda c: c[2]); k += len(row)
        for (l, *_), (name, base) in zip(part, row):
            m = lab == l
            ys, xs = np.nonzero(m)
            y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
            sub = rgba[y0:y1, x0:x1].copy()
            sub[..., 3] = np.where(m[y0:y1, x0:x1] & (sub[..., 3] > 0), sub[..., 3], 0)
            piece = Image.fromarray(sub, "RGBA"); piece = piece.crop(piece.getbbox())
            out.append((name, base, piece))
    return out


def main():
    OUT.mkdir(parents=True, exist_ok=True); HI.mkdir(parents=True, exist_ok=True)
    meta = {}
    for path, rows in zip([a for a in sys.argv[2:] if not a.startswith("--")], SHEETS):
        for name, base, piece in cut_sheet(path, rows):
            piece.save(HI / f"{name}.png")   # hires เต็มความละเอียด
            base = max(8, piece.width // 2)   # ครึ่งหนึ่งของภาพต้นฉบับ
            h = max(1, round(piece.height * base / piece.width))
            small = piece.resize((base, h), Image.LANCZOS)
            small.save(OUT / f"{name}.png")
            meta[name] = {"file": f"{name}.png", "width": base, "height": h, "anchor": {"x": base // 2, "y": h - 1}, "shadowWidth": round(base * (0.5 if name in FLAT else 0.75))}
            print(f"{name:22s} {piece.size} → {base}x{h}")
    (OUT / "props.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
