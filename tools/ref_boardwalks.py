"""ทางไม้ที่อ่านจากภาพกริดอ้างอิง art/ref/0X_*.png — นิยามเป็นเส้นหักมุมของจุด (col,row หน่วยช่อง 64 px ทศนิยมได้ = พิกเซลของแมพ ÷ 64)
assemble_ban_pak_ao.py อ่านไฟล์นี้: คำนวณช่องที่ทางไม้คลุม (เป็น "สะพาน" bridge เดินได้บนน้ำ) + เสาไม้ริมทาง (prop boardwalk-post) แล้วส่งเส้นให้ bake_ground_v2.py วาดแผ่นไม้ลงพื้น

พิกัดภาพอ้างอิงเท่ากับพิกเซลแมพ (ref 1920×1408 = แมพ 60×44 ช่อง 32 px = 30×22 ช่อง 64 px): col,row ในภาพ 0X_*.png อ่านตรง ๆ ได้
  (กึ่งกลางช่อง (c,r) = (c+0.5, r+0.5)) · ความกว้างค่าเริ่ม 40 px · เส้นวิ่งตามแกนเท่านั้น (ช่วงเฉียงถือเป็นแนวนอน/แนวตั้งตามแกนที่ยาวกว่า)
"""
import numpy as np

CELL = 64          # px ต่อช่องของภาพอ้างอิง
WIDTH = 40         # ความกว้างทางไม้ค่าเริ่มต้น (px)
POST_STEP = 48     # ระยะเสาไม้ริมทาง (px)

# name, [(col,row), ...], กว้าง px (ไม่ใส่ = 40)
BOARDWALKS = [
    # (ก) บึงบัว (01_NW_pond): จากศาลา (ใต้ศาลาที่ col 4.1) ลงใต้เป็นรูปตัว L: แพลตฟอร์มแนวนอน row 5.4 → ก้านลงใต้ col 2.9 → บันไดไม้ col 3.65 ลงฝั่งใต้ row 8
    ("pond-L", [(4.1, 4.25), (4.1, 5.4), (2.9, 5.4), (2.9, 7.2), (3.65, 7.2), (3.65, 8.1)], None),
    ("pond-top", [(2.6, 5.4), (4.3, 5.4)], 56),
    # (ข) ท่าเรือซ้ายล่าง (04_W_village_harbor): แพลตฟอร์มแถว row 10.55 / ทางลง col 2.4 / แถว row 12.5 / ท่าลง col 4.7 / แพลตฟอร์มใต้ / ทางยาว row 13.7 / ท่าขวา
    ("harbor-top", [(1.0, 10.55), (5.6, 10.55)], 56),
    ("harbor-link-a", [(2.4, 10.55), (2.4, 12.5)], None),
    ("harbor-mid", [(1.0, 12.5), (4.4, 12.5)], 56),
    ("harbor-pier", [(4.7, 12.5), (4.7, 14.7)], 48),
    ("harbor-deck-low", [(3.3, 14.4), (5.3, 14.4)], 48),
    ("harbor-long", [(5.0, 13.7), (9.2, 13.7), (9.2, 12.6), (12.1, 12.6), (12.1, 13.8)], 48),
    ("harbor-east-platform", [(11.5, 16.0), (13.8, 16.0)], 64),
    # (ค) ชายเลน (06_E_mangrove_boss, 01 ใช้ origin col 16 row 8): ทางคดเคี้ยวเป็นขั้นไปเกาะลานบอส + ทางล้อมลานน้ำเล็ก (21–24, 9–11)
    ("mangrove-main", [(18.9, 11.75), (21.7, 11.75), (21.7, 13.0), (22.1, 13.0), (22.1, 13.75), (24.15, 13.75), (24.15, 14.7)], None),
    ("mangrove-loop", [(20.6, 9.8), (24.0, 9.8), (24.0, 11.4), (21.7, 11.4)], None),
]


def rects(pts, width=None):
    """ช่วงของเส้นเป็นสี่เหลี่ยมพิกเซล [(x0,y0,x1,y1,'h'|'v')] ปลายยื่นออกครึ่งความกว้างให้มุมต่อกันสนิท"""
    w = (width or WIDTH)
    out = []
    for (c0, r0), (c1, r1) in zip(pts, pts[1:]):
        x0, y0, x1, y1 = c0 * CELL, r0 * CELL, c1 * CELL, r1 * CELL
        if abs(x1 - x0) >= abs(y1 - y0):
            out.append((min(x0, x1) - w / 2, y0 - w / 2, max(x0, x1) + w / 2, y0 + w / 2, "h"))
        else:
            out.append((x0 - w / 2, min(y0, y1) - w / 2, x0 + w / 2, max(y0, y1) + w / 2, "v"))
    return out


def masks(W, H):
    """(ทั้งหมด, แนวนอน, แนวตั้ง) หน้ากากบูลีนขนาด H×W พิกเซลของทางไม้ทุกเส้น"""
    allm = np.zeros((H, W), bool); hm = allm.copy(); vm = allm.copy()
    for _, pts, width in BOARDWALKS:
        for x0, y0, x1, y1, o in rects(pts, width):
            sl = (slice(max(0, int(round(y0))), min(H, int(round(y1)))), slice(max(0, int(round(x0))), min(W, int(round(x1)))))
            (hm if o == "h" else vm)[sl] = True
    return hm | vm, hm, vm


def cells(W, H, T=32, cover=0.5):
    """ช่อง T px ที่ทางไม้คลุมอย่างน้อย cover ของพื้นที่ช่อง — {(x,y)}"""
    allm, _, _ = masks(W, H)
    gh, gw = H // T, W // T
    frac = allm[:gh * T, :gw * T].reshape(gh, T, gw, T).mean(axis=(1, 3))
    return {(x, y) for y in range(gh) for x in range(gw) if frac[y, x] >= cover}


def posts(width_default=WIDTH):
    """ตำแหน่งเสาไม้ริมทางทั้งสองฝั่ง ทุก POST_STEP px: [(x,y)] พิกเซลของฐานเสา (ตัดจุดซ้ำใกล้กัน < 24 px)"""
    pts_out = []
    for _, pts, width in BOARDWALKS:
        w = width or width_default
        for (c0, r0), (c1, r1) in zip(pts, pts[1:]):
            x0, y0, x1, y1 = c0 * CELL, r0 * CELL, c1 * CELL, r1 * CELL
            horiz = abs(x1 - x0) >= abs(y1 - y0)
            n = max(1, int(round((abs(x1 - x0) if horiz else abs(y1 - y0)) / POST_STEP)))
            for i in range(n + 1):
                t = i / n
                x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
                for s in (-1, 1):
                    pts_out.append((round(x), round(y + s * w / 2)) if horiz else (round(x + s * w / 2), round(y)))
    out = []
    for p in pts_out:
        if all((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 >= 24 ** 2 for q in out):
            out.append(p)
    return out
