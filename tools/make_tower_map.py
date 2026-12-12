# เลิกใช้ (2026-10-25): ห้องหอคอยใช้ tools/assemble_tower_arena.py แทน — ห้ามรันไฟล์นี้ (จะทับ tower.json)
# สร้างผังห้องหอคอย 100 ชั้น (shared/data/maps/tower.json): ลานดินสี่เหลี่ยมล้อมด้วยป่า (ใช้ซ้ำทุกชั้น)
# ยังไม่มีภาพพื้นหิน/กำแพงหอคอย — ใช้ลายพื้นเดิมไปก่อน (รอภาพจากผู้ใช้)
import json
W, H, B = 36, 26, 3
rows = []
for y in range(H):
    rows.append("".join("F" if (x < B or y < B or x >= W - B or y >= H - B) else "D" for x in range(W)))
d = {
    "id": "tower", "name": "หอคอยร้อยชั้น", "width": W, "height": H, "tile": 32,
    "legend": {"G": "grass", "S": "sand", "W": "water", "D": "dirt", "P": "paddy", "F": "forest"},
    "terrain": rows, "props": [], "blocked": [], "bridge": [],
    "start": {"x": (W // 2) * 32 + 16, "y": (H - B - 3) * 32 + 16},
    "entries": [], "exits": [], "npcs": [], "spawns": [],
}
json.dump(d, open("shared/data/maps/tower.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("ok", W, H)
