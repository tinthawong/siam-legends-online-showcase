"""แมพ ban-pak-ao ฉบับใหม่ 60×40: พื้นเปล่าจากภาพวาด (ยังไม่มีของประดับ)

    python tools/assemble_siam_bay_ground.py

นำเข้า art/_incoming/siam_map/ground-1920x1280.png + siam-bay-map.json (walk 40 แถว × 60 ตัว)
 → client/public/maps/ban-pak-ao/ground.webp  (แปลงตรง ๆ lossless ไม่ bake/ปรับสี/เงา)
 → shared/data/maps/ban-pak-ao.json            (ห้ามแก้ตรง ๆ แก้ที่สคริปต์นี้)

รอบนี้เพิ่ม: ประทับของเล็ก decal-/decor- (art/_incoming/decals, decor) ลงภาพพื้นในหน่วยความจำ รองรับ scale
 ต้นฉบับ ground-1920x1280.png ไม่ถูกแก้ · ของหลักใน props ไม่ถูกเขียนลงไฟล์แมพ ใช้จำลองฐานเพื่อรายงานช่องเดินต่อมอนเท่านั้น

ความจริงของการเดิน = walk ในไฟล์นำเข้า: ตัวอักษรพื้น G (walk=1) / W (walk=0) อย่างง่าย
 (มินิแมพของเกมสร้างจากภาพพื้น ไม่ใช่ตัวอักษร จึงไม่ต้องจำแนกสีละเอียด · ห้ามใช้ F เพราะ forest.ts จะโปรยต้นไม้)
 ไม่ต้องใช้ blocked/bridge เพราะ G เดินได้ W เดินไม่ได้ ตรงกับ walk ทุกช่อง
"""
import json, sys
from pathlib import Path
from PIL import Image

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "art/_incoming/siam_map"
T = 32

# เขตเกิดมอนเริ่มต้น (ช่อง รวมขอบ x0,y0,x1,y1) — ใช้เมื่อไฟล์นำเข้าไม่มี zones
DEFAULT_ZONES = [
    ("lotus-frog", 5, (3, 4, 16, 11)),
    ("rice-crab", 8, (15, 1, 24, 6)),
    ("grasshopper", 6, (27, 3, 43, 9)),
    ("mudskipper", 6, (45, 18, 55, 27)),
    ("fiddler-crab", 5, (44, 15, 58, 29)),
    ("monitor-lizard", 1, (47, 30, 56, 35)),
]

src = json.loads((SRC / "siam-bay-map.json").read_text(encoding="utf-8"))
walk = src["walk"]
W, H = len(walk[0]), len(walk)
assert (W, H) == (60, 40) and src["cell"] == T and src["size"] == [W * T, H * T]
assert all(len(r) == W for r in walk)

# ---- ภาพพื้น (lossless)
img = Image.open(SRC / "ground-1920x1280.png").convert("RGBA")
assert img.size == (W * T, H * T)

# ---- ประทับของเล็ก decal-/decor-
SMALL_DIRS = [SRC.parent / "decals" / "props_decals", SRC.parent / "decor" / "props_decor"]
small_meta, small_dir = {}, {}
for d in SMALL_DIRS:
    for k, v in json.loads((d / "props.json").read_text(encoding="utf-8")).items():
        small_meta[k] = v
        small_dir[k] = d
all_props = src["props"]
stamps = sorted((pr for pr in all_props if pr["name"].startswith(("decal-", "decor-"))), key=lambda pr: pr["y"])  # sort เสถียร: y น้อย → มาก
cache, hcache = {}, {}
stamped, skipped, used_small, used_hires = {}, {}, {}, 0
group = lambda n: "-".join(n.split("-")[:2])
HIRES = ROOT / "art/props/decals_hires"   # ภาพต้นฉบับความละเอียดสูง (~4 เท่า) ของ decal-/decor- · ไม่มี = ใช้ภาพเล็ก
NO_HIRES = "--no-hires" in sys.argv       # ทดสอบ/เทียบ: ประทับจากภาพเล็กแบบเดิมทั้งหมด
COMPARE = 15                              # เทียบรอยพิมพ์ภาพเล็ก/ภาพความละเอียดสูง ของชิ้นแรกที่ประทับ


def hires_of(n):
    if NO_HIRES:
        return None
    if n not in hcache:
        f = HIRES / f"{n}.png"
        hcache[n] = Image.open(f).convert("RGBA") if f.exists() else None
    return hcache[n]


def render(src_im, nw, nh, flip, a, sc, x, y, stepwise=False):
    """ย่อ/ขยาย src_im เป็น nw×nh ด้วย LANCZOS (ย่อมากกว่า 3 เท่า = ย่อทีละขั้นไม่เกินครึ่ง) แล้วคืน (ภาพ, มุมบนซ้าย) · ตำแหน่ง = (x − anchor.x×scale, y − anchor.y×scale)"""
    r = src_im
    while stepwise and r.width / nw > 3 and r.height / nh > 3:   # เฉพาะภาพความละเอียดสูง (ภาพเล็ก = ย่อ/ขยายตรงเหมือนเดิม)
        r = r.resize((max(nw, round(r.width / 2)), max(nh, round(r.height / 2))), Image.LANCZOS)
    if r.size != (nw, nh):
        r = r.resize((nw, nh), Image.LANCZOS)
    ax, ay = a["x"] * sc, a["y"] * sc
    if flip:
        r = r.transpose(Image.FLIP_LEFT_RIGHT)
        ax = r.width - ax
    return r, (round(x - ax), round(y - ay))


def footprint(r, pos):
    bb = r.getchannel("A").point(lambda v: 255 if v > 0 else 0).getbbox()
    return None if bb is None else (pos[0] + bb[0], pos[1] + bb[1], pos[0] + bb[2], pos[1] + bb[3])


compare_rows, mismatch_game = [], []
for pr in stamps:
    n, sc = pr["name"], pr.get("scale", 1.0)
    g = group(n)
    if n not in small_meta:
        raise SystemExit(f"ไม่พบภาพของเล็ก: {n}")
    if n not in cache:
        cache[n] = Image.open(small_dir[n] / small_meta[n]["file"]).convert("RGBA")
    im, a = cache[n], small_meta[n]["anchor"]
    nw, nh = max(1, round(im.width * sc)), max(1, round(im.height * sc))   # ขนาดเป้าหมาย = ขนาดในเกม × scale
    if nw < 3:
        skipped[g] = skipped.get(g, 0) + 1
        continue
    hi = hires_of(n)
    r_small, pos_small = render(im, nw, nh, pr.get("flipX"), a, sc, pr["x"], pr["y"])
    if hi is not None:
        r, pos = render(hi, nw, nh, pr.get("flipX"), a, sc, pr["x"], pr["y"], stepwise=True)
        used_hires += 1
        if len(compare_rows) < COMPARE:
            compare_rows.append((n, nw, nh, footprint(r_small, pos_small), footprint(r, pos)))
    else:
        r, pos = r_small, pos_small
        used_small[n] = used_small.get(n, 0) + 1
    img.paste(r, pos, r)   # ล้นขอบถูกตัดเอง ไม่มีเงา
    stamped[g] = stamped.get(g, 0) + 1
print("ประทับ", dict(sorted(stamped.items())), "รวม", sum(stamped.values()), "· ข้าม (กว้าง<3px)", sum(skipped.values()), skipped)
print(f"แหล่งภาพ: ความละเอียดสูง {used_hires} ชิ้น · ภาพเล็ก {sum(used_small.values())} ชิ้น", ("ชื่อที่ใช้ภาพเล็ก: " + str(sorted(used_small))) if used_small else "")
if compare_rows:
    print(f"เทียบรอยพิมพ์ (alpha bbox) {len(compare_rows)} ชิ้นแรกที่ประทับ: ภาพเล็ก → ภาพความละเอียดสูง")
    worst_pos = worst_size = 0
    for n, nw, nh, fa, fb in compare_rows:
        if fa is None or fb is None:
            print(f"  {n:30s} {nw}x{nh} รอยพิมพ์ว่าง {fa} {fb}"); continue
        dpos = max(abs(fa[0] - fb[0]), abs(fa[1] - fb[1]), abs(fa[2] - fb[2]), abs(fa[3] - fb[3]))
        dsz = max(abs((fa[2] - fa[0]) - (fb[2] - fb[0])), abs((fa[3] - fa[1]) - (fb[3] - fb[1])))
        worst_pos, worst_size = max(worst_pos, dpos), max(worst_size, dsz)
        print(f"  {n:30s} {nw:3d}x{nh:<3d} ภาพเล็ก {fa} → {fb}  ขอบห่างสูงสุด {dpos}px ขนาดต่าง {dsz}px")
    print(f"  สูงสุด: ตำแหน่งห่าง {worst_pos}px (เกณฑ์ ≤1) · ขนาดต่าง {worst_size}px (เกณฑ์ ≤1) → {'ผ่าน' if worst_pos <= 1 and worst_size <= 1 else 'ไม่ผ่าน'}")
img = img.convert("RGB")
out_dir = ROOT / "client/public/maps/ban-pak-ao"
out_dir.mkdir(parents=True, exist_ok=True)
img.save(out_dir / "ground.webp", "WEBP", lossless=True, quality=100, method=6)
size = (out_dir / "ground.webp").stat().st_size
print(f"ground.webp {img.width}x{img.height} {size/1e6:.2f} MB · หน่วยความจำภาพ ~ {img.width*img.height*4/1e6:.1f} MB (กว้าง×สูง×4)")

# ---- พื้น: G = เดินได้, W = เดินไม่ได้
terrain = ["".join("G" if c == "1" else "W" for c in r) for r in walk]
ok = lambda x, y: 0 <= x < W and 0 <= y < H and walk[y][x] == "1"

sx, sy = src["start"]
assert ok(sx, sy), "start ไม่ใช่ช่องเดินได้"
start = {"x": sx * T + T // 2, "y": sy * T + T // 2}

# ---- มอน
zones = src.get("zones") or []
spawns = []
if zones:   # ใช้ zones จากไฟล์ทั้งหมด (ห้ามผสมกับเขตเริ่มต้น) หน่วยช่อง รวมขอบ
    for z in zones:
        miss = [k for k in ("monster", "count", "x0", "y0", "x1", "y1") if k not in z]
        if miss:
            raise SystemExit(f"zone ไม่ครบฟิลด์ {miss}: {z}")
        if not (0 <= z["x0"] <= z["x1"] < W and 0 <= z["y0"] <= z["y1"] < H):
            raise SystemExit(f"zone นอกแมพหรือกลับด้าน: {z}")
        spawns.append({"monster": z["monster"], "count": z["count"], "x": z["x0"] * T, "y": z["y0"] * T,
                       "w": (z["x1"] - z["x0"] + 1) * T, "h": (z["y1"] - z["y0"] + 1) * T})
    print(f"เขตมอน: ใช้ zones จากไฟล์ {len(zones)} เขต")
else:       # ไฟล์ไม่มี zones = เขตเริ่มต้นเดิม
    for name, n, (x0, y0, x1, y1) in DEFAULT_ZONES:
        spawns.append({"monster": name, "count": n, "x": x0 * T, "y": y0 * T, "w": (x1 - x0 + 1) * T, "h": (y1 - y0 + 1) * T})
    print("เขตมอน: zones ในไฟล์ว่าง → ใช้เขตเริ่มต้นเดิม")
for sp in spawns:
    print(f"  spawn {sp['monster']:15s} x{sp['count']} กรอบพิกเซล x {sp['x']}-{sp['x'] + sp['w'] - 1} y {sp['y']}-{sp['y'] + sp['h'] - 1}")

# ---- NPC (ย้ายจาก ban-pak-ao มาใกล้ start ภายใน 3 ช่อง เดินได้ ไม่ซ้ำช่อง)
bpa = json.loads((ROOT / "shared/data/maps/ban-pak-ao.json").read_text(encoding="utf-8"))
cands = sorted(((abs(dx) + abs(dy), dx, dy) for dx in range(-3, 4) for dy in range(-3, 4)
                if (dx or dy) and ok(sx + dx, sy + dy) and max(abs(dx), abs(dy)) >= 2),
               key=lambda c: (c[0], c[1], c[2]))
npcs = []
if not src.get("npcs"):    # ไม่มีฟิลด์ npcs ในไฟล์ = พฤติกรรมเดิม (ย้าย NPC ของ ban-pak-ao มาใกล้ start) · มีฟิลด์ = วางตามฟิลด์เท่านั้น
    for n, c in zip(bpa["npcs"], cands[::3]):   # เว้นระยะให้ไม่ชิดกัน
        npcs.append({"npc": n["npc"], "x": (sx + c[1]) * T + T // 2, "y": (sy + c[2]) * T + T // 2})
    assert len(npcs) == len(bpa["npcs"])
# ลุงทิศ (npc_thit) อยู่เหนือจุดเกิด 3 ช่อง (ช่องเดินได้ใกล้ลานกลาง) — ข้อมูล NPC ใน shared/data/npcs.json ภาพ client/public/sprites/npcs/uncle-thit
# ครูสอนอาชีพ 4 คน (ครูมวย ครูดาบคู่ ฤๅษี ครูแม่นปืน) ยืนรอบลานกลาง ภาพ client/public/sprites/npcs/<slug> ข้อมูลใน shared/data/npcs.json
NPC_CELLS = {"npc_thit": (sx, sy - 3), "npc_muay": (23, 20), "npc_dual_sword": (30, 18), "npc_hermit": (22, 18), "npc_gunner": (sx, sy + 3),
             "npc_potion": (28, 20), "npc_weapon": (32, 18), "npc_smith": (24, 22)}   # ขายยา · ขายอาวุธ · ตีบวก
if src.get("npcs"):    # ไฟล์นำเข้ามีฟิลด์ npcs [{id,x,y}] (ช่อง) = ใช้ตำแหน่งจากเครื่องมือสร้างแมพ แทน NPC_CELLS
    known_npcs = {n["id"] for n in json.loads((ROOT / "shared/data/npcs.json").read_text(encoding="utf-8"))}
    skipped_npcs = []
    for n in src["npcs"]:
        if n["id"] in known_npcs:
            npcs.append({"npc": n["id"], "x": n["x"] * T + T // 2, "y": n["y"] * T + T // 2})
        else:
            skipped_npcs.append((n["id"], (n["x"], n["y"])))
    print(f"NPC จากไฟล์: เขียนลงแมพ {[(n['id'], (n['x'], n['y'])) for n in src['npcs'] if n['id'] in known_npcs]}")
    print(f"NPC ที่เกมยังไม่รู้จัก (ข้าม ไม่เขียนลงแมพ): {skipped_npcs}")
else:
    for nid, (cx, cy) in NPC_CELLS.items():
        assert ok(cx, cy), f"ช่องของ {nid} {(cx, cy)} เดินไม่ได้"
        npcs.append({"npc": nid, "x": cx * T + T // 2, "y": cy * T + T // 2})

# ---- จำลองฐานของหลัก (ไม่เขียนลงไฟล์แมพ) ตามกฎ shared/map.ts: isSolidProp + ฐานกว้าง 70% สูง 1 ช่อง (กว้างเกิน 3 ช่อง = 2 ช่อง)
PROP_SIZE = {}
for sd in ("set1", "set2", "set3", "set4", "set5", "set6", "bridges", "v2"):   # ลำดับเดียวกับ PROP_SIZE ใน map.ts
    PROP_SIZE.update(json.loads((ROOT / f"client/public/sprites/props/{sd}/props.json").read_text(encoding="utf-8")))
NOT_SOLID = {k for k in PROP_SIZE if k.startswith(("dock-", "stairs-", "ramp-"))} | {
    "flowers-yellow", "flowers-pink", "tall-grass", "fern", "seashell", "starfish", "stepping-stone", "rice-straw", "morning-glory", "lotus", "pier", "pier-plank"}
sim_blocked = set()
n_solid = 0
for pr in all_props:
    k = pr["name"]
    if k.startswith(("decal-", "decor-")):
        continue
    sc = min(3.0, max(0.3, pr.get("scale", 1.0)))   # เหมือน clampPropScale ใน shared/map.ts
    w = PROP_SIZE[k]["width"] * sc
    if pr.get("solid") is False or k in NOT_SOLID or w < T / 2:   # solid:false = ไม่ขวาง (เกมอ่าน solid ก่อนกฎขนาด)
        continue
    n_solid += 1
    half = w * 0.35
    rows = 2 if w > T * 3 else 1
    py = int((pr["y"] - 1) // T)
    for yy in range(py - rows + 1, py + 1):
        for xx in range(int((pr["x"] - half) // T), int((pr["x"] + half - 1) // T) + 1):
            if 0 <= xx < W and 0 <= yy < H:
                sim_blocked.add((xx, yy))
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
print(f"จำลองของหลัก {n_solid} ชิ้นที่ขวางทาง บล็อกช่อง {len(sim_blocked & {(x, y) for y in range(H) for x in range(W) if ok(x, y)})} ช่อง · start เดินได้={openc(sx, sy)} · ช่องเดินถึง {len(seen)}/{walk_total}")
print("NPC บล็อกหรือไม่:", [(n["npc"], not openc(n["x"] // T, n["y"] // T)) for n in npcs])
# ตรวจตำแหน่ง NPC ด้วยกฎเกมจริง (เตือนอย่างเดียว ไม่แก้ตำแหน่ง)
npc_warn = []
cell_owner = {}
for n in npcs:
    c = (n["x"] // T, n["y"] // T)
    if not ok(*c): npc_warn.append(f"{n['npc']} {c}: ช่องเดินไม่ได้ (walk=0)")
    elif c in sim_blocked: npc_warn.append(f"{n['npc']} {c}: ถูกฐานของหลักทับ")
    elif c not in seen: npc_warn.append(f"{n['npc']} {c}: เดินถึงจาก start ไม่ได้")
    if c == (sx, sy): npc_warn.append(f"{n['npc']} {c}: ทับจุดเกิด")
    if c in cell_owner: npc_warn.append(f"{n['npc']} {c}: ทับ {cell_owner[c]}")
    cell_owner.setdefault(c, n["npc"])
print("ผลตรวจตำแหน่ง NPC:", "ผ่านทุกตัว" if not npc_warn else "")
for w in npc_warn: print("  ⚠", w)
print("เขตมอน: ช่องเดินถึง / จำนวน = ช่องต่อตัว")
ZONE_LIST = [(z["monster"], z["count"], (z["x0"], z["y0"], z["x1"], z["y1"])) for z in zones] if zones else DEFAULT_ZONES   # เขตที่ใช้จริง (ไฟล์หรือเริ่มต้น)
for name, n, (x0, y0, x1, y1) in ZONE_LIST:
    reach = sum(1 for yy in range(y0, y1 + 1) for xx in range(x0, x1 + 1) if (xx, yy) in seen)
    free = sum(1 for yy in range(y0, y1 + 1) for xx in range(x0, x1 + 1) if ok(xx, yy))
    print(f"  {name:15s} เดินได้(ไม่คิดของหลัก) {free:4d} · เดินถึง(คิดของหลัก) {reach:4d} / {n} = {reach / n:5.1f}" + ("  ⚠ ต่ำกว่า 4 ช่อง/ตัว" if reach / n < 4 else ""))

layout = {
    "id": "ban-pak-ao", "name": "บ้านปากอ่าว", "width": W, "height": H, "tile": T,
    "legend": bpa["legend"], "terrain": terrain, "props": [], "blocked": [], "bridge": [],
    "start": start, "npcs": npcs, "spawns": spawns,
    # ทางไป thung-na (ทุ่งนาริมคลอง): ทางออกเหนือ 3 ช่อง (23–25,2) บนถนนดินฝั่งตะวันออกของนา (ผู้ใช้ชี้ตำแหน่ง) · จุดเข้าเมื่อกลับมาจาก thung-na = north (24,4) · thung-na ชี้กลับมาที่ entry "north" นี้
    # ทางไปหาดสยาม (siam-beach · ผู้ใช้สั่ง 2026-10-21 "แมพชิวต่อจากปากอ่าว ซ้ายสุด"): ทางลาดหญ้าซ้ายสุด (2–3,16) เหนือหาดทรายมุมซ้ายล่าง · จุดเข้า west (5,16) = มาจากหาดสยาม
    "entries": [{"name": "north", "x": 24 * T, "y": 4 * T}, {"name": "west", "x": 5 * T + T // 2, "y": 16 * T + T // 2}],
    "exits": [{"to": "nakhon-suwan", "entry": "pakao", "label": "นครสุวรรณ", "x": 23 * T, "y": 2 * T, "w": 3 * T, "h": T},
              {"to": "siam-beach", "entry": "east", "label": "หาดสยาม", "x": 2 * T, "y": 16 * T, "w": 2 * T, "h": T}],   # ผู้ใช้สั่ง 2026-10-20: เดิมไปทุ่งนา → นครสุวรรณ (โผล่ถนนใต้ของเมือง จุดเข้า pakao)
}
(ROOT / "shared/data/maps/ban-pak-ao.json").write_text(json.dumps(layout, ensure_ascii=False, indent=1), encoding="utf-8")
print("เขียน shared/data/maps/ban-pak-ao.json", W, "x", H, "· start ช่อง", (sx, sy), "· npcs", npcs)

if "--sim-image" in sys.argv:   # ภาพวินิจฉัย: ช่องเดินถึง=เขียว ช่องเดินได้แต่ถูกของหลักขวาง/ตัดขาด=แดง เดินไม่ได้=ไม่ทา
    from PIL import ImageDraw
    dbg = img.convert("RGBA")
    ov = Image.new("RGBA", dbg.size, (0, 0, 0, 0)); od = ImageDraw.Draw(ov)
    for yy in range(H):
        for xx in range(W):
            if (xx, yy) in seen: od.rectangle([xx*T, yy*T, xx*T+T-1, yy*T+T-1], fill=(0, 255, 0, 70))
            elif ok(xx, yy): od.rectangle([xx*T, yy*T, xx*T+T-1, yy*T+T-1], fill=(255, 0, 0, 110))
    Image.alpha_composite(dbg, ov).convert("RGB").save(sys.argv[sys.argv.index("--sim-image") + 1])
