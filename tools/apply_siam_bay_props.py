"""เขียน "ของหลัก" (props ที่ไม่ใช่ decal-/decor-) จากเครื่องมือสร้างแมพลง shared/data/maps/ban-pak-ao.json

    python tools/apply_siam_bay_props.py [art/_incoming/siam_map/siam-bay-map.json]

- อ่าน ban-pak-ao.json ที่มีอยู่ (ฟิลด์อื่น start/npcs/spawns/entries/exits/terrain/blocked/bridge คงเดิมทุกตัว) แล้วแทนที่เฉพาะ "props"
- ชื่อ → kind ของเกม: ชื่อตรงใน props.json ของชุดภาพ → "v2-"+ชื่อ → ชื่อ+"-v2" ไม่พบเลย = ลิสต์แล้วข้าม (ไม่เดา)
- เขียนเฉพาะฟิลด์ที่ไม่ใช่ค่าเริ่มต้น: flipX (true), scale (≠ 1 ปัด 2 ตำแหน่ง), solid (เฉพาะ false)
- decal-/decor- ประทับลงภาพพื้นโดย assemble_siam_bay_ground.py ไม่ใส่ในไฟล์แมพ
- หมายเหตุ: assemble_siam_bay_ground.py เขียน ban-pak-ao.json ใหม่ทั้งไฟล์ (props ว่าง) → รันสคริปต์นี้ต่อท้ายทุกครั้ง
"""
import json, sys
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
src_path = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "art/_incoming/siam_map/siam-bay-map.json"
map_path = ROOT / "shared/data/maps/ban-pak-ao.json"

src = json.loads(src_path.read_text(encoding="utf-8"))
layout = json.loads(map_path.read_text(encoding="utf-8"))
# กันพลาด: terrain ของแมพต้องมาจาก walk ของไฟล์นี้ (ไม่เช่นนั้นให้รัน assemble_siam_bay_ground.py ก่อน)
walk_terrain = ["".join("G" if c == "1" else "W" for c in r) for r in src["walk"]]
if layout["terrain"] != walk_terrain:
    raise SystemExit("terrain ใน ban-pak-ao.json ไม่ตรงกับ walk ของไฟล์นำเข้า → รัน tools/assemble_siam_bay_ground.py ก่อน")

SIZE = {}
for sd in ("set1", "set2", "set3", "set4", "set5", "set6", "bridges", "v2"):
    SIZE.update(json.loads((ROOT / f"client/public/sprites/props/{sd}/props.json").read_text(encoding="utf-8")))

props, skipped, renamed, stat = [], {}, {}, {"flipX": 0, "scale": 0, "solid_false": 0, "solid_true_ignored": 0, "decal_decor": 0}
NO_SCALE_EFFECT = lambda k: k.startswith("dock-") or k in ("bridge-main", "bridge-foot", "village-gate", "gate-wood", "pier", "pier-plank")
no_effect = {}
for p in src["props"]:
    n = p["name"]
    if n.startswith(("decal-", "decor-")):
        stat["decal_decor"] += 1
        continue
    kind = next((c for c in (n, "v2-" + n, n + "-v2") if c in SIZE), None)
    if kind is None:
        skipped[n] = skipped.get(n, 0) + 1
        continue
    if kind != n:
        renamed[n] = kind
    out = {"name": kind, "x": p["x"], "y": p["y"]}
    if p.get("flipX"):
        out["flipX"] = True; stat["flipX"] += 1
    sc = round(float(p.get("scale", 1.0)), 2)
    if sc != 1:
        out["scale"] = sc; stat["scale"] += 1
        if NO_SCALE_EFFECT(kind):
            no_effect[kind] = no_effect.get(kind, 0) + 1
    if p.get("solid") is False:
        out["solid"] = False; stat["solid_false"] += 1
    elif p.get("solid") is True:
        stat["solid_true_ignored"] += 1
    props.append(out)

layout["props"] = props
map_path.write_text(json.dumps(layout, ensure_ascii=False, indent=1), encoding="utf-8")
print(f"เขียน {map_path.relative_to(ROOT)}: props {len(props)} ชิ้น · decal/decor ข้าม (อยู่ในภาพพื้น) {stat['decal_decor']} · {stat}")
print("ชื่อที่ข้าม (ไม่พบในชุดภาพ):", skipped or "ไม่มี")
print("ชื่อที่แปลง:", renamed or "ไม่มี")
print("ของที่ scale ไม่มีผลแต่ scale ≠ 1:", no_effect or "ไม่มี")
