"""ดึงภาพที่ฝังเป็น base64 ในโมดูลเอฟเฟกต์ (client/src/vfx/*.js · ไฟล์จากแพ็กผู้ใช้) ออกเป็นไฟล์ภาพจริง (ผู้ใช้สั่ง 2026-10-25 ลดขนาดโหลด)
    python tools/extract_vfx_images.py
เดิม: ภาพ ~5 MB ฝังใน JS → ทุกคนโหลดตอนเข้าเกม (แม้ไม่ใช่นักมวย) · แคชแยกจากโค้ดไม่ได้ · base64 ใหญ่กว่าไฟล์จริง 1/3
ทำ: X.img.src='data:image/png;base64,...' → ไฟล์ client/public/vfx/<ชื่อโมดูล>/<ลำดับ>-<แฮช>.png (ชื่อมีแฮช = แคชยาวได้)
     และเลื่อนการโหลดจนกว่าจะเรียก startLazyVfxImages() (client/src/vfx/lazyImages.ts) — เช่นตอนมีนักมวยในฉาก
รันซ้ำได้ (ไฟล์ที่ดึงแล้วไม่มี data: เหลือ = ข้าม) · ได้โมดูลเวอร์ชันใหม่จากแพ็ก (มี data: อีก) รันใหม่ครั้งเดียว
"""
import base64, hashlib, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "client/src/vfx"
OUT = ROOT / "client/public/vfx"
PAT = re.compile(r"(\w+(?:\.\w+)*)\.src='data:image/png;base64,([A-Za-z0-9+/=]+)'")
LAZY = "(globalThis.__lazyVfxImg??={q:[],go:false}).go?(@REF.src='@URL'):globalThis.__lazyVfxImg.q.push([@REF,'@URL'])"


def main():
    total = 0
    for js in sorted(SRC.glob("*.js")):
        s = js.read_text(encoding="utf-8")
        if "data:image/png;base64," not in s:
            continue
        d = OUT / js.stem
        d.mkdir(parents=True, exist_ok=True)
        n = 0

        def put(m: re.Match) -> str:
            nonlocal n, total
            raw = base64.b64decode(m.group(2))
            name = f"{n}-{hashlib.sha1(raw).hexdigest()[:8]}.png"
            (d / name).write_bytes(raw)
            n += 1; total += len(raw)
            return LAZY.replace("@REF", m.group(1)).replace("@URL", f"/vfx/{js.stem}/{name}")

        s2 = PAT.sub(put, s)
        left = s2.count("data:image/png;base64,")
        js.write_text(s2, encoding="utf-8")
        print(f"{js.name}: ดึง {n} ภาพ · เหลือ data: {left} · {len(s) // 1024} → {len(s2) // 1024} KB")
    print(f"รวมภาพ {total // 1024} KB → {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    sys.exit(main())
