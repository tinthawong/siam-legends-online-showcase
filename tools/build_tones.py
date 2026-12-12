"""สร้างภาพฉากหลังโทนสีต่าง ๆ จากต้นฉบับ (สดใส/vivid) ตามค่าใน shared/data/tones.json — แก้ตัวเลขที่ไฟล์นั้นที่เดียวแล้วรัน:
    npm run build:tones            (= python tools/build_tones.py)  สร้าง comfort + soft ใหม่ทั้งหมด
    python tools/build_tones.py --check                              ตรวจอย่างเดียว (ขนาด/ช่องโปร่งใส/ไฟล์ขาด/ต้นฉบับไม่ถูกปรับซ้ำ)

- ต้นฉบับ = ไฟล์ที่ path เดิม (vivid) ห้ามแก้ · ไฟล์ที่ปรับแล้วอยู่ client/public/tones/<โทน>/<path เดิมใต้ client/public/>
- สร้างจากต้นฉบับเสมอ (ไม่อ่านจาก tones/) · manifest เก็บ sha256 ของต้นฉบับ: ถ้าต้นฉบับเปลี่ยนจากที่ manifest จำไว้จะรายงาน (กันปรับซ้ำ/ลืมสร้างใหม่)
- ปรับ: ภาพพื้นของแมพ (maps/<id>/ground.webp ของแมพที่เปิด) · ลายพื้น sprites/tiles · ของตั้ง/ของโปรยทุกชุด sprites/props/**.png (รวม hires) — ไม่ปรับ ตัวละคร/มอน/NPC/ไอเทม/ยันต์/UI/หน้าโหลด
- สูตรปรับสีใช้ grade() ตัวเดียวกับ art/_incoming/map/thungna_graded/grade_map_assets.py (ตรงกับตัวกรองในเครื่องมือเลือกโทน)
ต้องการ: pip install pillow numpy
"""
import hashlib, json, sys
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PUB = ROOT / "client/public"
OUT = PUB / "tones"
MAPS = ["duel-1", "duel-2", "duel-3", "ban-pak-ao", "mirror-dungeon", "dungeon-lobby", "tower-lobby", "tower", "thung-na", "pa-chai-len", "nakhon-suwan", "peat", "emerald-cave", "rainforest-waterfall", "red-field", "lost-jungle-city", "mist-mountain", "naga-river", "himmapan-forest", "phu-pha-yak", "khao-rahu", "siam-beach", "tiger-dungeon", "puroi-boss", "chalawan-boss", "anodat-boss", "world-boss-erw", "world-boss-nag", "world-boss-tsk", "lotus-landing", "sakura-garden", "bamboo-lion", "golden-lotus-marsh", "golden-tree", "flame-barge", "asura-crystal", "violet-storm", "wind-gate", "frost-isle", "golden-falls", "pvp-arena", "guildwar-1"]          # แมพที่เปิดอยู่ (มี ground.webp)
WEBP_Q = 90


def grade(rgb, sat, con, bri, hue, warm):
    """ตรงกับ grade_map_assets.py (saturate → contrast → brightness → hue-rotate → warm multiply)"""
    a = rgb.astype(np.float32) / 255.0
    m = np.array([[0.213 + 0.787 * sat, 0.715 - 0.715 * sat, 0.072 - 0.072 * sat],
                  [0.213 - 0.213 * sat, 0.715 + 0.285 * sat, 0.072 - 0.072 * sat],
                  [0.213 - 0.213 * sat, 0.715 - 0.715 * sat, 0.072 + 0.928 * sat]], dtype=np.float32)
    a = np.clip(a @ m.T, 0, 1)
    a = np.clip((a - 0.5) * con + 0.5, 0, 1)
    a = np.clip(a * bri, 0, 1)
    if hue:
        import math
        r = math.radians(hue); c, s = math.cos(r), math.sin(r)
        h = np.array([[0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928],
                      [0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.140, 0.072 - c * 0.072 - s * 0.283],
                      [0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072]], dtype=np.float32)
        a = np.clip(a @ h.T, 0, 1)
    if warm > 0:
        tint = np.array([255, 236, 206], dtype=np.float32) / 255.0
        a = a * (1 - warm) + a * tint * warm
    return np.clip(a * 255.0 + 0.5, 0, 255).astype(np.uint8)


def sources():
    """ต้นฉบับที่ต้องปรับ (path เทียบ client/public)"""
    out = []
    for m in MAPS:
        p = PUB / "maps" / m / "ground.webp"
        if p.exists(): out.append(p)
    out += sorted((PUB / "sprites/tiles").glob("*.png"))
    out += [p for p in sorted((PUB / "sprites/props").rglob("*.png")) if p.name != "preview.png"]
    return out


def sha(p: Path):
    return hashlib.sha256(p.read_bytes()).hexdigest()


def convert(src: Path, dst: Path, t: dict):
    im = Image.open(src)
    has_a = im.mode in ("RGBA", "LA", "PA") or "transparency" in im.info
    im = im.convert("RGBA" if has_a else "RGB")
    arr = np.array(im)
    arr[..., :3] = grade(arr[..., :3], t["sat"], t["con"], t["bri"], t.get("hue", 0), t.get("warm", 0))
    out = Image.fromarray(arr, im.mode)
    dst.parent.mkdir(parents=True, exist_ok=True)
    if dst.suffix == ".webp": out.save(dst, quality=WEBP_Q, method=6)
    else: out.save(dst, optimize=True)


def check(tones, srcs):
    """ตรวจ: ไฟล์ครบ · ขนาดพิกเซลเท่ากัน · ช่องโปร่งใสเท่ากันทุกพิกเซล · ต้นฉบับตรงกับ manifest"""
    problems = []
    man = json.loads((OUT / "manifest.json").read_text(encoding="utf-8")) if (OUT / "manifest.json").exists() else {}
    for p in srcs:
        rel = p.relative_to(PUB).as_posix()
        if man.get("sources", {}).get(rel) not in (None, sha(p)): problems.append(f"ต้นฉบับเปลี่ยนจาก manifest (สร้างโทนใหม่ หรือถูกปรับซ้ำ): {rel}")
    for name in tones:
        if name == "vivid": continue
        sizes = 0
        for p in srcs:
            rel = p.relative_to(PUB).as_posix(); q = OUT / name / rel
            if not q.exists(): problems.append(f"ไม่มีไฟล์ {name}/{rel}"); continue
            sizes += q.stat().st_size
            a, b = Image.open(p), Image.open(q)
            if a.size != b.size: problems.append(f"ขนาดต่าง {name}/{rel}: {a.size} vs {b.size}"); continue
            ha = a.mode in ("RGBA", "LA", "PA") or "transparency" in a.info
            if ha:
                aa, ba = np.array(a.convert("RGBA"))[..., 3], np.array(b.convert("RGBA"))[..., 3]
                if not np.array_equal(aa, ba): problems.append(f"ช่องโปร่งใสต่าง {name}/{rel}: {int((aa != ba).sum())} พิกเซล")
        print(f"  {name}: {len(srcs)} ไฟล์ รวม {sizes/1e6:.1f} MB")
    return problems


def main():
    cfg = json.loads((ROOT / "shared/data/tones.json").read_text(encoding="utf-8"))
    tones = cfg["tones"]; srcs = sources()
    if "--check" not in sys.argv:
        total = 0
        for name, t in tones.items():
            if name == "vivid": continue
            for i, p in enumerate(srcs):
                convert(p, OUT / name / p.relative_to(PUB), t)
            print(f"สร้าง {name}: {len(srcs)} ไฟล์")
        # ภาพตัวอย่างหน้าตั้งค่า (3 โทน) จากภาพตัวอย่างต้นฉบับ: client/public/ui/tone/preview-<โทน>.webp (vivid = ต้นฉบับ)
        sample = ROOT / "art/_incoming/ui/graphics_tone/graphics_tone_preview_sample.webp"
        if sample.exists():
            for name, t in tones.items():
                dst = PUB / "ui/tone" / f"preview-{name}.webp"
                if name == "vivid":
                    dst.parent.mkdir(parents=True, exist_ok=True); Image.open(sample).convert("RGB").save(dst, quality=90, method=6)
                else: convert(sample, dst, t)
            print("สร้างภาพตัวอย่างหน้าตั้งค่า 3 โทน")
        (OUT).mkdir(parents=True, exist_ok=True)
        (OUT / "manifest.json").write_text(json.dumps({"note": "สร้างโดย tools/build_tones.py", "tones": {k: v for k, v in tones.items() if k != "vivid"},
            "sources": {p.relative_to(PUB).as_posix(): sha(p) for p in srcs}}, ensure_ascii=False, indent=1), encoding="utf-8")
    probs = check(tones, srcs)
    for s in probs[:20]: print("  ✗", s)
    print("ตรวจแล้ว:", "ผ่านทั้งหมด" if not probs else f"พบปัญหา {len(probs)} ข้อ")
    sys.exit(1 if probs else 0)


if __name__ == "__main__":
    main()
