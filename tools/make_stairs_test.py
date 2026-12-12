"""สร้าง prop ชั่วคราว stairs-test (กล่องสีเทา 64×96 px) ไว้ทดสอบกลไกบันได/ผนังหน้าผา แล้วลงทะเบียนใน props.json + categories.json ของ v2

    python tools/make_stairs_test.py
ชื่อ stairs-* ทำให้เกมถือเป็นของแบนไม่ขวางทาง (shared/map.ts STAIR_PROPS) · จุดยึด = กึ่งกลางฐาน · shadowWidth 0
ไม่ได้ใช้ในแมพจริง (มีภาพบันไดจริงแล้ว: stairs-stone-*, stairs-wood-1, ramp-dirt-2) ใช้ใน STAIRS ของ tools/assemble_ban_pak_ao.py เมื่ออยากทดสอบ
"""
import json, sys
from pathlib import Path
from PIL import Image, ImageDraw

sys.stdout.reconfigure(encoding="utf-8")
V2 = Path(__file__).resolve().parent.parent / "client/public/sprites/props/v2"
im = Image.new("RGBA", (64, 96), (0, 0, 0, 0))
d = ImageDraw.Draw(im)
d.rectangle([0, 0, 63, 95], fill=(128, 128, 128, 255), outline=(60, 60, 60, 255))
for y in range(8, 96, 12):
    d.line([(2, y), (61, y)], fill=(96, 96, 96, 255))
im.save(V2 / "stairs-test.png")
meta = json.loads((V2 / "props.json").read_text(encoding="utf-8"))
meta["stairs-test"] = {"file": "stairs-test.png", "width": 64, "height": 96, "anchor": {"x": 32, "y": 95}, "shadowWidth": 0}
(V2 / "props.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
cats = json.loads((V2 / "categories.json").read_text(encoding="utf-8"))
if "stairs-test" not in cats.setdefault("stairs", []):
    cats["stairs"].append("stairs-test")
(V2 / "categories.json").write_text(json.dumps(cats, ensure_ascii=False, indent=1), encoding="utf-8")
print("stairs-test 64×96 →", V2 / "stairs-test.png")
