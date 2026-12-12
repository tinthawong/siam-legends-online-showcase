"""รายชื่อภาพ prop ความละเอียดสูงที่มีจริง (client/public/sprites/props/hires/*.png) → shared/data/propHires.json
    python tools/gen_prop_hires_list.py   (รันใหม่เมื่อเพิ่มไฟล์ใน hires/)
เกมใช้รายชื่อนี้โหลดต้นฉบับมาสร้าง texture คมตามความละเอียดจอ (GameScene.hiPropTexture) · ไม่มีในรายชื่อ = ใช้ภาพขนาดในเกมเหมือนเดิม
"""
import json
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
names = sorted(p.stem for p in (ROOT / "client/public/sprites/props/hires").glob("*.png"))
(ROOT / "shared/data/propHires.json").write_text(json.dumps(names, ensure_ascii=False) + "\n", encoding="utf-8")
print(len(names), "ไฟล์")
