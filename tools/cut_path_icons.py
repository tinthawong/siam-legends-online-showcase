"""ตัดไอคอนสกิลสาย (พื้นแมเจนต้า ตารางคอลัมน์×แถว) → client/public/ui/skill/icons/icon_path_<สาย>_<ท่า>-96.png และ -48.png
ใช้: python tools/cut_path_icons.py <ชีต.png> <สาย เช่น mage_arch> <คอลัมน์> <แถว> <ท่า คั่นด้วย , ตามลำดับซ้าย→ขวา บน→ล่าง>
ตัวอย่าง: python tools/cut_path_icons.py sheet.png mage_arch 5 2 a1,a2,a3,u1,t1,t2,b1,p1,p2,p3
ต้นฉบับเก็บที่ art/skill-icons-path/<สาย>-sheet.png · ลงทะเบียนไอคอนใน client/src/ui/skillIcons.ts (SKILL_ICON_IDS_PATH)"""
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cut_skill_icons_v2 import key_out  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "client", "public", "ui", "skill", "icons")
ART = os.path.join(ROOT, "art", "skill-icons-path")


def main(src, path, cols, rows, ids):
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(ART, exist_ok=True)
    im = Image.open(src).convert("RGB")
    im.save(os.path.join(ART, f"{path}-sheet.png"))
    rgba = key_out(np.asarray(im))
    H, W = rgba.shape[:2]
    mask = ndi.binary_opening(rgba[..., 3] > 40, iterations=1)
    lab, n = ndi.label(ndi.binary_dilation(mask, iterations=4))
    lab = lab * mask
    # เส้นแบ่งช่อง: ขยับไปที่คอลัมน์/แถวที่มีพิกเซลทึบน้อยที่สุดใกล้เส้นตาราง (ไอคอนที่ติดกันจะถูกตัดตรงช่องว่าง ไม่ใช่ตรงกลางภาพ)
    def cuts(n, size, axis):
        prof = mask.sum(axis=axis)
        out = []
        for j in range(1, n):
            b = int(size / n * j); lo, hi = max(1, b - size // (n * 4)), min(size - 1, b + size // (n * 4))
            out.append(lo + int(np.argmin(prof[lo:hi])))
        return np.array(out)
    xcut, ycut = cuts(cols, W, 0), cuts(rows, H, 1)
    cells = {}
    for i in range(1, n + 1):
        ys, xs = np.where(lab == i)
        if len(ys) == 0:
            continue
        cc = np.searchsorted(xcut, xs, side='right'); rr = np.searchsorted(ycut, ys, side='right')
        keys, counts = np.unique(cc * rows + rr, return_counts=True)
        big = [k for k, n in zip(keys, counts) if n > 2000]
        if len(big) > 1:   # ก้อนที่ติดกันข้ามช่อง (ไอคอนใกล้กัน) → แบ่งพิกเซลตามเส้นแบ่งช่อง
            for k in keys:
                sel = (cc * rows + rr) == k
                cells.setdefault((int(k % rows), int(k // rows)), np.zeros((H, W), bool))[ys[sel], xs[sel]] = True
        else:
            c = int(np.searchsorted(xcut, xs.mean(), side='right')); r = int(np.searchsorted(ycut, ys.mean(), side='right'))
            cells.setdefault((r, c), np.zeros((H, W), bool))
            cells[(r, c)] |= lab == i
    assert len(ids) == cols * rows, f"ต้องระบุท่า {cols * rows} ตัว"
    for k, sid in enumerate(ids):
        g = cells.get((k // cols, k % cols))
        assert g is not None and g.sum() > 2000, f"ช่อง {k} ({sid}) ว่าง"
        ys, xs = np.where(g)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        crop = rgba[y0:y1, x0:x1].copy()
        crop[~g[y0:y1, x0:x1]] = 0
        side = max(crop.shape[:2]) + 8
        sq = np.zeros((side, side, 4), np.uint8)
        oy, ox = (side - crop.shape[0]) // 2, (side - crop.shape[1]) // 2
        sq[oy:oy + crop.shape[0], ox:ox + crop.shape[1]] = crop
        img = Image.fromarray(sq, "RGBA")
        for px in (96, 48):
            img.resize((px, px), Image.LANCZOS).save(os.path.join(OUT, f"icon_path_{path}_{sid}-{px}.png"))
        img.resize((256, 256), Image.LANCZOS).save(os.path.join(ART, f"{path}-{sid}.png"))
    print("เสร็จ", len(ids), "ชิ้น")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), sys.argv[5].split(","))
