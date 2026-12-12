"""ประกอบแมพ rainforest-waterfall (ป่าดิบชื้นน้ำตก Lv.60-80 · แมพที่ 6) 64×45 ช่อง (2048×1440 px)

ผัง v2 ของผู้ใช้ (2026-10-11): ตารางเดิน 64×45 + ของตกแต่ง 250 ชิ้นจาก map-builder v2 อยู่ที่ art/_incoming/map/waterfall/layout64x45.json (walk80x56.json = ผังเดิม 80×56 เก็บไว้เทียบ ไม่ได้ใช้แล้ว) · ข้อความด้านล่างบางส่วนเป็นของผังเดิม

    python tools/assemble_waterfall.py [--sim-image ภาพวินิจฉัย.png]
        ต้นฉบับ: art/_incoming/map/waterfall/ground_source.png (1499×1049 ภาพที่ผู้ใช้ส่ง) + walk80x56.json (1 = เดินได้ · ผู้ใช้ทำมา)
        ผลลัพธ์ (ห้ามแก้ตรง ๆ แก้ที่สคริปต์นี้ · รันซ้ำได้ผลเดิม):
          shared/data/maps/rainforest-waterfall.json · client/public/maps/rainforest-waterfall/ground.webp (ขยาย 2560×1792 + unsharp ให้คม)

กติกา (ผู้ใช้สั่ง 2026-10-10): แมพโล่งไม่มีของตั้ง · เพิ่มมอน 6 ชนิดของแมพที่ 6 + ประตูวาป
- ทางออกมุมขวาล่าง (ขอบล่าง/ขวา แถว 53–55) ↔ ถ้ำมรกต (emerald-cave · entry west) = ทางเข้าของแมพ · จุดเข้า south = จุดเกิด (ตรงกับที่ประตูซ้ายของถ้ำชี้ไว้)
- ทางออกขอบซ้าย (แถว 23–27) → ทุ่งดินแดง (แมพที่ 7 ยังไม่มี = "เส้นทางนี้ยังไม่เปิด") entry south ไว้ก่อน
- มอนตามลำดับเลเวลของแมพที่ 6 (monsters.json mob031–036): ปลิงป่ายักษ์ ผีเสื้อพิษ ลิงกังป่า เสือดาว กระทิงดุ พลายคลั่ง(บอส)
"""
import json, sys
from pathlib import Path

from PIL import Image, ImageFilter

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "art/_incoming/map/waterfall"
T = 32
MAP_ID = "rainforest-waterfall"
MAP_NAME = "ป่าดิบชื้นน้ำตก"
W, H = 64, 45
SHARP = dict(radius=0.8, percent=60, threshold=2)   # ใช้ภาพ SR 2 เท่าย่อลง จึงเพิ่มความคมแค่เล็กน้อย   # พื้นขยายแค่ ~1.37 เท่า (เดิม 1.7 เท่า) แล้วเพิ่มความคมอีกชั้น (ผู้ใช้ขอให้ภาพชัดขึ้น)
PROP_SPRITES = ROOT / "client/public/sprites/props"
EXIT_SE = {"to": "emerald-cave", "entry": "west", "label": "ถ้ำมรกต", "cells": (61, 42, 63, 44)}   # มุมขวาล่าง (ผังเดิม ×0.8)
EXIT_W = {"to": "red-field", "entry": "south", "label": "ทุ่งดินแดง", "cells": (0, 19, 0, 20)}   # ขอบซ้าย (ช่องเดินได้ติดขอบมีแค่แถว 19–20)
ENTRY_SOUTH = (55, 38)   # มาจากถ้ำมรกต (ประตูซ้ายของถ้ำชี้ entry south) = จุดเกิด
ENTRY_WEST = (5, 20)     # กลับมาจากทุ่งดินแดง (นอกพื้นที่วาปที่ขยายเข้า 3 ช่อง)
# เขตมอน: (slug ใน MOB_ID, จำนวน, x0, y0, x1, y1) เซลล์ ตามลำดับเลเวล
MOBS = [
    ("forest-leech", 8, 14, 25, 26, 34),
    ("poison-butterfly", 8, 31, 21, 40, 29),
    ("pig-tailed-macaque", 6, 9, 17, 24, 23),
    ("leopard", 5, 45, 18, 58, 26),
    ("gaur", 5, 46, 29, 58, 35),
    ("musth-elephant", 1, 14, 12, 23, 16),
]
MIN_CELLS_PER_MOB = 4


def build():
    layout_in = json.loads((SRC / "layout64x45.json").read_text(encoding="utf-8"))
    assert layout_in["map"] == MAP_ID and layout_in["size"] == [W * T, H * T] and layout_in["cell"] == T, "ไฟล์ผังไม่ตรงแมพ/ขนาด"
    walk = [[int(c) for c in r] for r in layout_in["walk"]]
    assert len(walk) == H and all(len(r) == W for r in walk) and all(v in (0, 1) for r in walk for v in r)
    ok = lambda x, y: 0 <= x < W and 0 <= y < H and walk[y][x] == 1

    # ---- พื้น: ขยายเป็น 2560×1792 แล้วเพิ่มความคม
    sr = SRC / "ground_source_sr2x.webp"   # ภาพที่ขยาย 2 เท่าด้วย EDSR (tools/sr_upscale.py) · มี = ใช้ (ย่อลงเหลือ 2048×1440 คมกว่าขยายจากต้นฉบับตรง ๆ)
    g0 = Image.open(sr if sr.exists() else SRC / "ground_source.png").convert("RGB")
    assert abs(g0.width / g0.height - W / H * (T / T)) < 0.01, f"สัดส่วนภาพ {g0.size}"
    g = g0.resize((W * T, H * T), Image.LANCZOS).filter(ImageFilter.UnsharpMask(**SHARP))
    out_dir = ROOT / "client/public/maps" / MAP_ID
    out_dir.mkdir(parents=True, exist_ok=True)
    g.save(out_dir / "ground.webp", "WEBP", quality=95, method=6)
    print(f"ground.webp {g.width}x{g.height} {(out_dir / 'ground.webp').stat().st_size / 1e6:.2f} MB")

    # ---- จุดเข้า: ย้ายไปช่องเดินได้ที่ใกล้ที่สุด (ผังใหม่รูปทรงไม่เหมือนเดิมเป๊ะ)
    def snap(c):
        if ok(*c): return c
        best = min(((x, y) for y in range(H) for x in range(W) if ok(x, y)), key=lambda q: (q[0] - c[0]) ** 2 + (q[1] - c[1]) ** 2)
        print(f"  จุดเข้า {c} เดินไม่ได้ → ย้ายไป {best}")
        return best
    global ENTRY_SOUTH, ENTRY_WEST
    ENTRY_SOUTH, ENTRY_WEST = snap(ENTRY_SOUTH), snap(ENTRY_WEST)
    START = tuple(layout_in["start"])
    assert ok(*START), "จุดเกิด (start) ในไฟล์ผังไม่ใช่ช่องเดินได้"

    # ---- เดินถึงจากจุดเกิด
    sx, sy = START
    assert ok(sx, sy) and ok(*ENTRY_WEST), "จุดเข้าไม่ใช่ช่องเดินได้"
    seen, stack = {(sx, sy)}, [(sx, sy)]
    while stack:
        cx_, cy_ = stack.pop()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            n = (cx_ + dx, cy_ + dy)
            if n not in seen and ok(*n): seen.add(n); stack.append(n)
    total = sum(map(sum, walk))
    print(f"เดินถึงจากจุดเกิด {len(seen)}/{total} ช่อง (ที่เหลือเป็นเกาะเล็กเดินไม่ถึง)")
    assert ENTRY_WEST in seen and ENTRY_SOUTH in seen, "จุดเข้าเดินไม่ถึงจากจุดเกิด"
    cells_of = lambda a, b, c_, d: [(x, y) for y in range(b, d + 1) for x in range(a, c_ + 1)]
    for ex in (EXIT_SE, EXIT_W):
        ec = [c for c in cells_of(*ex["cells"]) if ok(*c)]
        print(f"ทางออก → {ex['to']}: ช่องเดินได้ {len(ec)} · เดินถึง {sum(c in seen for c in ec)}")
        assert any(c in seen for c in ec), f"ทางออก {ex['to']} ไม่มีช่องที่เดินถึง"

    # ---- เขตมอน
    guard = {ENTRY_SOUTH, ENTRY_WEST, START} | set(cells_of(*EXIT_SE["cells"])) | set(cells_of(*EXIT_W["cells"]))
    spawns, taken = [], {}
    for slug, cnt, x0, y0, x1, y1 in MOBS:
        zc = set(cells_of(x0, y0, x1, y1))
        assert not (zc & guard), f"เขต {slug} ทับจุดเข้า/ทางออก"
        for o, oc in taken.items(): assert not (zc & oc), f"เขต {slug} ซ้อนกับ {o}"
        taken[slug] = zc
        reach = sum(1 for c in zc if c in seen)
        assert reach / cnt >= MIN_CELLS_PER_MOB, f"เขต {slug}: เดินถึง {reach} ช่อง / {cnt} ตัว < {MIN_CELLS_PER_MOB}"
        print(f"  {slug:18s} x{cnt} ({x0},{y0})-({x1},{y1}) เดินถึง {reach:3d} = {reach / cnt:5.1f} ช่องต่อตัว")
        spawns.append({"monster": slug, "count": cnt, "x": x0 * T, "y": y0 * T, "w": (x1 - x0 + 1) * T, "h": (y1 - y0 + 1) * T})

    ban = json.loads((ROOT / "shared/data/maps/ban-pak-ao.json").read_text(encoding="utf-8"))
    cc = lambda cell: {"x": cell[0] * T + T // 2, "y": cell[1] * T + T // 2}
    def ex_of(ex):
        a, b, c_, d = ex["cells"]
        return {"to": ex["to"], "entry": ex["entry"], "label": ex["label"], "x": a * T, "y": b * T, "w": (c_ - a + 1) * T, "h": (d - b + 1) * T}
    # ---- ของตกแต่ง: เฉพาะชนิดที่มีภาพในเกม (ภาพที่ยังไม่มี = ข้าม แล้วรายงานชื่อ) · ลบชิ้นซ้ำเป๊ะ (ชื่อ+ตำแหน่ง+ขนาดเดียวกัน)
    known = {f.stem for d in PROP_SPRITES.iterdir() if d.is_dir() and d.name != "hires" for f in d.glob("*.png")}
    props_out, skipped, seen_p = [], {}, set()
    for pr in layout_in["props"]:
        if pr["name"] not in known:
            skipped[pr["name"]] = skipped.get(pr["name"], 0) + 1; continue
        key = (pr["name"], pr["x"], pr["y"], pr.get("scale", 1), pr.get("solid", True))
        if key in seen_p: continue
        seen_p.add(key)
        item = {"name": pr["name"], "x": pr["x"], "y": pr["y"]}
        if "scale" in pr: item["scale"] = pr["scale"]
        if pr.get("solid") is False: item["solid"] = False
        props_out.append(item)
    print(f"ของตกแต่ง {len(props_out)}/{len(layout_in['props'])} ชิ้น · ข้าม (ยังไม่มีภาพในเกม) {sum(skipped.values())} ชิ้น {len(skipped)} ชนิด: {skipped}")
    layout = {"id": MAP_ID, "name": MAP_NAME, "width": W, "height": H, "tile": T, "legend": ban["legend"],
              "terrain": ["".join("G" if v else "W" for v in r) for r in walk],
              "props": props_out, "blocked": [], "bridge": [], "start": cc(START),
              "entries": [{"name": "south", **cc(ENTRY_SOUTH)}, {"name": "west", **cc(ENTRY_WEST)}],
              "exits": [ex_of(EXIT_SE), ex_of(EXIT_W)], "npcs": [{"npc": "npc_forest_keeper", "x": 52 * 32 + 16, "y": 35 * 32 + 16}], "spawns": spawns}
    (ROOT / f"shared/data/maps/{MAP_ID}.json").write_text(json.dumps(layout, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"เขียน shared/data/maps/{MAP_ID}.json {W}x{H} · props {len(props_out)} · exits 2 · entries 2 · spawns {len(spawns)}")

    if "--sim-image" in sys.argv:
        from PIL import ImageDraw
        dbg = g.convert("RGBA").resize((1280, 896))
        ov = Image.new("RGBA", dbg.size, (0, 0, 0, 0)); od = ImageDraw.Draw(ov); c = 16
        for yy in range(H):
            for xx in range(W):
                if (xx, yy) in seen: od.rectangle([xx * c, yy * c, xx * c + c - 1, yy * c + c - 1], fill=(0, 255, 0, 50))
                elif ok(xx, yy): od.rectangle([xx * c, yy * c, xx * c + c - 1, yy * c + c - 1], fill=(255, 0, 0, 110))
        for slug, cnt, x0, y0, x1, y1 in MOBS:
            od.rectangle([x0 * c, y0 * c, (x1 + 1) * c, (y1 + 1) * c], outline=(255, 255, 0, 255), width=2); od.text((x0 * c + 3, y0 * c + 3), f"{slug} x{cnt}", fill=(255, 255, 255, 255))
        for ex, col in ((EXIT_SE, (0, 200, 255, 255)), (EXIT_W, (255, 0, 255, 255))):
            a, b, c_, d = ex["cells"]; od.rectangle([a * c, b * c, (c_ + 1) * c, (d + 1) * c], outline=col, width=3)
        for e in (ENTRY_SOUTH, ENTRY_WEST): od.ellipse([e[0] * c - 4, e[1] * c - 4, e[0] * c + 12, e[1] * c + 12], fill=(255, 255, 255, 255))
        Image.alpha_composite(dbg, ov).convert("RGB").save(sys.argv[sys.argv.index("--sim-image") + 1])


if __name__ == "__main__":
    build()
