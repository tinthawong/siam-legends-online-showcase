"""ประกอบแมพดวล 3 แมพ (id "duel-1" / "duel-2" / "duel-3") 96×64 ช่อง (3072×2048 px) · ผู้ใช้ส่งผัง + builder + ภาพ 2026-12-02 "อันนี้แมพสำหรับดวล เอาเข้าก่อน"
ยังไม่มีระบบดวล (ข่าว "เร็วๆ นี้... สนามดวล 1 ต่อ 1") → เอาแมพเข้าเกมอย่างเดียว ไม่มีทางเข้า/ทางออก/มอน/NPC · จุดเข้า red (ซ้าย) / blue (ขวา) ตามผังไว้ให้ระบบดวลใช้ภายหลัง
ผังไม่มีของตั้ง (props ว่าง) · พื้นจาก builder (ขนาดเต็มแมพ) · ช่องเดินได้ตาม walk ของผัง

    python tools/assemble_duel_maps.py --import-sources --layouts "<lotus-landing-map (14).json>" "<(16)>" "<(15)>" --builders <duel-1_builder.html> <duel-2_builder.html> <duel-3_builder.html>
    python tools/assemble_duel_maps.py
        ผล: shared/data/maps/duel-N.json · client/public/maps/duel-N/ground.webp
"""
import argparse, base64, io, json, shutil, sys
from pathlib import Path

from PIL import Image

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
T = 32
SIZE = (3072, 2048)
W, H = 96, 64
MAPS = {"duel-1": "ลานบัวทองลอยฟ้า", "duel-2": "เวทีมวยโบราณริมน้ำ", "duel-3": "ซากปราสาทหินกลางป่า"}   # ชื่อตาม duel_1v1_pack duel_rules.json
SRC = lambda mid: ROOT / "art/_incoming/map" / mid


def read_builder(path):
    html = Path(path).read_text(encoding="utf-8")
    data, _ = json.JSONDecoder().raw_decode(html[html.index("const DATA = ") + len("const DATA = "):])
    return data


def import_sources(a):
    for lp, bp in zip(a.layouts, a.builders):
        layout = json.loads(Path(lp).read_text(encoding="utf-8"))
        mid = layout["map"]
        assert mid in MAPS and layout["size"] == list(SIZE) and layout["cell"] == T, f"ไฟล์ผังไม่ตรงแมพ/ขนาด: {lp}"
        assert Path(bp).name.startswith(mid + "_"), f"builder {bp} ไม่ใช่ของ {mid}"
        d = SRC(mid); d.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(lp, d / "layout96x64.json")
        g = Image.open(io.BytesIO(base64.b64decode(read_builder(bp)["ground"].split(",", 1)[1]))).convert("RGB")
        assert g.size == SIZE, f"ภาพพื้น {mid} ไม่ใช่ {SIZE}"
        g.save(d / "ground_3072x2048.png")
        print(f"นำเข้าแล้ว {mid}")


def build_one(mid):
    L = json.loads((SRC(mid) / "layout96x64.json").read_text(encoding="utf-8"))
    walk = L["walk"]
    assert (len(walk[0]), len(walk)) == (W, H) and all(len(r) == W for r in walk) and all(set(r) <= {"0", "1"} for r in walk)
    assert not L["props"] and not L["exits"] and not L.get("zones") and not L.get("npcs"), f"{mid}: ผังมีของตั้ง/ทางออก/มอน (สคริปต์นี้ยังไม่รองรับ)"
    ok = lambda x, y: 0 <= x < W and 0 <= y < H and walk[y][x] == "1"
    START = tuple(L["start"])
    assert ok(*START), f"{mid}: จุดเกิด (start) ไม่ใช่ช่องเดินได้"
    seen, stack = {START}, [START]
    while stack:
        cx, cy = stack.pop()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            n_ = (cx + dx, cy + dy)
            if n_ not in seen and ok(*n_): seen.add(n_); stack.append(n_)
    entries = [{"name": e["name"], "x": e["x"], "y": e["y"]} for e in L["entries"]]
    assert {e["name"] for e in entries} == {"red", "blue"}, f"{mid}: จุดเข้าต้องมี red/blue"
    for e in entries: assert (e["x"] // T, e["y"] // T) in seen, f"{mid}: จุดเข้า {e['name']} เดินไม่ถึงจาก start"
    total = sum(r.count("1") for r in walk)
    out_dir = ROOT / "client/public/maps" / mid
    out_dir.mkdir(parents=True, exist_ok=True)
    Image.open(SRC(mid) / "ground_3072x2048.png").convert("RGB").save(out_dir / "ground.webp", "WEBP", quality=86, method=6)
    ban = json.loads((ROOT / "shared/data/maps/ban-pak-ao.json").read_text(encoding="utf-8"))
    layout = {"id": mid, "name": MAPS[mid], "width": W, "height": H, "tile": T, "legend": ban["legend"],
              "terrain": ["".join("G" if ch == "1" else "W" for ch in r) for r in walk],
              "props": [], "blocked": [], "bridge": [], "start": {"x": START[0] * T + T // 2, "y": START[1] * T + T // 2},
              "entries": entries, "exits": [], "dummies": [], "npcs": [], "spawns": []}
    (ROOT / f"shared/data/maps/{mid}.json").write_text(json.dumps(layout, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"เขียน shared/data/maps/{mid}.json ({MAPS[mid]}) · เดินถึงจาก start {len(seen)}/{total} ช่อง · จุดเข้า {[e['name'] for e in entries]}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--import-sources", action="store_true")
    ap.add_argument("--layouts", nargs="*"); ap.add_argument("--builders", nargs="*")
    a = ap.parse_args()
    if a.import_sources:
        if not (a.layouts and a.builders and len(a.layouts) == len(a.builders)): raise SystemExit("--import-sources ต้องมี --layouts และ --builders จำนวนเท่ากัน")
        import_sources(a)
    for m in MAPS: build_one(m)
