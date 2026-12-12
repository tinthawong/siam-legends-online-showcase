#!/usr/bin/env python3
"""ลบของที่ฝังในภาพกรอบ (ช่องเก่า ตัวเลื่อนเก่า ไอคอนบนแผ่นเงิน) ด้วยการสร้างพื้นกระดาษใหม่จากสีขอบ + ลายเม็ด
ใช้กับภาพกรอบกระเป๋า/ค่าพลังของเกม (ต้องการ: pip install pillow numpy)

ตัวอย่าง (พิกัดเป็นพิกเซลของภาพต้นฉบับ):
  python3 clean_panel.py in.webp out.webp \
     --fill 156,290,779,1150:158,159,160,777,778 \
     --clone 352,666,394,712:338
ความหมาย:
  --fill x0,y0,x1,y1:c1,c2,...   เติมกล่องสี่เหลี่ยมด้วยสีกระดาษที่เฉลี่ยจากคอลัมน์ตัวอย่าง c1,c2,... (คอลัมน์ x ที่ไม่มีของฝัง เช่นขอบในของพื้นครีม)
                                  สีไล่ตามแนวตั้งตามคอลัมน์ตัวอย่าง + ใส่ลายเม็ดเบาๆ ให้ไม่แบน
  --clone x0,y0,x1,y1:sx         ลบของที่ฝังบนแผ่น/แถบที่ซ้ำตามแนวนอน (เช่นไอคอนบนแผ่นเงิน) ด้วยการคัดลอกแถบกว้าง 8px ที่สะอาด (คอลัมน์เริ่ม sx) มาปะซ้ำ
ตรวจผลด้วยตาทุกครั้ง (ขอบในของกรอบอาจมีเงา/ลายเล็กน้อย)
"""
import sys, argparse
import numpy as np
from PIL import Image, ImageFilter

def fill(a, box, strips, rng, noise=5.5):
    x0, y0, x1, y1 = box
    H, W = y1 - y0, x1 - x0
    col = np.zeros((H, 3))
    for y in range(H):
        col[y] = np.mean([a[y0 + y, sx] for sx in strips], axis=0)
    for c in range(3):
        col[:, c] = np.convolve(np.pad(col[:, c], 6, mode='edge'), np.ones(13) / 13, mode='valid')
    base = np.repeat(col[:, None, :], W, axis=1)
    n = rng.normal(0, noise, (H, W))
    n = np.array(Image.fromarray((n + 40).clip(0, 255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.1))).astype(float) - 40
    a[y0:y1, x0:x1] = (base + n[..., None] * np.array([1, 1, 1.05])).clip(0, 255)

def clone(img, box, sx):
    x0, y0, x1, y1 = box
    src = img.crop((sx, y0, sx + 8, y1))
    x = x0
    while x < x1:
        w = min(8, x1 - x)
        img.paste(src.crop((0, 0, w, y1 - y0)), (x, y0))
        x += 8

def parse(s):
    box, rest = s.split(':')
    return tuple(int(v) for v in box.split(',')), [int(v) for v in rest.split(',')]

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('src'); ap.add_argument('dst')
    ap.add_argument('--fill', action='append', default=[])
    ap.add_argument('--clone', action='append', default=[])
    ap.add_argument('--seed', type=int, default=7)
    o = ap.parse_args()
    img = Image.open(o.src).convert('RGB')
    a = np.array(img).astype(float)
    rng = np.random.default_rng(o.seed)
    for f in o.fill:
        box, strips = parse(f); fill(a, box, strips, rng)
    img = Image.fromarray(a.clip(0, 255).astype('uint8'))
    for c in o.clone:
        box, s = parse(c); clone(img, box, s[0])
    img.save(o.dst, quality=95) if o.dst.lower().endswith(('.webp', '.jpg', '.jpeg')) else img.save(o.dst)
    print('saved', o.dst)
