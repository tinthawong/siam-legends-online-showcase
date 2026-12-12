# ไอคอนสกินอาวุธ (ร้านทอง) วาดด้วยโค้ด — รูปชั่วคราว: ดาบเรืองแสงแนวทแยง + ประกายตามธีม
#   python tools/make_wskin_icons.py [ธีม ...]  → art/items/wskin-<ธีม>-32.png + client/public/sprites/items/wskin-<ธีม>-{16,32,64}.png
# ได้รูปจริงแล้ว: วางทับ art/items/wskin-<ธีม>-32.png แล้วรันส่วนคัดลอกใหม่ (หรือคัดลอกเอง)
import os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
THEMES = {
    'light': {'glow': (255, 214, 96), 'blade': [(255, 255, 240), (255, 238, 170), (236, 170, 50)], 'out': (120, 70, 20), 'spark': (255, 255, 255), 'hilt': (200, 40, 40)},
    'dark': {'glow': (170, 90, 230), 'blade': [(235, 210, 255), (170, 110, 235), (100, 45, 170)], 'out': (35, 12, 60), 'spark': (225, 180, 255), 'hilt': (60, 30, 90)},
    # รุ้งอ้วนสดใส: ใบดาบไล่ 7 สีตามความยาว (blade ใช้แค่เป็นค่าตั้งต้น)
    'rainbow': {'glow': (255, 150, 210), 'blade': [(255, 255, 255), (255, 215, 60), (220, 110, 90)], 'out': (95, 45, 45), 'spark': (255, 255, 255), 'hilt': (150, 120, 255)},
}
# โฮโลแกรมรุ้ง: ใบดาบสีรุ้งพาสเทลไหลต่อเนื่อง ขอบน้ำเงินเข้ม
THEMES['holo'] = {'glow': (200, 240, 255), 'blade': [(255, 255, 255), (200, 240, 255), (140, 110, 255)], 'out': (30, 40, 100), 'spark': (200, 240, 255), 'hilt': (140, 110, 255)}
# เลือดหยด: ใบดาบแดงเลือด ขอบแดงเข้ม หยดเลือดย้อยจากใบดาบ
THEMES['blood'] = {'glow': (236, 40, 52), 'blade': [(255, 170, 150), (222, 34, 46), (150, 12, 30)], 'out': (58, 4, 14), 'spark': (255, 96, 88), 'hilt': (72, 6, 18)}
# ขนมหวาน: ใบดาบขาว→ชมพูลูกอม ขอบชมพูเข้ม คอนเฟตติพาสเทลรอบดาบ
THEMES['candy'] = {'glow': (255, 212, 232), 'blade': [(255, 255, 255), (255, 202, 222), (255, 150, 190)], 'out': (200, 100, 150), 'spark': (255, 255, 255), 'hilt': (192, 237, 212)}
RB7 = [(255, 70, 70), (255, 150, 50), (255, 225, 70), (90, 220, 110), (70, 170, 255), (110, 100, 255), (200, 100, 240)]


def draw(t):
    S = 32
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    px = im.load()
    T = THEMES[t]

    def put(x, y, c, a=255):
        if 0 <= x < S and 0 <= y < S:
            r, g, b, a0 = px[x, y]
            if a0 == 0 or a >= a0:
                px[x, y] = (*c, a)

    # แนวดาบ: จาก (6,25) ถึง (25,6)
    blade = [(6 + i, 25 - i) for i in range(17, 20)] if False else [(9 + i, 22 - i) for i in range(0, 15)]
    # ออร่า
    for (x, y) in blade:
        for dx in range(-3, 4):
            for dy in range(-3, 4):
                d = abs(dx) + abs(dy)
                if d <= 3:
                    put(x + dx, y + dy, T['glow'], 70 if d == 3 else 120)
    # ขอบ + ใบดาบ 3 แถบ
    for (x, y) in blade:
        for dx, dy in ((-1, -1), (1, 1), (-1, 0), (0, -1), (1, 0), (0, 1)):
            put(x + dx, y + dy, T['out'])
    for i, (x, y) in enumerate(blade):
        if t == 'holo':   # เฉดสีไล่ตามความยาว (เหมือนลายโฮโลในเกม: hsv ความอิ่ม 0.7)
            import colorsys
            c = tuple(round(v * 255) for v in colorsys.hsv_to_rgb((i / len(blade) * 300 % 360) / 360, 0.7, 1))
            hi = tuple(min(255, v + (255 - v) * 55 // 100) for v in c)
            lo = tuple(v * 72 // 100 for v in c)
            put(x, y, c); put(x - 1, y, hi); put(x, y + 1, lo)
        elif t == 'rainbow':   # สีหลัก = รุ้งตามความยาว · ขอบบนสว่าง · ขอบล่างเข้ม
            c = RB7[i * 7 // len(blade)]
            hi = tuple(min(255, v + (255 - v) * 45 // 100) for v in c)
            lo = tuple(v * 75 // 100 for v in c)
            put(x, y, c); put(x - 1, y, hi); put(x, y + 1, lo)
        else:
            put(x, y, T['blade'][1]); put(x - 1, y, T['blade'][0]); put(x, y + 1, T['blade'][2])
    put(24, 7, T['blade'][0]); put(25, 6, T['out'])
    # ด้ามจับ + กระบัง
    for i in range(4):
        put(5 + i, 26 - i, T['hilt']); put(4 + i, 26 - i, T['out']); put(5 + i, 27 - i, T['out'])
    for i in range(-3, 4):
        put(9 + i, 22 + i, (240, 200, 90)); put(10 + i, 22 + i, T['out'])
    put(3, 28, (240, 200, 90)); put(2, 29, T['out'])
    # ประกาย
    if t in ('light', 'rainbow', 'holo'):
        for (cx, cy, r) in ((24, 16, 2), (14, 6, 1), (27, 25, 1)):
            put(cx, cy, T['spark'])
            for k in range(1, r + 1):
                for dx, dy in ((k, 0), (-k, 0), (0, k), (0, -k)):
                    put(cx + dx, cy + dy, T['glow'] if k == r else T['spark'])
    elif t == 'candy':   # คอนเฟตติพาสเทล 2×1 / 1×2
        PS = [(255, 182, 200), (190, 235, 210), (255, 236, 170), (210, 195, 250), (170, 220, 250)]
        for i, (x, y, hz) in enumerate(((24, 15, 1), (13, 5, 0), (27, 24, 1), (5, 14, 0), (20, 26, 1), (26, 9, 0))):
            c = PS[i % 5]
            put(x, y, c); put(x + hz, y + (1 - hz), c)
    elif t == 'blood':   # หยดเลือดย้อยใต้ใบดาบ + หยดที่ร่วงลงไป
        for (x, y, n) in ((13, 19, 3), (18, 14, 2), (21, 11, 4)):
            for k in range(n):
                put(x, y + k, (150, 12, 30) if k < n - 1 else (222, 34, 46))
            put(x - 1, y + n - 1, (150, 12, 30), 200); put(x + 1, y + n - 1, (150, 12, 30), 200); put(x, y + n, (58, 4, 14))
        for (x, y) in ((16, 26), (24, 20)):
            put(x, y, (222, 34, 46)); put(x, y + 1, (150, 12, 30)); put(x, y - 1, (255, 170, 150), 180)
    else:
        for (x, y) in ((24, 13), (23, 14), (23, 15), (23, 16), (24, 17)):   # จันทร์เสี้ยว
            put(x, y, T['spark'])
        for (x, y, a) in ((13, 5, 180), (15, 4, 140), (27, 24, 160), (28, 26, 120), (5, 15, 140)):
            put(x, y, T['blade'][1], a); put(x + 1, y, T['blade'][2], a)
    return im


def main():
    import sys
    out = os.path.join(ROOT, 'client', 'public', 'sprites', 'items')
    for t in (sys.argv[1:] or THEMES):   # ระบุธีมได้ เช่น python tools/make_wskin_icons.py rainbow
        im = draw(t)
        im.save(os.path.join(ROOT, 'art', 'items', f'wskin-{t}-32.png'))
        im.save(os.path.join(out, f'wskin-{t}-32.png'))
        im.resize((64, 64), Image.NEAREST).save(os.path.join(out, f'wskin-{t}-64.png'))
        im.resize((16, 16), Image.NEAREST).save(os.path.join(out, f'wskin-{t}-16.png'))
        print('wskin', t)


if __name__ == '__main__':
    main()
