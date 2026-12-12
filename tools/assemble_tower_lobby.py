"""ประกอบแมพ tower-lobby (ล็อบบี้รอเข้าหอคอย 100 ชั้น · ผัง "tower-market-lobby") 48×32 ช่อง (1536×1024 px) — ผู้ใช้ส่งผัง + เครื่องมือสร้างแมพ 2026-10-25

    python tools/assemble_tower_lobby.py --import-sources --layout <lotus-landing-map (2).json> --builder <market_lobby_builder.html> --ground <ภาพพื้น 1536×1024>
        นำเข้าต้นฉบับครั้งเดียว → art/_incoming/map/tower-lobby/ (ผัง + พื้น webp + ภาพของตั้งชุดตลาด lb-main → ชุด mk)
    python tools/assemble_tower_lobby.py
        ประกอบ (ห้ามแก้ผลลัพธ์ตรง ๆ แก้ที่สคริปต์นี้): shared/data/maps/tower-lobby.json · client/public/maps/tower-lobby/ground.webp · sprites/props/mk/
ผู้ใช้สั่ง: "หน้า lobby รอเข้าหอคอย เมื่อกดปุ่มหอคอยจะวาปมาที่นี่" · บันไดเหนือ "ขึ้นหอคอย" (ผัง to=tower-floor-1) = เปิดหน้าต่างหอคอย (TOWER_ID)
บันไดใต้ = กลับนครสุวรรณ (จุดเกิดเมือง newchar · ผังไม่มีทางออกนี้ เพิ่มให้มีทางกลับ) · ของชุดหอคอย tw-* ใช้ภาพชุด tw เดิม (tools/assemble_tower_arena.py)
"""
import argparse, base64, io, json, shutil, sys
from pathlib import Path

from PIL import Image

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "art/_incoming/map/tower-lobby"
T = 32
MAP_ID = "tower-lobby"
MAP_NAME = "ล็อบบี้หอคอย"
SET_ID = "mk"   # ของตั้งชุดตลาด (ชื่อ lb-* ใน builder · คนละภาพกับชุด lb ของล็อบบี้ดันเจี้ยน ชื่อไม่ชนกัน)
SIZE = (1536, 1024)
W, H = 48, 32
NOT_SOLID = {"tw-banner"}   # ธงติดขอบ: เดินผ่านได้
NPC_ID: dict = {}
EXIT_TO = {"tower-floor-1": "tower"}   # shared/tower.ts TOWER_ID: บันไดเหนือเปิดหน้าต่างหอคอย (server/src/MapRoom.ts advance)
SOUTH_EXIT = {"to": "nakhon-suwan", "entry": "newchar", "label": "กลับนครสุวรรณ", "x": 704, "y": 992, "w": 160, "h": 32}
TW_PROPS = ROOT / "client/public/sprites/props/tw/props.json"   # ของชุดหอคอยที่ผังใช้ร่วม


def read_builder(path):
    html = Path(path).read_text(encoding="utf-8")
    data, _ = json.JSONDecoder().raw_decode(html[html.index("const DATA = ") + len("const DATA = "):])
    return data


def import_sources(a):
    SRC.mkdir(parents=True, exist_ok=True)
    layout = json.loads(Path(a.layout).read_text(encoding="utf-8"))
    assert layout["map"] == "tower-market-lobby" and layout["size"] == list(SIZE) and layout["cell"] == T, "ไฟล์ผังไม่ตรงแมพ/ขนาด"
    shutil.copyfile(a.layout, SRC / "layout48x32.json")
    data = read_builder(a.builder)
    g = Image.open(a.ground).convert("RGB")   # ภาพพื้นที่ผู้ใช้ส่ง (png คมกว่า jpeg ใน builder)
    assert g.size == SIZE, "ภาพพื้นขนาดไม่ใช่ 1536×1024"
    g.save(SRC / "ground_1536x1024.webp", "WEBP", quality=88, method=6)
    (SRC / "builder").mkdir(exist_ok=True)
    out = []
    for p in data["props"]:
        if p.get("set") != "lb-main": continue   # ชุดตลาด · ชุด tw ใช้ของเดิม
        png = base64.b64decode(p["img"].split(",", 1)[1])
        assert Image.open(io.BytesIO(png)).size == (p["w"], p["h"]), p["name"]
        (SRC / "builder" / f"{p['name']}.png").write_bytes(png)
        out.append({k: p[k] for k in ("name", "set", "w", "h", "ax", "ay", "sh")})
    (SRC / "builder_props.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"นำเข้าแล้ว: ของตั้ง {len(out)} ชนิด · ground {(SRC / 'ground_1536x1024.webp').stat().st_size / 1e6:.2f} MB")


def build():
    L = json.loads((SRC / "layout48x32.json").read_text(encoding="utf-8"))
    walk = L["walk"]
    assert (len(walk[0]), len(walk)) == (W, H) and all(len(r) == W for r in walk) and all(set(r) <= {"0", "1"} for r in walk)
    ok = lambda x, y: 0 <= x < W and 0 <= y < H and walk[y][x] == "1"
    START = tuple(L["start"])
    assert ok(*START), "จุดเกิด (start) ไม่ใช่ช่องเดินได้"

    out_dir = ROOT / "client/public/maps" / MAP_ID
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "ground.webp").write_bytes((SRC / "ground_1536x1024.webp").read_bytes())

    pdir = ROOT / "client/public/sprites/props" / SET_ID
    pdir.mkdir(parents=True, exist_ok=True)
    hdir = ROOT / "client/public/sprites/props/hires"
    meta = {}
    for p in json.loads((SRC / "builder_props.json").read_text(encoding="utf-8")):
        n = p["name"]
        (pdir / f"{n}.png").write_bytes((SRC / "builder" / f"{n}.png").read_bytes())
        (hdir / f"{n}.png").write_bytes((SRC / "builder" / f"{n}.png").read_bytes())   # scale ≠ 1: เกมย่อ/ขยายจากต้นฉบับนี้
        meta[n] = {"file": f"{n}.png", "width": p["w"], "height": p["h"], "anchor": {"x": p["ax"], "y": p["ay"]}, "shadowWidth": p["sh"]}
    (pdir / "props.json").write_text(json.dumps(dict(sorted(meta.items())), ensure_ascii=False, indent=1), encoding="utf-8")
    meta.update({k: v for k, v in json.loads(TW_PROPS.read_text(encoding="utf-8")).items() if k not in meta})   # ขนาดของชุด tw (คิดฐานขวางทาง)

    cc = lambda c: {"x": c[0] * T + T // 2, "y": c[1] * T + T // 2}
    props_out, dummies = [], []
    for p in L["props"]:
        n = p["name"]
        if n not in meta: raise SystemExit(f"ไม่พบชนิดของตั้ง {n}")
        sc = round(float(p.get("scale", 1.0)), 2)
        item = {"name": n, "x": p["x"], "y": p["y"]}
        if p.get("flipX"): item["flipX"] = True
        if sc != 1: item["scale"] = sc
        if p.get("solid") is False or n in NOT_SOLID: item["solid"] = False
        props_out.append(item)

    # ตรวจเดินถึง (กฎฐานเดียวกับ shared/map.ts)
    blocked = set()
    for p in props_out:
        if p.get("solid") is False: continue
        sc = min(3.0, max(0.3, p.get("scale", 1.0)))
        w = meta[p["name"]]["width"] * sc
        if w < T / 2: continue
        half, rows, py = w * 0.35, (2 if w > T * 3 else 1), int((p["y"] - 1) // T)
        for yy in range(py - rows + 1, py + 1):
            for xx in range(int((p["x"] - half) // T), int((p["x"] + half - 1) // T) + 1):
                if 0 <= xx < W and 0 <= yy < H: blocked.add((xx, yy))
    openc = lambda x, y: ok(x, y) and (x, y) not in blocked
    seen, stack = {START}, [START]
    while stack:
        cx, cy = stack.pop()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            n_ = (cx + dx, cy + dy)
            if n_ not in seen and openc(*n_): seen.add(n_); stack.append(n_)
    total = sum(r.count("1") for r in walk)
    print(f"เดินถึงจาก start {len(seen)}/{total} ช่อง")
    exits = [{**{k: e[k] for k in ("to", "entry", "label", "x", "y", "w", "h")}, "to": EXIT_TO.get(e["to"], e["to"])} for e in L["exits"]] + [SOUTH_EXIT]
    for e in exits:   # ทางออกต้องเดินถึง
        cells = [(x, y) for y in range(e["y"] // T, (e["y"] + e["h"] - 1) // T + 1) for x in range(e["x"] // T, (e["x"] + e["w"] - 1) // T + 1)]
        near = any((x + dx, y + dy) in seen for x, y in cells for dx in (-1, 0, 1) for dy in (-1, 0, 1))
        print(f"  ทางออก {e['label']} → {e['to']}: {'เดินถึง' if near else 'เดินไม่ถึง!'}")

    ban = json.loads((ROOT / "shared/data/maps/ban-pak-ao.json").read_text(encoding="utf-8"))
    layout = {"id": MAP_ID, "name": MAP_NAME, "width": W, "height": H, "tile": T, "legend": ban["legend"],
              "terrain": ["".join("G" if ch == "1" else "W" for ch in r) for r in walk],
              "props": props_out, "blocked": [], "bridge": [], "start": cc(START),
              "entries": [{"name": e["name"], "x": e["x"], "y": e["y"]} for e in L["entries"]],
              "exits": exits,
              "dummies": dummies, "npcs": [{"npc": NPC_ID[n["id"]], **cc((n["x"], n["y"]))} for n in L["npcs"]], "spawns": []}
    (ROOT / f"shared/data/maps/{MAP_ID}.json").write_text(json.dumps(layout, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"เขียน shared/data/maps/{MAP_ID}.json {W}x{H} · props {len(props_out)} · exits {len(layout['exits'])} · entries {len(layout['entries'])}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--import-sources", action="store_true")
    ap.add_argument("--layout"); ap.add_argument("--builder"); ap.add_argument("--ground")
    a, _ = ap.parse_known_args()
    if a.import_sources:
        if not (a.layout and a.builder and a.ground): raise SystemExit("--import-sources ต้องมี --layout --builder --ground")
        import_sources(a)
    else:
        build()
