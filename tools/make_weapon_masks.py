# สร้าง "มาสก์อาวุธ" ของแผ่นสไปรต์อาชีพ (ใช้กับสกินอาวุธจากร้านทอง: เอฟเฟกต์ติดที่อาวุธ)
# ออกเป็นภาพขนาดเท่าแผ่นเดิม: พิกเซลขาวทึบ = อาวุธ · โปร่งใส = ไม่ใช่ · ตำแหน่งตรงกับแผ่นต้นฉบับทุกช่อง
#   python tools/make_weapon_masks.py            → เขียน <แผ่น>-wmask.png ข้างแผ่นทุกอาชีพ + art/ref/wmask/<ชื่อ>.png (ภาพตรวจ: อาวุธสีฟ้า)
# วิธีหา: เลือกพิกเซลที่สีเข้ากับอาวุธของอาชีพนั้น แล้วหา "เส้นตรงยาวที่สุด" (ปืน/ไม้เท้า/ดาบ) · นักมวย = ผ้าพันมือ (ก้อนสีขาวเล็กที่ไม่ใช่เสื้อ)
# อาวุธที่ถูกตัวบัง/สั้นเกินไปในบางเฟรม = เฟรมนั้นไม่มีมาสก์ (เอฟเฟกต์ไม่ขึ้นเฟรมนั้น) · ถ้าได้ภาพใหม่ให้รันซ้ำ
import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUB = os.path.join(ROOT, 'client', 'public')


def hsv(a):
    r, g, b = a[..., 0] / 255, a[..., 1] / 255, a[..., 2] / 255
    mx, mn = np.maximum(np.maximum(r, g), b), np.minimum(np.minimum(r, g), b)
    s = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    return mx, s


def skin(a):
    r, g, b = a[..., 0].astype(int), a[..., 1].astype(int), a[..., 2].astype(int)
    return (r > 170) & (r > g + 25) & (g > b) & (g > 90)


# สีที่เป็นไปได้ของอาวุธแต่ละแบบ (กว้างไว้ก่อน แล้วให้ "เส้นตรง" คัดเอง)
def cand_gun(a):
    r, g, b = a[..., 0].astype(int), a[..., 1].astype(int), a[..., 2].astype(int)
    v, s = hsv(a)
    metal = (s < 0.22) & (v > 0.17) & (v < 0.62)
    wood = (r > g) & (g >= b - 4) & (v > 0.22) & (v < 0.62) & (s > 0.2) & (s < 0.62)
    return (metal | wood) & ~skin(a)


def cand_staff(a):
    r, g, b = a[..., 0].astype(int), a[..., 1].astype(int), a[..., 2].astype(int)
    v, s = hsv(a)
    return (r > g) & (g >= b - 6) & (v > 0.2) & (v < 0.8) & (s > 0.25) & ~skin(a)


def cand_blade(a):
    r, g, b = a[..., 0].astype(int), a[..., 1].astype(int), a[..., 2].astype(int)
    v, s = hsv(a)
    return (s < 0.2) & (v > 0.45)


def cand_wrap(a):
    v, s = hsv(a)
    return (s < 0.2) & (v > 0.58)


def cand_glove(a):   # นวมแดง (นักมวยหญิง)
    r, g, b = a[..., 0].astype(int), a[..., 1].astype(int), a[..., 2].astype(int)
    return (r > 75) & (r > g * 2.2) & (r > b * 1.4)


def runs_line(pts, min_len, thick, needs=(), gap=2.2, score=None, angles=range(0, 180, 2)):
    # score = ธงต่อจุด: เลือกเส้นที่มีจุดธงจริงมากสุดแทนเส้นที่ยาวสุด (ไม้เท้า: นับพิกเซลที่ยื่นพ้นตัว)
    """เส้นตรงยาวสุดในจุด pts (N,2: x,y) · needs = [(ธงต่อจุด, n)] ต้องมีจุดที่ธงจริงในเส้นอย่างน้อย n จุด (เช่นโลหะลำกล้อง / ยื่นพ้นตัว) · คืน (len, θ, d0, t0, t1) หรือ None"""
    if len(pts) < min_len:
        return None
    best = None
    x, y = pts[:, 0].astype(float), pts[:, 1].astype(float)
    for deg in angles:
        th = np.deg2rad(deg)
        t = x * np.cos(th) + y * np.sin(th)
        d = -x * np.sin(th) + y * np.cos(th)
        for d0 in np.unique(np.round(d)):
            sel = np.abs(d - d0) <= thick
            if sel.sum() < min_len:
                continue
            order = np.argsort(t[sel])
            ts = t[sel][order]
            ns = [(f[sel][order], n) for f, n in needs]
            sc = score[sel][order] if score is not None else None
            gaps = np.diff(ts)
            start = 0
            for i in range(len(gaps) + 1):
                if i == len(gaps) or gaps[i] > gap:
                    ln = ts[i] - ts[start]
                    key = sc[start:i + 1].sum() if sc is not None else ln
                    if ln >= min_len and (best is None or key > best[0]) and all(f[start:i + 1].sum() >= n for f, n in ns):
                        best = (key, th, d0, ts[start], ts[i])
                    start = i + 1
    return best


def line_mask(shape, cand, line, thick, alpha):
    h, w = shape
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    _, th, d0, t0, t1 = line
    t = xx * np.cos(th) + yy * np.sin(th)
    d = -xx * np.sin(th) + yy * np.cos(th)
    core = cand & (np.abs(d - d0) <= thick) & (t >= t0 - 0.6) & (t <= t1 + 0.6)
    # เส้นขอบเข้มรอบอาวุธ: พิกเซลทึบติดกับแกนภายในระยะ +1 (ให้ออร่าเกาะทั้งชิ้น)
    near = ndimage.binary_dilation(core, structure=np.ones((3, 3))) & alpha & (np.abs(d - d0) <= thick + 1.2) & (t >= t0 - 1.6) & (t <= t1 + 1.6)
    return core | near


def frame_mask(a, kind, head):
    h, w = a.shape[:2]
    alpha = a[..., 3] > 110
    exposed = alpha & ~ndimage.binary_erosion(alpha, structure=np.ones((5, 5)), border_value=0)   # ติดพื้นโปร่งใสภายใน 2 ช่อง = ยื่นพ้นตัว
    if kind in ('wrap', 'glove'):
        cf = cand_wrap if kind == 'wrap' else cand_glove
        c = cf(a) & alpha
        foot_y = np.nonzero(alpha.any(1))[0].max()
        c[: head + 17, :] = False                       # ผ้าคาดหัว/ตาขาว
        lab, n = ndimage.label(c, structure=np.ones((3, 3)))
        out = np.zeros((h, w), bool)
        for i in range(1, n + 1):
            m = lab == i
            k = m.sum()
            ys, xs = np.nonzero(m)
            if kind == 'glove' and ys.mean() > foot_y - 9:   # เศษขอบกางเกง/ปลายขา (นวมอยู่สูงกว่านี้)
                continue
            if 3 <= k <= 22 and (xs.max() - xs.min()) <= 7 and (ys.max() - ys.min()) <= 7 and (m & exposed).any():
                out |= m
        if out.sum() == 0:
            return out
        return out | (ndimage.binary_dilation(out, structure=np.ones((3, 3))) & alpha & ~cf(a) & ~skin(a))
    needs = [(exposed, 4)]                              # อาวุธต้องยื่นพ้นตัวบ้าง (ไม่ใช่สายสะพาย/ผ้าคาดเอวที่ทับบนตัว)
    if kind == 'gun':
        c, min_len, thick, count = cand_gun(a) & alpha, 15, 1.3, 1
        c[: head + 11, :] = False                       # ผมสีเทาเข้มคล้ายโลหะ
        v, s = hsv(a)
        needs.append(((s < 0.22) & (v > 0.17) & (v < 0.62), 4))   # ต้องมีลำกล้องโลหะ (ไม่ใช่สายสะพายหนัง)
    elif kind == 'staff':
        c, min_len, thick, count = cand_staff(a) & alpha, 13, 1.0, 1
        needs = [(exposed, 7)]
    else:
        c, min_len, thick, count = cand_blade(a) & alpha, 6, 0.9, 2
        c[: head + 15, :] = False                       # ผ้าคาดหัวสีขาว
        needs = [(exposed, 3)]
    out = np.zeros((h, w), bool)
    left = c.copy()
    for _ in range(count):
        ys, xs = np.nonzero(left)
        line = runs_line(np.stack([xs, ys], 1), min_len, thick, [(f[ys, xs], n) for f, n in needs], GAP[kind], exposed[ys, xs] if kind == 'staff' else None)
        if not line:
            break
        m = line_mask((h, w), left, line, thick, alpha)
        out |= m
        left &= ~ndimage.binary_dilation(m, structure=np.ones((3, 3)), iterations=1)
    return out


GAP = {'gun': 3.5, 'staff': 5.5, 'blade': 2.2}   # ช่องว่างที่ยอมให้เส้นขาด (มือจับอาวุธบังอยู่)
KIND = {'gun': 'gun', 'gun_f': 'gun', 'mage': 'staff', 'mage_f': 'staff', 'twinblade': 'blade', 'twinblade_f': 'blade', 'muay': 'wrap', 'muay_f': 'glove'}
# แผ่นท่าสกิล (skill-poses) ของแต่ละอาชีพ: (ไฟล์, ขนาดช่อง, ชนิด, แถวยอดหัวโดยประมาณ)
POSES = [
    ('sprites/class/gun/skill-poses.png', 68, 'gun', 12), ('sprites/class/gun_f/skill-poses.png', 68, 'gun', 12),
    ('sprites/class/hermit/skill-poses.png', 68, 'staff', 11), ('sprites/class/hermit/skill-poses-v2.png', 68, 'staff', 11), ('sprites/class/hermit_f/skill-poses.png', 68, 'staff', 12),
    ('sprites/class/dual/skill-poses.png', 64, 'blade', 10), ('sprites/class/dual_f/skill-poses.png', 64, 'blade', 10),
    ('sprites/class/muay/skill-poses.png', 64, 'wrap', 10), ('sprites/class/muay_f/skill-poses.png', 64, 'glove', 12),
    ('sprites/class/muay/tiger-poses.png', 64, 'wrap', 10),   # นักมวยสายพยัคฆ์ (tools/build_tiger_poses.py)
    ('sprites/class/muay/chi-poses.png', 64, 'wrap', 10),     # นักมวยสายลมปราณ (tools/build_tiger_poses.py chi)
    ('sprites/class/muay/kacha-poses.png', 64, 'wrap', 10),   # นักมวยสายคชสาร (tools/build_tiger_poses.py kacha)
    ('sprites/class/muay/kacha3-poses.png', 64, 'wrap', 10), ('sprites/class/muay_f/kacha3-poses.png', 64, 'glove', 12),   # มวยคชสาร V3 (tools/build_tiger_poses.py v3)
    ('sprites/class/muay/v2c-poses.png', 64, 'wrap', 10), ('sprites/class/muay_f/v2c-poses.png', 64, 'glove', 12),   # มวย V2 ชุด C (tools/build_tiger_poses.py v2c)
    ('sprites/class/muay_f/tiger-poses.png', 64, 'glove', 12), ('sprites/class/muay_f/chi-poses.png', 64, 'glove', 12), ('sprites/class/muay_f/kacha-poses.png', 64, 'glove', 12),   # นักมวยหญิง 3 สาย (ท่าใกล้เคียงจากแผ่นหญิง)
]


# แผ่นคอสตูม (ใส่แทนแผ่นอาชีพ · client/src/classSprites/costume.ts): สกินอาวุธจากร้านทองติดอาวุธในชุดด้วย
#   python tools/make_weapon_masks.py costumes  → ทำเฉพาะแผ่นคอสตูม
COSTUME_SHEETS = [
    ('sprites/class/bangrachan/sheet.png', 64, 'blade', 10),   # นายจันทร์หนวดเขี้ยว (ผู้ใช้สั่ง 2026-11-08: สกินอาวุธติดดาบคอสตูม)
    ('sprites/class/royal/sheet.png', 68, 'gun', 12),   # พระนเรศวร (ผู้ใช้สั่ง 2026-11-08)
    ('sprites/class/boran/sheet.png', 64, 'wrap', 9),   # นักมวยโบราณ (ผู้ใช้สั่ง 2026-11-08)
]


def mask_sheet(path, cell, kind, head):
    sh = np.array(Image.open(os.path.join(PUB, path)).convert('RGBA'))
    H, W = sh.shape[:2]
    out = np.zeros((H, W), bool)
    for r in range(H // cell):
        for c in range(W // cell):
            a = sh[r * cell:(r + 1) * cell, c * cell:(c + 1) * cell]
            if (a[..., 3] > 110).sum() < 20:
                continue
            out[r * cell:(r + 1) * cell, c * cell:(c + 1) * cell] = frame_mask(a, kind, head)
    img = np.zeros((H, W, 4), np.uint8)
    img[out] = (255, 255, 255, 255)
    dst = os.path.join(PUB, path[:-4] + '-wmask.png')
    Image.fromarray(img).save(dst, optimize=True)
    # ภาพตรวจ: แผ่นเดิมจาง + อาวุธสีฟ้า
    prev = sh.copy()
    prev[..., 3] = (prev[..., 3] * 0.55).astype(np.uint8)
    prev[out] = (0, 255, 255, 255)
    ref = os.path.join(ROOT, 'art', 'ref', 'wmask')
    os.makedirs(ref, exist_ok=True)
    Image.fromarray(prev).save(os.path.join(ref, path.replace('sprites/class/', '').replace('/', '_')))
    frames = sum(1 for r in range(H // cell) for c in range(W // cell) if out[r * cell:(r + 1) * cell, c * cell:(c + 1) * cell].any())
    print(f'{path}: มาสก์ {frames} เฟรม → {os.path.relpath(dst, ROOT)}')


def main():
    only = sys.argv[1:]
    if only == ['costumes']:
        for p, cell, kind, head in COSTUME_SHEETS:
            mask_sheet(p, cell, kind, head)
        return
    d = json.load(open(os.path.join(PUB, 'sprites', 'class', 'class_anims.json'), encoding='utf-8'))
    for k, c in d['classes'].items():
        if only and k not in only:
            continue
        mask_sheet(c['sheet'], c['cell'], KIND[k], c['head'])
    if not only:
        for p, cell, kind, head in POSES:
            if os.path.exists(os.path.join(PUB, p)):
                mask_sheet(p, cell, kind, head)
        for p, cell, kind, head in COSTUME_SHEETS:
            mask_sheet(p, cell, kind, head)


if __name__ == '__main__':
    main()
