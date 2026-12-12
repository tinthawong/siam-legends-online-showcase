# การ์ดลอยกระทง 20 ใบ → ไฟล์เกม (ต่อจาก node tools/render_loy_cards.mjs ที่วาดชื่อ/ดาวทับภาพแล้ว)
#   python tools/import_loy_cards.py <โฟลเดอร์ PNG ที่วาดแล้ว> <โฟลเดอร์แพ็ก 05_loy_krathong_event>
# ออก (slug = g-loy-<id> ตาม shared/cardGachaConfig.ts LOY_GC_CARDS):
#   client/public/ui/loy/cards/<id>.webp            กว้าง 360 (หน้ากิจกรรม · loyCardArt)
#   client/public/sprites/cards/full/g-loy-<id>.webp กว้าง 600 (หน้าดูการ์ดในกาชาการ์ด)
#   client/public/sprites/cards/g-loy-<id>.webp      กว้าง 200 (ตาราง/ช่องการ์ด แบบการ์ดกาชา)
#   client/public/sprites/items/card-g-loy-<id>-64/32/16.png (ไอคอนกระเป๋า จาก assets/cards/icon64)
import glob, os, sys
from PIL import Image

src, pack = sys.argv[1], sys.argv[2]
UI = "client/public/ui/loy/cards"
CARDS = "client/public/sprites/cards"
ITEMS = "client/public/sprites/items"
os.makedirs(UI, exist_ok=True); os.makedirs(f"{CARDS}/full", exist_ok=True)

def shrink(im, w):
    return im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)

n = 0
for f in sorted(glob.glob(os.path.join(src, "c*.png"))):
    cid = os.path.basename(f)[:-4]
    im = Image.open(f).convert("RGBA")
    shrink(im, 360).save(f"{UI}/{cid}.webp", "WEBP", quality=85, method=6)
    shrink(im, 600).save(f"{CARDS}/full/g-loy-{cid}.webp", "WEBP", quality=85, method=6)
    shrink(im, 200).save(f"{CARDS}/g-loy-{cid}.webp", "WEBP", quality=88, method=6)
    ic = Image.open(os.path.join(pack, "assets/cards/icon64", f"{cid}-64.png")).convert("RGBA")
    if ic.size != (64, 64): ic = ic.resize((64, 64), Image.LANCZOS)
    ic.save(f"{ITEMS}/card-g-loy-{cid}-64.png", optimize=True)
    ic.resize((32, 32), Image.LANCZOS).save(f"{ITEMS}/card-g-loy-{cid}-32.png", optimize=True)
    ic.resize((16, 16), Image.LANCZOS).save(f"{ITEMS}/card-g-loy-{cid}-16.png", optimize=True)
    n += 1
    print("card", cid, im.size)
print("done", n)
