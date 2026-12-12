"""นำเข้าลานบอสโลก 3 ลานจากเครื่องมือสร้างแมพ (map_builder_world_boss.zip ของผู้ใช้ · 2026-10-23)
    python tools/import_wb_arenas.py <โฟลเดอร์ที่แตก zip>
อ่าน DATA (ภาพพื้น webp 1536×1024 · mask ช่องเดิน · start) และ INIT_EXITS/INIT_ENTRIES จากไฟล์ map-builder-boss-<x>.html
เขียน shared/data/maps/world-boss-<x>.json (ผังแบบห้องเจ้าพยัคฆ์: G = เดินได้ W = เดินไม่ได้) + client/public/maps/world-boss-<x>/ground.webp
ไม่วางของประดับ (ผู้ใช้ยังไม่ได้วางในเครื่องมือ) · โซนบอส = ช่องเดินได้ที่ใกล้กลางลานที่สุด
"""
import base64, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = sys.argv[1]
ARENAS = {"erw": ("ลานฟ้าเอราวัณ", "wb-elephant"), "nag": ("บึงบัวนาคา", "wb-naga"), "tsk": ("ลานเพลิงลงกา", "wb-demon")}
CELL = 32


def js_obj(text, name):
    m = re.search(name + r"\s*=\s*(\[[^;]*\]);", text)
    return m.group(1) if m else "[]"


for key, (title, boss) in ARENAS.items():
    html = open(os.path.join(SRC, f"map-builder-boss-{key}.html"), encoding="utf8").read()
    i = html.index("const DATA = ") + len("const DATA = ")
    data, _ = json.JSONDecoder().raw_decode(html[i:])
    gw, gh = 48, 32
    mask = data["mask"]
    assert len(mask) == gh and all(len(r) >= gw for r in mask), (key, len(mask), len(mask[0]))
    terrain = ["".join("G" if r[x] == "1" else "W" for x in range(gw)) for r in mask[:gh]]
    walk = lambda x, y: 0 <= x < gw and 0 <= y < gh and terrain[y][x] == "G"
    # โซนบอส: ช่องเดินได้ใกล้กลางลานที่สุด (กล่อง 3×3 ช่อง)
    cx, cy = gw // 2, gh // 2 - 2
    best = min(((x, y) for y in range(gh) for x in range(gw) if walk(x, y)), key=lambda c: (c[0] - cx) ** 2 + (c[1] - cy) ** 2)
    start = data.get("start") or [24, 22]
    sx, sy = (start[0], start[1]) if isinstance(start, list) else (start["x"], start["y"])
    exits_js = js_obj(html, "INIT_EXITS")
    entries_js = js_obj(html, "INIT_ENTRIES")
    ex = re.findall(r"\{to:'([^']+)',entry:'([^']+)',label:'([^']+)',x0:(\d+),y0:(\d+),x1:(\d+),y1:(\d+)\}", exits_js)
    en = re.findall(r"\{name:'([^']+)',x:(\d+),y:(\d+)\}", entries_js)
    if en: sx, sy = int(en[0][1]), int(en[0][2])   # เกิดที่จุดเข้าด้านใต้ (start ในเครื่องมือชิดบอสเกินไป)
    layout = {
        "id": f"world-boss-{key}", "name": title, "width": gw, "height": gh, "tile": CELL,
        "legend": {"G": "grass", "S": "sand", "W": "water", "D": "dirt", "P": "paddy", "F": "forest"},
        "terrain": terrain, "props": [], "blocked": [], "bridge": [],
        "start": {"x": sx * CELL + CELL // 2, "y": sy * CELL + CELL // 2},
        "entries": [{"name": "start", "x": sx * CELL + CELL // 2, "y": sy * CELL + CELL // 2}] + [{"name": n, "x": int(x) * CELL + CELL // 2, "y": int(y) * CELL + CELL // 2} for n, x, y in en],
        "exits": [{"to": t, "entry": e, "label": lb, "x": int(x0) * CELL, "y": int(y0) * CELL, "w": (int(x1) - int(x0) + 1) * CELL, "h": (int(y1) - int(y0) + 1) * CELL} for t, e, lb, x0, y0, x1, y1 in ex],
        "npcs": [],
        "spawns": [{"monster": boss, "count": 0, "x": (best[0] - 1) * CELL, "y": (best[1] - 1) * CELL, "w": 3 * CELL, "h": 3 * CELL}],
    }
    out = os.path.join(ROOT, "shared", "data", "maps", f"world-boss-{key}.json")
    json.dump(layout, open(out, "w", encoding="utf8"), ensure_ascii=False)
    g = data["ground"]
    b64 = g.split(",", 1)[1]
    gdir = os.path.join(ROOT, "client", "public", "maps", f"world-boss-{key}")
    os.makedirs(gdir, exist_ok=True)
    open(os.path.join(gdir, "ground.webp"), "wb").write(base64.b64decode(b64))
    print(key, title, "walkable", sum(r.count("G") for r in terrain), "start", (sx, sy), "boss", best, "exits", len(ex), "entries", [n for n, _, _ in en])
