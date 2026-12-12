# นำเข้าภาพแพ็กกาชาการ์ด (art/card_gacha/ ← card_gacha_pack 2026-11-12) → ไฟล์เกม
#   python tools/import_card_gacha.py
# การ์ด 20 ใบ: client/public/sprites/cards/full/g-<id>.webp (ขนาดเต็ม · หน้าดูการ์ด/ผลสุ่ม/คัทซีน)
#              client/public/sprites/cards/g-<id>.webp (กว้าง 200 แบบการ์ดมอน · ตาราง/สมุด)
#              client/public/sprites/items/card-g-<id>-64/32/16.png (ไอคอนกระเป๋า: พอดี 60 ในกรอบ 64 แล้วย่อลงตัว)
# ภาพ UI/ฉาก/เอฟเฟกต์/คัทซีน: client/public/ui/cardgacha/<โฟลเดอร์>/<ชื่อ>.webp ขนาดเต็ม (แพ็กสั่ง "ห้ามย่อก่อนใช้")
import glob, os
from PIL import Image

SRC = "art/card_gacha"
CARDS = "client/public/sprites/cards"
ITEMS = "client/public/sprites/items"
UI = "client/public/ui/cardgacha"

def webp(im, out, q=90):
    os.makedirs(os.path.dirname(out), exist_ok=True)
    im.save(out, "WEBP", quality=q, method=6)

for f in sorted(glob.glob(f"{SRC}/cards/card_*.png")):
    cid = os.path.basename(f)[5:-4]
    im = Image.open(f).convert("RGBA")
    webp(im, f"{CARDS}/full/g-{cid}.webp")
    w = 200; h = round(im.height * w / im.width)
    webp(im.resize((w, h), Image.LANCZOS), f"{CARDS}/g-{cid}.webp")
    bb = im.crop(im.getbbox())
    k = 60 / max(bb.size)
    ic = bb.resize((max(1, round(bb.width * k)), max(1, round(bb.height * k))), Image.LANCZOS)
    c64 = Image.new("RGBA", (64, 64), (0, 0, 0, 0)); c64.alpha_composite(ic, ((64 - ic.width) // 2, (64 - ic.height) // 2))
    c64.save(f"{ITEMS}/card-g-{cid}-64.png")
    c64.resize((32, 32), Image.LANCZOS).save(f"{ITEMS}/card-g-{cid}-32.png")
    c64.resize((16, 16), Image.LANCZOS).save(f"{ITEMS}/card-g-{cid}-16.png")
    print("card", cid, im.size)

for sub in ("bg", "ui", "fx", "cutscene"):
    for f in sorted(glob.glob(f"{SRC}/{sub}/*.png")):
        name = os.path.basename(f)[:-4]
        if name.endswith("_128"): continue
        im = Image.open(f)
        im = im.convert("RGBA") if im.mode in ("RGBA", "LA", "P") else im.convert("RGB")
        webp(im, f"{UI}/{sub}/{name}.webp", 88)
        print(sub, name, im.size)
