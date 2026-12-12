"""นำเข้าดันเจี้ยนสระอโนดาตต้องสาป (แพ็ก pack-20261117/02_dungeon_anodat + 03_dungeon_select)
    python tools/import_anodat.py [โฟลเดอร์แพ็ก]   (ไม่ใส่ = ../pack-20261117)
ทำ:
  แมพ   map/anodat-boss.json → shared/data/maps/anodat-boss.json · map/arena_map.png → client/public/maps/anodat-boss/ground.webp
  บอส   sprite/makara_f1.png (ช่อง 168 · 11 คอลัมน์) / makara_f2.png (ช่อง 180) → client/public/sprites/monsters/makara_f1|makara_f2/<ท่า>_<n>.png + sheet.json
        แถวตาม anodat_data.json > sprites · ร่าง 1 แถว fire = ท่าลูกไฟ (ในชีตชื่อ death) · ยังไม่มีท่าเดิน/โดนตี: walk = ท่ายืน (เลื่อนตัวด้วยโค้ด)
  เอฟเฟกต์ fx/*.png (ขาวทอง พื้นใส) → client/public/sprites/fx/makara/<ชื่อ>.webp (ขนาดเต็ม)
  หน้าเลือกดัน  03 assets/anodat_splash.png → client/public/ui/dungeon2/art/anodat_splash.webp · bs_makara.png → x_bs_makara.png
  จอโหลด  banner_dungeon_select.png → client/public/loading/anodat-boss/wide.webp + tall.webp (ครอปจุดโฟกัส 72% 40%)
หลังรัน: npm run build:tones (แมพใหม่ต้องมีภาพโทนสี)
"""
import json, sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PACK = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT.parent / "pack-20261117"
SRC, SEL = PACK / "02_dungeon_anodat", PACK / "03_dungeon_select"
PUB = ROOT / "client/public"
DATA = json.loads((SRC / "anodat_data.json").read_text(encoding="utf-8"))

# ---------- แมพ ----------
lay = json.loads((SRC / "map/anodat-boss.json").read_text(encoding="utf-8"))
grid = [r for r in (SRC / "map/walkable_grid_48x32.txt").read_text(encoding="utf-8").splitlines() if r.strip()]
assert len(grid) == 32 and all(len(r) == 48 for r in grid), "ตารางเดินต้อง 48x32"
assert all((c == ".") == (t == "G") for g, tr in zip(grid, lay["terrain"]) for c, t in zip(g, tr)), "terrain ไม่ตรงกับตารางเดิน"
(ROOT / "shared/data/maps/anodat-boss.json").write_text(json.dumps(lay, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
gd = PUB / "maps/anodat-boss"; gd.mkdir(parents=True, exist_ok=True)
img = Image.open(SRC / "map/arena_map.png").convert("RGB"); assert img.size == (1536, 1024), img.size
img.save(gd / "ground.webp", quality=88, method=6)

# ---------- บอส 2 ร่าง ----------
HIT = {"tail": 5, "water": 5, "fire": 4, "storm": 3, "leap": 5, "roar": 3}
LOOP = {"idle"}
def cut_boss(form: str, sheet_name: str):
    sp = DATA["sprites"][form]
    meta_src = json.loads((SRC / sp["json"]).read_text(encoding="utf-8"))["spritesheet"]
    cell, cols = sp["cell"], meta_src["columns"]
    counts = {r["row"]: r["frame_count"] for r in meta_src["rows"]}
    sh = Image.open(SRC / sp["file"]).convert("RGBA")
    out = PUB / f"sprites/monsters/{sheet_name}"; out.mkdir(parents=True, exist_ok=True)
    for f in out.glob("*.png"): f.unlink()
    anims, bottom = {}, 0
    for name, row in sp["rows"].items():
        n = min(cols, sp.get("framesOverride", {}).get(name, counts.get(row, 9)))
        frames = []
        for c in range(n):
            im = sh.crop((c * cell, row * cell, (c + 1) * cell, (row + 1) * cell))
            bb = im.getbbox()
            if not bb: continue
            if name == "idle": bottom = max(bottom, bb[3])
            fn = f"{name}_{len(frames)}.png"; im.save(out / fn, optimize=True); frames.append(fn)
        anims[name] = {"frames": frames, "frameMs": 100, "loop": name in LOOP, **({"hitFrame": HIT[name]} if name in HIT else {})}
    anims["walk"] = {**anims["idle"], "frameMs": 120, "loop": True}   # ยังไม่มีท่าเดิน: ท่ายืนเลื่อนตัว
    anims["attack"] = {**anims["tail"]}                                # ท่าตีปกติ = ฟาดหาง
    if "death" not in anims: anims["death"] = {**anims["idle"], "loop": False}
    meta = {"frameWidth": cell, "frameHeight": cell, "anchor": {"x": cell // 2, "y": bottom - 4, "note": "เท้าบอส (bbox ล่างของท่ายืน) · ไม่มีเงาวงรี"}, "animations": anims}
    (out / "sheet.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
    print(sheet_name, {k: len(v["frames"]) for k, v in anims.items()}, "anchor", meta["anchor"]["y"])
cut_boss("1", "makara_f1")
cut_boss("2", "makara_f2")

# ---------- เอฟเฟกต์ ----------
fx = PUB / "sprites/fx/makara"; fx.mkdir(parents=True, exist_ok=True)
for f in fx.glob("*.webp"): f.unlink()
for f in sorted((SRC / "fx").glob("*.png")): Image.open(f).convert("RGBA").save(fx / (f.stem + ".webp"), quality=90, method=6)
print("fx", len(list(fx.glob("*.webp"))))

# ---------- หน้าเลือกดันเจี้ยน + จอโหลด ----------
art = PUB / "ui/dungeon2/art"
sp = Image.open(SEL / "assets/anodat_splash.png").convert("RGB")
sp.resize((1280, round(sp.height * 1280 / sp.width)), Image.LANCZOS).save(art / "anodat_splash.webp", quality=86, method=6)
Image.open(SEL / "assets/bs_makara.png").save(art / "x_bs_makara.png", optimize=True)
ld = PUB / "loading/anodat-boss"; ld.mkdir(parents=True, exist_ok=True)
bn = Image.open(SRC / "map/banner_dungeon_select.png").convert("RGB")
bn.resize((1600, round(bn.height * 1600 / bn.width)), Image.LANCZOS).save(ld / "wide.webp", quality=84, method=6)
tw = round(bn.height * 9 / 16); cx = round(bn.width * 0.72); x0 = max(0, min(bn.width - tw, cx - tw // 2))
bn.crop((x0, 0, x0 + tw, bn.height)).resize((540, 960), Image.LANCZOS).save(ld / "tall.webp", quality=84, method=6)
info = {
    "id": "anodat-boss", "name": "สระอโนดาตต้องสาป", "subtitle": "ดันเจี้ยนแดนสวรรค์", "image": "wide.webp", "imagePortrait": "tall.webp",
    "layout": {"wide": {"align": "left", "x": 0.05, "y": 0.74}, "portrait": {"align": "center", "x": 0.5, "y": 0.8}},
    "tips": ["คำสาปอโนดาต: คนที่ถูกสาปต้องวิ่งแยกกัน ยืนทับกันโดนซ้ำ", "สระท่วมลาน: ขึ้นใบบัวทอง 3 จุด จุดละไม่เกิน 2 คน", "บัวบานกลืนแสง: รุมตีบอสให้แรงพอ ดอกบัวจะหยุดดูดเลือด"],
    "font": {"title": "Pridi", "weightTitle": 600, "body": "Sarabun", "weightBody": 600}, "titleSize": {"wide": 0.1, "portrait": 0.07},
}
(ld / "info.json").write_text(json.dumps(info, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
print("เสร็จ: แมพ + บอส 2 ร่าง + เอฟเฟกต์ + ภาพหน้าเลือกดัน + จอโหลด")
