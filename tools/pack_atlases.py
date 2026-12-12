"""รวมภาพเล็กหลายร้อยไฟล์เป็นแผ่นรวม (atlas) ลดจำนวนคำขอตอนเข้าเกม (ผู้ใช้สั่ง 2026-10-25 · เข้าเกมครั้งแรก ~930 คำขอ)
    python tools/pack_atlases.py
ทำ:
  กลุ่ม base  = sprites/base-male + sprites/base-female (ภาพนิ่ง/ท่าเดิน/ท่าต่อย/เก็บของ/โดนตี/สกิล)
  กลุ่ม equip = sprites/equipment (ภาพทับเสื้อ/กางเกง/อาวุธ 8 ทิศ)
  กลุ่ม npc-<ชื่อ> = sprites/npcs/<ชื่อ> (เฟรมท่ายืน NPC ทีละตัว)
  กลุ่ม summon-<ชื่อ> = sprites/monsters/summon-<ชื่อ> (ผีที่หมอผีเรียก 8 ทิศ)
  → client/public/atlas/<กลุ่ม>.png (วางภาพเดิมทุกพิกเซลตรงตัว ไม่ย่อ/ไม่แปลงสี) + client/src/atlas/index.json (ไฟล์เดิม → ตำแหน่งในแผ่นรวม)
ไฟล์เดิมยังอยู่ครบ (หน้าสร้างตัวละคร/การ์ด HUD ใช้ <img> ตรง) · เกมโหลดผ่าน client/src/atlasLoader.ts ไฟล์ที่ไม่อยู่ในแผ่นรวมโหลดแยกเหมือนเดิม
แก้ภาพในกลุ่มเหล่านี้แล้วต้องรันใหม่ — npm run build จะหยุดพร้อมบอกถ้าแผ่นรวมเก่ากว่าภาพ (client/vite.config.ts · แฮชวิธีเดียวกับ src_hash)
"""
import hashlib, json, sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PUB = ROOT / "client/public"
OUT_IMG = PUB / "atlas"
OUT_IDX = ROOT / "client/src/atlas/index.json"
MAX_W, MAX_H, PAD = 2048, 2048, 1


def groups() -> dict[str, list[str]]:
    g = {"base": ["sprites/base-male", "sprites/base-female"], "equip": ["sprites/equipment"]}
    for d in sorted((PUB / "sprites/npcs").iterdir()):
        if d.is_dir():
            g[f"npc-{d.name}"] = [f"sprites/npcs/{d.name}"]
    for d in sorted((PUB / "sprites/monsters").glob("summon-*")):   # ผีที่หมอผีเรียก: ท่า 8 ทิศ ~440 เฟรมต่อตัว (tools/import_summon_sprites.py)
        if d.is_dir():
            g[d.name] = [f"sprites/monsters/{d.name}"]
    return g


def files_of(roots: list[str]) -> list[str]:
    out = []
    for r in roots:
        out += [p.relative_to(PUB).as_posix() for p in (PUB / r).rglob("*.png")]
    return sorted(out)


def src_hash(rels: list[str]) -> str:
    """แฮชเนื้อหาไฟล์ต้นทาง (ต้องตรงกับ atlasSrcHash ใน client/vite.config.ts)"""
    h = hashlib.sha1()
    for r in rels:
        h.update((r + "|").encode())
        h.update((PUB / r).read_bytes())
    return h.hexdigest()[:10]


def pack(items: list[tuple[str, Image.Image]]) -> list[list[tuple[str, Image.Image, int, int]]]:
    """แถวเรียงตามความสูง (shelf) · เกิน MAX_H = แผ่นใหม่"""
    items = sorted(items, key=lambda t: (-t[1].height, -t[1].width, t[0]))
    sheets, cur, x, y, row = [], [], 0, 0, 0
    for name, im in items:
        w, h = im.width + PAD, im.height + PAD
        if x + w > MAX_W:
            x, y, row = 0, y + row, 0
        if y + h > MAX_H:
            sheets.append(cur); cur, x, y, row = [], 0, 0, 0
        cur.append((name, im, x, y))
        x += w; row = max(row, h)
    if cur:
        sheets.append(cur)
    return sheets


def main():
    OUT_IMG.mkdir(parents=True, exist_ok=True)
    OUT_IDX.parent.mkdir(parents=True, exist_ok=True)
    idx = {"atlases": {}, "files": {}}
    for old in OUT_IMG.glob("*.png"):
        old.unlink()
    total = 0
    for gname, roots in groups().items():
        rels = files_of(roots)
        if not rels:
            continue
        items = []
        for r in rels:
            im = Image.open(PUB / r)
            im = im.convert("RGBA") if im.mode != "RGBA" else im.copy()
            items.append((r, im))
        sheets = pack(items)
        for si, sheet in enumerate(sheets):
            name = gname if len(sheets) == 1 else f"{gname}-{si + 1}"
            W = max(x + im.width for _, im, x, _y in sheet)
            H = max(y + im.height for _, im, _x, y in sheet)
            atlas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
            for r, im, x, y in sheet:
                atlas.paste(im, (x, y))
                idx["files"][r] = [name, x, y, im.width, im.height]
            atlas.save(OUT_IMG / f"{name}.png", optimize=True)
            v = hashlib.sha1((OUT_IMG / f"{name}.png").read_bytes()).hexdigest()[:10]
            idx["atlases"][name] = {"v": v, "group": gname}
        idx.setdefault("groups", {})[gname] = {"roots": roots, "src": src_hash(rels), "n": len(rels)}
        total += len(rels)
        print(f"{gname}: {len(rels)} ไฟล์ → {len(sheets)} แผ่น")
    OUT_IDX.write_text(json.dumps(idx, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"รวม {total} ไฟล์ → {len(idx['atlases'])} แผ่น · {OUT_IDX.relative_to(ROOT)}")


if __name__ == "__main__":
    sys.exit(main())
