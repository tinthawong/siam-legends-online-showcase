"""นำเข้าแมพ peat (ป่าพรุสวนยาง Lv.30-45) 80×56 ช่อง (2560×1792 px) จากไฟล์ของเครื่องมือสร้างแมพ (map-builder v2)

    python tools/assemble_peat.py --import-sources --layout "<peat-swamp-map.json>" --builder "<peat_map_builder.html>"
        (ทำครั้งเดียว: คัดลอกต้นฉบับเข้า art/_incoming/map/peat/ — อ่านไฟล์ต้นทางอย่างเดียว · ภาพพื้นเป็น JPEG ฝังใน builder)
    python tools/assemble_peat.py [--sim-image ภาพวินิจฉัย.png] [--sharp-compare ภาพเทียบ.png]
        (ประกอบจากต้นฉบับ → เขียนไฟล์เกม รันซ้ำได้ผลเดิมทุกไบต์)

เขียน (ห้ามแก้ตรง ๆ แก้ที่สคริปต์นี้):
  shared/data/maps/peat.json · client/public/maps/peat/ground.webp (พื้น 2560×1792 ไม่ย่อ · เพิ่มความคมชัดด้วย unsharp mask ตอนประกอบ)

กติกา / คำสั่งผู้ใช้ (2026-10-10):
- แมพโล่ง: ไม่วางของตั้ง (props = []) แต่ปรับภาพพื้นให้คมชัด (ต้นฉบับเป็น JPEG ฝังใน builder จึงนุ่ม)
- มอน 6 ตัวจากตารางสมดุลแมพที่ 4 (ป่าพรุสวนยาง Lv.30-45): จับคู่กับ 6 เขตในผังตามลำดับเลเวล = ลำดับเขตที่ผู้ใช้วางไว้
  เขต1 ยุงยักษ์ Lv30 ×6 · เขต2 ค้างคาวกินผล Lv33 ×8 · เขต3 หมูป่าพรุ Lv36 ×8 · เขต4 งูจงอาง Lv39 ×5 · เขต5 กระสือ Lv42 ×5 · เขต6 บอสเสือสมิง Lv45 ×1 (กรอบ/จำนวนตามผังเดิม)
- ทางออกใต้ x38–42 แถว 54–55 → pa-chai-len (entry north) · จุดเข้า south/จุดเกิด = (40,51) · พื้นที่วาปจริงขยายเข้าด้านในอัตโนมัติโดย shared/map.ts (EXIT_REACH_*)
- ความจริงของการเดิน = walk ในไฟล์ (1 = เดินได้) → terrain G / W
"""
import argparse, base64, io, json, sys
from pathlib import Path

from PIL import Image, ImageFilter

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "art/_incoming/map/peat"
T = 32
MAP_ID = "peat"
MAP_NAME = "ป่าพรุสวนยาง"
W, H = 80, 56
# ความคมชัดของภาพพื้น (ผู้ใช้สั่ง "ปรับให้คมชัด"): unsharp mask
SHARP = dict(radius=1.6, percent=130, threshold=2)
EXIT_SOUTH = {"to": "pa-chai-len", "entry": "north", "label": "ป่าชายเลน", "cells": (38, 54, 42, 55)}
# ทางออกเหนือ → ถ้ำมรกต (แมพที่ 5 · 2026-10-10 ผู้ใช้เพิ่มแมพถ้ำ): ปลายทางแคบที่ x60–61 แถว 2–3 · จุดเข้า north (ตอนกลับมาจากถ้ำ) อยู่ถัดลงมา นอกพื้นที่วาป
EXIT_NORTH = {"to": "emerald-cave", "entry": "south", "label": "ถ้ำมรกต", "cells": (58, 0, 63, 3)}
ENTRY_NORTH = (58, 10)
ENTRY_SOUTH = (40, 51)   # จุดเข้าเมื่อมาจากป่าชายเลน = จุดเกิดของแมพ
# เขตมอน: (slug ใน MOB_ID, จำนวน) ตามลำดับเขตในผัง · กรอบมาจากไฟล์ผังเดิม
MOBS = [("giant-mosquito", 6), ("fruit-bat", 8), ("swamp-boar", 8), ("king-cobra", 5), ("krasue", 5), ("were-tiger", 1)]
MIN_CELLS_PER_MOB = 4


def sharpen(img: Image.Image) -> Image.Image:
    return img.convert("RGB").filter(ImageFilter.UnsharpMask(**SHARP))


def import_sources(a):
    SRC.mkdir(parents=True, exist_ok=True)
    layout = json.loads(Path(a.layout).read_text(encoding="utf-8"))
    assert layout["map"] == "peat-swamp" and layout["size"] == [W * T, H * T] and layout["cell"] == T, "ไฟล์ผังไม่ใช่ peat-swamp 2560×1792"
    assert layout["props"] == [], "ไฟล์ผังมีของตั้ง (แมพนี้ผู้ใช้สั่งให้โล่ง)"
    (SRC / "peat-swamp-map.json").write_text(json.dumps(layout, ensure_ascii=False, indent=1), encoding="utf-8")
    html = Path(a.builder).read_text(encoding="utf-8")
    data, _ = json.JSONDecoder().raw_decode(html[html.index("const DATA = ") + len("const DATA = "):])
    head, b64 = data["ground"].split(",", 1)
    raw = base64.b64decode(b64)
    g = Image.open(io.BytesIO(raw))
    assert g.size == (W * T, H * T), f"ภาพพื้นใน builder ขนาด {g.size}"
    (SRC / "ground_2560x1792.jpg").write_bytes(raw)   # ไบต์เดิมที่ฝังมา ไม่แปลงซ้ำ
    (SRC / "README_import.txt").write_text(
        "ต้นฉบับแมพ peat (นำเข้าด้วย tools/assemble_peat.py --import-sources)\n"
        "peat-swamp-map.json = ผังจาก map-builder v2 (80x56 · ไม่มีของตั้ง) · ground_2560x1792.jpg = พื้นเปล่าที่ฝังใน builder (ไบต์เดิม JPEG)\n"
        "แมพโล่ง ไม่วางของ (ผู้ใช้สั่ง) · ชุดภาพของตั้ง 48 ชนิดใน peat_props_pack.zip ไม่ได้ใช้\n", encoding="utf-8")
    print(f"นำเข้าแล้ว: ground jpg {(SRC / 'ground_2560x1792.jpg').stat().st_size / 1e6:.2f} MB")


def build():
    sys.path.insert(0, str(ROOT))
    ls = json.loads((SRC / "peat-swamp-map.json").read_text(encoding="utf-8"))
    walk = ls["walk"]
    assert (len(walk[0]), len(walk)) == (W, H) and all(len(r) == W for r in walk) and all(set(r) <= {"0", "1"} for r in walk)
    ok = lambda x, y: 0 <= x < W and 0 <= y < H and walk[y][x] == "1"
    assert ls["props"] == [] and ls["npcs"] == [], "แมพนี้ไม่มีของตั้ง/NPC"
    zones = ls["zones"]
    assert len(zones) == len(MOBS) == 6

    # ---- พื้น (คมชัดขึ้น)
    g0 = Image.open(SRC / "ground_2560x1792.jpg")
    g = sharpen(g0)
    out_dir = ROOT / "client/public/maps" / MAP_ID
    out_dir.mkdir(parents=True, exist_ok=True)
    g.save(out_dir / "ground.webp", "WEBP", quality=95, method=6)
    print(f"ground.webp {g.width}x{g.height} {(out_dir / 'ground.webp').stat().st_size / 1e6:.2f} MB · unsharp {SHARP}")
    if "--sharp-compare" in sys.argv:   # ภาพเทียบ ก่อน|หลัง (ครอป 1:1 กลางแมพ)
        cx, cy, w, h = 1100, 700, 480, 320
        a, b = g0.convert("RGB").crop((cx, cy, cx + w, cy + h)), g.crop((cx, cy, cx + w, cy + h))
        c = Image.new("RGB", (w * 2 + 8, h), (255, 255, 255)); c.paste(a, (0, 0)); c.paste(b, (w + 8, 0))
        c.save(sys.argv[sys.argv.index("--sharp-compare") + 1])

    # ---- จุดเกิด/ทางออก/จุดเข้า + ตรวจเดินถึง (ไม่มีของตั้ง → ช่องเดินได้ทั้งหมดคือเดินได้)
    sx, sy = ENTRY_SOUTH
    assert ok(sx, sy), "จุดเกิด/จุดเข้าไม่ใช่ช่องเดินได้"
    seen, stack = {(sx, sy)}, [(sx, sy)]
    while stack:
        cx_, cy_ = stack.pop()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            n = (cx_ + dx, cy_ + dy)
            if n not in seen and ok(*n): seen.add(n); stack.append(n)
    total = sum(r.count("1") for r in walk)
    print(f"เดินถึงจากจุดเกิด {len(seen)}/{total} ช่อง")
    x0, y0, x1, y1 = EXIT_SOUTH["cells"]
    ecells = [(x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1) if ok(x, y)]
    print(f"ทางออก → {EXIT_SOUTH['to']}: ช่องเดินได้ {len(ecells)}/{(x1 - x0 + 1) * (y1 - y0 + 1)} · เดินถึง {sum(c in seen for c in ecells)}")
    assert any(c in seen for c in ecells), "ทางออกไม่มีช่องที่เดินถึง"
    assert not any(x0 <= sx <= x1 and y0 <= sy <= y1 for _ in [0]), "จุดเกิดอยู่ในทางออก"

    # ---- เขตมอน
    spawns, taken = [], {}
    cells_of = lambda a, b, c_, d: [(x, y) for y in range(b, d + 1) for x in range(a, c_ + 1)]
    guard = {(sx, sy), ENTRY_NORTH} | set(cells_of(*EXIT_SOUTH["cells"])) | set(cells_of(*EXIT_NORTH["cells"]))
    print("เขตมอน (เดินถึง = ช่องเดินได้ที่เดินถึงจากจุดเกิด)")
    for z, (slug, cnt) in zip(zones, MOBS):
        assert z["count"] == cnt, f"จำนวนในผัง {z['count']} ไม่ตรง {cnt} ({slug})"
        zc = set(cells_of(z["x0"], z["y0"], z["x1"], z["y1"]))
        assert not (zc & guard), f"เขต {slug} ทับจุดเกิด/ทางออก"
        for other, oc in taken.items(): assert not (zc & oc), f"เขต {slug} ซ้อนกับ {other}"
        taken[slug] = zc
        reach = sum(1 for c in zc if c in seen)
        assert reach / cnt >= MIN_CELLS_PER_MOB, f"เขต {slug}: เดินถึง {reach} ช่อง / {cnt} ตัว < {MIN_CELLS_PER_MOB}"
        dmin = min(max(abs(x - sx), abs(y - sy)) for x, y in zc if (x, y) in seen)
        print(f"  {slug:15s} x{cnt} ({z['x0']},{z['y0']})-({z['x1']},{z['y1']}) เดินถึง {reach:3d} = {reach / cnt:5.1f} ช่องต่อตัว · ใกล้จุดเกิดสุด {dmin} ช่อง")
        spawns.append({"monster": slug, "count": cnt, "x": z["x0"] * T, "y": z["y0"] * T, "w": (z["x1"] - z["x0"] + 1) * T, "h": (z["y1"] - z["y0"] + 1) * T})

    ban = json.loads((ROOT / "shared/data/maps/ban-pak-ao.json").read_text(encoding="utf-8"))
    cc = lambda cell: {"x": cell[0] * T + T // 2, "y": cell[1] * T + T // 2}
    ex = {"to": EXIT_SOUTH["to"], "entry": EXIT_SOUTH["entry"], "label": EXIT_SOUTH["label"], "x": x0 * T, "y": y0 * T, "w": (x1 - x0 + 1) * T, "h": (y1 - y0 + 1) * T}
    nx0, ny0, nx1, ny1 = EXIT_NORTH["cells"]
    assert ok(*ENTRY_NORTH), "จุดเข้า north ไม่ใช่ช่องเดินได้" and ENTRY_NORTH in seen
    assert any(ok(x, y) and (x, y) in seen for y in range(ny0, ny1 + 1) for x in range(nx0, nx1 + 1)), "ทางออกเหนือไม่มีช่องที่เดินถึง"
    ex_n = {"to": EXIT_NORTH["to"], "entry": EXIT_NORTH["entry"], "label": EXIT_NORTH["label"], "x": nx0 * T, "y": ny0 * T, "w": (nx1 - nx0 + 1) * T, "h": (ny1 - ny0 + 1) * T}
    layout = {"id": MAP_ID, "name": MAP_NAME, "width": W, "height": H, "tile": T, "legend": ban["legend"],
              "terrain": ["".join("G" if ch == "1" else "W" for ch in r) for r in walk],
              "props": [], "blocked": [], "bridge": [], "start": cc((sx, sy)),
              "entries": [{"name": "south", **cc(ENTRY_SOUTH)}, {"name": "north", **cc(ENTRY_NORTH)}], "exits": [ex, ex_n], "npcs": [{"npc": "npc_peat_hunter", "x": 37 * 32 + 16, "y": 48 * 32 + 16}], "spawns": spawns}
    (ROOT / f"shared/data/maps/{MAP_ID}.json").write_text(json.dumps(layout, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"เขียน shared/data/maps/{MAP_ID}.json {W}x{H} · props 0 · exits 2 · entries 2 · spawns {len(spawns)} · npcs 0")

    if "--sim-image" in sys.argv:
        from PIL import ImageDraw
        dbg = g.convert("RGBA")
        ov = Image.new("RGBA", dbg.size, (0, 0, 0, 0)); od = ImageDraw.Draw(ov)
        for yy in range(H):
            for xx in range(W):
                if (xx, yy) in seen: od.rectangle([xx * T, yy * T, xx * T + T - 1, yy * T + T - 1], fill=(0, 255, 0, 60))
                elif ok(xx, yy): od.rectangle([xx * T, yy * T, xx * T + T - 1, yy * T + T - 1], fill=(255, 0, 0, 120))
        Image.alpha_composite(dbg, ov).convert("RGB").save(sys.argv[sys.argv.index("--sim-image") + 1])


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--import-sources", action="store_true")
    ap.add_argument("--layout"); ap.add_argument("--builder")
    ap.add_argument("--sim-image"); ap.add_argument("--sharp-compare")
    a, _ = ap.parse_known_args()
    if a.import_sources:
        for k in ("layout", "builder"):
            if not getattr(a, k): raise SystemExit(f"--import-sources ต้องมี --{k}")
        import_sources(a)
    else:
        build()
