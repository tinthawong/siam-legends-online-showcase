"""ตัดไอคอนสกิลหมอผีขั้น 1 (ผู้ใช้ส่ง 2026-10-28 · ชีตพื้นแมเจนต้า แถวบน 4 แถวล่าง 3 แบบเดียวกับ cut_skill_icons_v2.py)
ใช้: python tools/cut_shaman_icons.py "<Seven Mystical RPG Skill Icons.png>" · ขั้น 2: python tools/cut_shaman_icons.py <ชีต 5 ชิ้น> --v2 · ขั้น 3: ... <ชีต 8 ชิ้น> --v3
→ client/public/ui/skill/icons/icon_shaman_<ช่อง>-96.png / -48.png · ต้นฉบับ art/skill-icons-v2/shaman-sheet.png
ลำดับในชีต (ซ้าย→ขวา บน→ล่าง) จับคู่กับสกิลใน docs/shaman-class.md:
 1 กุมารทอง = a1 เรียกกุมารทอง · 2 ลูกไฟกะโหลก = a2 ลูกไฟผีโพง · 3 ผีสาว 3 ตน = a3 ฝูงผีพราย · 4 ราชาโครงกระดูกพันโซ่ = b1 ผีเฝ้ากาย
 5 ดวงตา = p1 ญาณผี · 6 ไม้เท้ากะโหลก = p2 มนตร์คุมผี · 7 มือกระดูกถือยันต์ = p3 สัญญาผี
"""
import os
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scipy import ndimage as ndi  # noqa: E402
from cut_skill_icons_v2 import ART, OUT, key_out  # noqa: E402

SLOTS = ["a1", "a2", "a3", "buff", "p1", "p2", "p3"]
# ชีตขั้น 2 (ผู้ใช้ส่ง 2026-10-28): แถวบน 3 · แถวล่าง 2 — ปลุกผีพรายฝูง · วิญญาณอาฆาต · พิธีเรียกปอบ · ยันต์สะกดผี · กายอาคม
SLOTS_V2 = ["v2_a1", "v2_a2", "v2_a3", "v2_buff", "v2_p1"]
# ชีตขั้น 3 (ผู้ใช้ส่ง 2026-10-29 "Eight Mythic Spirit Ability Icons" พื้นเขียว 4+4): ปากผี = เวทกลืนกิน · ผีวนเกลียว = วิญญาณหิวกระหาย (ขั้น 1 แทนฝูงผีพราย)
#   ขบวนผี = ขบวนผีร้อยตน · กุมารทองเรือง = พลังกุมารทอง · หยดเลือดในมือ = สำรอง (ยังไม่มีสกิล) · ยักษ์แดง = ผียักษ์ดูดเลือด · กะโหลก+เสา = พิธีสังเวยวิญญาณ · ดวงตาหนาม = คำสาปทุกข์ทรมาน (ขั้น 2)
SLOTS_V3 = ["v3_a1", "v3_spirit", "v3_a3", "v3_buff", "v3_drain", "v3_s1", "v3_a2", "v3_curse"]


def pieces(alpha, top=4, bottom=3):
    """แถวบน 4 ช่อง · แถวล่าง 3 ช่องกว้างเท่ากัน (ชีตนี้วางแถวล่างห่างกว่าแบบ v2) · ก้อนภาพเข้าช่องตามจุดกลางของก้อน"""
    H, W = alpha.shape
    mask = ndi.binary_opening(alpha > 40, iterations=1)
    lab, n = ndi.label(ndi.binary_dilation(mask, iterations=4))
    lab = lab * mask
    out = {}
    for i in range(1, n + 1):
        ys, xs = np.where(lab == i)
        if len(ys) == 0: continue
        cy, cx = ys.mean(), xs.mean()
        row = 0 if cy < H / 2 else 1
        col = min(top - 1, int(cx / (W / top))) if row == 0 else min(bottom - 1, int(cx / (W / bottom)))
        out.setdefault((row, col), np.zeros((H, W), bool))
        out[(row, col)] |= lab == i
    res = []
    for rc in [(0, c) for c in range(top)] + [(1, c) for c in range(bottom)]:
        g = out.get(rc)
        assert g is not None and g.sum() > 2000, f"ช่อง {rc} ว่าง"
        res.append((None, g))
    return res


def pieces_grid(alpha, cols=4, rows=2):
    """ชีตขั้น 3: ชิ้นอยู่ในตาราง cols×rows พอดี (บางชิ้นมีควันแผ่ติดกัน แยกตามก้อนไม่ได้) → ตัดตามช่อง ทิ้งจุดเล็กที่หลุดมา"""
    H, W = alpha.shape
    res = []
    for r in range(rows):
        for c in range(cols):
            g = np.zeros((H, W), bool)
            y0, y1, x0, x1 = r * H // rows, (r + 1) * H // rows, c * W // cols, (c + 1) * W // cols
            m = ndi.binary_opening(alpha[y0:y1, x0:x1] > 40, iterations=1)
            lab, n = ndi.label(ndi.binary_dilation(m, iterations=3))
            sizes = ndi.sum(m, lab, range(1, n + 1))
            keep = np.isin(lab, [i + 1 for i, sz in enumerate(sizes) if sz > 150]) & m
            g[y0:y1, x0:x1] = keep
            assert keep.sum() > 2000, f"ช่อง {(r, c)} ว่าง"
            res.append((None, g))
    return res


def main(src, v2=False, v3=False):
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(ART, exist_ok=True)
    im = Image.open(src).convert("RGB")
    slots = SLOTS_V3 if v3 else SLOTS_V2 if v2 else SLOTS
    im.save(os.path.join(ART, "shaman-v3-sheet.png" if v3 else "shaman-v2-sheet.png" if v2 else "shaman-sheet.png"))
    rgba = key_out(np.asarray(im))
    ps = pieces_grid(rgba[..., 3]) if v3 else pieces(rgba[..., 3], *((3, 2) if v2 else (4, 3)))
    assert len(ps) == len(slots), f"ต้องได้ {len(slots)} ชิ้น ได้ {len(ps)}"
    for slot, (_, g) in zip(slots, ps):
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
            img.resize((px, px), Image.LANCZOS).save(os.path.join(OUT, f"icon_shaman_{slot}-{px}.png"))
        img.resize((256, 256), Image.LANCZOS).save(os.path.join(ART, f"shaman-{slot}.png"))
        print("icon_shaman_" + slot, crop.shape[1], "x", crop.shape[0])
    print("เสร็จ")


if __name__ == "__main__":
    main(sys.argv[1], "--v2" in sys.argv, "--v3" in sys.argv)
