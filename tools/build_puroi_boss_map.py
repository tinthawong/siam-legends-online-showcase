"""ลานบอสตำหนักปู่ร้อยพระ (แมพ puroi-boss) จากแพ็ก art/dungeon/puroi/pack/map
    python tools/build_puroi_boss_map.py
อ่าน walkable_grid_48x32.txt ('.' เดินได้ '#' ชน) + ground.png (1536x1024 = 48x32 ช่อง 32 px)
เขียน shared/data/maps/puroi-boss.json + client/public/maps/puroi-boss/ground.webp
บอสเกิดกลางวงยันต์ (24,15) · ผู้เล่นเริ่มที่ลานล่าง (24,23) · ไม่มีทางออก (กลับเมืองจากหน้าสรุปผลเหมือนดันเสือ)
"""
import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "art/dungeon/puroi/pack/map"
MAP_ID, NAME = "puroi-boss", "ตำหนักปู่ร้อยพระ"
TILE, W, H = 32, 48, 32
BOSS, START = (24, 15), (24, 23)

rows = [r.rstrip("\n") for r in (SRC / "walkable_grid_48x32.txt").read_text(encoding="utf-8").splitlines() if r.strip()]
assert len(rows) == H and all(len(r) == W for r in rows), "ตารางเดินต้อง 48x32"
terrain = ["".join("G" if c == "." else "W" for c in r) for r in rows]
for name, (x, y) in (("บอส", BOSS), ("จุดเริ่ม", START)):
    assert terrain[y][x] == "G", f"{name} ({x},{y}) อยู่บนช่องที่เดินไม่ได้"

sx, sy = START[0] * TILE + TILE // 2, START[1] * TILE + TILE // 2
layout = {
    "id": MAP_ID, "name": NAME, "width": W, "height": H, "tile": TILE,
    "legend": {"G": "grass", "S": "sand", "W": "water", "D": "dirt", "P": "paddy", "F": "forest"},
    "terrain": terrain, "props": [], "blocked": [], "bridge": [],
    "start": {"x": sx, "y": sy}, "entries": [{"name": "start", "x": sx, "y": sy}], "exits": [], "npcs": [],
    "spawns": [{"monster": "puroi-boss", "count": 1, "x": BOSS[0] * TILE, "y": BOSS[1] * TILE, "w": TILE, "h": TILE}],
}
out = ROOT / f"shared/data/maps/{MAP_ID}.json"
out.write_text(json.dumps(layout, ensure_ascii=False, indent=1), encoding="utf-8")
img = Image.open(SRC / "ground.png").convert("RGB")
assert img.size == (W * TILE, H * TILE), img.size
gd = ROOT / f"client/public/maps/{MAP_ID}"; gd.mkdir(parents=True, exist_ok=True)
img.save(gd / "ground.webp", quality=88, method=6)
print("เขียน", out.relative_to(ROOT), "และ", (gd / "ground.webp").relative_to(ROOT))
