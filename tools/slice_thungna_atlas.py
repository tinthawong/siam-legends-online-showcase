"""ตัว atlas ของตั้งแมพ thung-na (Phaser JSON hash จากเครื่องมือสร้างแมพ) เป็นภาพแยกชิ้น + props.json ชุดใหม่ "thungna"

    python tools/slice_thungna_atlas.py

อ่าน art/_incoming/map/thungna2/thungna_props_atlas.png + .json
เขียน client/public/sprites/props/thungna/tn-<ชื่อ>.png + props.json  (รูปแบบเดียวกับชุดอื่น: file, width, height, anchor, shadowWidth)
- ชื่อทุกชนิดขึ้นต้น "tn-" กันชนกับชื่อเดิมของชุดอื่น (26 จาก 36 ชื่อซ้ำ เช่น bamboo, banana, berry-bush) ซึ่ง PROP_SIZE ใน shared/map.ts ถ้าซ้ำชื่อจะทับขนาดฐานของแมพอื่น
- anchor = anchor_px (จุดกึ่งกลางฐาน พิกเซลภาพ) · shadowWidth = shadow_w (ความกว้างเงา 0 = ไม่มีเงา)
- ตรวจ: ไม่มีเฟรมที่ rotated/trimmed, ขนาดภาพ = sourceSize, anchor อยู่ในภาพ
"""
import json, sys
from pathlib import Path
from PIL import Image

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "art/_incoming/map/thungna2"
OUT = ROOT / "client/public/sprites/props/thungna"
atlas = json.loads((SRC / "thungna_props_atlas.json").read_text(encoding="utf-8"))
sheet = Image.open(SRC / "thungna_props_atlas.png").convert("RGBA")
assert [sheet.width, sheet.height] == [atlas["meta"]["size"]["w"], atlas["meta"]["size"]["h"]], "ขนาดแผ่นไม่ตรง meta"
OUT.mkdir(parents=True, exist_ok=True)
meta = {}
for name, f in sorted(atlas["frames"].items()):
    assert not f["rotated"] and not f["trimmed"], f"{name}: rotated/trimmed ไม่รองรับ"
    r = f["frame"]
    assert (f["sourceSize"]["w"], f["sourceSize"]["h"]) == (r["w"], r["h"]), f"{name}: sourceSize ≠ frame"
    ax, ay = f["anchor_px"]["x"], f["anchor_px"]["y"]
    assert 0 <= ax < r["w"] and 0 <= ay < r["h"], f"{name}: anchor นอกภาพ"
    kind = "tn-" + name
    sheet.crop((r["x"], r["y"], r["x"] + r["w"], r["y"] + r["h"])).save(OUT / f"{kind}.png", optimize=True)
    meta[kind] = {"file": f"{kind}.png", "width": r["w"], "height": r["h"], "anchor": {"x": ax, "y": ay}, "shadowWidth": int(f.get("shadow_w", 0))}
(OUT / "props.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
total = sum(m["width"] * m["height"] * 4 for m in meta.values())
print(f"ตัด {len(meta)} ชนิด → {OUT.relative_to(ROOT)} · หน่วยความจำภาพรวม ~ {total/1e6:.2f} MB (กว้าง×สูง×4)")
print("ไม่มีเงา (shadowWidth 0):", [k for k, m in meta.items() if m["shadowWidth"] == 0] or "ไม่มี")
