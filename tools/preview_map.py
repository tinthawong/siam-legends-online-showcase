"""ภาพตรวจแมพ: พื้น (ground.webp ที่เกมใช้) + ของประดับเรียงลำดับความลึกและเงาแบบเดียวกับใน GameScene

    python tools/preview_map.py ban-pak-ao [out.png] [--walk] [--crop x0,y0,x1,y1]
        --crop = ช่อง 32 px (ขยาย 2 เท่า ถ้าไม่ใส่ --scale) · --walk = ทาสีช่องเดินได้เขียว/ขวางแดง/น้ำฟ้า (คิดฐาน props + blocked + bridge)
    ตัวเลือกเทียบกับภาพอ้างอิง (หน่วยช่อง 64 px แบบ art/ref/0X_*.png):
        --zone c0,r0,c1,r1   ตัดเฉพาะโซน (c1,r1 = มุมล่างขวา ไม่รวมช่องนั้น)
        --grid               เส้นกริด 64 px + ป้าย "col,row" ทุกช่อง (เส้นหนาทุก 5 ช่อง)
        --ref                ผลลัพธ์ 3 ช่องเรียงแนวนอน [ภาพอ้างอิง art/ref/ref-1920x1408.png | แมพปัจจุบัน | ซ้อน 50%]
        --scale N            ขยายผลลัพธ์ N เท่า (ค่าเริ่ม 1)

ภาพแมพ = ground.webp ที่ bake แล้ว + props + เงา วาดตามกฎเดียวกับ GameScene.drawProps:
  ชิ้นที่ "block" (ขวางทาง หรืออยู่นอกชุด set1) depth = y-8 เงา y-8.5 · ชิ้นแบน/ของเล็กชุด set1 depth -1 เงา -2 · dock-/pier/stepping-stone ไม่มีเงา
"""
import argparse, json, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
CELL = 64   # หน่วยกริดของภาพอ้างอิง

ap = argparse.ArgumentParser()
ap.add_argument("mid")
ap.add_argument("out", nargs="?")
ap.add_argument("--walk", action="store_true")
ap.add_argument("--crop")
ap.add_argument("--zone")
ap.add_argument("--grid", action="store_true")
ap.add_argument("--ref", action="store_true")
ap.add_argument("--gamerules", action="store_true", help="--walk คิดฐานตามกฎเกมปัจจุบัน: คูณ scale (0.3–3) และเคารพ solid ของ prop (ค่าเริ่ม = กฎเดิม)")
ap.add_argument("--ground", action="store_true", help="พื้นสำเร็จรูป + ช่องเดินไม่ได้แดงโปร่ง + start (ฟ้า) + เขตมอน (ทอง) ไม่วาด props")
ap.add_argument("--scale", type=int)
ap.add_argument("--refimg", help="ภาพอ้างอิงสำหรับ --ref (ค่าเริ่ม art/ref/ref-1920x1408.png)")
A = ap.parse_args()
out = A.out or str(ROOT / f"preview-{A.mid}.png")
L = json.loads((ROOT / f"shared/data/maps/{A.mid}.json").read_text(encoding="utf-8"))
T = L["tile"]
meta = {}
for p in (ROOT / "client/public/sprites/props").glob("*/props.json"):
    for k, v in json.loads(p.read_text(encoding="utf-8")).items():
        meta[k] = {**v, "dir": p.parent.name}

# ---- กฎเดียวกับ shared/map.ts / GameScene
DOCKS = {k for k in meta if k.startswith("dock-")} | {k for k in meta if k.startswith(("stairs-", "ramp-"))}   # ท่าเรือ/บันได: แบน ไม่ขวาง ไม่มีเงา
FLAT = DOCKS | {"pier", "pier-plank", "stepping-stone"}
NOT_SOLID = DOCKS | {"flowers-yellow", "flowers-pink", "tall-grass", "fern", "seashell", "starfish", "stepping-stone", "rice-straw",
                     "morning-glory", "lotus", "pier", "pier-plank"}


def is_solid(kind):
    return kind not in NOT_SOLID and meta[kind]["width"] >= T / 2


def prop_scale(pr):
    """เหมือน clampPropScale ใน shared/map.ts: ตัวเลขจำกัด 0.3–3 ไม่ใช่ตัวเลข = 1 (แมพที่ไม่มี scale = 1 → ภาพเหมือนเดิม)"""
    v = pr.get("scale")
    return min(3.0, max(0.3, float(v))) if isinstance(v, (int, float)) and not isinstance(v, bool) else 1.0


def render_game():
    base = Image.open(ROOT / f"client/public/maps/{A.mid}/ground.webp").convert("RGBA")
    ev = []   # (depth, ลำดับ, ชนิด, ข้อมูล) — เรียงตาม depth แล้วตามลำดับเดิม (Phaser ใช้ลำดับที่สร้างเมื่อ depth เท่ากัน)
    missing = []
    for i, pr in enumerate(L["props"]):
        m = meta.get(pr["name"])
        if not m:
            missing.append(pr["name"])
            continue
        kind = pr["name"]
        block = kind not in FLAT and (is_solid(kind) or m["dir"] != "set1")
        depth = pr["y"] - 8 if block else -1
        if kind not in FLAT:
            ev.append((depth - 0.5 if block else -2, 2 * i, "shadow", pr, m))
        ev.append((depth, 2 * i + 1, "sprite", pr, m))
    ev.sort(key=lambda e: (e[0], e[1]))
    for depth, _, what, pr, m in ev:
        if what == "shadow":
            w = m["shadowWidth"] * prop_scale(pr)
            h = max(3, round(w * 0.3))
            layer = Image.new("RGBA", base.size, (0, 0, 0, 0))
            ImageDraw.Draw(layer).ellipse([pr["x"] - w / 2, pr["y"] - h / 2, pr["x"] + w / 2, pr["y"] + h / 2], fill=(0, 0, 0, 70))
            base = Image.alpha_composite(base, layer)
        else:
            im = Image.open(ROOT / "client/public/sprites/props" / m["dir"] / m["file"]).convert("RGBA")
            ax = m["anchor"]["x"]
            if pr.get("flipX"):
                im = im.transpose(Image.FLIP_LEFT_RIGHT)
                ax = m["width"] - 1 - ax
            sc, ay = prop_scale(pr), m["anchor"]["y"] + 1
            step = round(sc * 20)
            if abs(sc - 1) > 0.01 and step != 20:   # เกม: texture ย่อ/ขยายแบบเรียบ ปัด scale เป็นทวีคูณ 0.05 (GameScene.scaledPropTexture)
                sc = step / 20
                tw, th = max(1, round(im.width * sc)), max(1, round(im.height * sc))   # ขนาดเป้าหมาย = ขนาดภาพเกิน × scale
                hp = ROOT / "client/public/sprites/props/hires" / f"{pr['name']}.png"
                if hp.exists():   # เหมือนเกม: ใช้ภาพความละเอียดสูงเป็นแหล่ง ย่อมากกว่า 2.5 เท่าให้ย่อทีละขั้นไม่เกินครึ่ง
                    src = Image.open(hp).convert("RGBA")
                    if pr.get("flipX"):
                        src = src.transpose(Image.FLIP_LEFT_RIGHT)
                    while src.width / tw > 2.5 and src.height / th > 2.5:
                        src = src.resize((round(src.width / 2), round(src.height / 2)), Image.LANCZOS)
                    im = src
                im = im.resize((tw, th), Image.LANCZOS)
                ax, ay = ax * sc, ay * sc
            layer = Image.new("RGBA", base.size, (0, 0, 0, 0))
            layer.paste(im, (int(round(pr["x"] - ax)), int(round(pr["y"] - ay))))
            base = Image.alpha_composite(base, layer)
    if missing:
        print("props ที่ไม่มีภาพ:", sorted(set(missing)))
    return base


def walk_overlay(base):
    blocked = {tuple(b) for b in L.get("blocked", [])}
    bridge = {tuple(b) for b in L.get("bridge", [])}
    for pr in L["props"]:
        m = meta.get(pr["name"])
        if A.gamerules and m and pr.get("solid") is False:
            continue
        w = m["width"] * (prop_scale(pr) if A.gamerules else 1.0) if m else 0
        if not m or pr["name"] in FLAT or w < T / 2 or pr["name"] in ("village-gate", "gate-wood"):
            continue
        half = w * 0.35
        rows = 2 if w > T * 3 else 1
        py = int((pr["y"] - 1) // T)
        for y in range(py - rows + 1, py + 1):
            for x in range(int((pr["x"] - half) // T), int((pr["x"] + half - 1) // T) + 1):
                blocked.add((x, y))
    ov = Image.new("RGBA", base.size, (0, 0, 0, 0))
    od = ImageDraw.Draw(ov)
    for y, row in enumerate(L["terrain"]):
        for x, c in enumerate(row):
            if (x, y) in bridge and (x, y) not in blocked:
                col = (0, 255, 0, 70)
            elif (x, y) in blocked:
                col = (255, 0, 0, 90)
            elif c == "W":
                col = (0, 80, 255, 50)
            else:
                col = (0, 255, 0, 55)
            od.rectangle([x * T, y * T, x * T + T - 1, y * T + T - 1], fill=col)
    return Image.alpha_composite(base, ov)


def draw_grid(img, x0, y0, scale):
    """กริด 64 px ติดป้าย col,row (พิกัดสมบูรณ์ของแมพ) สไตล์เดียวกับภาพ art/ref/0X_*.png"""
    ov = Image.new("RGBA", img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    step = CELL * scale
    try:
        font = ImageFont.truetype("arialbd.ttf", max(10, int(11 * scale ** 0.5 * 1.1)))
    except OSError:
        font = ImageFont.load_default()
    c0, r0 = x0 // CELL, y0 // CELL
    for c in range(c0, (x0 + img.width // scale) // CELL + 2):
        x = (c * CELL - x0) * scale
        d.line([(x, 0), (x, img.height)], fill=(255, 255, 255, 200 if c % 5 == 0 else 90), width=2 if c % 5 == 0 else 1)
    for r in range(r0, (y0 + img.height // scale) // CELL + 2):
        y = (r * CELL - y0) * scale
        d.line([(0, y), (img.width, y)], fill=(255, 255, 255, 200 if r % 5 == 0 else 90), width=2 if r % 5 == 0 else 1)
    for c in range(c0, (x0 + img.width // scale) // CELL + 1):
        for r in range(r0, (y0 + img.height // scale) // CELL + 1):
            x, y = (c * CELL - x0) * scale, (r * CELL - y0) * scale
            t = f"{c},{r}"
            bb = d.textbbox((x + 3, y + 2), t, font=font)
            d.rectangle([bb[0] - 2, bb[1] - 1, bb[2] + 2, bb[3] + 1], fill=(0, 0, 0, 150))
            d.text((x + 3, y + 2), t, fill=(255, 235, 90, 255), font=font)
    return Image.alpha_composite(img, ov)


def ground_overlay():
    """--ground: ภาพพื้นเปล่าของแมพที่ไม่มี props (ใช้ตรวจ walk กับภาพ)"""
    base = Image.open(ROOT / f"client/public/maps/{A.mid}/ground.webp").convert("RGBA")
    blocked = {tuple(b) for b in L.get("blocked", [])}
    bridge = {tuple(b) for b in L.get("bridge", [])}
    ov = Image.new("RGBA", base.size, (0, 0, 0, 0))
    od = ImageDraw.Draw(ov)
    for y, row in enumerate(L["terrain"]):
        for x, c in enumerate(row):
            if (x, y) in blocked or (c in "WF" and (x, y) not in bridge):
                od.rectangle([x * T, y * T, x * T + T - 1, y * T + T - 1], fill=(255, 0, 0, 90))
    for s in L.get("spawns", []):
        od.rectangle([s["x"], s["y"], s["x"] + s["w"] - 1, s["y"] + s["h"] - 1], outline=(255, 200, 0, 255), width=3)
        od.text((s["x"] + 5, s["y"] + 4), f'{s["monster"]} x{s["count"]}', fill=(255, 230, 80, 255))
    sx, sy = L["start"]["x"], L["start"]["y"]
    od.ellipse([sx - 10, sy - 10, sx + 10, sy + 10], fill=(40, 160, 255, 255), outline=(255, 255, 255, 255), width=2)
    return Image.alpha_composite(base, ov)


game = ground_overlay() if A.ground else render_game()
if A.walk and not A.ground:
    game = walk_overlay(game)

# ---- พื้นที่ที่ตัด (พิกเซลของแมพ)
x0, y0, x1, y1 = 0, 0, game.width, game.height
default_scale = 1
if A.crop:
    cx0, cy0, cx1, cy1 = (int(v) for v in A.crop.split(","))
    x0, y0, x1, y1 = cx0 * T, cy0 * T, cx1 * T, cy1 * T
    default_scale = 2
if A.zone:
    c0, r0, c1, r1 = (int(v) for v in A.zone.split(","))
    x0, y0, x1, y1 = c0 * CELL, r0 * CELL, c1 * CELL, r1 * CELL
scale = A.scale or default_scale
box = (x0, y0, x1, y1)


def prep(im):
    im = im.convert("RGBA").crop(box)
    if scale != 1:
        im = im.resize((im.width * scale, im.height * scale), Image.NEAREST)
    return im


g = prep(game)
if A.ref:
    ref = prep(Image.open(A.refimg or ROOT / "art/ref/ref-1920x1408.png"))
    mix = Image.blend(ref, g, 0.5)
    panels = [ref, g, mix]
    if A.grid:
        panels = [draw_grid(p, x0, y0, scale) for p in panels]
    res = Image.new("RGB", (g.width * 3, g.height))
    for i, p in enumerate(panels):
        res.paste(p.convert("RGB"), (i * g.width, 0))
else:
    res = (draw_grid(g, x0, y0, scale) if A.grid else g).convert("RGB")
res.save(out)
print(out, res.size)
