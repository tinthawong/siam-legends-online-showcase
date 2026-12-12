# นำเข้าภาพสมุดสวรรค์ (แพ็ก card_book_1203 ผู้ใช้ส่ง 2026-12-03) → ไฟล์เกม
#   python -I tools/import_heaven_cards.py <โฟลเดอร์แพ็ก card_book_1203>
# การ์ดมอนสวรรค์ 48 ใบ ใช้ภาพ baked/ (ดาวแถบบน + ชื่อป้ายแดงล่าง วาดลงภาพแล้ว · เกมไม่เขียนทับ):
#   client/public/sprites/cards/<slug>.webp       = baked/<id>.webp (128 กว้าง · ตาราง/สมุด/ช่อง) คัดลอกตรง
#   client/public/sprites/cards/full/<slug>.webp  = baked/<id>.png (420 กว้าง · หน้าดูการ์ดหมุน 360 องศา) แปลงเป็น webp คุณภาพ 92 ขนาดเท่าต้นฉบับ (ไม่ย่อ)
#   client/public/sprites/items/card-<slug>-64/32/16.png (ไอคอนกระเป๋า: พอดี 60 ในกรอบ 64 แล้วย่อลงตัว แบบ tools/import_card_gacha.py)
# ที่คั่นสมุดสวรรค์ 10 อัน + ที่คั่น Pass: bookmarks/mk_*_fit.png (สัดส่วนเท่าที่คั่นเดิม) → client/public/ui/book/mk_heaven_<n>.png · mk_pass.png
# slug = ชื่อภาพมอน (MOBS[...].sheet) ของมอนชื่อเดียวกับการ์ด · การ์ดในเกมใช้รหัส card_<คีย์มอน> (shared/cardConfig.ts) ไม่ใช่รหัสในแพ็ก
import json, os, shutil, sys
from PIL import Image

SLUG = {
    "card_hv4_crab": "golden-lotus-crab", "card_hv4_egret": "jade-egret", "card_hv4_dragonfly": "glasswing-dragonfly", "card_hv4_buffalo": "lotus-water-buffalo",
    "card_hv4_waterspirit": "jade-dragon-water-spirit", "card_hv4_dragonguard": "dragon-scale-guard",
    "card_hv5_squirrel": "golden-fruit-squirrel", "card_hv5_bee": "golden-honey-bee", "card_hv5_peacock": "golden-peacock", "card_hv5_rootgolem": "golden-root-golem",
    "card_hv5_mushroom": "golden-mushroom-spirit", "card_hv5_goldgiant": "golden-giant-guardian",
    "card_hv6_soldier": "flame-soldier", "card_hv6_oarsman": "flame-oarsman", "card_hv6_archer": "flame-archer", "card_hv6_sorceress": "flame-sorceress",
    "card_hv6_brute": "flame-brute", "card_hv6_thotsakan": "thotsakan-flame-king",
    "card_hv7_spider": "six-arm-crawler", "card_hv7_centipede": "crystal-centipede", "card_hv7_spirit": "crystal-wisp", "card_hv7_bridge": "backbend-crawler",
    "card_hv7_golem": "crystal-golem", "card_hv7_rahu": "rahu-eclipse-lord",
    "card_hv8_kinnari": "storm-kinnari", "card_hv8_elephant": "thunder-elephant", "card_hv8_drummer": "sky-drummer", "card_hv8_cloud": "rain-cloud-spirit",
    "card_hv8_serpent": "thunder-serpent", "card_hv8_ramasun": "ramasun-storm-lord",
    "card_hv9_garuda": "wind-garuda", "card_hv9_conch": "conch-giant", "card_hv9_flag": "wind-flag-spirit", "card_hv9_wheel": "golden-wheel-asura",
    "card_hv9_gategolem": "wind-gate-golem", "card_hv9_phraphai": "phraphai-wind-god",
    "card_hv10_kilen": "frost-kilen", "card_hv10_swan": "snow-swan", "card_hv10_snowyaksha": "snow-yaksha", "card_hv10_candle": "ice-candle-spirit",
    "card_hv10_icebear": "himmapan-ice-bear", "card_hv10_frostqueen": "himavanta-frost-queen",
    "card_hv11_makara": "golden-makara", "card_hv11_goldyaksha": "gold-guardian-yaksha", "card_hv11_blacknaga": "black-gold-naga", "card_hv11_demonlion": "golden-demon-lion",
    "card_hv11_ambertitan": "amber-titan", "card_hv11_nagaking": "seven-head-naga-king",
}
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CARDS = os.path.join(ROOT, "client/public/sprites/cards")
ITEMS = os.path.join(ROOT, "client/public/sprites/items")
BOOK = os.path.join(ROOT, "client/public/ui/book")

def main(pack: str) -> None:
    cards = json.load(open(os.path.join(pack, "heaven_card_book/heaven_cards_new.json"), encoding="utf-8"))["cards"]
    assert len(cards) == 48 and set(c["id"] for c in cards) == set(SLUG), "รายชื่อการ์ดในแพ็กไม่ตรงตาราง SLUG"
    os.makedirs(os.path.join(CARDS, "full"), exist_ok=True)
    for c in cards:
        cid, slug = c["id"], SLUG[c["id"]]
        shutil.copyfile(os.path.join(pack, "baked", f"{cid}.webp"), os.path.join(CARDS, f"{slug}.webp"))
        im = Image.open(os.path.join(pack, "baked", f"{cid}.png")).convert("RGBA")
        assert im.width == 420, (cid, im.size)
        im.save(os.path.join(CARDS, "full", f"{slug}.webp"), "WEBP", quality=92, method=6)   # ขนาดเต็ม 420 (ไม่ย่อ) · lossy 92 แบบ import_card_gacha (lossless ใบละ ~480KB)
        bb = im.crop(im.getbbox())
        k = 60 / max(bb.size)
        ic = bb.resize((max(1, round(bb.width * k)), max(1, round(bb.height * k))), Image.LANCZOS)
        c64 = Image.new("RGBA", (64, 64), (0, 0, 0, 0)); c64.alpha_composite(ic, ((64 - ic.width) // 2, (64 - ic.height) // 2))
        c64.save(os.path.join(ITEMS, f"card-{slug}-64.png"))
        c64.resize((32, 32), Image.LANCZOS).save(os.path.join(ITEMS, f"card-{slug}-32.png"))
        c64.resize((16, 16), Image.LANCZOS).save(os.path.join(ITEMS, f"card-{slug}-16.png"))
    for n in range(1, 11):
        shutil.copyfile(os.path.join(pack, f"heaven_card_book/bookmarks/mk_heaven_{n}_fit.png"), os.path.join(BOOK, f"mk_heaven_{n}.png"))
    shutil.copyfile(os.path.join(pack, "heaven_card_book/bookmarks/mk_pass_fit.png"), os.path.join(BOOK, "mk_pass.png"))
    print("การ์ด", len(cards), "ใบ · ที่คั่น 11 อัน")

if __name__ == "__main__":
    main(sys.argv[1])
