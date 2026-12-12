"""นำชุด asset แมพ (assets_all.zip ที่แตกแล้ว) เข้าโปรเจกต์

    python tools/import_asset_pack.py "<โฟลเดอร์ assets_all>"

- props_* ทุกหมวด → client/public/sprites/props/v2/ (รวมเป็นชุด v2 ชุดเดียว มี props.json รวม) ชื่อที่ซ้ำกับชุดเก่าเติมคำนำหน้า v2-
- tiles_v2/ + bake_ready/ → art/tiles_v2/ (ต้นฉบับสำหรับ tools/bake_ground_v2.py)
"""
import json, shutil, sys, glob, os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
src = Path(sys.argv[1])
dst = ROOT / "client/public/sprites/props/v2"
dst.mkdir(parents=True, exist_ok=True)
old = set()
for p in glob.glob(str(ROOT / "client/public/sprites/props/*/props.json")):
    if os.path.basename(os.path.dirname(p)) != "v2": old |= set(json.load(open(p, encoding="utf-8")))
merged, cats = {}, {}
for pj in sorted(src.glob("props_*/props.json")):
    cat = pj.parent.name[len("props_"):]
    for kind, meta in json.load(open(pj, encoding="utf-8")).items():
        name = f"v2-{kind}" if kind in old else kind
        shutil.copy(pj.parent / meta["file"], dst / f"{name}.png")
        merged[name] = {**meta, "file": f"{name}.png"}
        cats.setdefault(cat, []).append(name)
(dst / "props.json").write_text(json.dumps(merged, ensure_ascii=False, indent=1), encoding="utf-8")
(dst / "categories.json").write_text(json.dumps(cats, ensure_ascii=False, indent=1), encoding="utf-8")
tiles = ROOT / "art/tiles_v2"; tiles.mkdir(parents=True, exist_ok=True)
for f in glob.glob(str(src / "tiles_v2/*.png")): shutil.copy(f, tiles / os.path.basename(f))
(tiles / "bake_ready").mkdir(exist_ok=True)
for f in glob.glob(str(src / "bake_ready/*.png")): shutil.copy(f, tiles / "bake_ready" / os.path.basename(f))
print(f"props {len(merged)} ชิ้น ({', '.join(f'{c}:{len(v)}' for c, v in cats.items())}), tiles {len(glob.glob(str(tiles / '*.png')))} ลาย")
print("ชื่อที่เติม v2-:", [k for k in merged if k.startswith('v2-')])
