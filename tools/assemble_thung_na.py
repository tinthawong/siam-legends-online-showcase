"""นำเข้าแมพ thung-na (ทุ่งนาริมคลอง Lv.12-20) 64×43 ช่อง จากไฟล์ของเครื่องมือสร้างแมพ (map-builder v2) — ใช้วิธีเดียวกับ ban-pak-ao

    python tools/assemble_thung_na.py [--upto N] [--sim-image ภาพวินิจฉัย.png]

อ่าน art/_incoming/map/thungna2/ : thungna-map_solid-only.json + ground_baked_2048x1376.webp (+ ภาพของตั้งที่ตัดแล้วโดย tools/slice_thungna_atlas.py)
เขียน shared/data/maps/thung-na.json (**ห้ามแก้ตรง ๆ แก้ที่สคริปต์นี้**) · client/public/maps/thung-na/ground.webp (คัดลอกตรง ๆ ภาพที่ bake แล้ว ห้ามวางของแบนซ้ำ)
--upto: ทำถึงขั้นไหน (ใช้ commit ทีละขั้น) 1 = พื้น+จุดเกิด · 2 = +ของตั้ง · 3 = +เขตมอน · 4 = +NPC · 5 = +ทางออก/จุดเข้า (ค่าตั้งต้น 5)

กติกา:
- ความจริงของการเดิน = walk ในไฟล์ (1 = เดินได้) → terrain G (เดินได้) / W (เดินไม่ได้) ไม่ใช้ F/blocked/bridge (ผู้ใช้อนุมัติ)
- ของตั้ง: ชื่อในไฟล์ → "tn-" + ชื่อ (ชุดภาพ thungna, props.json จาก atlas) · ฐานขวางทางตามกฎเกม (70% ของความกว้าง × scale, สูง 1 ช่อง, กว้างเกิน 3 ช่อง = 2 ช่อง)
- ของที่ขวางทางจนช่องเดินได้ถูกตัดขาด: ขยับไม่เกิน 96 พิกเซลหรือลบ ตามรายการ ADJUST ด้านล่างเท่านั้น (ทุกรายการรายงานตอนรัน) ห้ามแก้ walk
"""
import json, sys
from pathlib import Path
from collections import deque
from PIL import Image

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "art/_incoming/map/thungna2"
T = 32
UPTO = int(sys.argv[sys.argv.index("--upto") + 1]) if "--upto" in sys.argv else 5

# ===== ค่าตั้งต้นที่แก้บรรทัดเดียว =====
EXIT_TOP = {"to": "nakhon-suwan", "entry": "south", "label": "นครสุวรรณ"}   # ทางออกบน (ปลายทางยังไม่มีแมพ → เกมแจ้ง "เส้นทางนี้ยังไม่เปิด") ผู้ใช้เปลี่ยนภายหลังได้
EXIT_LEFT = {"to": "nakhon-suwan", "entry": "south", "label": "นครสุวรรณ"}   # ผู้ใช้สั่ง 2026-10-20: เดิมไปบ้านปากอ่าว → นครสุวรรณ (บ้านปากอ่าวไปได้จากพอร์ทัลฝั่งตะวันตกของนครสุวรรณ)
# ทางออก/จุดเข้าที่เพิ่มเอง (ไม่แตะไฟล์ต้นฉบับ builder): ซอกท้ายถนนตะวันออก (60,14)–(61,16) = 4 ช่องเดินได้ ไม่ทับเขตมอน → ป่าชายเลน · จุดเข้า east (58,15) ใช้ตอนมาจากป่าชายเลน (อยู่นอกสี่เหลี่ยมทางออก)
# ช่องที่บล็อกเพิ่ม (เขียนลง blocked ของไฟล์ผัง): ซอกตัน (61,17),(61,18) ปลายถนนตะวันออก — เข้า/ออกได้ทางช่องของทางออกไปป่าชายเลนเท่านั้น และอยู่ในเขตงูสามเหลี่ยม → บล็อกไว้ ไม่ให้มอนเกิด/ผู้เล่นเดินเข้า (auto จะได้ไม่พาเดินเข้าพอร์ทัลเอง)
EXTRA_BLOCKED = [(61, 17), (61, 18)]
EXTRA_ENTRIES = [{"name": "east", "cell": (58, 15)}]
EXTRA_EXITS = [{"to": "pa-chai-len", "entry": "south", "label": "ป่าชายเลน", "cells": (60, 14, 61, 16)}]
# ชื่อมอนในไฟล์ (ชั่วคราว) → slug ของเกม (MOB_ID ใน shared/map.ts)
MOB_SLUG = {"giant-field-rat": "field-rat", "haunted-scarecrow": "haunted-scarecrow", "triangle-snake": "banded-krait",
            "mad-buffalo": "water-buffalo", "giant-centipede": "giant-centipede", "crocodile-boss": "river-crocodile"}
# ของตั้งที่ปรับ: {ลำดับในไฟล์ (0-based): ("move", dx, dy) ไม่เกิน 96px | ("delete",)} — เติมหลังตรวจเดินถึง (หัวข้อ "ผลตรวจ")
ADJUST: dict[int, tuple] = {274: ("move", -16, 0)}   # #274 tn-coconut-palm ขวางทางเข้ากลุ่มช่อง (59..62,27..28) ในเขตงูสามเหลี่ยม → ขยับซ้าย 16px (ปลดช่องที่ถูกตัดขาดได้ครบ)

src = json.loads((SRC / "thungna-map_solid-only.json").read_text(encoding="utf-8"))
walk = src["walk"]
W, H = len(walk[0]), len(walk)
assert (W, H) == (64, 43) and src["cell"] == T and src["size"] == [W * T, H * T], "ขนาดแมพไม่ใช่ 64×43 / 2048×1376"
assert all(len(r) == W for r in walk) and all(set(r) <= {"0", "1"} for r in walk)
ok = lambda x, y: 0 <= x < W and 0 <= y < H and walk[y][x] == "1"

# ---- ภาพพื้น: คัดลอกตรง ๆ (bake แล้ว)
g = Image.open(SRC / "ground_baked_2048x1376.webp")
assert g.size == (W * T, H * T), f"ภาพพื้นขนาด {g.size}"
out_dir = ROOT / "client/public/maps/thung-na"
out_dir.mkdir(parents=True, exist_ok=True)
(out_dir / "ground.webp").write_bytes((SRC / "ground_baked_2048x1376.webp").read_bytes())
size = (out_dir / "ground.webp").stat().st_size
print(f"ground.webp {g.width}x{g.height} {size/1e6:.2f} MB · หน่วยความจำภาพ ~ {g.width*g.height*4/1e6:.1f} MB")

# ---- พื้น + จุดเกิด
terrain = ["".join("G" if c == "1" else "W" for c in r) for r in walk]
sx, sy = src["start"]
assert ok(sx, sy), "start ไม่ใช่ช่องเดินได้"
bpa = json.loads((ROOT / "shared/data/maps/ban-pak-ao.json").read_text(encoding="utf-8"))
layout = {"id": "thung-na", "name": "ทุ่งนาริมคลอง", "width": W, "height": H, "tile": T, "legend": bpa["legend"], "terrain": terrain,
          "props": [], "blocked": [], "bridge": [], "start": {"x": sx * T + T // 2, "y": sy * T + T // 2}, "entries": [], "exits": [], "npcs": [], "spawns": []}
print(f"ขั้น 1: พื้น {W}x{H} เดินได้ {sum(r.count('1') for r in walk)} ช่อง · start ช่อง {(sx, sy)}")

# ---- ขั้น 2: ของตั้ง
PROP_SIZE = {}
for sd in ("set1", "set2", "set3", "set4", "set5", "set6", "bridges", "v2", "thungna"):   # ลำดับเดียวกับ PROP_SIZE ใน shared/map.ts
    PROP_SIZE.update(json.loads((ROOT / f"client/public/sprites/props/{sd}/props.json").read_text(encoding="utf-8")))
v2_keys = json.loads((ROOT / "client/public/sprites/props/v2/props.json").read_text(encoding="utf-8")).keys()
NOT_SOLID = {k for k in v2_keys if k.startswith(("dock-", "stairs-", "ramp-"))} | {
    "flowers-yellow", "flowers-pink", "tall-grass", "fern", "seashell", "starfish", "stepping-stone", "rice-straw", "morning-glory", "lotus", "pier", "pier-plank"}
sim_blocked, owner = set(), {}
report_adj = []
final_props = []


def base_cells(k, x, y, scale, solid):
    sc = min(3.0, max(0.3, scale))
    w = PROP_SIZE[k]["width"] * sc
    if solid is False or k in NOT_SOLID or w < T / 2:
        return []
    half = w * 0.35
    rows = 2 if w > T * 3 else 1
    py = int((y - 1) // T)
    return [(xx, yy) for yy in range(py - rows + 1, py + 1) for xx in range(int((x - half) // T), int((x + half - 1) // T) + 1) if 0 <= xx < W and 0 <= yy < H]


if UPTO >= 2:
    for i, p in enumerate(src["props"]):
        kind = "tn-" + p["name"]
        if kind not in PROP_SIZE:
            raise SystemExit(f"ไม่พบชนิดของตั้ง {kind} ใน props.json (รัน tools/slice_thungna_atlas.py ก่อน)")
        x, y = p["x"], p["y"]
        adj = ADJUST.get(i)
        if adj:
            if adj[0] == "delete":
                report_adj.append((i, kind, (x, y), "ลบ")); continue
            dx, dy = adj[1], adj[2]
            assert (dx * dx + dy * dy) ** 0.5 <= 96 + 1e-6, f"#{i} ขยับเกิน 96px"
            report_adj.append((i, kind, (x, y), f"ขยับ ({dx:+d},{dy:+d}) → ({x + dx},{y + dy})")); x, y = x + dx, y + dy
        out = {"name": kind, "x": x, "y": y}
        if p.get("flipX"): out["flipX"] = True
        sc = round(float(p.get("scale", 1.0)), 2)
        if sc != 1: out["scale"] = sc
        if p.get("solid") is False: out["solid"] = False
        final_props.append(out)
        for c in base_cells(kind, x, y, sc, p.get("solid")):
            sim_blocked.add(c); owner.setdefault(c, []).append(len(final_props) - 1)
    layout["props"] = final_props
    print(f"ขั้น 2: ของตั้ง {len(final_props)} ชิ้น (ไฟล์ {len(src['props'])}) · ปรับ/ลบ {len(report_adj)} ชิ้น")
    for r in report_adj: print("  ปรับ #%d %s ที่ %s: %s" % r)

# ---- ตรวจเดินถึง (ใช้ในทุกขั้น ตั้งแต่ขั้น 2 คิดของตั้ง)
for c in EXTRA_BLOCKED:
    assert ok(*c), f"ช่องที่บล็อก {c} ต้องเป็นช่องเดินได้ในไฟล์ต้นฉบับ (บล็อกซ้ำ/ผิดช่อง?)"
    sim_blocked.add(c)
layout["blocked"] = [list(c) for c in EXTRA_BLOCKED]
openc = lambda x, y: ok(x, y) and (x, y) not in sim_blocked
seen, stack = set(), [(sx, sy)] if openc(sx, sy) else []
seen.update(stack)
while stack:
    cx, cy = stack.pop()
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        n = (cx + dx, cy + dy)
        if n not in seen and openc(*n):
            seen.add(n); stack.append(n)
walk_total = sum(r.count("1") for r in walk)
blocked_walk = len(sim_blocked & {(x, y) for y in range(H) for x in range(W) if ok(x, y)})
print(f"เดินถึงจาก start {len(seen)}/{walk_total} · ถูกฐานของตั้งทับ {blocked_walk} ช่อง · start เดินได้={openc(sx, sy)}")
# กลุ่มที่เดินไม่ถึง (ช่องเดินได้ + ไม่ถูกของทับ + ตัดขาดจาก start) และของที่ทับขอบกลุ่มนั้น
rest = {(x, y) for y in range(H) for x in range(W) if openc(x, y)} - seen
groups = []
while rest:
    c = rest.pop(); comp, q = {c}, deque([c])
    while q:
        cx, cy = q.popleft()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            n = (cx + dx, cy + dy)
            if n in rest: rest.discard(n); comp.add(n); q.append(n)
    groups.append(comp)
groups.sort(key=len, reverse=True)
print(f"กลุ่มช่องเดินได้ที่ถูกตัดขาด {len(groups)} กลุ่ม รวม {sum(len(g) for g in groups)} ช่อง")
for gset in groups[:12]:
    xs, ys = [c[0] for c in gset], [c[1] for c in gset]
    near = set()
    for (cx, cy) in gset:
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            for pi in owner.get((cx + dx, cy + dy), []): near.add(pi)
    print(f"  กลุ่ม {len(gset)} ช่อง ช่วง ({min(xs)},{min(ys)})-({max(xs)},{max(ys)}) · ของที่อยู่ติด: " +
          ", ".join(f"#{pi} {final_props[pi]['name']}@({final_props[pi]['x']},{final_props[pi]['y']}) sc{final_props[pi].get('scale', 1)}" for pi in sorted(near)[:6]))

# ---- ขั้น 3: เขตมอน
zones_list = []
if UPTO >= 3:
    for z in src["zones"]:
        for k in ("monster", "count", "x0", "y0", "x1", "y1"):
            assert k in z, f"zone ไม่ครบฟิลด์ {k}: {z}"
        assert z["monster"] in MOB_SLUG, f"ไม่รู้จักชื่อมอน {z['monster']}"
        assert 0 <= z["x0"] <= z["x1"] < W and 0 <= z["y0"] <= z["y1"] < H, f"zone นอกแมพ: {z}"
        layout["spawns"].append({"monster": MOB_SLUG[z["monster"]], "count": z["count"], "x": z["x0"] * T, "y": z["y0"] * T,
                                 "w": (z["x1"] - z["x0"] + 1) * T, "h": (z["y1"] - z["y0"] + 1) * T})
        zones_list.append((MOB_SLUG[z["monster"]], z["count"], (z["x0"], z["y0"], z["x1"], z["y1"])))
    print("ขั้น 3: เขตมอน (ช่องเดินถึง / จำนวน = ช่องต่อตัว; เกณฑ์ ≥ 4 ช่องต่อตัว)")
    for name, n, (x0, y0, x1, y1) in zones_list:
        reach = sum(1 for yy in range(y0, y1 + 1) for xx in range(x0, x1 + 1) if (xx, yy) in seen)
        free = sum(1 for yy in range(y0, y1 + 1) for xx in range(x0, x1 + 1) if ok(xx, yy))
        # ระยะจากจุดเกิดผู้เล่น (ช่อง) ของช่องเดินถึงที่ใกล้สุดของเขต
        dmin = min((max(abs(xx - sx), abs(yy - sy)) for yy in range(y0, y1 + 1) for xx in range(x0, x1 + 1) if (xx, yy) in seen), default=None)
        print(f"  {name:18s} เดินได้ {free:4d} · เดินถึง {reach:4d} / {n} = {reach / n:5.1f} ช่องต่อตัว · ใกล้ start สุด {dmin} ช่อง" + ("  ⚠ ต่ำกว่า 4" if reach / n < 4 else ""))

# ---- ขั้น 4: NPC
if UPTO >= 4:
    known = {n["id"] for n in json.loads((ROOT / "shared/data/npcs.json").read_text(encoding="utf-8"))}
    for n in src["npcs"]:
        if n["id"] not in known:
            raise SystemExit(f"เกมยังไม่รู้จัก NPC {n['id']} (เพิ่มใน shared/data/npcs.json ก่อน)")
        layout["npcs"].append({"npc": n["id"], "x": n["x"] * T + T // 2, "y": n["y"] * T + T // 2})
        c = (n["x"], n["y"])
        print(f"ขั้น 4: NPC {n['id']} ช่อง {c} เดินได้={ok(*c)} ถูกฐานทับ={c in sim_blocked} เดินถึง={c in seen}")

# ---- ขั้น 5: ทางออก/จุดเข้า
if UPTO >= 5:
    for e in src["entries"]:
        if e["name"] == "north":   # ย้ายลงอีกช่อง: เดิมอยู่ติดกรอบทางออก → นครสุวรรณ (ห่าง 1 ช่อง) ต้องห่าง ≥ 2 ช่อง (tools/test_map_entries.ts)
            e = {**e, "y": e["y"] + 32}
        layout["entries"].append({"name": e["name"], "x": e["x"], "y": e["y"]})
        c = (e["x"] // T, e["y"] // T)
        print(f"ขั้น 5: จุดเข้า {e['name']} ช่อง {c} เดินได้={ok(*c)} ถูกฐานทับ={c in sim_blocked} เดินถึง={c in seen}")
    for e in src["exits"]:
        meta = EXIT_LEFT if e["to"] in ("ban-pak-ao", "ban-pak-ao") else EXIT_TOP if e["to"] == "todo-nakhon" else None   # ชื่อใน "ไฟล์ต้นฉบับของ builder" ยังเป็น todo-nakhon · ผลลัพธ์ในเกมใช้ EXIT_TOP["to"] = nakhon-suwan
        assert meta, f"ไม่รู้จักทางออก {e['to']}"
        layout["exits"].append({"to": meta["to"], "entry": meta["entry"], "label": meta["label"], "x": e["x"], "y": e["y"], "w": e["w"], "h": e["h"]})
        cells = [(xx, yy) for yy in range(e["y"] // T, (e["y"] + e["h"] - 1) // T + 1) for xx in range(e["x"] // T, (e["x"] + e["w"] - 1) // T + 1)]
        print(f"  ทางออก → {meta['to']} (entry {meta['entry']}) ช่อง {cells} เดินได้={[ok(*c) for c in cells]} เดินถึง={[c in seen for c in cells]}")
    # ---- ทางออก/จุดเข้าเพิ่ม (ต่อท้ายรายการเดิม: ลำดับและค่าของทางออก/จุดเข้าเดิมไม่เปลี่ยน)
    for e in EXTRA_ENTRIES:
        c = tuple(e["cell"])
        assert ok(*c) and c not in sim_blocked and c in seen, f"จุดเข้า {e['name']} {c} ต้องเดินได้/ไม่ถูกของทับ/เดินถึง"
        layout["entries"].append({"name": e["name"], "x": c[0] * T + T // 2, "y": c[1] * T + T // 2})
        print(f"ขั้น 5+: จุดเข้า {e['name']} ช่อง {c} เดินได้={ok(*c)} เดินถึง={c in seen}")
    for e in EXTRA_EXITS:
        x0, y0, x1, y1 = e["cells"]
        cells = [(xx, yy) for yy in range(y0, y1 + 1) for xx in range(x0, x1 + 1)]
        walk_cells = [c for c in cells if openc(*c)]   # ช่องที่เดินได้จริงหลังหักฐานของตั้ง
        assert len(walk_cells) >= 4 and all(c in seen for c in walk_cells), f"ทางออก → {e['to']}: ต้องมีช่องเดินถึง ≥ 4 ช่อง"
        for zname, zn, (zx0, zy0, zx1, zy1) in zones_list:   # ห้ามทับเขตมอนใด ๆ
            assert not any(zx0 <= cx <= zx1 and zy0 <= cy <= zy1 for cx, cy in cells), f"ทางออก → {e['to']} ทับเขตมอน {zname}"
        for en in layout["entries"]:   # จุดเข้าทุกจุดต้องอยู่นอกสี่เหลี่ยมทางออก (ไม่วาปเอง)
            assert (en["x"] // T, en["y"] // T) not in cells, f"จุดเข้า {en['name']} อยู่ในทางออก → {e['to']}"
        layout["exits"].append({"to": e["to"], "entry": e["entry"], "label": e["label"], "x": x0 * T, "y": y0 * T, "w": (x1 - x0 + 1) * T, "h": (y1 - y0 + 1) * T})
        print(f"  ทางออกเพิ่ม → {e['to']} (entry {e['entry']}) ช่อง ({x0},{y0})-({x1},{y1}) เดินได้ {len(walk_cells)} ช่อง เดินถึงครบ ไม่ทับเขตมอน")

(ROOT / "shared/data/maps/thung-na.json").write_text(json.dumps(layout, ensure_ascii=False, indent=1), encoding="utf-8")
print("เขียน shared/data/maps/thung-na.json", W, "x", H, "· props", len(layout["props"]), "· spawns", len(layout["spawns"]), "· npcs", len(layout["npcs"]), "· exits", len(layout["exits"]), "· entries", len(layout["entries"]))

if "--sim-image" in sys.argv:   # ภาพวินิจฉัย: เดินถึง=เขียว เดินได้แต่ถูกของขวาง/ตัดขาด=แดง
    from PIL import ImageDraw
    dbg = g.convert("RGBA")
    ov = Image.new("RGBA", dbg.size, (0, 0, 0, 0)); od = ImageDraw.Draw(ov)
    for yy in range(H):
        for xx in range(W):
            if (xx, yy) in seen: od.rectangle([xx*T, yy*T, xx*T+T-1, yy*T+T-1], fill=(0, 255, 0, 60))
            elif ok(xx, yy): od.rectangle([xx*T, yy*T, xx*T+T-1, yy*T+T-1], fill=(255, 0, 0, 120))
    Image.alpha_composite(dbg, ov).convert("RGB").save(sys.argv[sys.argv.index("--sim-image") + 1])
