"""ประกอบแมพ lost-jungle-city (ทุ่งดินแดง Lv.80-100 · แมพที่ 7) 64×45 ช่อง (2048×1440 px)

    python tools/assemble_lost_city.py [--sim-image ภาพวินิจฉัย.png]
        ต้นฉบับ: art/_incoming/map/lost-city/ground_source.png (ภาพพื้นเปล่า 1499×1049 ที่ผู้ใช้ส่ง) + ground_source_sr2x.webp (ขยาย 2 เท่าด้วย tools/sr_upscale.py · มี = ใช้)
                 + layout64x45.json (ผังจาก map-builder v2: walk 1 = เดินได้ · props · start)
        ผลลัพธ์ (ห้ามแก้ตรง ๆ แก้ที่สคริปต์นี้ · รันซ้ำได้ผลเดิม):
          shared/data/maps/lost-jungle-city.json · client/public/maps/lost-jungle-city/ground.webp
ทางออก: มุมซ้ายบน → ป่าดิบชื้นน้ำตก (entry west) · ขอบขวา → เมืองโบราณร้าง (lost-jungle-city · entry west)
มอน 6 ชนิดของแมพที่ 7 (mob037–042): ปลวกยักษ์ หมาไนดุ ตะกวดเกราะแดง แร้งทุ่ง โกเลมดินลูกรัง ยักษ์นักมวย(บอส)
ของตกแต่ง: ชุด red-* (client/public/sprites/props/red · tools/slice_jc_props.py red) ชิ้นที่ไม่มีภาพจะข้ามและรายงาน
"""
import json, sys
from pathlib import Path

from PIL import Image, ImageFilter

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "art/_incoming/map/red-field"
T = 32
MAP_ID = "red-field"
LAYOUT_MAP = "red-earth-plains"
MAP_NAME = "ทุ่งดินแดง"
W, H = 64, 45
SHARP = dict(radius=0.8, percent=60, threshold=2)
PROP_SPRITES = ROOT / "client/public/sprites/props"
EXIT_W = {"to": "rainforest-waterfall", "entry": "west", "label": "ป่าดิบชื้นน้ำตก", "cells": (5, 0, 12, 1)}   # มุมซ้ายบน (ถนนหินขึ้นเหนือ)
EXIT_S = {"to": "lost-jungle-city", "entry": "west", "label": "เมืองโบราณร้าง", "cells": (63, 19, 63, 24)}   # ขอบขวา
ENTRY_WEST = (9, 4)     # มาจากป่าดิบชื้นน้ำตก (entry south ตามที่น้ำตกชี้มา)
ENTRY_SOUTH = (58, 21)  # มาจากเมืองโบราณร้าง (entry east ตามที่เมืองชี้มา)
MOBS = [
    ("giant-termite", 8, 10, 14, 26, 21),
    ("dhole", 8, 28, 8, 46, 14),
    ("red-armored-monitor", 6, 10, 25, 30, 32),
    ("field-vulture", 6, 34, 16, 52, 22),
    ("laterite-golem", 5, 36, 26, 54, 33),
    ("muay-thai-giant", 1, 32, 38, 46, 43),
]
MIN_CELLS_PER_MOB = 4


def build():
    layout_in = json.loads((SRC / "layout64x45.json").read_text(encoding="utf-8"))
    assert layout_in["map"] == LAYOUT_MAP and layout_in["size"] == [W * T, H * T] and layout_in["cell"] == T, "ไฟล์ผังไม่ตรงแมพ/ขนาด"
    walk = [[int(c) for c in r] for r in layout_in["walk"]]
    assert len(walk) == H and all(len(r) == W for r in walk)
    ok = lambda x, y: 0 <= x < W and 0 <= y < H and walk[y][x] == 1

    # ---- พื้น
    sr = SRC / "ground_source_sr2x.webp"
    g0 = Image.open(sr if sr.exists() else SRC / "ground_source.png").convert("RGB")
    assert abs(g0.width / g0.height - W / H) < 0.02, f"สัดส่วนภาพ {g0.size}"
    g = g0.resize((W * T, H * T), Image.LANCZOS).filter(ImageFilter.UnsharpMask(**SHARP if sr.exists() else dict(radius=1.3, percent=165, threshold=2)))
    out_dir = ROOT / "client/public/maps" / MAP_ID
    out_dir.mkdir(parents=True, exist_ok=True)
    g.save(out_dir / "ground.webp", "WEBP", quality=95, method=6)
    print(f"ground.webp {g.width}x{g.height} {(out_dir / 'ground.webp').stat().st_size / 1e6:.2f} MB ({'SR 2x' if sr.exists() else 'ขยายตรง'})")

    # ---- จุดเข้า: ย้ายไปช่องเดินได้ที่ใกล้ที่สุด
    def snap(c):
        if ok(*c): return c
        best = min(((x, y) for y in range(H) for x in range(W) if ok(x, y)), key=lambda q: (q[0] - c[0]) ** 2 + (q[1] - c[1]) ** 2)
        print(f"  จุดเข้า {c} เดินไม่ได้ → ย้ายไป {best}")
        return best
    global ENTRY_WEST, ENTRY_SOUTH
    ENTRY_WEST, ENTRY_SOUTH = snap(ENTRY_WEST), snap(ENTRY_SOUTH)
    START = tuple(layout_in["start"])
    assert ok(*START), "จุดเกิด (start) ในไฟล์ผังไม่ใช่ช่องเดินได้"

    # ---- เดินถึงจากจุดเกิด
    seen, stack = {START}, [START]
    while stack:
        cx_, cy_ = stack.pop()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            n = (cx_ + dx, cy_ + dy)
            if n not in seen and ok(*n): seen.add(n); stack.append(n)
    total = sum(map(sum, walk))
    print(f"เดินถึงจากจุดเกิด {len(seen)}/{total} ช่อง")
    assert ENTRY_WEST in seen and ENTRY_SOUTH in seen, "จุดเข้าเดินไม่ถึงจากจุดเกิด"
    cells_of = lambda a, b, c_, d: [(x, y) for y in range(b, d + 1) for x in range(a, c_ + 1)]
    for ex in (EXIT_W, EXIT_S):
        ec = [c for c in cells_of(*ex["cells"]) if ok(*c)]
        print(f"ทางออก → {ex['to']}: ช่องเดินได้ {len(ec)} · เดินถึง {sum(c in seen for c in ec)}")
        assert any(c in seen for c in ec), f"ทางออก {ex['to']} ไม่มีช่องที่เดินถึง"

    # ---- เขตมอน
    guard = {ENTRY_SOUTH, ENTRY_WEST, START} | set(cells_of(*EXIT_W["cells"])) | set(cells_of(*EXIT_S["cells"]))
    spawns, taken = [], {}
    for slug, cnt, x0, y0, x1, y1 in MOBS:
        zc = set(cells_of(x0, y0, x1, y1))
        assert not (zc & guard), f"เขต {slug} ทับจุดเข้า/ทางออก"
        for o, oc in taken.items(): assert not (zc & oc), f"เขต {slug} ซ้อนกับ {o}"
        taken[slug] = zc
        reach = sum(1 for c in zc if c in seen)
        assert reach / cnt >= MIN_CELLS_PER_MOB, f"เขต {slug}: เดินถึง {reach} ช่อง / {cnt} ตัว < {MIN_CELLS_PER_MOB}"
        print(f"  {slug:20s} x{cnt} ({x0},{y0})-({x1},{y1}) เดินถึง {reach:3d} = {reach / cnt:5.1f} ช่องต่อตัว")
        spawns.append({"monster": slug, "count": cnt, "x": x0 * T, "y": y0 * T, "w": (x1 - x0 + 1) * T, "h": (y1 - y0 + 1) * T})

    # ---- ของตกแต่ง
    known = {f.stem for d in PROP_SPRITES.iterdir() if d.is_dir() and d.name != "hires" for f in d.glob("*.png")}
    props_out, skipped, seen_p = [], {}, set()
    for pr in layout_in["props"]:
        if pr["name"] not in known:
            skipped[pr["name"]] = skipped.get(pr["name"], 0) + 1; continue
        key = (pr["name"], pr["x"], pr["y"], pr.get("scale", 1))
        if key in seen_p: continue
        seen_p.add(key)
        item = {"name": pr["name"], "x": pr["x"], "y": pr["y"]}
        if "scale" in pr: item["scale"] = pr["scale"]
        if pr.get("solid") is False: item["solid"] = False
        props_out.append(item)
    print(f"ของตกแต่ง {len(props_out)}/{len(layout_in['props'])} ชิ้น" + (f" · ข้าม {skipped}" if skipped else ""))

    ban = json.loads((ROOT / "shared/data/maps/ban-pak-ao.json").read_text(encoding="utf-8"))
    cc = lambda cell: {"x": cell[0] * T + T // 2, "y": cell[1] * T + T // 2}
    def ex_of(ex):
        a, b, c_, d = ex["cells"]
        return {"to": ex["to"], "entry": ex["entry"], "label": ex["label"], "x": a * T, "y": b * T, "w": (c_ - a + 1) * T, "h": (d - b + 1) * T}
    layout = {"id": MAP_ID, "name": MAP_NAME, "width": W, "height": H, "tile": T, "legend": ban["legend"],
              "terrain": ["".join("G" if v else "W" for v in r) for r in walk],
              "props": props_out, "blocked": [], "bridge": [], "start": cc(START),
              "entries": [{"name": "south", **cc(ENTRY_WEST)}, {"name": "east", **cc(ENTRY_SOUTH)}],
              "exits": [ex_of(EXIT_W), ex_of(EXIT_S)], "npcs": [{"npc": "npc_red_general", "x": 10 * 32 + 16, "y": 7 * 32 + 16}], "spawns": spawns}
    (ROOT / f"shared/data/maps/{MAP_ID}.json").write_text(json.dumps(layout, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"เขียน shared/data/maps/{MAP_ID}.json {W}x{H} · props {len(props_out)} · exits 2 · entries 2 · spawns {len(spawns)}")

    if "--sim-image" in sys.argv:
        from PIL import ImageDraw
        dbg = g.convert("RGBA").resize((1280, 900))
        ov = Image.new("RGBA", dbg.size, (0, 0, 0, 0)); od = ImageDraw.Draw(ov); c = 20
        for yy in range(H):
            for xx in range(W):
                if (xx, yy) in seen: od.rectangle([xx * c, yy * c, xx * c + c - 1, yy * c + c - 1], fill=(0, 255, 0, 40))
                elif ok(xx, yy): od.rectangle([xx * c, yy * c, xx * c + c - 1, yy * c + c - 1], fill=(255, 0, 0, 110))
        for slug, cnt, x0, y0, x1, y1 in MOBS:
            od.rectangle([x0 * c, y0 * c, (x1 + 1) * c, (y1 + 1) * c], outline=(255, 255, 0, 255), width=2); od.text((x0 * c + 3, y0 * c + 3), f"{slug} x{cnt}", fill=(255, 255, 255, 255))
        for ex, col in ((EXIT_W, (0, 200, 255, 255)), (EXIT_S, (255, 0, 255, 255))):
            a, b, c_, d = ex["cells"]; od.rectangle([a * c, b * c, (c_ + 1) * c, (d + 1) * c], outline=col, width=3)
        for e in (ENTRY_WEST, ENTRY_SOUTH, START): od.ellipse([e[0] * c - 4, e[1] * c - 4, e[0] * c + 12, e[1] * c + 12], fill=(255, 255, 255, 255))
        for pr in props_out:
            od.ellipse([pr["x"] / T * c - 3, pr["y"] / T * c - 3, pr["x"] / T * c + 3, pr["y"] / T * c + 3], fill=(255, 140, 0, 255))
        Image.alpha_composite(dbg, ov).convert("RGB").save(sys.argv[sys.argv.index("--sim-image") + 1])


if __name__ == "__main__":
    build()
