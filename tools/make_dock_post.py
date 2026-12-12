"""ตัดเสาไม้เดี่ยวจากภาพ dock-stub-up (props v2) เป็น prop ใหม่ boardwalk-post แล้วลงทะเบียนใน client/public/sprites/props/v2/props.json (+ categories.json)

    python tools/make_dock_post.py

เสาที่ตัด = เสาล่างซ้ายของ dock-stub-up (x 0–13, y 106–137) ราวไม้ที่ติดมาด้านขวาตัดทิ้ง จุดยึด = กึ่งกลางฐานเสา
ใช้ซ้ำได้ (เขียนทับของเดิม) · หมายเหตุ: tools/import_asset_pack.py สร้าง props.json ใหม่ทั้งไฟล์ ถ้ารันซ้ำให้รันสคริปต์นี้ตามหลัง
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
V2 = ROOT / "client/public/sprites/props/v2"
src = Image.open(V2 / "dock-stub-up.png").convert("RGBA")
post = src.crop((0, 106, 14, 138))
a = np.asarray(post).copy()
# ตัดราวไม้ที่ติดมา (คอลัมน์ x ≥ 12 ที่ไม่ใช่ปลายหมวกเสา): เก็บเฉพาะ x ≤ 11 ส่วนหมวกเสาที่กว้างกว่าเก็บตามภาพ
rows_cap = slice(0, 20)
a[:, 13:, 3] = 0   # ตัดราวไม้ที่ติดมาด้านขวา
a[:6, 11:, 3] = 0
img = Image.fromarray(a)
box = img.getchannel("A").getbbox()
img = img.crop(box)
img.save(V2 / "boardwalk-post.png")
meta = json.loads((V2 / "props.json").read_text(encoding="utf-8"))
meta["boardwalk-post"] = {"file": "boardwalk-post.png", "width": img.width, "height": img.height,
                     "anchor": {"x": img.width // 2, "y": img.height - 1}, "shadowWidth": max(8, img.width)}
(V2 / "props.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
cats = json.loads((V2 / "categories.json").read_text(encoding="utf-8"))
if "boardwalk-post" not in cats.setdefault("boardwalk", []):
    cats["boardwalk"].append("boardwalk-post")
(V2 / "categories.json").write_text(json.dumps(cats, ensure_ascii=False, indent=1), encoding="utf-8")
print("boardwalk-post", img.size, "→", V2 / "boardwalk-post.png")
