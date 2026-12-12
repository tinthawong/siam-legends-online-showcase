"""นำเข้าภาพผีที่หมอผีเรียก (shaman_skills_pack · ผู้ใช้ส่ง 2026-10-28) → client/public/sprites/monsters/<โฟลเดอร์>/ แบบ sheet มอน (เฟรม PNG + sheet.json)
ใช้: python tools/import_summon_sprites.py <โฟลเดอร์ที่แตก shaman_skills_pack.zip>
- ใช้แถวทิศใต้ (S หันเข้ากล้อง) ของ atlas 8 ทิศ เหมือนมอนทุกตัวในเกม (หันกล้องทิศเดียว)
- จัดทุกท่าให้จุดกลางเท้า (cx, feet ใน meta) ตรงจุดยึดเดียวกัน (ท่ายืน) → สลับท่าแล้วตัวไม่กระโดด
- ท่า: idle · walk · attack (hitFrame = เฟรมกลาง) · hit (= hurt) · death (กุมารไม่มี = ใช้ hurt แล้วเกมจางหายเอง)
- ท่าแยก 8 ทิศ (ผู้ใช้สั่ง 2026-10-28 "เดินไม่ครบ 8 ทิศ"): <ท่า>@<ทิศ> เช่น walk@SE (ไฟล์ walk_SE_0.png) · GameScene.playSheet เลือกตามทิศที่หัน
  ท่าไม่มีทิศ (walk/idle/…) = ทิศใต้ (S) เหมือนเดิม · ทุกทิศจัดจุดกลางเท้าตรงจุดยึดเดียวกัน
ใช้ซ้ำจากต้นฉบับที่เก็บแล้ว: python tools/import_summon_sprites.py art/summons
ต้นฉบับเก็บที่ art/summons/
"""
import json, shutil, sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "client/public/sprites/monsters"
ART = ROOT / "art/summons"
SETS = {   # โฟลเดอร์ในเกม: (atlas, meta, ms ต่อเฟรมของแต่ละท่า)
    "summon-kuman": ("kuman8_atlas.png", "kuman8_meta.json", {"idle": 120, "walk": 90, "attack": 70, "hurt": 80, "death": 110}),
    "summon-phrai": ("phrai8_atlas.png", "phrai8_meta.json", {"idle": 120, "walk": 100, "attack": 70, "hurt": 80, "death": 110}),
}
NAME = {"hurt": "hit"}


def main(src: Path):
    ART.mkdir(parents=True, exist_ok=True)
    for folder, (atlas, metaf, ms) in SETS.items():
        meta = json.loads((src / metaf).read_text(encoding="utf-8"))
        im = Image.open(src / atlas).convert("RGBA")
        if (src / atlas).resolve() != (ART / atlas).resolve(): shutil.copyfile(src / atlas, ART / atlas); shutil.copyfile(src / metaf, ART / metaf)
        C = meta["cell"]
        allrows = {(r["anim"], r["dir"]): r for r in meta["rows"]}
        rows = {a: r for (a, d), r in allrows.items() if d == "S"}
        ref = rows["idle"]; ax, ay = round(ref["cx"]), ref["feet"]
        out = OUT / folder
        if out.exists(): shutil.rmtree(out)
        out.mkdir(parents=True)
        anims = {}
        src_anims = [a for a in ("idle", "walk", "attack", "hurt", "death") if a in rows]
        if "death" not in rows: src_anims.append("death")   # ไม่มีท่าตาย: ใช้ท่าโดนตีแทน
        dirs = sorted({d for (_, d) in allrows})
        for a in src_anims:
            name = NAME.get(a, a)
            for d in [None] + dirs:   # None = ท่าเดิม (ทิศใต้)
                r = allrows.get((a, d or "S")) or allrows[("hurt", d or "S")]
                dx, dy = ax - round(r["cx"]), ay - r["feet"]
                files = []
                for f in range(r["n"]):
                    cell = im.crop((f * C, r["row"] * C, f * C + C, r["row"] * C + C))
                    fr = Image.new("RGBA", (C, C)); fr.alpha_composite(cell, (max(0, dx), max(0, dy)), (max(0, -dx), max(0, -dy)))
                    fn = f"{name}_{d}_{f}.png" if d else f"{name}_{f}.png"; fr.save(out / fn); files.append(fn)
                key = f"{name}@{d}" if d else name
                anims[key] = {"frames": files, "frameMs": ms[a], "loop": name in ("idle", "walk")}
                if name == "attack": anims[key]["hitFrame"] = r["n"] // 2
        (out / "sheet.json").write_text(json.dumps({"frameWidth": C, "frameHeight": C, "anchor": {"x": ax, "y": ay}, "animations": anims}, ensure_ascii=False, indent=1), encoding="utf-8")
        print(folder, C, (ax, ay), len(anims), "ท่า", sum(len(v["frames"]) for v in anims.values()), "เฟรม")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
