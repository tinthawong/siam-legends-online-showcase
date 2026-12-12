"""ตรวจไฟล์ props ของแมพ siam-bay (จากเครื่องมือสร้างแมพ) ด้วยกฎฐานขวางทางของเกมจริง (shared/map.ts อ่านอย่างเดียว)

    python tools/check_siam_bay_props.py art/_incoming/siam_map/siam-bay-map.json [--no-scale] [--out ผลลัพธ์.json]

กฎ (ตรงกับ generate() ใน shared/map.ts):
  ขวางทาง = (prop.solid ?? isSolidProp(kind)) และมีขนาดใน props.json ของชุดภาพ
  isSolidProp = ไม่อยู่ใน NOT_SOLID และ width >= 16 (TILE/2)
  ฐาน = แถบล่างกว้าง 70% ตรงกลางจุดยึด x: floor((px-half)/32) .. floor((px+half-1)/32), half = width*0.35
        สูง 1 ช่อง (width > 96 = 2 ช่อง) แถวล่างสุด = floor((py-1)/32)
  village-gate / gate-wood ขวางเฉพาะเสา · เดินได้ = ช่อง walk=1 และไม่ถูกฐานขวาง · เดินถึง = flood fill 4 ทิศจาก start
  scale: ค่าเริ่มต้นคูณความกว้างด้วย scale (จำกัด 0.3–3 ตรงกับ clampPropScale ใน shared/map.ts หลังรองรับ scale แล้ว
         ทั้งฐานและการตัดสิน solid ตอนไม่ได้ตั้ง p.solid) · --no-scale = ไม่คูณ (พฤติกรรมเกมรุ่นก่อนรองรับ scale)
  ตรวจเทียบกับโค้ดเกมจริงได้ด้วย tools/test_prop_scale.ts --builder-file <ไฟล์> (ต้องได้จำนวนช่องเดินถึงเท่ากับสคริปต์นี้)
  ชิ้น decal-/decor- ไม่อยู่ใน PROP_SIZE ของเกม จึงไม่ขวาง (ยกเว้นจะตั้ง solid:true แต่ไม่มีขนาดก็ข้ามเช่นกัน)
"""
import argparse, heapq, json, sys
from collections import Counter, deque
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
T = 32

ap = argparse.ArgumentParser()
ap.add_argument("file")
ap.add_argument("--no-scale", action="store_true")
ap.add_argument("--out", default=str(ROOT / "art/ref/cmp/siam-bay-props-check.json"))
A = ap.parse_args()

src = json.loads(Path(A.file).read_text(encoding="utf-8"))
walk = src["walk"]
H, W = len(walk), len(walk[0])
sx, sy = src["start"]
props = src["props"]

# ---- ขนาดภาพ: ลำดับเดียวกับ PROP_SIZE ใน shared/map.ts (ชุดหลังทับชุดก่อน)
SIZE = {}
for sd in ("set1", "set2", "set3", "set4", "set5", "set6", "bridges", "v2"):
    SIZE.update(json.loads((ROOT / f"client/public/sprites/props/{sd}/props.json").read_text(encoding="utf-8")))
V2 = json.loads((ROOT / "client/public/sprites/props/v2/props.json").read_text(encoding="utf-8"))
NOT_SOLID = {k for k in V2 if k.startswith(("dock-", "stairs-", "ramp-"))} | {
    "flowers-yellow", "flowers-pink", "tall-grass", "fern", "seashell", "starfish", "stepping-stone", "rice-straw", "morning-glory", "lotus", "pier", "pier-plank"}


def is_solid_prop(kind, width):
    return kind not in NOT_SOLID and width >= T / 2


def clamp_scale(v):
    """เหมือน clampPropScale ใน shared/map.ts: ตัวเลขจำกัด 0.3–3, อย่างอื่น = 1"""
    return min(3.0, max(0.3, float(v))) if isinstance(v, (int, float)) and not isinstance(v, bool) else 1.0


def base_cells(pr):
    """ช่องที่ฐานของ prop ทับ (ว่าง = ไม่ขวาง)"""
    k = pr["name"]
    if k not in SIZE:
        return set()
    sc = 1.0 if A.no_scale else clamp_scale(pr.get("scale"))
    w = SIZE[k]["width"] * sc
    solid = pr["solid"] if "solid" in pr else is_solid_prop(k, w)
    if not solid or k in ("pier", "pier-plank"):
        return set()
    py = int((pr["y"] - 1) // T)
    if k in ("village-gate", "gate-wood"):
        half = 32 if k == "gate-wood" else 34
        return {(int((pr["x"] - half) // T), py), (int((pr["x"] + half - 1) // T), py)}
    half = w * 0.35
    rows = 2 if w > T * 3 else 1
    return {(x, y) for y in range(py - rows + 1, py + 1)
            for x in range(int((pr["x"] - half) // T), int((pr["x"] + half - 1) // T) + 1)}


inb = lambda x, y: 0 <= x < W and 0 <= y < H
walkable = lambda x, y: inb(x, y) and walk[y][x] == "1"
covers = {}   # ช่อง → รายการ index ของ prop ที่ฐานทับ
for i, pr in enumerate(props):
    for c in base_cells(pr):
        if inb(*c):
            covers.setdefault(c, []).append(i)
blocked = set(covers)
NB = ((1, 0), (-1, 0), (0, 1), (0, -1))
open_ = lambda c: walkable(*c) and c not in blocked

# ---- เดินถึงจาก start (4 ทิศ เหมือนเกม)
seen = set()
if open_((sx, sy)):
    seen.add((sx, sy)); q = deque([(sx, sy)])
    while q:
        x, y = q.popleft()
        for dx, dy in NB:
            n = (x + dx, y + dy)
            if n not in seen and open_(n):
                seen.add(n); q.append(n)
all_walk = [(x, y) for y in range(H) for x in range(W) if walkable(x, y)]
blocked_walk = [c for c in all_walk if c in blocked]
print(f"scale: {'ไม่คูณ (--no-scale)' if A.no_scale else 'คูณ'} · props {len(props)} ชิ้น (solid:false {sum(1 for p in props if p.get('solid') is False)} ชิ้น)")
print(f"ช่องเดินได้ (walk=1) {len(all_walk)} · ถูกของบล็อก {len(blocked_walk)} · เดินถึงจาก start {len(seen)}/{len(all_walk)} · start เดินได้={open_((sx, sy))}")


def describe(i):
    pr = props[i]
    k = pr["name"]
    sc = 1.0 if A.no_scale else clamp_scale(pr.get("scale"))
    w = SIZE[k]["width"] * sc if k in SIZE else None
    return {"index": i, "name": k, "x": pr["x"], "y": pr["y"], "scale": pr.get("scale", 1.0), "width": round(w, 1) if w else None,
            "height": round(SIZE[k]["height"] * sc, 1) if k in SIZE else None, "solid": pr.get("solid")}


# ---- กลุ่มที่เดินไม่ถึง (ช่องเดินได้ที่ไม่ถูกบล็อกแต่ไม่ติดกับ start)
comp_id, comps = {}, []
for c in all_walk:
    if c in seen or c in blocked or c in comp_id:
        continue
    cells = [c]; comp_id[c] = len(comps); q = deque([c])
    while q:
        x, y = q.popleft()
        for dx, dy in NB:
            n = (x + dx, y + dy)
            if n not in comp_id and n not in seen and open_(n):
                comp_id[n] = len(comps); cells.append(n); q.append(n)
    comps.append(cells)
big = [cs for cs in comps if len(cs) > 3]
print(f"กลุ่มที่เดินไม่ถึง {len(comps)} กลุ่ม (ใหญ่กว่า 3 ช่อง {len(big)} กลุ่ม, รวม {sum(map(len, big))} ช่อง)")

# ---- Dijkstra หลายต้นทาง: ต้นทาง = ช่องเดินถึง ต้นทุนเข้าช่องที่ของบล็อก 1 / ช่องอื่น 0.001 / พื้นเดินไม่ได้ห้ามข้าม
INF = float("inf")
dist = {c: 0.0 for c in seen}
prev = {}
pq = [(0.0, c) for c in seen]
heapq.heapify(pq)
while pq:
    d, c = heapq.heappop(pq)
    if d > dist.get(c, INF):
        continue
    for dx, dy in NB:
        n = (c[0] + dx, c[1] + dy)
        if not walkable(*n):
            continue
        nd = d + (1.0 if n in blocked else 0.001)
        if nd < dist.get(n, INF):
            dist[n] = nd; prev[n] = c
            heapq.heappush(pq, (nd, n))

groups = []
all_fix = set()
for cs in sorted(big, key=len, reverse=True):
    tgt = min(cs, key=lambda c: dist.get(c, INF))
    path, c = [], tgt
    while c in prev:
        path.append(c); c = prev[c]
    path.reverse()
    blk_cells = [c for c in path if c in blocked]
    fix = sorted({i for c in blk_cells for i in covers[c]})
    all_fix.update(fix)
    xs, ys = [c[0] for c in cs], [c[1] for c in cs]
    g = {"cells": len(cs), "range": {"x0": min(xs), "y0": min(ys), "x1": max(xs), "y1": max(ys)},
         "path_cost": round(dist.get(tgt, INF), 3), "path_blocked_cells": blk_cells, "must_move": [describe(i) for i in fix]}
    groups.append(g)
    r = g["range"]
    print(f"\n  กลุ่ม {len(cs)} ช่อง ช่วง ({r['x0']},{r['y0']})-({r['x1']},{r['y1']}) · ต้องเปิด {len(blk_cells)} ช่องบนเส้นทาง ต้นทุน {g['path_cost']}")
    for i in fix:
        d = describe(i)
        print(f"    - #{i} {d['name']} ที่ ({d['x']},{d['y']}) scale {d['scale']} กว้าง {d['width']}")
print(f"\nของที่ต้องย้ายอย่างน้อย (รวมทุกกลุ่ม ไม่ซ้ำ) {len(all_fix)} ชิ้น")

# ---- เขตมอน
DEFAULT_ZONES = [("lotus-frog", 5, (3, 4, 16, 11)), ("rice-crab", 8, (15, 1, 24, 6)), ("grasshopper", 6, (27, 3, 43, 9)),
                 ("mudskipper", 6, (45, 18, 55, 27)), ("fiddler-crab", 5, (44, 15, 58, 29)), ("monitor-lizard", 1, (47, 30, 56, 35))]
if src.get("zones"):
    zones = [(z.get("name") or z.get("monster"), z["count"], (z["x0"], z["y0"], z["x1"], z["y1"])) for z in src["zones"]]
    zsrc = "ไฟล์"
else:
    zones, zsrc = DEFAULT_ZONES, "เขตเริ่มต้นที่กำหนดไว้ (zones ในไฟล์ว่าง)"
print(f"\nเขตมอน ({zsrc}):")
zrep = []
for name, n, (x0, y0, x1, y1) in zones:
    cells = [(x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)]
    free = sum(1 for c in cells if walkable(*c))
    reach = sum(1 for c in cells if c in seen)
    per = reach / n
    zrep.append({"monster": name, "count": n, "box": [x0, y0, x1, y1], "walkable": free, "reachable": reach, "per_mob": round(per, 2), "warn_lt4": per < 4})
    print(f"  {name:15s} เดินได้ {free:4d} · เดินถึง {reach:4d} / {n} = {per:5.1f}" + ("  ⚠ <4" if per < 4 else ""))

# ---- ชนิดที่ทับช่องเดินได้มากสุด (นับช่องไม่ซ้ำต่อชนิด)
by_kind = {}
for c in blocked_walk:
    for k in {props[i]["name"] for i in covers[c]}:
        by_kind.setdefault(k, set()).add(c)
cnt = Counter(p["name"] for p in props)
top = sorted(by_kind.items(), key=lambda kv: -len(kv[1]))[:10]
print("\nชนิดที่ทับช่องเดินได้มากสุด 10 อันดับ (ช่องไม่ซ้ำ / จำนวนชิ้นในไฟล์):")
for k, cs in top:
    print(f"  {k:24s} {len(cs):4d} ช่อง · {cnt[k]} ชิ้น")

out = {
    "file": str(A.file), "scale_applied": not A.no_scale, "props": len(props), "walkable": len(all_walk),
    "blocked_walkable": len(blocked_walk), "reachable": len(seen), "start": [sx, sy], "start_open": open_((sx, sy)),
    "unreachable_groups": groups, "unreachable_groups_small": len(comps) - len(big), "must_move_total": len(all_fix),
    "zones": zrep, "top_kinds": [{"kind": k, "cells": len(cs), "pieces": cnt[k]} for k, cs in top],
}
op = Path(A.out)
op.parent.mkdir(parents=True, exist_ok=True)
op.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
print("\nเขียน", op)
