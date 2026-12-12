# แผ่นท่าสกิลนักมวยสาย (พยัคฆ์ muay_tiger → muayTigerVfx.js · ลมปราณ muay_chi → muayChiVfx.js · คชสาร muay_kacha → muayKachaVfx.js)
#   ต้นฉบับ art-src/class_sprites/muay_tiger/sheet.png = แผ่นนักมวยชาย 60 แถว (ชุดที่มากับเดโม muay_tiger_vfx_pack · ช่อง 64 · 11 คอลัมน์ · เท้าแถว 53 เท่าแผ่นในเกม)
#   หยิบเฉพาะแถวที่เอฟเฟกต์ใช้ เรียงใหม่ตาม ROWS → client/public/sprites/class/muay/tiger-poses.png (แถว i ของผลลัพธ์ = ROWS[i])
#   + ภาพเสือ (tiger_leap/head/prowl) → client/public/sprites/class/muay/
#   ลมปราณ: แผ่นต้นฉบับเดียวกัน (muay_chi_vfx_pack/assets/muay_m_sheet.png ไฟล์เดียวกับ muay_tiger/sheet.png) → chi-poses.png + ภาพฝ่ามือ chi_palm*.png (art-src/class_sprites/muay_chi/)
#   คชสาร: แผ่นต้นฉบับเดียวกัน (muay_kacha_vfx_pack) → kacha-poses.png + ภาพช้างวิญญาณ ele_spirit.png (art-src/class_sprites/muay_kacha/)
#   ตัวหญิง: แพ็กมีแต่แผ่นชาย → ใช้ท่าหญิงที่ใกล้เคียงจากแผ่นนักมวยหญิงในเกม (sprites/class/muay_f/sheet.png · เซลล์ 68 ตัดกลางเป็น 64 เท้าแถว 53)
#     ยืด/หดเฟรมให้เฟรมกระแทกของท่าหญิงตรงเฟรมกระแทกของโมดูล (ROW ในโมดูล) → client/public/sprites/class/muay_f/<สาย>-poses.png (ผู้ใช้เลือก 2026-10-17)
#   python tools/build_tiger_poses.py [tiger|chi|kacha|v2c|v3]   (ไม่ระบุ = tiger · ตรวจอย่างเดียว: --check)
import os, shutil, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'client', 'public', 'sprites', 'class', 'muay')
CELL, COLS, FOOT = 64, 11, 53
# (แถวในแผ่นต้นฉบับ, จำนวนเฟรม, ใช้กับ) — ลำดับต้องตรงกับ ROW ในโมดูล
PATHS = {
    'tiger': dict(src='muay_tiger', out='tiger-poses.png', images=['tiger_leap.png', 'tiger_head.png', 'tiger_prowl.png'],
                  rows=[(38, 9, 'a1 กรงเล็บพยัคฆ์'), (10, 9, 'a2 กระโจนข้ามฟ้า'), (1, 9, 'a3 พายุเข่าพยัคฆ์'), (40, 7, 'u1 พยัคฆ์หมื่นกรงเล็บ'),
                        (5, 9, 't1 ตะปบฉีกเดี่ยว'), (16, 7, 't2 คำรามพยัคฆ์'), (13, 9, 'b1 ร่างพยัคฆ์คลั่ง'), (22, 7, 'ยืน (หลังท่าจบ)')],
                  imp=[3, 4, 4, 3, 4, 4, 4, None], frows=[(26, 4), (8, 4), (6, 4), (33, 4), (32, 4), (34, 4), (34, 4), (29, None)]),
    'chi': dict(src='muay_chi', out='chi-poses.png', images=['chi_palm.png', 'chi_palm_mark.png', 'chi_palm_big.png'],
                rows=[(3, 7, 'a1 ฝ่ามือสะท้านปราณ'), (16, 7, 'a2 คลื่นปราณกระแทกกลับ'), (59, 7, 'a3 ตรึงปราณชีพจร'), (47, 9, 'u1 ฝ่ามือมหาปราณ'),
                      (40, 7, 't1 ปราณฟื้นกาย'), (58, 7, 't2 สะกดปราณศัตรู'), (13, 9, 'b1 สมาธิปราณสมบูรณ์'), (22, 7, 'ยืน (หลังท่าจบ)')],
                imp=[3, 3, 4, 5, 3, 4, 4, None], frows=[(32, 4), (34, 4), (11, 6), (33, 4), (26, 4), (6, 4), (34, 4), (29, None)]),
    'kacha': dict(src='muay_kacha', out='kacha-poses.png', images=['ele_spirit.png'],
                  rows=[(42, 9, 'a1 งวงกระแทกภูผา'), (37, 7, 'a2 งาช้างทะลวงเกราะ'), (16, 7, 'a3 ช้างเหยียบพื้นสะเทือน'), (47, 9, 'u1 คชสารทลายโลก'),
                        (1, 9, 't1 เหวี่ยงงวงกวาด'), (59, 7, 't2 ศิลาถล่มคชสาร'), (13, 9, 'b1 ร่างคชสารพิโรธ'), (22, 7, 'ยืน (หลังท่าจบ)')],
                  imp=[7, 4, 4, 6, 5, 3, 4, None], frows=[(33, 4), (26, 4), (34, 4), (33, 4), (6, 4), (11, 6), (34, 4), (29, None)]),
    # มวย V2 ชุด C (muayV2CVfx.js · ผู้ใช้ส่ง 2026-10-20): แถวเรียงตาม V2C_ROWS ใน client/src/classSprites/vfx/muayV2C.ts · ท่าหญิงกำหนดทีละเฟรม (fmap) ให้เฟรมที่โมดูลใช้ตรงท่า
    'v2c': dict(src='muay_tiger', out='v2c-poses.png', images=[],
                rows=[(22, 7, 'ยืน'), (14, 7, 'ย่อ (เข่า/ศอก)'), (16, 7, 'เหินฟ้า'), (52, 11, 'เข่า'), (56, 7, 'การ์ด'), (42, 9, 'ต่อยใหญ่'), (59, 7, 'รวมพลัง'), (13, 9, 'บัฟ')],
                imp=[None] * 8, frows=[(29, None)] * 8,
                fmap=[[(29, k) for k in range(7)],
                      [(29, 0), (8, 1), (8, 2), (8, 3), (8, 3), (8, 4), (8, 4)],       # 3 = ย่อก่อนเหิน · 4–6 = ย่อตัวทุบศอก
                      [(8, 0), (8, 1), (8, 2), (8, 3), (8, 7), (8, 8), (8, 8)],        # 4–5 = ลอยพุ่ง
                      [(6, 0), (6, 1), (6, 2), (6, 3), (6, 3), (6, 3), (6, 4), (6, 5), (6, 6), (6, 7), (6, 8)],   # 6 = เข่ากระแทก · 7 ค้าง
                      [(29, 0), (26, 0), (26, 1), (26, 1), (26, 2), (26, 2), (26, 3)],  # 5 = การ์ด
                      [(33, k) for k in range(7)] + [(33, 7), (33, 7)],                 # 7–8 = หมัดเหยียดสุด
                      [(29, 0), (33, 1), (33, 2), (33, 3), (33, 4), (33, 5), (33, 6)],  # 3–6 = ย่อรวมพลังก่อนต่อย
                      [(34, k) for k in range(9)]]),
    # มวยคชสาร V3 (muayV3KachaVfx.js · ผู้ใช้ส่ง 2026-10-20 แทนสายคชสาร): แถวเรียงตาม V3_ROWS ใน client/src/classSprites/vfx/muayV2C.ts · หญิงกำหนดทีละเฟรม (fmap)
    'v3': dict(src='muay_tiger', out='kacha3-poses.png', images=[],
               rows=[(22, 7, 'ยืน'), (47, 9, 'พุ่ง'), (59, 7, 'รวมพลัง'), (42, 9, 'ต่อยใหญ่'), (14, 7, 'ย่อ'), (16, 7, 'เหินฟ้า'), (13, 9, 'บัฟ'),
                     (46, 7, 'หมัดตรง'), (38, 9, 'หมัดรัว'), (37, 7, 'พุ่งต่อย'), (40, 7, 'พุ่งต่อย 2'), (44, 7, 'การ์ด'),
                     (1, 9, 'เตะหวด'), (2, 9, 'เตะข้าง'), (10, 9, 'เตะบิน'), (52, 11, 'เข่า'), (58, 7, 'เข่าบิน')],
               imp=[None] * 17, frows=[(29, None)] * 17,
               fmap=[[(29, k) for k in range(7)],
                     [(29, 0), (8, 1), (8, 2), (8, 3), (8, 3), (8, 4), (8, 4), (8, 7), (8, 8)],      # 4–6 = พุ่งเข้าหา
                     [(29, 0), (33, 1), (33, 2), (33, 3), (33, 4), (33, 4), (33, 5)],                # 5–6 = รวมพลัง
                     [(33, k) for k in range(7)] + [(33, 7), (33, 7)],
                     [(29, 0), (8, 1), (8, 2), (8, 3), (8, 3), (8, 4), (8, 4)],
                     [(8, 0), (8, 1), (8, 2), (8, 3), (8, 7), (8, 8), (8, 8)],
                     [(34, k) for k in range(9)],
                     [(11, k) for k in range(7)],                                                     # 6 = หมัดตรงเหยียดสุด
                     [(32, 0), (32, 1), (32, 2), (32, 2), (32, 3), (32, 3), (32, 3), (32, 4), (32, 4)],   # 8 = หมัดเหยียด
                     [(33, 0), (33, 1), (33, 2), (33, 3), (33, 5), (33, 6), (33, 7)],                # 6 = พุ่งต่อย
                     [(26, 0), (26, 1), (26, 1), (26, 2), (26, 3), (26, 3), (26, 3)],                # 6 = ต่อย
                     [(29, 0), (26, 0), (26, 1), (26, 1), (26, 2), (26, 2), (26, 2)],                # 5 = การ์ด
                     [(6, 0), (6, 1), (6, 2), (6, 3), (6, 4), (6, 5), (6, 5), (6, 6), (6, 7)],       # 6 = เตะหวดสูง
                     [(6, 0), (6, 1), (6, 2), (6, 3), (6, 3), (6, 4), (6, 4), (6, 4), (6, 6)],       # 7 = เตะข้าง
                     [(6, 0), (6, 1), (6, 2), (6, 3), (6, 4), (6, 5), (6, 5), (6, 6), (6, 7)],       # 5 = เตะบิน
                     [(6, 0), (6, 1), (6, 2), (6, 3), (6, 3), (6, 3), (6, 4), (6, 4), (6, 6), (6, 7), (6, 8)],   # 7 = เข่า
                     [(6, 0), (6, 1), (6, 2), (6, 3), (6, 4), (6, 4), (6, 5)]]),                     # 4 = เข่าบิน
}
# แผ่นนักมวยหญิงในเกม: เซลล์ 68 · 11 คอลัมน์ · เท้าแถว 55 → ตัดกลาง 64 (เลื่อน 2) เท้าแถว 53 เท่าตัวชาย
F_SHEET = os.path.join(ROOT, 'client', 'public', 'sprites', 'class', 'muay_f', 'sheet.png')
F_OUT = os.path.join(ROOT, 'client', 'public', 'sprites', 'class', 'muay_f')
F_CELL, F_FRAMES = 68, {6: 9, 8: 9, 11: 11, 26: 9, 29: 11, 32: 9, 33: 9, 34: 9}


def retime(n, imp, fn, fi):
    """เฟรมที่ k (0..n-1) ของท่าโมดูล → เฟรมของท่าหญิง (fn เฟรม) ให้เฟรมกระแทก imp ตรงกับ fi · ไม่มีจังหวะกระแทก = ยืดเท่า ๆ กัน"""
    if imp is None or fi is None:
        return [round(k * (fn - 1) / max(1, n - 1)) for k in range(n)]
    return [round(k * fi / imp) if k <= imp else fi + round((k - imp) * (fn - 1 - fi) / max(1, n - 1 - imp)) for k in range(n)]


def build_female(cfg, check):
    src = Image.open(F_SHEET).convert('RGBA')
    o = (F_CELL - CELL) // 2
    out = Image.new('RGBA', (CELL * COLS, CELL * len(cfg['rows'])), (0, 0, 0, 0))
    for i, ((_, n, name), imp, (fr, fi)) in enumerate(zip(cfg['rows'], cfg['imp'], cfg['frows'])):
        cells = cfg['fmap'][i] if 'fmap' in cfg else [(fr, fc) for fc in retime(n, imp, F_FRAMES[fr], fi)]
        for k, (fr, fc) in enumerate(cells):
            cell = src.crop((fc * F_CELL + o, fr * F_CELL + o, fc * F_CELL + o + CELL, fr * F_CELL + o + CELL))
            if not cell.getbbox():
                sys.exit(f'หญิง {name}: เฟรม {fc} ของแถว {fr} ว่าง')
            out.alpha_composite(cell, (k * CELL, i * CELL))
    if check:
        print('ตรวจผ่าน (หญิง)', len(cfg['rows']), 'แถว')
        return
    out.save(os.path.join(F_OUT, cfg['out']), optimize=True)
    print('เขียน muay_f/' + cfg['out'], out.size)


def main():
    check = '--check' in sys.argv
    name = next((a for a in sys.argv[1:] if not a.startswith('-')), 'tiger')
    cfg = PATHS[name]
    SRC = os.path.join(ROOT, 'art-src', 'class_sprites', cfg['src'])
    ROWS, IMAGES = cfg['rows'], cfg['images']
    sheet = os.path.join(SRC, 'sheet.png')
    if not os.path.exists(sheet):
        sheet = os.path.join(ROOT, 'art-src', 'class_sprites', 'muay_tiger', 'sheet.png')   # ใช้แผ่นนักมวยชายชุดเดียวกัน
    src = Image.open(sheet).convert('RGBA')
    if src.width != CELL * COLS or src.height % CELL:
        sys.exit(f'แผ่นต้นฉบับขนาด {src.size} ไม่ใช่ตาราง {CELL}x{COLS} คอลัมน์')
    out = Image.new('RGBA', (CELL * COLS, CELL * len(ROWS)), (0, 0, 0, 0))
    bad = []
    for i, (r, n, name) in enumerate(ROWS):
        for c in range(COLS):
            cell = src.crop((c * CELL, r * CELL, (c + 1) * CELL, (r + 1) * CELL))
            box = cell.getbbox()
            if c < n and not box:
                bad.append(f'{name}: เฟรม {c} ว่าง')
            if c >= n:
                continue   # เฟรมเกินจำนวนของท่า = ว่างไว้
            if box and box[3] > FOOT + 1:
                bad.append(f'{name}: เฟรม {c} เท้าต่ำกว่าแถว {FOOT} ({box[3] - 1})')
            out.alpha_composite(cell, (c * CELL, i * CELL))
    for b in bad:
        print('  ✗', b)
    if bad:
        sys.exit(1)
    if check:
        print('ตรวจผ่าน', len(ROWS), 'แถว')
        build_female(cfg, check)
        return
    os.makedirs(OUT, exist_ok=True)
    out.save(os.path.join(OUT, cfg['out']), optimize=True)
    for f in IMAGES:
        shutil.copyfile(os.path.join(SRC, f), os.path.join(OUT, f))
    print('เขียน', cfg['out'], out.size, '+', ', '.join(IMAGES))
    build_female(cfg, check)


if __name__ == '__main__':
    main()
