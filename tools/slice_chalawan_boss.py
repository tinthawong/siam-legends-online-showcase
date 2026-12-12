"""บอสพญาชาละวัน (ดันเจี้ยนชาละวันเกล็ดเพชร · แพ็ก art/dungeon/chalawan/pack · ผู้ใช้ส่ง 2026-11-14)
    python tools/slice_chalawan_boss.py
→ client/public/sprites/monsters/chalawan_boss/ (ช่อง 172 · 9 เฟรม/แถว · แถวตาม chalawan_boss.json boss.sprite.rows)
   เดิน: walk@N/walk@S = แถว 16 (เดินขึ้นลง) · walk@W/NW/SW = แถว 18 (ภาพหันซ้าย) · walk@E/NE/SE = แถว 18 กลับภาพ · ยืน = แถว 19
→ client/public/sprites/monsters/chalawan-croc/ (ลูกจระเข้ ช่อง 80 · ภาพหันซ้ายล่าง เดินขวากลับภาพด้วย flipWalk ในเกม)
→ client/public/sprites/fx/chalawan/<ชื่อ>.webp (เอฟเฟกต์ตัดพื้นแล้ว ขนาดเต็ม)
→ ไอคอนชุดเกล็ดเพชร client/public/sprites/items/eq/chalawan-<ชิ้น>-<สี>-48/96/144.png + เกล็ดเพชร sprites/items/chalawan-scale-16/32/64.png
→ หน้าต่างดันเจี้ยน client/public/ui/dungeon2/items/chalawan/*.webp + ป้าย EXCLUSIVE ui/dungeon2/ui/exclusive/*.webp (แพ็ก dungeon_ui_v3 (1))
→ แมพ shared/data/maps/chalawan-boss.json จาก map/walkable_48x32.json ตัดประตู 4 ทิศ (ห้ามออกลานระหว่างสู้) · ภาพพื้นเดิม (ภาพเดียวกับแพ็ก)
"""
import json
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "art/dungeon/chalawan/pack"
UI = ROOT / "art/dungeon/ui_pack_v3/assets"
pack = json.loads((SRC / "chalawan_boss.json").read_text(encoding="utf-8"))

def clean(d: Path, pat="*.png"):
    d.mkdir(parents=True, exist_ok=True)
    for f in d.glob(pat): f.unlink()

def cut_row(sheet: Image.Image, cell: int, row: int) -> list[Image.Image]:
    out = []
    for c in range(9):
        im = sheet.crop((c * cell, row * cell, (c + 1) * cell, (row + 1) * cell))
        if im.getbbox(): out.append(im)
    return out

# ---------- บอส ----------
B = pack["boss"]["sprite"]; CELL = B["cell"]; ROWS = B["rows"]
HIT = {s["id"]: s["hitFrame"] for s in pack["skills"]}
OUT = ROOT / "client/public/sprites/monsters/chalawan_boss"; clean(OUT)
sheet = Image.open(SRC / B["file"]).convert("RGBA")
meta = {"frameWidth": CELL, "frameHeight": CELL, "anchor": {"x": 86, "y": 145, "note": "เท้าบอส (bbox ล่าง 145 เกือบทุกแถว)"}, "animations": {}}
MS = 1000 // B["fps"]
def put(name: str, frames: list[Image.Image], ms=MS, loop=False, hit=None, flip=False):
    fn = []
    for i, im in enumerate(frames):
        f = f"{name.replace('@', '_')}_{i}.png"
        (ImageOps.mirror(im) if flip else im).save(OUT / f, optimize=True); fn.append(f)
    meta["animations"][name] = {"frames": fn, "frameMs": ms, "loop": loop, **({"hitFrame": hit} if hit is not None else {})}
for name, row in ROWS.items():
    if name in ("rot", "walk", "walkSide"): continue
    put(name, cut_row(sheet, CELL, row), loop=name == "idle", hit=HIT.get(name))
walkV, walkH = cut_row(sheet, CELL, ROWS["walk"]), cut_row(sheet, CELL, ROWS["walkSide"])
put("walk", walkV, ms=110, loop=True)
for d in ("N", "S"): meta["animations"][f"walk@{d}"] = dict(meta["animations"]["walk"])
put("walk@W", walkH, ms=110, loop=True)
for d in ("NW", "SW"): meta["animations"][f"walk@{d}"] = dict(meta["animations"]["walk@W"])
put("walk@E", walkH, ms=110, loop=True, flip=True)
for d in ("NE", "SE"): meta["animations"][f"walk@{d}"] = dict(meta["animations"]["walk@E"])
meta["animations"]["attack"] = dict(meta["animations"]["bite"])   # ตีปกติ = งับ
(OUT / "sheet.json").write_bytes(json.dumps(meta, ensure_ascii=False, indent=1).encode("utf-8"))   # LF (write_text บน Windows = CRLF)
print("บอส", {k: len(v["frames"]) for k, v in meta["animations"].items() if "@" not in k})

# ---------- ลูกจระเข้ ----------
M = pack["minion"]["sprite"]; MC = M["cell"]
cs = Image.open(SRC / M["file"]).convert("RGBA")
CO = ROOT / "client/public/sprites/monsters/chalawan-croc"; clean(CO)
CMS = {"idle": 130, "death": 110, "hit": 80, "walk": 100, "attack": 90, "spawn": 100}
cm = {"frameWidth": MC, "frameHeight": MC, "anchor": {"x": 40, "y": 64, "note": "เท้า (bbox ล่าง 64)"}, "animations": {}}
for name, row in M["rows"].items():
    if name == "rot": continue
    an = "attack" if name == "bite" else name
    fr = []
    for i, im in enumerate(cut_row(cs, MC, row)):
        f = f"{an}_{i}.png"; im.save(CO / f, optimize=True); fr.append(f)
    cm["animations"][an] = {"frames": fr, "frameMs": CMS[an], "loop": an in ("idle", "walk"), **({"hitFrame": 5} if an == "attack" else {})}
(CO / "sheet.json").write_bytes(json.dumps(cm, ensure_ascii=False, indent=1).encode("utf-8"))
print("ลูกจระเข้", {k: len(v["frames"]) for k, v in cm["animations"].items()})

# ---------- เอฟเฟกต์ ----------
FX = ROOT / "client/public/sprites/fx/chalawan"; clean(FX, "*.*")
for f in sorted((SRC / "fx").glob("*.png")): Image.open(f).convert("RGBA").save(FX / (f.stem + ".webp"), quality=88, method=6)
print("เอฟเฟกต์", len(list(FX.glob("*.webp"))))

# ---------- ไอคอน ----------
EQ = ROOT / "client/public/sprites/items/eq"
DG = ROOT / "client/public/ui/dungeon2/items/chalawan"; clean(DG, "*.*")
def square(im: Image.Image) -> Image.Image:
    """ครอปตามส่วนที่ทึบจริง (ต้นฉบับมีพิกเซลจางเต็มกรอบ getbbox ธรรมดาได้ทั้งภาพ = ตัวเล็ก/เยื้อง) แล้ววางกลางช่องสี่เหลี่ยม เว้นขอบ 4%"""
    a = im.getchannel("A").point(lambda v: 255 if v > 40 else 0)
    im = im.crop(a.getbbox()); s = round(max(im.size) * 1.04); c = Image.new("RGBA", (s, s)); c.alpha_composite(im, ((s - im.width) // 2, (s - im.height) // 2)); return c
def icon(im: Image.Image, n: int) -> Image.Image:
    """ย่อเป็น n px แล้วเพิ่มความคม (ภาพวาดละเอียดสูง ย่อแล้วเบลอ ผู้ใช้แจ้ง 2026-11-14 มองไม่ชัด)"""
    from PIL import ImageFilter
    return im.resize((n, n), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=1.0 if n <= 64 else 1.4, percent=90, threshold=2))
for f in sorted((SRC / "items").glob("chalawan_*.png")):
    im = square(Image.open(f).convert("RGBA"))
    icon(im, 192).save(DG / (f.stem + ".webp"), quality=92, method=6)
    if f.stem == "chalawan_scale":
        for s in (16, 32, 64): icon(im, s).save(ROOT / f"client/public/sprites/items/chalawan-scale-{s}.png", optimize=True)
        continue
    _, piece, col = f.stem.split("_")
    for s in (48, 96, 144): icon(im, s).save(EQ / f"chalawan-{piece}-{col}-{s}.png", optimize=True)
EX = ROOT / "client/public/ui/dungeon2/ui/exclusive"; clean(EX, "*.*")
for f in sorted((UI / "ui/exclusive").glob("*.png")):
    im = Image.open(f).convert("RGBA"); h = 120; w = round(im.width * h / im.height)
    im.resize((w, h), Image.LANCZOS).save(EX / (f.stem + ".webp"), quality=92, method=6)
print("ไอคอน", len(list(DG.glob("*.webp"))), "ป้าย", len(list(EX.glob("*.webp"))))

# ---------- แมพ ----------
grid = json.loads((SRC / "map/walkable_48x32.json").read_text(encoding="utf-8"))
W, H, TILE = 48, 32, 32
assert len(grid) == H and all(len(r) == W for r in grid), "ตารางเดินต้อง 48x32"
ARENA = (4, 4, 43, 26)   # x0 y0 x1 y1 (รวม) · นอกนี้ = ประตู ตัดออก (pathing.arena ในแพ็ก)
terrain = ["".join("G" if grid[y][x] == "1" and ARENA[0] <= x <= ARENA[2] and ARENA[1] <= y <= ARENA[3] else "W" for x in range(W)) for y in range(H)]
BOSS, START = (24, 13), (24, 23)
for name, (x, y) in (("บอส", BOSS), ("จุดเริ่ม", START)): assert terrain[y][x] == "G", f"{name} ({x},{y}) อยู่บนช่องที่เดินไม่ได้"
sx, sy = START[0] * TILE + TILE // 2, START[1] * TILE + TILE // 2
layout = {
    "id": "chalawan-boss", "name": "ชาละวันเกล็ดเพชร", "width": W, "height": H, "tile": TILE,
    "legend": {"G": "grass", "S": "sand", "W": "water", "D": "dirt", "P": "paddy", "F": "forest"},
    "terrain": terrain, "props": [], "blocked": [], "bridge": [],
    "start": {"x": sx, "y": sy}, "entries": [{"name": "start", "x": sx, "y": sy}], "exits": [], "npcs": [],
    "spawns": [{"monster": "chalawan-boss", "count": 1, "x": BOSS[0] * TILE, "y": BOSS[1] * TILE, "w": TILE, "h": TILE}],
}
(ROOT / "shared/data/maps/chalawan-boss.json").write_bytes(json.dumps(layout, ensure_ascii=False, indent=1).encode("utf-8"))
g = Image.open(SRC / "map/ground.png").convert("RGB"); assert g.size == (W * TILE, H * TILE), g.size
gd = ROOT / "client/public/maps/chalawan-boss"; gd.mkdir(parents=True, exist_ok=True)
if not (gd / "ground.webp").exists(): g.save(gd / "ground.webp", quality=88, method=6)   # มีอยู่แล้ว = ภาพเดียวกัน ไม่เขียนทับ (ภาพโทนสีสร้างจากไฟล์นี้)
print("แมพ chalawan-boss", sum(r.count("G") for r in terrain), "ช่องเดินได้")
