"""ไอคอนชั่วคราวของวัสดุตีบวก A/B (mat_enh_a / mat_enh_b) — พิกเซลอาร์ต 16×16 ขยายแบบลงตัว (×2 = 32, ×4 = 64)
ตัวอักษร A/B กลางเม็ดคริสตัล + มุมซ้ายบนเป็นริบบิ้นแดง = ตัวบอกว่าเป็นรูปชั่วคราว (แยกง่าย)
ได้รูปจริงให้วางทับชื่อเดิม art/items/mat-enh-a-{16,32,64}.png / mat-enh-b-… แล้วคัดลอกไป client/public/sprites/items/ (ลบริบบิ้นออกเอง)

ใช้: python tools/placeholder_enh_mats.py   (เขียน art/items/ และ client/public/sprites/items/)
"""
import os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_ART = os.path.join(ROOT, "art", "items")
OUT_GAME = os.path.join(ROOT, "client", "public", "sprites", "items")

# ตัวอักษร 3×5
GLYPH = {
    "A": ["010", "101", "111", "101", "101"],
    "B": ["110", "101", "110", "101", "110"],
}
# สี: (ขอบ, เงามืด, เนื้อ, ไฮไลต์)
PALETTE = {
    "A": ((22, 70, 96), (40, 130, 160), (96, 200, 224), (200, 244, 255)),   # ฟ้าน้ำทะเล = กลุ่ม A (+0→+5)
    "B": ((96, 52, 12), (170, 96, 24), (240, 170, 60), (255, 230, 150)),     # อำพัน = กลุ่ม B (+5→+10)
}
INK = (30, 18, 12)
RIBBON = (214, 52, 52)
RIBBON_DARK = (130, 20, 30)


def draw(letter: str) -> Image.Image:
    edge, shade, body, hi = PALETTE[letter]
    im = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    px = im.load()
    # เม็ดคริสตัลทรงข้าวหลามตัด กึ่งกลาง (7.5, 8.5) รัศมี 7
    cx, cy, r = 7.5, 8.5, 7
    for y in range(16):
        for x in range(16):
            d = abs(x - cx) + abs(y - cy)
            if d <= r:
                px[x, y] = edge if d > r - 1 else body
    for y in range(16):                       # เงามืดครึ่งล่างขวา / ไฮไลต์ซ้ายบน
        for x in range(16):
            if px[x, y] == body:
                if x + y > 17: px[x, y] = shade
                if x + y < 11 and x < 8 and y < 8: px[x, y] = hi
    # ตัวอักษร A/B สีเข้ม กลางเม็ด
    for j, row in enumerate(GLYPH[letter]):
        for i, c in enumerate(row):
            if c == "1": px[6 + i, 6 + j] = INK
    # ริบบิ้นแดงมุมซ้ายบน (ชั่วคราว)
    for y in range(5):
        for x in range(5 - y):
            px[x, y] = RIBBON if (x + y) < 4 else RIBBON_DARK
    return im


def main():
    os.makedirs(OUT_ART, exist_ok=True)
    os.makedirs(OUT_GAME, exist_ok=True)
    for letter in ("A", "B"):
        base = draw(letter)
        for size in (16, 32, 64):
            img = base if size == 16 else base.resize((size, size), Image.NEAREST)
            name = f"mat-enh-{letter.lower()}-{size}.png"
            img.save(os.path.join(OUT_ART, name))
            img.save(os.path.join(OUT_GAME, name))
            print("เขียน", name)


if __name__ == "__main__":
    main()
