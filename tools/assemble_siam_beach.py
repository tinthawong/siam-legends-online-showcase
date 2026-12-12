"""นำเข้าแมพ siam-beach (หาดสยาม · แมพพักผ่อน ไม่มีมอน ไม่มี NPC · ผู้ใช้ส่ง 2026-10-21) จากเครื่องมือสร้างแมพ (map-builder v2 · 96×64)

    python tools/assemble_siam_beach.py --import-sources --layout "<siam-bay-map (16).json>" --builder "<map-builder-siam-bay_hawaii3.html>"
        (ทำครั้งเดียว: คัดลอกต้นฉบับเข้า art/_incoming/map/siam-beach/ — อ่านไฟล์ต้นทางอย่างเดียว) · ไฟล์ผังจาก builder ชื่อแมพภายใน "siam-bay"
    python tools/assemble_siam_beach.py [--sim-image ภาพวินิจฉัย.png]
        (ประกอบจากต้นฉบับใน art/_incoming/map/siam-beach/ → เขียนไฟล์เกม รันซ้ำได้ผลเดิมทุกไบต์)

เขียน (ห้ามแก้ตรง ๆ แก้ที่สคริปต์นี้):
  shared/data/maps/siam-beach.json · client/public/maps/siam-beach/ground.webp (ภาพพื้นที่ฝังใน builder ไบต์เดิม · เกมยืดเต็มแมพ)
  client/public/sprites/props/sb/<ชนิด>.png + props.json (ชุด sb: ชื่อขึ้นต้น sb- กันชนชื่อกับชุดอื่น ภาพจาก builder ขนาดเดิม)

กติกา (แบบเดียวกับ tools/assemble_nakhon_suwan.py):
- ความจริงของการเดิน = walk ในไฟล์ (1 = เดินได้) → terrain G / W · decal-/decor- และของบนสะพานท่าเรือ (WALK_THROUGH) = solid:false
- ทางออก: ขอบขวา (คอลัมน์ 94–95 แถว 28–35) → ban-pak-ao (จุดเข้า west ของบ้านปากอ่าว) · จุดเข้า east = ฝั่งขวาของหาด (มาจากบ้านปากอ่าว)
- ไม่มีเขตมอน ไม่มี NPC (ผู้ใช้เลือก 2026-10-21)
"""
import argparse, base64, io, json, sys
from pathlib import Path

from PIL import Image

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "art/_incoming/map/siam-beach"
SPAWN = (50, 29)   # ช่องจุดเกิด/จุดเข้า (ผู้ใช้ชี้ในภาพ 2026-10-21)
T = 32
MAP_ID = "siam-beach"
MAP_NAME = "หาดสยาม"
SRC_MAP_NAME = "siam-bay"   # ชื่อแมพภายในไฟล์ผังของ builder
SET_ID = "sb"
PREFIX = "sb-"
GROUND = "ground_src.webp"
LAYOUT = "siam-beach-map.json"


# ของบนสะพานท่าเรือกลางหาด (สะพานกว้าง 1 ช่อง): เดินทะลุได้ ไม่งั้นโคมไฟ/ตอหลัก/ศาลาปลายท่าตัดทางเดินทั้งสะพาน (เหมือน ns-pier-sala ของนครสุวรรณ)
WALK_THROUGH = {"bch-bridge-lantern", "bch-pier-stub", "bch-pier-sala"}


def is_flat(name: str) -> bool:
    return name.startswith(("decor-", "decal-"))


def read_builder(path):
    html = Path(path).read_text(encoding="utf-8")
    data, _ = json.JSONDecoder().raw_decode(html[html.index("const DATA = ") + len("const DATA = "):])
    return data


def import_sources(a):
    SRC.mkdir(parents=True, exist_ok=True)
    layout = json.loads(Path(a.layout).read_text(encoding="utf-8"))
    assert layout["map"] == SRC_MAP_NAME and layout["cell"] == T, f"ไฟล์ผังไม่ใช่ {SRC_MAP_NAME}"
    SIZE = tuple(layout["size"])
    assert (len(layout["walk"][0]), len(layout["walk"])) == (SIZE[0] // T, SIZE[1] // T), "size/walk ไม่ตรงกัน"
    (SRC / LAYOUT).write_text(json.dumps(layout, ensure_ascii=False, indent=1), encoding="utf-8")
    data = read_builder(a.builder)
    raw = base64.b64decode(data["ground"].split(",", 1)[1])
    g = Image.open(io.BytesIO(raw))
    assert g.size[0] * SIZE[1] == g.size[1] * SIZE[0], f"ภาพพื้นใน builder {g.size} สัดส่วนไม่ตรงแมพ {SIZE}"
    (SRC / GROUND).write_bytes(raw)
    bmeta = {p["name"]: p for p in data["props"]}
    used = sorted({p["name"] for p in layout["props"]})
    missing = [n for n in used if n not in bmeta]
    assert not missing, f"ชนิดของตั้งที่ไม่มีภาพใน builder: {missing}"
    (SRC / "builder").mkdir(exist_ok=True)
    out = []
    for n in used:
        p = bmeta[n]
        png = base64.b64decode(p["img"].split(",", 1)[1])
        im = Image.open(io.BytesIO(png)); assert im.size == (p["w"], p["h"]), n
        (SRC / "builder" / f"{n}.png").write_bytes(png)
        out.append({k: p[k] for k in ("name", "set", "w", "h", "ax", "ay", "sh")})
    (SRC / "builder_props.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    (SRC / "README_import.txt").write_text(
        f"ต้นฉบับแมพ {MAP_ID} ({MAP_NAME}) นำเข้าด้วย tools/assemble_siam_beach.py --import-sources\n"
        f"{LAYOUT} = layout จาก map-builder v2 ({SIZE[0] // T}x{SIZE[1] // T} · ชื่อภายใน {SRC_MAP_NAME}) · {GROUND} = พื้นที่ฝังใน builder (ไบต์เดิม)\n"
        f"builder/ = ภาพของตั้งที่แมพใช้ {len(used)} ชนิด (ขนาดเดิม) · builder_props.json = ขนาด/จุดยึด/เงา\n", encoding="utf-8")
    print(f"นำเข้าแล้ว: แมพ {SIZE} · ของตั้ง {len(used)} ชนิด · ground {g.size} {(SRC / GROUND).stat().st_size / 1e6:.2f} MB")


def build():
    src = json.loads((SRC / LAYOUT).read_text(encoding="utf-8"))
    walk = src["walk"]
    W, H = src["size"][0] // T, src["size"][1] // T
    assert (len(walk[0]), len(walk)) == (W, H) and all(len(r) == W and set(r) <= {"0", "1"} for r in walk)
    ok = lambda x, y: 0 <= x < W and 0 <= y < H and walk[y][x] == "1"
    sx, sy = src["start"]   # จุดเริ่มใน builder: ใช้หาช่องที่เดินถึง (จุดเกิดจริงคือ SPAWN)
    assert ok(sx, sy), "start ไม่ใช่ช่องเดินได้"

    g = Image.open(SRC / GROUND)
    assert g.size[0] * H == g.size[1] * W, f"ภาพพื้น {g.size} สัดส่วนไม่ตรงแมพ {W}×{H}"
    out_dir = ROOT / "client/public/maps" / MAP_ID
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "ground.webp").write_bytes((SRC / GROUND).read_bytes())
    print(f"ground.webp {g.width}x{g.height} (เกมยืดเป็น {W * T}x{H * T}) {(out_dir / 'ground.webp').stat().st_size / 1e6:.2f} MB")

    pdir = ROOT / "client/public/sprites/props" / SET_ID
    pdir.mkdir(parents=True, exist_ok=True)
    meta = {}
    for p in sorted(json.loads((SRC / "builder_props.json").read_text(encoding="utf-8")), key=lambda q: q["name"]):
        n, tgt = p["name"], PREFIX + p["name"]
        assert Image.open(SRC / "builder" / f"{n}.png").size == (p["w"], p["h"])
        (pdir / f"{tgt}.png").write_bytes((SRC / "builder" / f"{n}.png").read_bytes())
        meta[tgt] = {"file": f"{tgt}.png", "width": p["w"], "height": p["h"], "anchor": {"x": p["ax"], "y": p["ay"]}, "shadowWidth": p["sh"]}
    (pdir / "props.json").write_text(json.dumps(dict(sorted(meta.items())), ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"ชุด {SET_ID}: {len(meta)} ชนิด")

    final_props = []
    for p in src["props"]:
        name = PREFIX + p["name"]
        if name not in meta: raise SystemExit(f"ไม่พบชนิดของตั้ง {name}")
        out = {"name": name, "x": p["x"], "y": p["y"]}
        if p.get("flipX"): out["flipX"] = True
        sc = round(float(p.get("scale", 1.0)), 2)
        if sc != 1: out["scale"] = sc
        if p.get("solid") is False or is_flat(p["name"]) or p["name"] in WALK_THROUGH: out["solid"] = False
        final_props.append(out)

    # ---- ตรวจเดินถึง (กฎฐานเดียวกับ shared/map.ts · ผลจริงตรวจซ้ำด้วยเทสต์)
    sim_blocked = set()
    for p in final_props:
        if p.get("solid") is False: continue
        sc = min(3.0, max(0.3, p.get("scale", 1.0)))
        w = meta[p["name"]]["width"] * sc
        if w < T / 2: continue
        half, rows, py = w * 0.35, (2 if w > T * 3 else 1), int((p["y"] - 1) // T)
        for yy in range(py - rows + 1, py + 1):
            for xx in range(int((p["x"] - half) // T), int((p["x"] + half - 1) // T) + 1):
                if 0 <= xx < W and 0 <= yy < H: sim_blocked.add((xx, yy))
    openc = lambda x, y: ok(x, y) and (x, y) not in sim_blocked
    seen, stack = {(sx, sy)}, [(sx, sy)]
    while stack:
        cx, cy = stack.pop()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            n = (cx + dx, cy + dy)
            if n not in seen and openc(*n): seen.add(n); stack.append(n)
    total = sum(r.count("1") for r in walk)
    print(f"เดินถึงจาก start {len(seen)}/{total}")

    exits = [{"to": "ban-pak-ao", "entry": "west", "label": "บ้านปากอ่าว", "x": 94 * T, "y": 28 * T, "w": 2 * T, "h": 8 * T}]   # ขอบขวาหาด ↔ ขอบซ้ายบ้านปากอ่าว (ผู้ใช้เลือก 2026-10-21)
    exit_cells = {(x, y) for e in exits for y in range(e["y"] // T, (e["y"] + e["h"]) // T) for x in range(e["x"] // T, (e["x"] + e["w"]) // T)}
    for e in exits:
        reach = [c for c in exit_cells if c in seen]
        print(f"ทางออก → {e['to']}: ช่องเดินถึง {len(reach)}")
        assert reach, "ทางออกไม่มีช่องที่เดินถึง"

    def near_open(c):
        return min(((abs(x - c[0]) + abs(y - c[1]), (x, y)) for (x, y) in seen if openc(x, y) and (x, y) not in exit_cells), default=(0, c))[1]
    cc = lambda cell: {"x": cell[0] * T + T // 2, "y": cell[1] * T + T // 2}
    spawn = near_open(SPAWN)   # จุดเกิด + จุดเข้าจากบ้านปากอ่าว = หน้าบาร์ระหว่างมะพร้าวสองต้น เหนือสะพานท่าเรือ (ผู้ใช้ชี้ 2026-10-21)
    entries = [{"name": "east", **cc(spawn)}]
    print(f"จุดเกิด/จุดเข้า east {spawn}")

    ban = json.loads((ROOT / "shared/data/maps/ban-pak-ao.json").read_text(encoding="utf-8"))
    layout = {"id": MAP_ID, "name": MAP_NAME, "width": W, "height": H, "tile": T, "legend": ban["legend"],
              "terrain": ["".join("G" if ch == "1" else "W" for ch in r) for r in walk],
              "props": final_props, "blocked": [], "bridge": [], "start": cc(spawn),
              "entries": entries, "exits": exits, "npcs": [], "spawns": []}
    (ROOT / f"shared/data/maps/{MAP_ID}.json").write_text(json.dumps(layout, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"เขียน shared/data/maps/{MAP_ID}.json {W}x{H} · props {len(final_props)}")

    if "--sim-image" in sys.argv:
        from PIL import ImageDraw
        dbg = g.convert("RGBA").resize((W * T, H * T), Image.LANCZOS)
        ov = Image.new("RGBA", dbg.size, (0, 0, 0, 0)); od = ImageDraw.Draw(ov)
        for yy in range(H):
            for xx in range(W):
                if (xx, yy) in exit_cells: od.rectangle([xx * T, yy * T, xx * T + T - 1, yy * T + T - 1], fill=(0, 0, 255, 110))
                elif (xx, yy) in seen: od.rectangle([xx * T, yy * T, xx * T + T - 1, yy * T + T - 1], fill=(0, 255, 0, 50))
                elif ok(xx, yy): od.rectangle([xx * T, yy * T, xx * T + T - 1, yy * T + T - 1], fill=(255, 0, 0, 120))
        Image.alpha_composite(dbg, ov).convert("RGB").save(sys.argv[sys.argv.index("--sim-image") + 1])


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--import-sources", action="store_true")
    ap.add_argument("--layout"); ap.add_argument("--builder"); ap.add_argument("--sim-image")
    a, _ = ap.parse_known_args()
    if a.import_sources:
        if not (a.layout and a.builder): raise SystemExit("--import-sources ต้องมี --layout และ --builder")
        import_sources(a)
    else:
        build()
