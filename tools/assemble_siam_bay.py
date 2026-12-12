"""ประกอบแมพ "ban-pak-ao" (อ่าวสยาม) จากผังนำเข้า art/_incoming/new_map/ (terrain_60x44.txt + markers.json)

    python tools/assemble_siam_bay.py

ผลลัพธ์: shared/data/maps/ban-pak-ao.json · maps/ban-pak-ao.ground.json · client/public/maps/ban-pak-ao/ground.webp (วาดด้วย tools/bake_ground_v2.py)
ยังไม่ลงทะเบียนใน shared/map.ts (ดูสรุปท้ายงานว่าต้องแก้อะไรเพื่อเปิดเล่น) · ไม่แตะแมพบ้านปากอ่าว (assemble_ban_pak_ao.py)

กติกา:
- terrain_60x44.txt = ความจริงของรูปทรงพื้น (ห้ามแก้) · พิกัดของประดับมาจาก markers.json เท่านั้น (ไม่อ่านพิกัดจากภาพวาด)
- ป้ายพื้นตัวอักษรของผัง → ป้ายภายในของ pipeline: F→j  G→.  W→W  S→b  D→d  C→c  P→p  L→L  M→m  R→r  K→k
- เดินไม่ได้: W, F(j), K(k) · โคลน M (m) เดินได้ (ผู้ใช้กำหนด ต้นโกงกางขวางเฉพาะฐานต้น) · L เดินลุยได้ · ทางไม้/บันได/ท่า = bridge เดินได้ทับ
- จุดยึด props = กึ่งกลางขอบล่างของ footprint: x_px = (x + w/2)*32, y_px = (y + h)*32 - 2
"""
import json, random, sys
from pathlib import Path
import numpy as np
from PIL import Image

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))
import ref_boardwalks

MAP_ID, MAP_NAME = "ban-pak-ao", "บ้านปากอ่าว"
SRC = ROOT / "art/_incoming/new_map"
W, H, T = 60, 44, 32
rnd = random.Random(2026)

META = {}
for pj in (ROOT / "client/public/sprites/props").glob("*/props.json"):
    META.update(json.loads(pj.read_text(encoding="utf-8")))
V2 = json.loads((ROOT / "client/public/sprites/props/v2/props.json").read_text(encoding="utf-8"))

# ---------------------------------------------------------------- 1) พื้น
rows_src = [r for r in (SRC / "terrain_60x44.txt").read_text(encoding="utf-8").split("\n") if r]
assert len(rows_src) == H and all(len(r) == W for r in rows_src), "terrain_60x44.txt ต้อง 44 แถว × 60 ตัว"
MAP_LABEL = {"F": "j", "G": ".", "W": "W", "S": "b", "D": "d", "C": "c", "P": "p", "L": "L", "M": "m", "R": "r", "K": "k"}
lab = [[MAP_LABEL[c] for c in r] for r in rows_src]

M = json.loads((SRC / "markers.json").read_text(encoding="utf-8"))
START = tuple(M["start"])

# ---------------------------------------------------------------- 2) ของประดับจาก markers
props = []
foot_cells = set()           # ช่อง footprint ของอาคาร (กันต้นไม้)
base_rects = []              # สี่เหลี่ยมฐานที่ใช้ตรวจการซ้อนทับ (px): (x0,y0,x1,y1)
STALLS = ["stall-white", "stall-blue", "stall-red", "stall-teal"]
stall_xs = sorted(m["x"] for m in M["markers"] if m["type"] == "stall")
STAIR_FRAC = {"stairs-stone-3": 0.15, "stairs-stone-walled-2": 0.20, "stairs-wood-1": 0.15}
bridge, stair_walk, stair_block, STAIRS = set(), set(), set(), []
STAIR_RECTS = []


def base_rect(name, x, y):
    w = META[name]["width"]
    rows = 2 if w > 96 else 1
    return (x - w * 0.35, y - rows * T, x + w * 0.35, y)


def rect_overlap(a, b):
    return a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]


def piece_cells(name, tlx, tly):
    """ช่อง 32 px ที่ภาพ dock ทับ ≥ 50% (จากความทึบของภาพ) — tlx,tly = มุมซ้ายบนของภาพ (px)"""
    m = META[name]
    a = np.asarray(Image.open(ROOT / "client/public/sprites/props/v2" / m["file"]).convert("RGBA").getchannel("A")) > 40
    out = set()
    for cy in range(int(tly // T), int((tly + m["height"]) // T) + 2):
        for cx in range(int(tlx // T), int((tlx + m["width"]) // T) + 2):
            sub = a[max(0, int(cy * T - tly)):max(0, int(cy * T - tly + T)), max(0, int(cx * T - tlx)):max(0, int(cx * T - tlx + T))]
            if sub.size and sub.mean() >= 0.5:
                out.add((cx, cy))
    return out


for mk in M["markers"]:
    t, mx, my, mw, mh = mk["type"], mk["x"], mk["y"], mk["w"], mk["h"]
    name = STALLS[stall_xs.index(mx)] if t == "stall" else t
    assert name in META, f"ไม่มี prop {name} ใน props.json"
    x_px, y_px = round((mx + mw / 2) * T), (my + mh) * T - 2
    props.append({"name": name, "x": x_px, "y": y_px})
    for cy in range(my, my + mh):
        for cx in range(mx, mx + mw):
            foot_cells.add((cx, cy))
    if name.startswith("dock-"):
        m = META[name]
        bridge |= piece_cells(name, x_px - m["anchor"]["x"], y_px - m["anchor"]["y"] - 1)
    elif name.startswith("stairs-"):
        frac = STAIR_FRAC[name]
        STAIRS.append((name, x_px, y_px, frac))
    elif name not in ("torch", "cliff-waterfall") or name == "torch":
        pass
    if not name.startswith(("dock-", "stairs-")):
        base_rects.append(base_rect(name, x_px, y_px))

for _kind, _x, _y, _frac in STAIRS:        # ช่องใต้ฐานตรงกลางเดินได้ · ริมซ้าย/ขวาขวางทาง (กำแพงข้าง) · ข้ามการวาดผนังหน้าผาตรงนั้น
    _m = META[_kind]
    _left, _w = _x - _m["anchor"]["x"], _m["width"]
    _lo, _hi = _left + _w * _frac, _left + _w - _w * _frac
    _row = (_y - 1) // T
    for _cx in range(int(_left // T), int((_left + _w - 1) // T) + 1):
        _ov = min(_left + _w, _cx * T + T) - max(_left, _cx * T)
        if _ov < T * 0.25:
            continue
        (stair_walk if _lo <= _cx * T + T / 2 < _hi else stair_block).add((_cx, _row))
    STAIR_RECTS.append([int(_left + _w * _frac), int(_y - _m["height"]), int(_left + _w * (1 - _frac)), int(_y)])
    foot_cells |= {(_cx, _row) for _cx in range(int(_left // T), int((_left + _w - 1) // T) + 1)}
bridge |= stair_walk

# ---------------------------------------------------------------- 3) ทางไม้ (markers.boardwalks เส้นหักมุมหน่วยช่อง 32 → ref_boardwalks หน่วย 64)
BW_WIDTH = 48
ref_boardwalks.BOARDWALKS[:] = [(f"siam-{i}", [(px / 2, py / 2) for px, py in pts], BW_WIDTH) for i, pts in enumerate(M["boardwalks"])]
bridge |= ref_boardwalks.cells(W * T, H * T, T)
_all, _, _ = ref_boardwalks.masks(W * T, H * T)
from scipy import ndimage as _ndi
_inner = _ndi.binary_erosion(_all, iterations=7)
for _x, _y in ref_boardwalks.posts(BW_WIDTH):
    if 0 <= _x < W * T and 0 <= _y < H * T and not _inner[_y, _x]:
        props.append({"name": "boardwalk-post", "x": _x, "y": _y})

# ---------------------------------------------------------------- 4) ป่า F / โกงกาง M แน่น · ทุ่งหญ้า G ต้นไม้โดดไม่เกิน 25
near_bridge = set()
for (bx, by) in bridge:
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            near_bridge.add((bx + dx, by + dy))
blocked_zone = {(x, y) for (x, y) in foot_cells} | near_bridge
F_CELLS = {(x, y) for y in range(H) for x in range(W) if lab[y][x] == "j"}
M_CELLS = {(x, y) for y in range(H) for x in range(W) if lab[y][x] == "m"}


def footprint(name, x, y):
    w = META[name]["width"]
    half = w * 0.35
    rows = 2 if w > 96 else 1
    cy = (y - 1) // T
    return {(cx, yy) for yy in range(cy - rows + 1, cy + 1) for cx in range(int((x - half) // T), int((x + half - 1) // T) + 1)}


def place_forest(cells, kinds, density_tries, min_gap):
    """โปรยต้นไม้ในช่องกลุ่ม cells โดยฐานต้องอยู่ในกลุ่มทั้งหมด ไม่ซ้อนฐานของที่วางแล้ว ไม่ชน footprint/ทางไม้"""
    order = sorted(cells)
    rnd.shuffle(order)
    names = [k[0] for k in kinds]
    wts = [k[1] for k in kinds]
    placed = 0
    for cx, cy in order:
        for _ in range(density_tries):
            x, y = cx * T + rnd.randint(2, T - 2), cy * T + rnd.randint(10, T - 1)
            name = rnd.choices(names, wts)[0]
            fp = footprint(name, x, y)
            if not fp <= cells or fp & blocked_zone:
                continue
            br = base_rect(name, x, y)
            br = (br[0] - min_gap, br[1], br[2] + min_gap, br[3])
            if any(rect_overlap(br, o) for o in base_rects):
                continue
            props.append({"name": name, "x": x, "y": y})
            base_rects.append(base_rect(name, x, y))
            placed += 1
    return placed


JUNGLE = [("jungle-tree-tall", 4), ("jungle-tree", 3), ("jungle-tree-fruit", 3), ("coconut-palm", 2), ("banana", 1), ("bamboo", 1)]
MANGROVE = [("mangrove", 4), ("mangrove-small-clump", 4), ("mangrove-large-clump", 2)]
n_forest = place_forest(F_CELLS, JUNGLE, 14, 0)
n_mangrove = place_forest(M_CELLS, MANGROVE, 10, 0)

# ทุ่งหญ้า G: ต้นไม้/พุ่มโดด ๆ ไม่เกิน 25 ห่าง D/C/S/P/ทางไม้/ฐานอาคาร/บันไดอย่างน้อย 2 ช่อง และห่างกันเอง ≥ 4 ช่อง
MEADOW_MAX = 25
cells_G = [(x, y) for y in range(H) for x in range(W) if lab[y][x] == "."]
rnd.shuffle(cells_G)


def far_from_roads(cx, cy):
    for dy in range(-2, 3):
        for dx in range(-2, 3):
            n = (cx + dx, cy + dy)
            if n in foot_cells or n in bridge or n in stair_block or n in stair_walk:
                return False
            if 0 <= n[0] < W and 0 <= n[1] < H and lab[n[1]][n[0]] in "dcbpmL":
                return False
    return True


MEADOW = [("jungle-tree-fruit", 3), ("banana", 2), ("berry-bush", 3), ("coconut-palm", 2), ("boulder-mossy", 1)]
n_meadow, meadow_cells = 0, []
for cx, cy in cells_G:
    if n_meadow >= MEADOW_MAX:
        break
    if not far_from_roads(cx, cy) or any(abs(cx - ox) < 4 and abs(cy - oy) < 4 for ox, oy in meadow_cells):
        continue
    x, y = cx * T + rnd.randint(8, T - 8), cy * T + rnd.randint(12, T - 2)
    name = rnd.choices([k[0] for k in MEADOW], [k[1] for k in MEADOW])[0]
    br = base_rect(name, x, y)
    if any(rect_overlap(br, o) for o in base_rects):
        continue
    props.append({"name": name, "x": x, "y": y})
    base_rects.append(br)
    meadow_cells.append((cx, cy))
    n_meadow += 1

# ---------------------------------------------------------------- 5) ผังเกม
LETTER = {"W": "W", "p": "P", "d": "D", "c": "D", "b": "S", "e": "S", "h": "S"}
terrain = ["".join(LETTER.get(c, "G") for c in row) for row in lab]
bridge = {(x, y) for x, y in bridge if 0 <= x < W and 0 <= y < H}
blocked = [[x, y] for y in range(H) for x in range(W) if lab[y][x] in "jk" and (x, y) not in bridge]   # F(j) K(k) เดินไม่ได้ · M(m) เดินได้ตามที่ผู้ใช้กำหนด (ต้นโกงกางขวางเฉพาะฐานของต้น)
blocked += [[x, y] for x, y in sorted(stair_block) if [x, y] not in blocked]


def cell_c(cx, cy):
    return {"x": cx * T + T // 2, "y": cy * T + T // 2}


ban = json.loads((ROOT / "shared/data/maps/ban-pak-ao.json").read_text(encoding="utf-8"))
ZONE_OF = {"rice-crab": "paddy", "grasshopper": "meadow", "lotus-frog": "lotus_pond", "mudskipper": "beach", "fiddler-crab": "mangrove", "monitor-lizard": "boss_arena"}
spawns = []
for sp in ban["spawns"]:
    x0, y0, x1, y1 = M["zones_cells_32px"][ZONE_OF[sp["monster"]]]
    spawns.append({"monster": sp["monster"], "count": sp["count"], "x": x0 * T, "y": y0 * T, "w": (x1 - x0) * T, "h": (y1 - y0) * T})
layout = {
    "id": MAP_ID, "name": MAP_NAME, "width": W, "height": H, "tile": T,
    "legend": {"G": "grass", "S": "sand", "W": "water", "D": "dirt", "P": "paddy", "F": "forest"},
    "terrain": terrain, "props": props, "blocked": blocked, "bridge": sorted(map(list, bridge)),
    "start": cell_c(*START),
    "entries": ban["entries"], "exits": ban["exits"],      # คัดลอกจากบ้านปากอ่าวไปก่อน (ห้ามเปลี่ยนจำนวน) — ต้องวางตำแหน่งใหม่ ดูรายงาน
    "npcs": [{"npc": "npc_monk", **cell_c(25, 19)}, {"npc": "npc_headman", **cell_c(35, 19)}],
    "spawns": spawns,
}
(ROOT / f"shared/data/maps/{MAP_ID}.json").write_text(json.dumps(layout, ensure_ascii=False, indent=1), encoding="utf-8")
(ROOT / f"maps/{MAP_ID}.ground.json").write_text(json.dumps({
    "rows": ["".join(r) for r in lab], "stairs": STAIR_RECTS,
    "boardwalks": [{"name": nm, "pts": pts, "width": wd} for nm, pts, wd in ref_boardwalks.BOARDWALKS]}, ensure_ascii=False), encoding="utf-8")
out = ROOT / f"client/public/maps/{MAP_ID}"
out.mkdir(parents=True, exist_ok=True)
import subprocess
subprocess.run([sys.executable, str(ROOT / "tools/bake_ground_v2.py"), str(ROOT / f"maps/{MAP_ID}.ground.json"), str(out / "ground.webp")], check=True)
print(f"props {len(props)} ชิ้น: ป่า {n_forest} · โกงกาง {n_mangrove} · ทุ่งหญ้าโดด {n_meadow} · อาคาร/ของจาก markers {len(M['markers'])} · bridge {len(bridge)} ช่อง · blocked {len(blocked)} ช่อง")
