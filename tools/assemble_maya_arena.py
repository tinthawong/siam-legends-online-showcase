"""ห้องบอสดันเจี้ยนถ้ำกระจกมายา แบบใหม่ (ลานถ้ำคริสตัล 48×32 ช่อง · ผู้ใช้สั่งแทนแมพเดิม 2026-10-21)

    python tools/assemble_maya_arena.py --src lion-arena --import-sources --builder <map-builder-lion-boss.html> [--collision <lion_collision.json>] --boss 24,15
        นำเข้าต้นฉบับครั้งเดียว → art/_incoming/map/<src>/ (ภาพพื้น + ช่องเดินได้ + จุดเริ่ม + จุดบอส)
    python tools/assemble_maya_arena.py [--src lion-arena]
    ดันเจี้ยนเสือ: python tools/assemble_maya_arena.py --src tiger-arena --map-id tiger-dungeon --name เจ้าพยัคฆ์ยันต์ทอง --spawn tiger-boss [--import-sources --builder <map-builder-tiger-boss.html> --collision <tiger_collision.json> --boss 24,15 --start 24,23]
        ประกอบ (ห้ามแก้ผลลัพธ์ตรง ๆ): shared/data/maps/mirror-dungeon.json · client/public/maps/mirror-dungeon/ground.webp

ลานที่ใช้อยู่: lion-arena (ลานวัดคริสตัล · ผู้ใช้สั่งแทนลานถ้ำคริสตัล maya-arena 2026-10-21) · ค่าเริ่ม --src = ACTIVE
ใช้ id แมพเดิม (mirror-dungeon) ระบบดันเจี้ยน/ทางเข้า/ดรอปไม่เปลี่ยน · ไม่มีมอนเล็ก มีแต่บอสยืนกลางลาน · ไม่มีของตั้ง (ภาพพื้นวาดครบแล้ว)
แมพเก่า (64×45 มีมอน 4 โซน) สร้างด้วย tools/assemble_mirror_dungeon.py — เลิกใช้ ห้ามรันทับ
ลานบอสใน shared/data/bossSkills.json (arena) ต้องตรงกับกรอบช่องเดินได้ของแมพนี้
"""
import argparse, base64, io, json, sys
from pathlib import Path

from PIL import Image

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
ACTIVE = "lion-arena"
SRC = ROOT / "art/_incoming/map" / ACTIVE   # เปลี่ยนตาม --src
T = 32
MAP_ID = "mirror-dungeon"
MAP_NAME = "ถ้ำกระจกมายา"
W, H = 48, 32
SIZE = (W * T, H * T)


def import_sources(a):
    SRC.mkdir(parents=True, exist_ok=True)
    html = Path(a.builder).read_text(encoding="utf-8")
    data, _ = json.JSONDecoder().raw_decode(html[html.index("const DATA = ") + len("const DATA = "):])
    raw = base64.b64decode(data["ground"].split(",", 1)[1])
    assert Image.open(io.BytesIO(raw)).size == SIZE, "ภาพพื้นใน builder ไม่ใช่ 1536×1024"
    (SRC / "ground.webp").write_bytes(raw)   # ไบต์เดิมที่ฝังมา ไม่แปลงซ้ำ
    walk = data["mask"]
    if a.collision:   # ไฟล์ช่องเดินได้ที่ผู้ใช้บันทึกแยก (ถ้ามี) ใช้แทน mask ใน builder
        c = json.loads(Path(a.collision).read_text(encoding="utf-8"))
        assert c["size"] == [W, H] and c["cell"] == T, "ไฟล์ช่องเดินได้ขนาดไม่ตรง"
        walk = c["walk"]
    assert len(walk) == H and all(len(r) == W for r in walk), "ช่องเดินได้ไม่ใช่ 48×32"
    boss = [int(v) for v in a.boss.split(",")] if a.boss else [24, 16]   # จุดที่บอสยืน (กลางลาน)
    start = [int(v) for v in a.start.split(",")] if a.start else data["start"]   # จุดเกิด (ไม่ใส่ = จุดเริ่มใน builder)
    (SRC / "layout.json").write_text(json.dumps({"walk": walk, "start": start, "boss": boss}, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"นำเข้าแล้ว: ground {len(raw) / 1e6:.2f} MB · เดินได้ {sum(r.count('1') for r in walk)} ช่อง · start {start} · บอส {boss}")


def assemble():
    src = json.loads((SRC / "layout.json").read_text(encoding="utf-8"))
    walk, start, BOSS = src["walk"], tuple(src["start"]), tuple(src.get("boss", (24, 16)))
    ok = lambda x, y: 0 <= x < W and 0 <= y < H and walk[y][x] == "1"
    assert ok(*start), "จุดเริ่มเดินไม่ได้"
    assert ok(*BOSS), "จุดบอสเดินไม่ได้"
    # ทุกช่องเดินได้ต้องเดินถึงจากจุดเริ่ม (8 ทิศ ห้ามตัดมุม เหมือน pathfind)
    seen, st = {start}, [start]
    while st:
        x, y = st.pop()
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                n = (x + dx, y + dy)
                if (dx or dy) and n not in seen and ok(*n) and (not dx or not dy or (ok(x + dx, y) and ok(x, y + dy))):
                    seen.add(n); st.append(n)
    total = sum(r.count("1") for r in walk)
    print(f"เดินถึงจากจุดเริ่ม {len(seen)}/{total}")
    out_dir = ROOT / "client/public/maps" / MAP_ID
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "ground.webp").write_bytes((SRC / "ground.webp").read_bytes())
    cc = lambda p: {"x": p[0] * T + T // 2, "y": p[1] * T + T // 2}
    layout = {"id": MAP_ID, "name": MAP_NAME, "width": W, "height": H, "tile": T,
              "legend": {"G": "grass", "S": "sand", "W": "water", "D": "dirt", "P": "paddy", "F": "forest"},
              "terrain": ["".join("G" if ch == "1" else "W" for ch in r) for r in walk],
              "props": [], "blocked": [], "bridge": [], "start": cc(start),
              "entries": [{"name": "start", **cc(start)}],
              "exits": [], "npcs": [],
              "spawns": [{"monster": SPAWN_NAME, "count": 1, "x": BOSS[0] * T, "y": BOSS[1] * T, "w": T, "h": T}]}
    (ROOT / f"shared/data/maps/{MAP_ID}.json").write_text(json.dumps(layout, ensure_ascii=False, indent=1), encoding="utf-8")
    xs = [x for y in range(H) for x in range(W) if ok(x, y)]; ys = [y for y in range(H) for x in range(W) if ok(x, y)]
    print(f"เขียน shared/data/maps/{MAP_ID}.json {W}x{H} · บอส {BOSS} · จุดเริ่ม {start}")
    print(f"กรอบช่องเดินได้ (px) x {min(xs) * T}..{(max(xs) + 1) * T} · y {min(ys) * T}..{(max(ys) + 1) * T} (ใช้ตั้ง arena ใน bossSkills.json)")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--import-sources", action="store_true")
    ap.add_argument("--builder")
    ap.add_argument("--collision")
    ap.add_argument("--boss", help="x,y ช่องที่บอสยืน")
    ap.add_argument("--src", default=ACTIVE, help="โฟลเดอร์ต้นฉบับใน art/_incoming/map/")
    ap.add_argument("--start", help="x,y ช่องจุดเกิด (ตอน --import-sources)")
    ap.add_argument("--map-id", default=MAP_ID)
    ap.add_argument("--name", default=MAP_NAME)
    ap.add_argument("--spawn", default="dungeon-boss", help="ชื่อบอสใน layout (MOB_ID ใน shared/map.ts)")
    a = ap.parse_args()
    SRC = ROOT / "art/_incoming/map" / a.src
    MAP_ID, MAP_NAME, SPAWN_NAME = a.map_id, a.name, a.spawn
    if a.import_sources:
        import_sources(a)
    assemble()
