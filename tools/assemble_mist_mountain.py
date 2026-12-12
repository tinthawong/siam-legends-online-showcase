"""ประกอบแมพ mist-mountain (ดอยหมอก Lv.120-140 · แมพที่ 9) 64×45 ช่อง (2048×1440 px)

    python tools/assemble_mist_mountain.py --import-sources --layout <layout64x45.json> --builder <map-builder-misty-highland-mist.html>
        นำเข้าต้นฉบับครั้งเดียว: ผังที่ผู้ใช้ส่ง + พื้นเปล่า (ไบต์เดิมที่ฝังใน builder) + ภาพของตั้ง mh-* (ขนาดเดิม) → art/_incoming/map/mist-mountain/
    python tools/assemble_mist_mountain.py [--sim-image ภาพวินิจฉัย.png]
        ประกอบ (ห้ามแก้ผลลัพธ์ตรง ๆ แก้ที่สคริปต์นี้ · รันซ้ำได้ผลเดิม):
          shared/data/maps/mist-mountain.json · client/public/maps/mist-mountain/ground.webp · client/public/sprites/props/mh/ (+ props.json)
ทางออก: เหนือสุด (ปลายแหลมด้านบน) → เมืองโบราณร้าง (entry south) · ขอบขวา → แม่น้ำนาคา (ยังไม่เปิดแมพ · "เส้นทางนี้ยังไม่เปิด")
มอน 6 ชนิดของแมพที่ 9 (mob049–054): หมาป่าภูเขา หมีควาย นกฮูกพราย ผีหมอก เสือโคร่งหิมะ (+บอส พญาเสือขาว)
หมอก (mh-mist-*): วาดทับตัวละครทุกตัว (ชั้นเหนือต้นไม้/ตัวละคร ใต้ชื่อ/แถบเลือด) เดินผ่านได้ ไม่มีเงา — เหมือนใน builder ที่วาดหมอกเป็นชั้นสุดท้าย
"""
import argparse, base64, io, json, sys
from pathlib import Path

from PIL import Image

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "art/_incoming/map/mist-mountain"
T = 32
MAP_ID = "mist-mountain"
LAYOUT_MAP = "misty-highland"
MAP_NAME = "ดอยหมอก"
SET_ID = "mh"
SIZE = (2048, 1440)
W, H = 64, 45
MIST = "mh-mist-"
# ชนิดที่ไม่ขวางทางตามกฎของ builder (RULE.notSolid ใน map-builder-misty-highland-mist.html) — เกมอ่านจาก solid:false ใน layout
NOT_SOLID = {"mh-fern", "mh-grass", "mh-flower-patch", "mh-vines", "mh-mushrooms", "mh-reeds", "mh-pebbles", "mh-stepping", "mh-shrub-flower",
             "mh-bridge-rope", "mh-bridge-wood", "mh-stairs", "mh-ladder", "mh-fence-broken", "mh-signpost", "mh-mist-swirl"}
EXIT_N = {"to": "lost-jungle-city", "entry": "south", "label": "เมืองโบราณร้าง", "cells": (39, 2, 41, 3)}   # ปลายแหลมด้านบน
EXIT_E = {"to": "naga-river", "entry": "west", "label": "แม่น้ำนาคา", "cells": (63, 23, 63, 25)}          # ขอบขวา (แมพ 10 ยังไม่เปิด)
ENTRY_NORTH = (40, 5)    # มาจากเมืองโบราณร้าง (ทางออกของเมืองชี้ entry north)
ENTRY_EAST = (58, 24)    # มาจากแม่น้ำนาคา (เผื่อเปิดแมพ 10)
MIN_CELLS_PER_MOB = 4
# (slug, จำนวน, x0, y0, x1, y1) หน่วยช่อง รวมขอบ — เรียงเลเวลจากทางเข้า (เหนือ) ลงไปทางใต้/ตะวันออก
MOBS = [
    ("mountain-wolf", 8, 6, 17, 18, 24),
    ("spirit-owl", 6, 35, 6, 48, 13),
    ("black-bear", 7, 5, 28, 16, 35),
    ("fog-wraith", 6, 22, 28, 38, 34),
    ("snow-tiger", 5, 31, 18, 44, 26),
    ("white-tiger-king", 1, 4, 38, 17, 42),
]


def read_builder(path):
    html = Path(path).read_text(encoding="utf-8")
    data, _ = json.JSONDecoder().raw_decode(html[html.index("const DATA = ") + len("const DATA = "):])
    return data


def import_sources(a):
    SRC.mkdir(parents=True, exist_ok=True)
    layout = json.loads(Path(a.layout).read_text(encoding="utf-8"))
    assert layout["map"] == LAYOUT_MAP and layout["size"] == list(SIZE) and layout["cell"] == T, "ไฟล์ผังไม่ตรงแมพ/ขนาด"
    data = read_builder(a.builder)
    head, b64 = data["ground"].split(",", 1)
    raw = base64.b64decode(b64)
    assert Image.open(io.BytesIO(raw)).size == SIZE, "ภาพพื้นใน builder ขนาดไม่ใช่ 2048×1440"
    (SRC / "ground_2048x1440.webp").write_bytes(raw)   # ไบต์เดิมที่ฝังมา ไม่แปลงซ้ำ
    (SRC / "builder").mkdir(exist_ok=True)
    out = []
    for p in data["props"]:
        if not p["name"].startswith("mh-"): continue
        png = base64.b64decode(p["img"].split(",", 1)[1])
        assert Image.open(io.BytesIO(png)).size == (p["w"], p["h"]), p["name"]
        (SRC / "builder" / f"{p['name']}.png").write_bytes(png)
        out.append({k: p[k] for k in ("name", "set", "w", "h", "ax", "ay", "sh")})
    (SRC / "builder_props.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"นำเข้าแล้ว: ของตั้ง mh-* {len(out)} ชนิด · ground {(SRC / 'ground_2048x1440.webp').stat().st_size / 1e6:.2f} MB")


def build():
    layout_src = json.loads((SRC / "layout64x45.json").read_text(encoding="utf-8"))
    walk = layout_src["walk"]
    assert (len(walk[0]), len(walk)) == (W, H) and all(len(r) == W for r in walk) and all(set(r) <= {"0", "1"} for r in walk)
    ok = lambda x, y: 0 <= x < W and 0 <= y < H and walk[y][x] == "1"
    START = tuple(layout_src["start"])
    assert ok(*START), "จุดเกิด (start) ไม่ใช่ช่องเดินได้"

    # ---- พื้น
    g = Image.open(SRC / "ground_2048x1440.webp")
    assert g.size == SIZE
    out_dir = ROOT / "client/public/maps" / MAP_ID
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "ground.webp").write_bytes((SRC / "ground_2048x1440.webp").read_bytes())
    print(f"ground.webp {g.width}x{g.height} {(out_dir / 'ground.webp').stat().st_size / 1e6:.2f} MB")

    # ---- ชุดภาพของตั้ง mh-*
    pdir = ROOT / "client/public/sprites/props" / SET_ID
    pdir.mkdir(parents=True, exist_ok=True)
    hdir = ROOT / "client/public/sprites/props/hires"
    hdir.mkdir(parents=True, exist_ok=True)
    meta = {}
    for p in json.loads((SRC / "builder_props.json").read_text(encoding="utf-8")):
        n = p["name"]
        (pdir / f"{n}.png").write_bytes((SRC / "builder" / f"{n}.png").read_bytes())
        (hdir / f"{n}.png").write_bytes((SRC / "builder" / f"{n}.png").read_bytes())   # ตอน scale ≠ 1 เกมโหลดต้นฉบับที่ sprites/props/hires/<ชื่อ>.png (builder ไม่มีภาพละเอียดกว่านี้ จึงใช้ภาพเดียวกัน)
        meta[n] = {"file": f"{n}.png", "width": p["w"], "height": p["h"], "anchor": {"x": p["ax"], "y": p["ay"]}, "shadowWidth": p["sh"]}
    (pdir / "props.json").write_text(json.dumps(dict(sorted(meta.items())), ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"ชุด {SET_ID}: {len(meta)} ชนิด")

    # ---- ของตั้ง (หมอกเดินผ่านได้เสมอ)
    props_out, seen_p = [], set()
    for p in layout_src["props"]:
        n = p["name"]
        if n not in meta: raise SystemExit(f"ไม่พบชนิดของตั้ง {n}")
        sc = round(float(p.get("scale", 1.0)), 2)
        key = (n, p["x"], p["y"], sc)
        if key in seen_p: continue   # วางซ้อนจุดเดิมเป๊ะ (หมอกวางซ้ำหลายชั้น) — เก็บชั้นเดียว
        seen_p.add(key)
        item = {"name": n, "x": p["x"], "y": p["y"]}
        if p.get("flipX"): item["flipX"] = True
        if sc != 1: item["scale"] = sc
        if p.get("solid") is False or n.startswith(MIST) or n in NOT_SOLID: item["solid"] = False
        props_out.append(item)
    print(f"ของตั้ง {len(props_out)}/{len(layout_src['props'])} ชิ้น (ตัดซ้อนทับเป๊ะ) · หมอก {sum(1 for p in props_out if p['name'].startswith(MIST))} ชิ้น")

    # ---- ตรวจเดินถึง (กฎฐานเดียวกับ shared/map.ts)
    PROP_SIZE = {}
    for f in (ROOT / "client/public/sprites/props").glob("*/props.json"):
        if f.parent.name == "hires": continue
        for k, v in json.loads(f.read_text(encoding="utf-8")).items(): PROP_SIZE[k] = {"width": v["width"], "height": v["height"]}
    sim_blocked = set()
    for p in props_out:
        if p.get("solid") is False: continue
        sc = min(3.0, max(0.3, p.get("scale", 1.0)))
        w = PROP_SIZE[p["name"]]["width"] * sc
        if w < T / 2: continue
        half, rows, py = w * 0.35, (2 if w > T * 3 else 1), int((p["y"] - 1) // T)
        for yy in range(py - rows + 1, py + 1):
            for xx in range(int((p["x"] - half) // T), int((p["x"] + half - 1) // T) + 1):
                if 0 <= xx < W and 0 <= yy < H: sim_blocked.add((xx, yy))
    openc = lambda x, y: ok(x, y) and (x, y) not in sim_blocked
    seen, stack = {START}, [START]
    while stack:
        cx, cy = stack.pop()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            n_ = (cx + dx, cy + dy)
            if n_ not in seen and openc(*n_): seen.add(n_); stack.append(n_)
    total = sum(r.count("1") for r in walk)
    blocked_walk = len(sim_blocked & {(x, y) for y in range(H) for x in range(W) if ok(x, y)})
    print(f"เดินถึงจาก start {len(seen)}/{total} · ถูกฐานของตั้งทับ {blocked_walk} ช่อง · ตัดขาด {total - blocked_walk - len(seen)} ช่อง")

    cells_of = lambda a, b, c_, d: [(x, y) for y in range(b, d + 1) for x in range(a, c_ + 1)]
    for ex in (EXIT_N, EXIT_E):
        ec = [c for c in cells_of(*ex["cells"]) if ok(*c)]
        print(f"ทางออก → {ex['to']}: ช่องเดินได้ {len(ec)} · เดินถึง {sum(c in seen for c in ec)}")
        assert any(c in seen for c in ec), f"ทางออก {ex['to']} ไม่มีช่องที่เดินถึง"
    for nm, c in (("north", ENTRY_NORTH), ("east", ENTRY_EAST)):
        assert c in seen, f"จุดเข้า {nm} {c} เดินไม่ถึง"

    # ---- เขตมอน
    guard = {ENTRY_NORTH, ENTRY_EAST, START} | set(cells_of(*EXIT_N["cells"])) | set(cells_of(*EXIT_E["cells"]))
    spawns, taken = [], {}
    for slug, cnt, x0, y0, x1, y1 in MOBS:
        zc = set(cells_of(x0, y0, x1, y1))
        assert not (zc & guard), f"เขต {slug} ทับจุดเข้า/ทางออก"
        for o, oc in taken.items(): assert not (zc & oc), f"เขต {slug} ซ้อนกับ {o}"
        taken[slug] = zc
        reach = sum(1 for c in zc if c in seen)
        print(f"  {slug:18s} x{cnt} ({x0},{y0})-({x1},{y1}) เดินถึง {reach:3d} = {reach / cnt:5.1f} ช่องต่อตัว")
        assert reach / cnt >= MIN_CELLS_PER_MOB, f"เขต {slug}: เดินถึง {reach} ช่อง / {cnt} ตัว < {MIN_CELLS_PER_MOB}"
        spawns.append({"monster": slug, "count": cnt, "x": x0 * T, "y": y0 * T, "w": (x1 - x0 + 1) * T, "h": (y1 - y0 + 1) * T})

    ban = json.loads((ROOT / "shared/data/maps/ban-pak-ao.json").read_text(encoding="utf-8"))
    cc = lambda cell: {"x": cell[0] * T + T // 2, "y": cell[1] * T + T // 2}
    def ex_of(ex):
        a, b, c_, d = ex["cells"]
        return {"to": ex["to"], "entry": ex["entry"], "label": ex["label"], "x": a * T, "y": b * T, "w": (c_ - a + 1) * T, "h": (d - b + 1) * T}
    layout = {"id": MAP_ID, "name": MAP_NAME, "width": W, "height": H, "tile": T, "legend": ban["legend"],
              "terrain": ["".join("G" if ch == "1" else "W" for ch in r) for r in walk],
              "props": props_out, "blocked": [], "bridge": [], "start": cc(START),
              "entries": [{"name": "north", **cc(ENTRY_NORTH)}, {"name": "east", **cc(ENTRY_EAST)}],
              "exits": [ex_of(EXIT_N), ex_of(EXIT_E)], "npcs": [], "spawns": spawns}
    (ROOT / f"shared/data/maps/{MAP_ID}.json").write_text(json.dumps(layout, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"เขียน shared/data/maps/{MAP_ID}.json {W}x{H} · props {len(props_out)} · exits 2 · entries 2 · spawns {len(spawns)}")

    if "--sim-image" in sys.argv:   # ภาพวินิจฉัย: เดินถึง=เขียว เดินได้แต่ถูกขวาง/ตัดขาด=แดง · กรอบเหลือง=เขตมอน · ฟ้า/ม่วง=ทางออก
        from PIL import ImageDraw
        dbg = g.convert("RGBA")
        ov = Image.new("RGBA", dbg.size, (0, 0, 0, 0)); od = ImageDraw.Draw(ov)
        for yy in range(H):
            for xx in range(W):
                if (xx, yy) in seen: od.rectangle([xx * T, yy * T, xx * T + T - 1, yy * T + T - 1], fill=(0, 255, 0, 50))
                elif ok(xx, yy): od.rectangle([xx * T, yy * T, xx * T + T - 1, yy * T + T - 1], fill=(255, 0, 0, 120))
        for slug, cnt, x0, y0, x1, y1 in MOBS:
            od.rectangle([x0 * T, y0 * T, (x1 + 1) * T, (y1 + 1) * T], outline=(255, 255, 0, 255), width=3); od.text((x0 * T + 4, y0 * T + 4), f"{slug} x{cnt}", fill=(255, 255, 255, 255))
        for ex, col in ((EXIT_N, (0, 200, 255, 255)), (EXIT_E, (255, 0, 255, 255))):
            a, b, c_, d = ex["cells"]; od.rectangle([a * T, b * T, (c_ + 1) * T, (d + 1) * T], outline=col, width=4)
        Image.alpha_composite(dbg, ov).convert("RGB").save(sys.argv[sys.argv.index("--sim-image") + 1])


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--import-sources", action="store_true")
    ap.add_argument("--layout"); ap.add_argument("--builder")
    ap.add_argument("--sim-image")
    a, _ = ap.parse_known_args()
    if a.import_sources:
        if not a.builder: raise SystemExit("--import-sources ต้องมี --builder")
        a.layout = a.layout or str(SRC / "layout64x45.json")
        import_sources(a)
    else:
        build()
