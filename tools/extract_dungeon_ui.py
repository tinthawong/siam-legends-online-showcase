"""แยกดีไซน์หน้าต่างดันเจี้ยน (artifact ต้นแบบของผู้ใช้) → ไฟล์ที่เกมใช้
    python tools/extract_dungeon_ui.py <ไฟล์ html ของ artifact>
ได้: client/public/ui/dungeon/{f1,f2,f4,f6,f7,cl,cr,cm}.png (กรอบ/ริบบิ้น) + thumb.webp (ภาพแมพถ้ำ) · client/src/ui/dungeonWindow.css (CSS ต้นฉบับทั้งหมด ครอบด้วย #dg-ov ไม่กระทบหน้าอื่น · ตัดเฉพาะส่วนของหน้าตัวอย่าง เช่น .wrap/.notes)
แก้ดีไซน์: แก้ใน artifact แล้วรันซ้ำ (ห้ามแก้ CSS ที่สร้างด้วยมือ)
"""
import base64, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
src = Path(sys.argv[1]).read_text(encoding="utf-8")
OUT = ROOT / "client/public/ui/dungeon"; OUT.mkdir(parents=True, exist_ok=True)

# ---- ภาพที่ฝังเป็น base64 → ไฟล์
VARS = {}   # ชื่อตัวแปร CSS → ชื่อไฟล์ (ชุดใหม่ --a-* รวม --a-tile เป็น jpeg)
for name, mime, b64 in re.findall(r'--(f\d|cl|cr|cm|a-[a-z0-9]+):url\("data:(image/\w+);base64,([A-Za-z0-9+/=]+)"\)', src):
    ext = "jpg" if mime.endswith("jpeg") else "png"
    VARS[name] = f"{name}.{ext}"
    (OUT / VARS[name]).write_bytes(base64.b64decode(b64))
m = re.search(r"const THUMB='data:image/webp;base64,([A-Za-z0-9+/=]+)'", src)
(OUT / "thumb.webp").write_bytes(base64.b64decode(m.group(1)))
print("ภาพ:", sorted(p.name for p in OUT.iterdir()))

# ---- CSS
css = re.search(r"<style>\n(.*?)</style>\n\n<div class=\"wrap\">", src, re.S).group(1)
css = re.sub(r'--(f\d|cl|cr|cm|a-[a-z0-9]+):url\("data:image/\w+;base64,[A-Za-z0-9+/=]+"\)', lambda mm: f'--{mm.group(1)}:url("/ui/dungeon/{VARS[mm.group(1)]}")', css)
css = re.sub(r'url\("data:image/jpeg;base64,[A-Za-z0-9+/=]+"\)', 'url("/ui/dungeon/a-tile.jpg")', css)
css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
DROP = re.compile(r"^(\.wrap|\.top|\.flow|\.dev|\.bar|\.notes|body|html)\b")

def split_rules(text):
    i, n, out = 0, len(text), []
    while i < n:
        j = text.find("{", i)
        if j < 0: break
        sel = text[i:j].strip(); depth, k = 1, j + 1
        while k < n and depth:
            depth += {"{": 1, "}": -1}.get(text[k], 0); k += 1
        out.append((sel, text[j + 1:k - 1])); i = k
    return out

def prefix_sel(sel):
    parts = []
    for p in [x.strip() for x in sel.split(",")]:
        if not p or DROP.match(p): continue
        if p in (":root",): parts.append("#dg-ov")
        else: parts.append("#dg-ov " + p)
    return ", ".join(parts)

def emit(rules):
    out = []
    for sel, body in rules:
        if sel.startswith("@media") or sel.startswith("@supports"):
            inner = emit(split_rules(body))
            if inner.strip(): out.append(f"{sel} {{\n{inner}}}\n")
        elif sel.startswith("@keyframes"): out.append(f"{sel} {{{body}}}\n")
        else:
            s = prefix_sel(sel)
            if s: out.append(f"{s} {{{body}}}\n")
    return "".join(out)

head = "/* หน้าต่างดันเจี้ยน/หาปาร์ตี้ — ดีไซน์ต้นแบบของผู้ใช้ ครอบด้วย #dg-ov (สร้างด้วย tools/extract_dungeon_ui.py ห้ามแก้ด้วยมือ) */\n"
over = """
/* ---- เฉพาะในเกม (ไม่อยู่ในต้นแบบ): ทับหน้าจอ + ขนาดช่อง ---- */
#dg-ov { position: fixed; inset: 0; z-index: 60; display: grid; place-items: center; background: rgba(10, 3, 5, .55); overflow: auto; padding: 12px; font-family: var(--font-body); color: var(--paper); -webkit-user-select: text; user-select: text; touch-action: manipulation; }
#dg-ov[hidden] { display: none; }
#dg-ov .stagebox { width: 100%; display: flex; justify-content: center; }
#dg-ov .stage { height: auto; align-items: stretch; justify-content: flex-start; }   /* .stage ของหน้าสร้างตัวละคร (index.html: height 210px) รั่วเข้ามา → กรอบแดงหดเป็นแถบ */
#dg-ov input, #dg-ov button { -webkit-user-select: text; user-select: text; }
#dg-ov button { cursor: pointer; }
/* จอคอม: กว้างขึ้น (ตัวหนังสือใหญ่ขึ้นหลังย่อให้พอดีจอ) · ของดรอป 8 ช่องแถวเดียว · ภาพแมพเตี้ยลง ให้ความสูงรวมไม่เกินจอ */
#dg-ov .stage:not(.m) { max-width: 1240px; }
#dg-ov .stage:not(.m)[data-scr="2"], #dg-ov .stage:not(.m)[data-scr="3"] { max-width: 780px; }   /* หน้าหาปาร์ตี้/สร้างห้อง: เนื้อหาน้อย ไม่ต้องกว้างเต็ม */
#dg-ov .stage:not(.m)[data-scr="4"] { max-width: 1000px; }
#dg-ov .stage:not(.m) .sel { grid-template-columns: 290px 1fr; }
#dg-ov .stage:not(.m) .ban { aspect-ratio: 3 / 0.95; }
#dg-ov .stage:not(.m) .drops { grid-template-columns: repeat(8, 1fr); }
#dg-ov .stage:not(.m) .inner { min-height: 0; }
/* ทูลทิปไอเทมต้องอยู่เหนือหน้าต่างดันเจี้ยน (z 60) */
.itp, .itp-back { z-index: 80 !important; }
#dg-ov .drop .drop-rate { position: absolute; right: 3px; top: 3px; font: 700 9px/1 var(--font-body); font-style: normal; color: #ffe9a8; background: #000a; border-radius: 3px; padding: 1px 3px; }
"""
body_css = re.sub(r"\.chip\b", ".dgchip", emit(split_rules(css)))   # .chip ชนกับ .chip ของแชท (global) → เปลี่ยนชื่อ
Path(ROOT / "client/src/ui/dungeonWindow.css").write_text(head + body_css + over, encoding="utf-8")
print("css บรรทัด:", (head + emit(split_rules(css))).count("\n"))
