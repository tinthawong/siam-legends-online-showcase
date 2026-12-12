"""นำเข้ากรอบชื่อชุดใหญ่ (ผู้ใช้ส่ง nameplates-pack.zip 2026-10-20) — 40 แบบ · 8 แบบแรกมีอยู่แล้ว (ชุด nameplates-thin) ไม่ทับ
    python tools/import_nameplate_pack.py <โฟลเดอร์ pk ที่แตกจาก zip>
ภาพ slice/<id>_L/_M/_R.png → client/public/ui/nameplate/np-<kind>_L/_M/_R.png · w120/<id>.png → np-<kind>-icon.png
พิมพ์รายการสำหรับ NAMEPLATES ใน shared/mallConfig.ts (kind · ชื่อ · ระดับ · ความสูง · ความกว้างหัว/ท้าย)
"""
import json, os, shutil, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'client', 'public', 'ui', 'nameplate')
ITEMS = os.path.join(ROOT, 'client', 'public', 'sprites', 'items')   # ไอคอนในกระเป๋า np-<kind>-16/32/64 (กว้าง 62 ในกรอบ 64 เหมือนชุดเดิม)
EXISTING = {'lotus', 'jasmine', 'wave', 'flame', 'silk', 'naga', 'royal', 'garuda'}
RENAME = {'hermit': 'นักบุญ', 'barge': 'เรือหงส์มงคล', 'flag': 'ธงชัยมงคล'}   # ชื่ออาชีพในเกม (ฤๅษี → นักบุญ) · ไม่อ้างอิงสถาบันจริง (ผู้ใช้เลือก 2026-10-20)


def main(pk):
    m = json.load(open(os.path.join(pk, 'manifest.json'), encoding='utf-8'))
    rows = []
    for x in m:
        kind = x['id'][3:]
        if kind in EXISTING:
            continue
        for s in 'LMR':
            shutil.copyfile(os.path.join(pk, 'slice', f"{x['id']}_{s}.png"), os.path.join(OUT, f'np-{kind}_{s}.png'))
        shutil.copyfile(os.path.join(pk, 'w120', f"{x['id']}.png"), os.path.join(OUT, f'np-{kind}-icon.png'))
        src = Image.open(os.path.join(pk, 'w150', f"{x['id']}.png")).convert('RGBA')
        src = src.crop(src.getbbox())
        sc = 62 / src.width
        im = src.resize((62, max(1, round(src.height * sc))), Image.LANCZOS)
        big = Image.new('RGBA', (64, 64), (0, 0, 0, 0)); big.paste(im, (1, (64 - im.height) // 2), im)
        big.save(os.path.join(ITEMS, f'np-{kind}-64.png'))
        big.resize((32, 32), Image.LANCZOS).save(os.path.join(ITEMS, f'np-{kind}-32.png'))
        big.resize((16, 16), Image.LANCZOS).save(os.path.join(ITEMS, f'np-{kind}-16.png'))
        tier = x['tier'].split(' ')[0]
        rows.append((kind, RENAME.get(kind, x['name']), tier, x['w150'][1], x['capL'], x['capR'], x['set']))
    for r in rows:
        print(f'  {{ kind: "{r[0]}", product: "np_{r[0]}", item: "np_{r[0]}_item", name: "กรอบชื่อ{r[1]}", rarity: "{r[2]}", h: {r[3]}, cl: {r[4]}, cr: {r[5]} }},   // {r[6]}')
    print(len(rows), 'แบบ', file=sys.stderr)


if __name__ == '__main__':
    main(sys.argv[1])
