"""นำเข้าแมพ pa-chai-len (ป่าชายเลน Lv.20-30) 80×56 ช่อง (2560×1792 px) จากไฟล์ของเครื่องมือสร้างแมพ (map-builder v2) — ขั้น A: พื้น + ของตั้ง + การเดิน/ชน + ทางออก · ขั้น B: เขตมอน 6 เขต (ยังไม่มี NPC/เควส)

    python tools/assemble_pa_chai_len.py --import-sources --layout "<mangrove-map.json>" --ground "<mangrove_bare_2560x1792.png>" \
        --pack "<mangrove_props_pack.zip>" --hires "<mangrove_props_hires.zip>" --builder "<mangrove_map_builder.html>"
        (ทำครั้งเดียว: คัดลอกต้นฉบับเข้า art/_incoming/map/pa-chai-len/ — อ่านไฟล์ต้นทางอย่างเดียว ไม่แก้)
    python tools/assemble_pa_chai_len.py [--sim-image ภาพวินิจฉัย.png]
        (ประกอบจากต้นฉบับใน art/_incoming/map/pa-chai-len/ → เขียนไฟล์เกม รันซ้ำได้ผลเดิมทุกไบต์)

เขียน (ห้ามแก้ตรง ๆ แก้ที่สคริปต์นี้):
  shared/data/maps/pa-chai-len.json · client/public/maps/pa-chai-len/ground.webp (พื้น 2560×1792 ไม่ย่อ)
  client/public/sprites/props/pcl/<ชนิด>.png + props.json (ชุด pcl: 35 ชนิดใหม่จากชุด pack + 14 ชนิดจาก builder + 3 ชนิดซ้ำชื่อที่เปลี่ยนเป็น mg-*)
  client/public/sprites/props/hires/<ชนิด>.png (ภาพ 2 เท่าของ 35 ชนิดใหม่ ปรับให้ทับภาพ base พอดี — ดูฟังก์ชัน align_hires)

กติกา:
- ความจริงของการเดิน = walk ในไฟล์ (1 = เดินได้) → terrain G / W ไม่ใช้ F
- ชื่อ prop ใน layout: bamboo / coconut-palm / coconut-palm-leaning → mg-bamboo / mg-coconut-palm / mg-coconut-palm-leaning (ภาพของ builder ขนาดไม่เท่าของเกม ห้ามแตะของเกมเดิม) ชื่ออื่นของเกมเดิม 6 ชนิดใช้ตามเดิม
- decor-* / decal-* ทุกชิ้น: solid:false ต่อชิ้น (ไม่เพิ่มกฎ prefix ในโค้ดเกม) + ชื่ออยู่ใน FLAT_PROPS (shared/map.ts)
- scale ใน layout อิงขนาด base (ชุดเดิม) ไม่แก้ค่า
- ขั้น B: เขตมอนใน SPAWNS (ไม่มี NPC/เควส) · ทางออกใต้ x34-45 → thung-na (จุดเข้า east (58,15) ของทุ่งนา ใกล้ทางออกใหม่ → ป่าชายเลน ที่ซอกท้ายถนนตะวันออก · ทุ่งนาเพิ่มทางออกนี้ในขั้น C1) · ทางออกเหนือ x35-41 → peat (ยังไม่มีแมพ = "เส้นทางนี้ยังไม่เปิด") · C1: ทุ่งนา (60,14)–(61,16) เชื่อมเข้ามาที่จุดเข้า south
"""
import argparse, base64, io, json, re, shutil, sys, zipfile
from collections import Counter, deque
from pathlib import Path

import numpy as np
from PIL import Image

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "art/_incoming/map/pa-chai-len"
T = 32
MAP_ID = "pa-chai-len"
MAP_NAME = "ป่าชายเลน"
SET_ID = "pcl"
RENAME = {"bamboo": "mg-bamboo", "coconut-palm": "mg-coconut-palm", "coconut-palm-leaning": "mg-coconut-palm-leaning"}
# ทางออก (ช่อง): ใต้ x34-45 แถวล่างสุด · เหนือ x35-41 แถวบนสุด
EXIT_SOUTH = {"to": "thung-na", "entry": "east", "label": "ทุ่งนาริมคลอง", "cells": (34, 55, 45, 55)}
EXIT_NORTH = {"to": "peat", "entry": "south", "label": "ป่าพรุสวนยาง", "cells": (35, 0, 41, 0)}
ENTRY_SOUTH = (40, 53)   # จุดเข้าเมื่อมาจากทางใต้ (= จุดเกิด)
NPCS = [{"npc": "npc_shaman", "x": 8 * 32 + 16, "y": 9 * 32 + 16}, {"npc": "npc_mangrove_fisher", "x": 37 * 32 + 16, "y": 50 * 32 + 16}]   # ครูหมอผี: ลานทรายข้างกระท่อม ใต้ราวตากปลา (ผู้ใช้ชี้ 2026-10-29)
ENTRY_NORTH = (40, 2)    # จุดเข้าเมื่อมาจากทางเหนือ (ช่องที่เดินถึงใต้ทางออกเหนือ)
ALPHA_T = 8
# เขตมอน (ขั้น B): (slug ใน MOB_ID, จำนวน, x0, y0, x1, y1 หน่วยช่อง รวมขอบ) → ไฟล์ผังเก็บเป็นพิกเซลแบบเดียวกับ thung-na (spawns: monster/count/x/y/w/h)
# ซ้ายบน CAMP = ค่ายนายพราน (ห้ามมีมอน) · ห้ามทับจุดเกิด/จุดเข้า/ทางออก · เดินถึง ≥ 4 ช่องต่อตัว
SPAWNS = [
    ("macaque", 6, 33, 40, 47, 47),          # ลิงแสม Lv.20 (ย่อจากกรอบเดิม (29,40)–(50,49) ให้อยู่บนบก: ดู LAND_MIN)
    ("mangrove-crab", 6, 1, 29, 24, 46),     # ปูแสมเกราะเหล็ก Lv.22
    ("horseshoe-crab", 6, 56, 24, 78, 35),   # แมงดาทะเลยักษ์ Lv.24
    ("fishing-tiger", 6, 32, 24, 49, 32),    # เสือปลา Lv.26
    ("mangrove-python", 6, 50, 4, 62, 16),   # งูเหลือมโกงกาง Lv.28
    ("water-spirit", 1, 63, 4, 76, 16),      # พรายน้ำ Lv.30 (บอส)
]
CAMP = (2, 5, 22, 15)
# มอนที่ต้องอยู่บก: สัดส่วนช่องเดินถึงที่ "ไม่ใช่น้ำ" ในเขตต้องไม่ต่ำกว่าค่านี้ (ชนิดอื่นลุยน้ำตื้นได้ ไม่จำกัด)
LAND_MIN = {"macaque": 0.85}
MIN_CELLS_PER_MOB = 4


def is_flat(name: str) -> bool:
    return name.startswith(("decor-", "decal-"))


# ===================== นำเข้าต้นฉบับ (อ่านอย่างเดียวจากต้นทาง) =====================
def import_sources(a):
    SRC.mkdir(parents=True, exist_ok=True)
    layout = json.loads(Path(a.layout).read_text(encoding="utf-8"))
    assert layout["map"] == "mangrove" and layout["size"] == [2560, 1792] and layout["cell"] == T
    (SRC / "mangrove-map.json").write_text(json.dumps(layout, ensure_ascii=False, indent=1), encoding="utf-8")
    used = Counter(p["name"] for p in layout["props"])

    g = Image.open(a.ground)
    assert g.format == "PNG" and g.size == (2560, 1792), f"ภาพพื้นต้องเป็น PNG 2560×1792 (ได้ {g.format} {g.size})"
    g.convert("RGB").save(SRC / "ground_bare_2560x1792.webp", "WEBP", quality=95, method=6)

    pack = zipfile.ZipFile(a.pack); hires = zipfile.ZipFile(a.hires)
    man = {p["name"]: p for p in json.loads(pack.read("props_manifest.json"))}
    hman = {p["name"]: p for p in json.loads(hires.read("props_hires_manifest.json"))}
    assert set(man) == set(hman)
    new = sorted(n for n in used if n in man)
    (SRC / "props").mkdir(exist_ok=True); (SRC / "props_hires").mkdir(exist_ok=True)
    for n in new:
        (SRC / "props" / f"{n}.png").write_bytes(pack.read(f"props/{n}.png"))
        (SRC / "props_hires" / f"{n}.png").write_bytes(hires.read(f"props_hires/{n}.png"))
    (SRC / "props_manifest.json").write_text(json.dumps([man[n] for n in new], ensure_ascii=False, indent=1), encoding="utf-8")
    (SRC / "props_hires_manifest.json").write_text(json.dumps([hman[n] for n in new], ensure_ascii=False, indent=1), encoding="utf-8")

    # ชนิดที่ไม่อยู่ในซิป: ภาพจาก builder (ข้อมูลฝังในไฟล์ html — อ่านอย่างเดียว)
    html = Path(a.builder).read_text(encoding="utf-8")
    data, _ = json.JSONDecoder().raw_decode(html[html.index("const DATA = ") + len("const DATA = "):])
    bmeta = {p["name"]: p for p in data["props"]}
    game_props = set()
    for f in (ROOT / "client/public/sprites/props").glob("*/props.json"):
        game_props |= set(json.loads(f.read_text(encoding="utf-8")))
    from_builder = sorted(n for n in used if n not in man and (n in RENAME or n not in game_props))
    (SRC / "builder").mkdir(exist_ok=True)
    out = []
    for n in from_builder:
        p = bmeta[n]
        raw = base64.b64decode(p["img"].split(",", 1)[1])
        im = Image.open(io.BytesIO(raw)); assert im.size == (p["w"], p["h"])
        (SRC / "builder" / f"{n}.png").write_bytes(raw)
        out.append({k: p[k] for k in ("name", "set", "w", "h", "ax", "ay", "sh")})
    (SRC / "builder_props.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    in_game = sorted(n for n in used if n not in man and n not in from_builder)
    (SRC / "README_import.txt").write_text(
        "ต้นฉบับแมพ pa-chai-len (นำเข้าด้วย tools/assemble_pa_chai_len.py --import-sources)\n"
        "mangrove-map.json = layout จาก map-builder v2 · ground_bare_2560x1792.webp = พื้นเปล่า (PNG ต้นฉบับ → webp q95)\n"
        f"props/ + props_manifest.json = ชุดใหม่ขนาดเดิม {len(new)} ชนิดที่แมพใช้ · props_hires/ = ภาพ 2 เท่า\n"
        f"builder/ = ภาพจาก builder {len(from_builder)} ชนิด (14 decor/decal + 3 ชนิดที่ซ้ำชื่อของเกม) · ชนิดของเกมเดิมที่ใช้ตามเดิม: {', '.join(in_game)}\n",
        encoding="utf-8")
    print(f"นำเข้าแล้ว: ซิป {len(new)} ชนิด · builder {len(from_builder)} ชนิด · ของเกมเดิม {len(in_game)} ชนิด · ground webp {(SRC / 'ground_bare_2560x1792.webp').stat().st_size / 1e6:.2f} MB")


# ===================== ประกอบ =====================
def bbox(im: Image.Image):
    return im.getchannel("A").point(lambda v: 255 if v > ALPHA_T else 0).getbbox()


def align_hires(base: Image.Image, hi: Image.Image):
    """ภาพ hires ที่ได้จากซิปเป็นคนละการตัดกับภาพ base (จุดยึดต่างสูงสุด ~5px ของ base) · เกมวาดภาพ hires ลงในกรอบขนาด base×scale (ยึดจุดยึดของ base)
    จึงปรับ hires ให้ 'ทับ base พอดี': ย่อ/ขยายให้ตัวภาพกว้าง/สูงเป็น 2 เท่าของ base แล้ววางกึ่งกลางกรอบตัวภาพให้ตรงกัน บนผืนผ้าใบ (2×กว้าง, 2×สูง) ของ base
    → ขนาดบนจอและตำแหน่งเท่าชุดเดิม ค่า scale/จุดยึดใน layout ไม่ต้องแก้ · คืน (ภาพ, ขนาดส่วนที่ล้นผ้าใบ px)"""
    bb, hb = bbox(base), bbox(hi)
    bw, bh, hw, hh = bb[2] - bb[0], bb[3] - bb[1], hb[2] - hb[0], hb[3] - hb[1]
    f = ((2 * bw / hw) + (2 * bh / hh)) / 2
    rs = hi.resize((max(1, round(hi.width * f)), max(1, round(hi.height * f))), Image.LANCZOS)
    rb = bbox(rs)
    cw, ch = base.width * 2, base.height * 2
    ox = round((bb[0] + bb[2]) - (rb[0] + rb[2]) / 2)   # ศูนย์กลางตัวภาพ base ×2 = (bb0+bb2)
    oy = round((bb[1] + bb[3]) - (rb[1] + rb[3]) / 2)
    canvas = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    canvas.paste(rs, (ox, oy))
    clipped = int((np.array(rs)[..., 3] > ALPHA_T).sum() - (np.array(canvas)[..., 3] > ALPHA_T).sum())
    # IoU ของรูปร่างกับ base ขยาย 2 เท่า (ตรวจว่าทับพอดี)
    a = np.array(base.resize((cw, ch), Image.NEAREST).getchannel("A")) > ALPHA_T
    b = np.array(canvas.getchannel("A")) > ALPHA_T
    iou = float((a & b).sum() / max(1, (a | b).sum()))
    return canvas, max(0, clipped), iou


def build():
    sys.path.insert(0, str(ROOT))
    layout_src = json.loads((SRC / "mangrove-map.json").read_text(encoding="utf-8"))
    walk = layout_src["walk"]
    W, H = len(walk[0]), len(walk)
    assert (W, H) == (80, 56) and layout_src["cell"] == T and layout_src["size"] == [W * T, H * T], "ขนาดแมพไม่ใช่ 80×56 / 2560×1792"
    assert all(len(r) == W for r in walk) and all(set(r) <= {"0", "1"} for r in walk)
    ok = lambda x, y: 0 <= x < W and 0 <= y < H and walk[y][x] == "1"
    sx, sy = layout_src["start"]
    assert ok(sx, sy), "start ไม่ใช่ช่องเดินได้"
    assert layout_src["zones"] == [] and layout_src["npcs"] == [], "ไฟล์ต้นฉบับมี zones/npcs (ขั้นนี้ใช้เขตมอนจาก SPAWNS ในสคริปต์ ไม่ใช้ของในไฟล์)"

    # ---- พื้น
    g = Image.open(SRC / "ground_bare_2560x1792.webp")
    assert g.size == (W * T, H * T), f"ภาพพื้นขนาด {g.size}"
    out_dir = ROOT / "client/public/maps" / MAP_ID
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "ground.webp").write_bytes((SRC / "ground_bare_2560x1792.webp").read_bytes())
    print(f"ground.webp {g.width}x{g.height} {(out_dir / 'ground.webp').stat().st_size / 1e6:.2f} MB · หน่วยความจำภาพ ~ {g.width * g.height * 4 / 1e6:.1f} MB (ไม่ย่อ)")

    # ---- ชุดภาพ props (pcl) + hires
    pdir = ROOT / "client/public/sprites/props" / SET_ID
    hdir = ROOT / "client/public/sprites/props/hires"
    pdir.mkdir(parents=True, exist_ok=True); hdir.mkdir(parents=True, exist_ok=True)
    meta = {}
    man = {p["name"]: p for p in json.loads((SRC / "props_manifest.json").read_text(encoding="utf-8"))}
    hman = {p["name"]: p for p in json.loads((SRC / "props_hires_manifest.json").read_text(encoding="utf-8"))}
    bman = {p["name"]: p for p in json.loads((SRC / "builder_props.json").read_text(encoding="utf-8"))}
    game_sets = {}
    for sd in ("set1", "set2", "set3", "set4", "set5", "set6", "bridges", "v2", "thungna"):
        game_sets.update(json.loads((ROOT / f"client/public/sprites/props/{sd}/props.json").read_text(encoding="utf-8")))

    def entry(name, w, h, ax, ay, sh):
        return {"file": f"{name}.png", "width": w, "height": h, "anchor": {"x": ax, "y": ay}, "shadowWidth": sh}

    hires_report = []
    for n, p in sorted(man.items()):
        assert n not in game_sets, f"ชื่อ {n} ซ้ำกับชุดของเกมเดิม"
        base = Image.open(SRC / "props" / f"{n}.png").convert("RGBA")
        assert base.size == (p["w"], p["h"])
        (pdir / f"{n}.png").write_bytes((SRC / "props" / f"{n}.png").read_bytes())
        meta[n] = entry(n, p["w"], p["h"], p["ax"], p["ay"], p["sh"])
        hi = Image.open(SRC / "props_hires" / f"{n}.png").convert("RGBA")
        assert hman[n]["base"] == {k: p[k] for k in ("w", "h", "ax", "ay", "sh")} and hi.size == (hman[n]["hires"]["w"], hman[n]["hires"]["h"])
        aligned, clipped, iou = align_hires(base, hi)
        aligned.save(hdir / f"{n}.png", optimize=True)
        hires_report.append((n, clipped, iou))
    for n, p in sorted(bman.items()):
        tgt = RENAME.get(n, n)
        assert tgt not in game_sets and tgt not in meta, f"ชื่อ {tgt} ซ้ำ"
        im = Image.open(SRC / "builder" / f"{n}.png")
        assert im.size == (p["w"], p["h"])
        (pdir / f"{tgt}.png").write_bytes((SRC / "builder" / f"{n}.png").read_bytes())
        meta[tgt] = entry(tgt, p["w"], p["h"], p["ax"], p["ay"], p["sh"])
    (pdir / "props.json").write_text(json.dumps(dict(sorted(meta.items())), ensure_ascii=False, indent=1), encoding="utf-8")
    bad_clip = [r for r in hires_report if r[1] > 0]
    print(f"ชุด {SET_ID}: {len(meta)} ชนิด (ซิป {len(man)} + builder {len(bman)}) · hires {len(hires_report)} ชิ้น ล้นผ้าใบ {len(bad_clip)} ชิ้น · IoU ต่ำสุด {min(r[2] for r in hires_report):.2f} เฉลี่ย {sum(r[2] for r in hires_report) / len(hires_report):.2f}")
    for n, c, i in bad_clip: print(f"  ล้นผ้าใบ {n}: {c} พิกเซล")

    PROP_SIZE = {k: {"width": v["width"], "height": v["height"]} for k, v in {**game_sets, **meta}.items()}
    v2_keys = json.loads((ROOT / "client/public/sprites/props/v2/props.json").read_text(encoding="utf-8")).keys()
    NOT_SOLID = {k for k in v2_keys if k.startswith(("dock-", "stairs-", "ramp-"))} | {
        "flowers-yellow", "flowers-pink", "tall-grass", "fern", "seashell", "starfish", "stepping-stone", "rice-straw", "morning-glory", "lotus", "pier", "pier-plank"}

    # ---- ของตั้ง
    final_props = []
    for i, p in enumerate(layout_src["props"]):
        name = RENAME.get(p["name"], p["name"])
        if name not in PROP_SIZE:
            raise SystemExit(f"ไม่พบชนิดของตั้ง {name} (ต้นฉบับ {p['name']})")
        out = {"name": name, "x": p["x"], "y": p["y"]}
        if p.get("flipX"): out["flipX"] = True
        sc = round(float(p.get("scale", 1.0)), 2)
        if sc != 1: out["scale"] = sc
        if p.get("solid") is False or is_flat(name): out["solid"] = False
        final_props.append(out)
    print(f"ของตั้ง {len(final_props)} ชิ้น · {len({p['name'] for p in final_props})} ชนิด · solid:false {sum(1 for p in final_props if p.get('solid') is False)} ชิ้น")

    # ---- ตรวจเดินถึง (กฎฐานเดียวกับ shared/map.ts; ผลจริงตรวจซ้ำด้วยเทสต์ tools/test_pa_chai_len.ts)
    sim_blocked, owner = set(), {}
    for idx, p in enumerate(final_props):
        if p["name"] in NOT_SOLID or p.get("solid") is False: continue
        sc = min(3.0, max(0.3, p.get("scale", 1.0)))
        w = PROP_SIZE[p["name"]]["width"] * sc
        if w < T / 2: continue
        half, rows, py = w * 0.35, (2 if w > T * 3 else 1), int((p["y"] - 1) // T)
        for yy in range(py - rows + 1, py + 1):
            for xx in range(int((p["x"] - half) // T), int((p["x"] + half - 1) // T) + 1):
                if 0 <= xx < W and 0 <= yy < H: sim_blocked.add((xx, yy)); owner.setdefault((xx, yy), []).append(idx)
    openc = lambda x, y: ok(x, y) and (x, y) not in sim_blocked
    seen, stack = {(sx, sy)}, [(sx, sy)]
    while stack:
        cx, cy = stack.pop()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            n = (cx + dx, cy + dy)
            if n not in seen and openc(*n): seen.add(n); stack.append(n)
    total = sum(r.count("1") for r in walk)
    print(f"เดินถึงจาก start {len(seen)}/{total} · ถูกฐานของตั้งทับ {len(sim_blocked & {(x, y) for y in range(H) for x in range(W) if ok(x, y)})} ช่อง")
    for nm, e in (("ใต้", EXIT_SOUTH), ("เหนือ", EXIT_NORTH)):
        x0, y0, x1, y1 = e["cells"]
        cells = [(x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1) if ok(x, y)]
        print(f"ทางออก{nm} → {e['to']}: ช่องเดินได้ {len(cells)} · เดินถึง {sum(c in seen for c in cells)} ({[c[0] for c in cells if c in seen]})")
        assert any(c in seen for c in cells), f"ทางออก{nm}ไม่มีช่องที่เดินถึง"
    assert all(openc(*c) and c in seen for c in (ENTRY_SOUTH, ENTRY_NORTH)), "จุดเข้าเดินไม่ถึง"

    # ---- ขั้น B: เขตมอน (ตรวจเดินถึง ไม่ซ้อนกัน ไม่ทับจุดเกิด/จุดเข้า/ทางออก/ค่ายนายพราน)
    spawns, taken = [], {}
    cells_of = lambda x0, y0, x1, y1: [(x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)]
    guard = {(sx, sy), ENTRY_SOUTH, ENTRY_NORTH}
    for e in (EXIT_SOUTH, EXIT_NORTH): guard |= set(cells_of(*e["cells"]))
    camp = set(cells_of(*CAMP))
    # จำแนกน้ำ/บกจากสีพื้นกลางช่อง (16×16 px): น้ำ = ฟ้า-เขียวอมน้ำเงิน (B > R+12 และ G > R+5) · ผลทุกช่องเขียนที่ land_water.txt (W = น้ำ, L = บก) ให้เทสต์อ่าน
    gimg = g.convert("RGB")
    def is_water(x, y):
        r, gg, bb = gimg.crop((x * T + 8, y * T + 8, x * T + 24, y * T + 24)).resize((1, 1), Image.BOX).getpixel((0, 0))
        return bb > r + 12 and gg > r + 5
    lw = ["".join("W" if is_water(x, y) else "L" for x in range(W)) for y in range(H)]
    (SRC / "land_water.txt").write_bytes(("\n".join(lw) + "\n").encode("ascii"))
    print("ขั้น B: เขตมอน (เดินถึง = ช่องเดินได้ที่ไม่ถูกของทับและเดินถึงจากจุดเกิด)")
    for slug, cnt, x0, y0, x1, y1 in SPAWNS:
        assert 0 <= x0 <= x1 < W and 0 <= y0 <= y1 < H, f"เขต {slug} นอกแมพ"
        zc = set(cells_of(x0, y0, x1, y1))
        assert not (zc & guard), f"เขต {slug} ทับจุดเกิด/จุดเข้า/ทางออก {sorted(zc & guard)[:3]}"
        assert not (zc & camp), f"เขต {slug} ทับค่ายนายพราน"
        for other, oc in taken.items(): assert not (zc & oc), f"เขต {slug} ซ้อนกับ {other}"
        taken[slug] = zc
        reach = sum(1 for c in zc if c in seen)
        assert reach / cnt >= MIN_CELLS_PER_MOB, f"เขต {slug}: เดินถึง {reach} ช่อง / {cnt} ตัว < {MIN_CELLS_PER_MOB} ช่องต่อตัว"
        dmin = min(max(abs(x - sx), abs(y - sy)) for x, y in zc if (x, y) in seen)
        land = sum(1 for c in zc if c in seen and lw[c[1]][c[0]] == "L") / reach
        assert land >= LAND_MIN.get(slug, 0), f"เขต {slug}: บก {land:.0%} < {LAND_MIN[slug]:.0%}"
        print(f"  {slug:16s} x{cnt} ({x0},{y0})-({x1},{y1}) เดินถึง {reach:3d} = {reach / cnt:5.1f} ช่องต่อตัว · บก {land:.0%} · ใกล้จุดเกิดสุด {dmin} ช่อง")
        spawns.append({"monster": slug, "count": cnt, "x": x0 * T, "y": y0 * T, "w": (x1 - x0 + 1) * T, "h": (y1 - y0 + 1) * T})

    # ---- ผัง
    ban = json.loads((ROOT / "shared/data/maps/ban-pak-ao.json").read_text(encoding="utf-8"))
    ex = lambda e: {"to": e["to"], "entry": e["entry"], "label": e["label"], "x": e["cells"][0] * T, "y": e["cells"][1] * T,
                    "w": (e["cells"][2] - e["cells"][0] + 1) * T, "h": (e["cells"][3] - e["cells"][1] + 1) * T}
    c = lambda cell: {"x": cell[0] * T + T // 2, "y": cell[1] * T + T // 2}
    layout = {"id": MAP_ID, "name": MAP_NAME, "width": W, "height": H, "tile": T, "legend": ban["legend"],
              "terrain": ["".join("G" if ch == "1" else "W" for ch in r) for r in walk],
              "props": final_props, "blocked": [], "bridge": [], "start": c((sx, sy)),
              "entries": [{"name": "south", **c(ENTRY_SOUTH)}, {"name": "north", **c(ENTRY_NORTH)}],
              "exits": [ex(EXIT_SOUTH), ex(EXIT_NORTH)], "npcs": NPCS, "spawns": spawns}
    (ROOT / f"shared/data/maps/{MAP_ID}.json").write_text(json.dumps(layout, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"เขียน shared/data/maps/{MAP_ID}.json {W}x{H} · props {len(final_props)} · exits {len(layout['exits'])} · entries {len(layout['entries'])} · spawns {len(spawns)} · npcs {len(NPCS)}")

    if "--sim-image" in sys.argv:   # ภาพวินิจฉัย: เดินถึง=เขียว เดินได้แต่ถูกของขวาง/ตัดขาด=แดง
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
    ap.add_argument("--layout"); ap.add_argument("--ground"); ap.add_argument("--pack"); ap.add_argument("--hires"); ap.add_argument("--builder")
    ap.add_argument("--sim-image")
    a, _ = ap.parse_known_args()
    if a.import_sources:
        for k in ("layout", "ground", "pack", "hires", "builder"):
            if not getattr(a, k): raise SystemExit(f"--import-sources ต้องมี --{k}")
        import_sources(a)
    else:
        build()
