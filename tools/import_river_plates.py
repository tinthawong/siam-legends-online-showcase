# ฉายา "เจ้ามหานที" + กรอบชื่อสายน้ำ (Siam Pass ฤดู 2 · แพ็ก update_20261203/6_river_title_namebar)
# ต้นฉบับ art/spass_s2/river_title_namebar/plates/<id>-300.png และ -600.png (ภาพย่อที่แพ็กทำมาแล้ว ไม่ย่อซ้ำ)
# → client/public/ui/titles/lord_river-s.webp (-300 · ใต้ชื่อในแมพ ~140 px) และ -l.webp (-600 · โปรไฟล์/หน้าความสำเร็จ)
# → client/public/ui/nameplate/np-river-s.webp (-300 · ในแมพ ~146 px) และ -l.webp (-600 · หน้าลองใส่)
# รัน: python tools/import_river_plates.py
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "art/spass_s2/river_title_namebar/plates"
JOBS = [
    ("title_lord_river", ROOT / "client/public/ui/titles", "lord_river"),
    ("namebar_river", ROOT / "client/public/ui/nameplate", "np-river"),
]
for src, out, name in JOBS:
    out.mkdir(parents=True, exist_ok=True)
    for size, tag in (("300", "s"), ("600", "l")):
        im = Image.open(SRC / f"{src}-{size}.png").convert("RGBA")
        dst = out / f"{name}-{tag}.webp"
        im.save(dst, quality=92, method=6)
        print(dst.relative_to(ROOT), im.size, dst.stat().st_size, "bytes")
