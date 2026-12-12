"""วางวงวาปแมพสวรรค์ให้ตรงประตูในภาพพื้น + ช่องในประตูเดินเข้าได้ (ผู้ใช้สั่ง 2026-11-26 "แก้วงวาปแมพอื่นๆด้วยให้มันตรงกับประตู ไม่ใช่วางมั่วๆ และสามารถเดินเข้าได้ด้วย")
วงวาปในเกมวาดกลางกรอบ exit (กว้าง = กว้างกรอบ) · ตำแหน่งในตารางวัดจากภาพพื้นจริง (ประตู/วงแหวนในภาพ) ทีละแมพ
    python tools/fix_heaven_gates.py            (ทุกแมพในตาราง)
    python tools/fix_heaven_gates.py <map-id>   (แมพเดียว · สคริปต์ assemble_* เรียกหลังเขียนแมพ)
แก้ shared/data/maps/<id>.json: exits[].x/y/w/h (px) + ช่องในกรอบ/ทางเชื่อมที่เป็นน้ำ (W) → เดินได้ (G)
"""
import io, json, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
T = 32
# map → { ปลายทาง exit: (กรอบวาป x0,y0,x1,y1 หน่วยช่อง รวมขอบ, [ช่องเดินได้เพิ่ม x0,y0,x1,y1 ...]) }
GATES = {
    "lotus-landing": {"nakhon-suwan": ((1, 12, 3, 14), [(1, 11, 5, 15)])},   # ประตูทองซ้าย (หน้าวงแหวน) · ขวา = บันไดออกขอบแมพ คงเดิม
    "sakura-garden": {"lotus-landing": ((1, 23, 3, 25), [(1, 22, 4, 26)]), "bamboo-lion": ((92, 22, 94, 24), [(91, 21, 94, 25)])},   # วงแหวนซากุระเหนือปลายทางเดิน
    "bamboo-lion": {"sakura-garden": ((3, 26, 5, 28), []), "golden-lotus-marsh": ((91, 26, 93, 28), [])},   # วงแหวนหินกลางสะพาน
    "golden-lotus-marsh": {"bamboo-lion": ((2, 26, 5, 28), []), "golden-tree": ((90, 26, 93, 28), [])},
    "golden-tree": {"golden-lotus-marsh": ((4, 25, 7, 28), []), "flame-barge": ((88, 25, 91, 28), [])},
    "flame-barge": {"golden-tree": ((3, 28, 5, 30), []), "asura-crystal": ((91, 28, 93, 30), [])},
    "asura-crystal": {"flame-barge": ((3, 28, 5, 30), []), "violet-storm": ((90, 28, 92, 30), [])},
    "violet-storm": {"asura-crystal": ((4, 27, 6, 29), [(4, 27, 7, 29)]), "wind-gate": ((90, 27, 92, 29), [(89, 27, 92, 29)])},
    "golden-falls": {"frost-isle": ((4, 28, 6, 30), []), "heaven-12": ((90, 28, 92, 30), [])},   # ซุ้มประตูทอง (ขยับขึ้น 1 แถวให้อยู่ในซุ้ม)
    "frost-isle": {"wind-gate": ((7, 27, 9, 29), []), "golden-falls": ((86, 27, 88, 29), [])},   # ประตูน้ำแข็ง (ผังวางตรงแล้ว)
    "wind-gate": {"violet-storm": ((4, 28, 6, 30), []), "frost-isle": ((90, 28, 92, 30), [(89, 28, 92, 30)])},
}


def apply(map_id: str) -> None:
    gates = GATES.get(map_id)
    if not gates: return
    p = ROOT / "shared/data/maps" / f"{map_id}.json"
    raw = io.open(p, encoding="utf-8", newline="").read()
    L = json.loads(raw)
    terr = [list(r) for r in L["terrain"]]
    for e in L["exits"]:
        g = gates.get(e["to"])
        if not g: continue
        (x0, y0, x1, y1), extra = g
        e.update({"x": x0 * T, "y": y0 * T, "w": (x1 - x0 + 1) * T, "h": (y1 - y0 + 1) * T})
        for a0, b0, a1, b1 in [(x0, y0, x1, y1), *extra]:
            for y in range(b0, b1 + 1):
                for x in range(a0, a1 + 1):
                    if terr[y][x] == "W": terr[y][x] = "G"
    L["terrain"] = ["".join(r) for r in terr]
    for en in L.get("entries", []):   # จุดเข้า (เกิดตอนวาปมา) ห้ามอยู่ในกรอบวาป ไม่งั้นวาปกลับทันที
        cx, cy = en["x"] // T, en["y"] // T
        for e in L["exits"]:
            assert not (e["x"] // T <= cx < (e["x"] + e["w"]) // T and e["y"] // T <= cy < (e["y"] + e["h"]) // T), (map_id, en, e)
    out = json.dumps(L, ensure_ascii=False, indent=1)
    if "\r\n" in raw: out = out.replace("\n", "\r\n")
    io.open(p, "w", encoding="utf-8", newline="").write(out)
    print(f"{map_id}: วาง {len(gates)} ประตู")


if __name__ == "__main__":
    for mid in (sys.argv[1:] or list(GATES)): apply(mid)
