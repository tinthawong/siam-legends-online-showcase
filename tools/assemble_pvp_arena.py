"""ประกอบแมพ pvp-arena "แมพนัว" (ลานประลอง PK ทั้งแมพ · ผู้ใช้ส่งภาพพื้น 2026-10-31) 48×32 ช่อง (1536×1024 px)

    python tools/assemble_pvp_arena.py
        ภาพพื้น art/_incoming/map/pvp-arena/ground_1536x1024.png → client/public/maps/pvp-arena/ground.webp
        ผัง → shared/data/maps/pvp-arena.json (ห้ามแก้ผลลัพธ์ตรง ๆ แก้ที่สคริปต์นี้)
ผู้ใช้สั่ง: "พื้นไม้ทั้งหมดในรั้ว" เดินได้ (เวที สะพาน พื้นรอบ ๆ) · กำแพง/ม่านขอบ/เสามุม เดินไม่ได้ · บันไดใต้ = กลับนครสุวรรณ
จุดเกิด (เข้าแมพ/คืนชีพ) = วงสี 5 วง + เวทีกลาง (shared/arenaConfig.ts ARENA_SPAWNS ใช้พิกัดช่องชุดเดียวกัน)
"""
import json, sys
from pathlib import Path

from PIL import Image

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "art/_incoming/map/pvp-arena/ground_1536x1024.png"
MAP_ID, MAP_NAME = "pvp-arena", "แมพนัว"
T, W, H = 32, 48, 32
# ช่วงช่องที่เดินได้ต่อแถว (อ่านจากภาพกริด · รวมขอบเท่ากัน): [แถวเริ่ม, แถวจบ, x เริ่ม, x จบ]
WALK = [
    (5, 9, 6, 41),     # พื้นบนใต้ม่านเวที (ข้างเป็นผนัง/โคม)
    (10, 20, 4, 43),   # พื้นกลางกว้างสุด
    (21, 25, 6, 41),   # พื้นล่าง (เสามุมซ้าย/ขวาเริ่มแถว 21)
    (26, 31, 22, 25),  # ทางเดิน + บันไดใต้ ออกจากลาน
]
SPAWNS = [(12, 7), (36, 7), (9, 17), (39, 17), (24, 22), (24, 13)]   # วงเหลือง ฟ้า ส้ม ชมพู ม่วง + เวทีกลาง
EXIT = {"to": "nakhon-suwan", "entry": "newchar", "label": "กลับนครสุวรรณ", "x": 704, "y": 992, "w": 128, "h": 32}


def build():
    g = Image.open(SRC).convert("RGB")
    assert g.size == (W * T, H * T), f"ภาพพื้นต้อง {W * T}×{H * T} (ได้ {g.size})"
    out_dir = ROOT / "client/public/maps" / MAP_ID
    out_dir.mkdir(parents=True, exist_ok=True)
    g.save(out_dir / "ground.webp", "WEBP", quality=88, method=6)

    walk = [["0"] * W for _ in range(H)]
    for y0, y1, x0, x1 in WALK:
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1): walk[y][x] = "1"
    ok = lambda x, y: 0 <= x < W and 0 <= y < H and walk[y][x] == "1"
    for s in SPAWNS: assert ok(*s), f"จุดเกิด {s} เดินไม่ได้"
    seen, stack = {SPAWNS[-1]}, [SPAWNS[-1]]
    while stack:
        cx, cy = stack.pop()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            n = (cx + dx, cy + dy)
            if n not in seen and ok(*n): seen.add(n); stack.append(n)
    total = sum(r.count("1") for r in walk)
    assert len(seen) == total, f"มีช่องเดินไม่ถึง {total - len(seen)}"

    cc = lambda c: {"x": c[0] * T + T // 2, "y": c[1] * T + T // 2}
    ban = json.loads((ROOT / "shared/data/maps/ban-pak-ao.json").read_text(encoding="utf-8"))
    layout = {"id": MAP_ID, "name": MAP_NAME, "width": W, "height": H, "tile": T, "legend": ban["legend"],
              "terrain": ["".join("G" if ch == "1" else "W" for ch in r) for r in walk],
              "props": [], "blocked": [], "bridge": [], "start": cc(SPAWNS[4]),
              "entries": [{"name": "south", **cc((24, 25))}] + [{"name": f"spawn{i}", **cc(c)} for i, c in enumerate(SPAWNS)],   # spawn0–5 = จุดเกิดสุ่มตอนกดปุ่มเข้าแมพ "exits": [EXIT],
              "dummies": [], "npcs": [], "spawns": []}
    (ROOT / f"shared/data/maps/{MAP_ID}.json").write_text(json.dumps(layout, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"เขียน shared/data/maps/{MAP_ID}.json {W}x{H} · เดินได้ {total} ช่อง (ถึงกันหมด) · ground.webp {(out_dir / 'ground.webp').stat().st_size / 1e6:.2f} MB")


if __name__ == "__main__":
    build()
