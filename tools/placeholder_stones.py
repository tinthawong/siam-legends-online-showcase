"""ภาพชั่วคราวของหินหลอม 5 สี (ระบบหลอม/อัพสี · shared/forgeConfig.ts)
ได้ภาพจริงแล้ววางทับ client/public/sprites/items/stone-<สี>-{16,32,64}.png ได้เลย ไม่ต้องแก้โค้ด
ใช้: python tools/placeholder_stones.py
"""
import os

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "client", "public", "sprites", "items")
# สีหลัก / สีสว่าง / สีเข้ม (ขอบเข้มเป็นสีเดียวกับตัวหิน ไม่ใช้ดำล้วน ตามสไตล์ไอเท็มของเกม)
COLORS = {
    "green": ((76, 196, 106), (170, 240, 180), (28, 104, 52)),
    "blue": ((74, 168, 255), (180, 220, 255), (26, 82, 160)),
    "purple": ((180, 108, 255), (225, 190, 255), (96, 44, 160)),
    "orange": ((255, 179, 71), (255, 226, 170), (170, 92, 18)),
    "red": ((255, 74, 74), (255, 190, 180), (150, 22, 30)),
}


def gem(main, light, dark):
    im = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    outer = [(32, 4), (54, 18), (58, 40), (32, 60), (6, 40), (10, 18)]
    d.polygon(outer, fill=dark)
    inner = [(32, 8), (50, 20), (53, 39), (32, 55), (11, 39), (14, 20)]
    d.polygon(inner, fill=main)
    d.polygon([(32, 8), (50, 20), (32, 26), (14, 20)], fill=light)           # หน้าบนสว่าง
    d.polygon([(32, 26), (50, 20), (53, 39), (32, 34)], fill=main)
    d.polygon([(32, 34), (53, 39), (32, 55)], fill=tuple(int(c * 0.82) for c in main))   # หน้าล่างขวาเข้มขึ้น
    d.polygon([(11, 39), (32, 34), (32, 55)], fill=tuple(int(c * 0.9) for c in main))
    d.rectangle((20, 14, 24, 18), fill=(255, 255, 255, 230))                  # ประกาย
    d.rectangle((25, 12, 27, 14), fill=(255, 255, 255, 200))
    return im


def main():
    os.makedirs(OUT, exist_ok=True)
    for name, (m, l, dk) in COLORS.items():
        im = gem(m, l, dk)
        for px in (64, 32, 16):
            im.resize((px, px), Image.NEAREST).save(os.path.join(OUT, f"stone-{name}-{px}.png"))
    print("เขียนภาพหิน", len(COLORS), "สี →", OUT)


if __name__ == "__main__":
    main()
