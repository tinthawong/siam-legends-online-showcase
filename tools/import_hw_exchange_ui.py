"""นำเข้าหน้าแลกแคนดี้ (ยักษ์แจกขนม) จากแพ็กผู้ใช้ siam_halloween_pack.zip (html/exchange.html · 2026-10-24) → หน้าต่างในเกม
    python tools/import_hw_exchange_ui.py <โฟลเดอร์ pack ที่แตกจาก zip>
ทำ:
  1. ภาพที่ฝังใน CSS (data: URI) → client/public/ui/halloween/ex/<n>.png|jpg
  2. CSS ทั้งหมดครอบด้วย #hwx · คลาส/ไอดีขึ้นต้น hx- · keyframes ขึ้นต้น hx- (กันชน CSS ของเกม: client/index.html มี .btn .card .pill ฯลฯ)
     → client/src/ui/hwExchange.css
  3. ยักษ์ท่ายืน 8 เฟรม (giant_idle/idle_0..7.png 59×85) + ไอคอนแคนดี้ (icons/candy_128.png) → client/public/ui/halloween/ex/
โค้ดหน้าต่าง (HTML/ตรรกะ) อยู่ที่ client/src/ui/hwExchange.ts (เขียนมือ ตามโครง src/ex.html + ex.js ในแพ็ก)
"""
import base64, hashlib, re, shutil, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PK = Path(sys.argv[1])
OUT = ROOT / "client/public/ui/halloween/ex"
OUT.mkdir(parents=True, exist_ok=True)
URL = "/ui/halloween/ex/"

html = (PK / "html/exchange.html").read_text(encoding="utf-8")
css = re.search(r"<style>(.*?)</style>", html, re.S).group(1).replace("<style>", "")

# 1) ภาพฝัง → ไฟล์ (ชื่อจากแฮชเนื้อไฟล์ รันซ้ำได้ผลเดิม)
def save(m):
    kind, data = m.group(1), m.group(2)
    raw = base64.b64decode(data)
    name = hashlib.sha1(raw).hexdigest()[:12] + (".jpg" if kind == "jpeg" else ".png")
    (OUT / name).write_bytes(raw)
    return f"url({URL}{name})"
css = re.sub(r"url\(data:image/(png|jpeg);base64,([A-Za-z0-9+/=]+)\)", save, css)

# 2) ครอบ + คำนำหน้า
kf = set(re.findall(r"@keyframes\s+([\w-]+)", css))
css = re.sub(r"@keyframes\s+([\w-]+)", lambda m: f"@keyframes hx-{m.group(1)}", css)
def anim(m):   # ชื่อ keyframes ในค่า animation
    return m.group(1) + re.sub(r"\b(" + "|".join(map(re.escape, sorted(kf, key=len, reverse=True))) + r")\b", r"hx-\1", m.group(2))
css = re.sub(r"(animation(?:-name)?\s*:)([^;}]*)", anim, css)

def selector(sel: str) -> str:
    out = []
    for part in sel.split(","):
        s = part.strip()
        if not s:
            continue
        s = re.sub(r"\.([a-zA-Z_][\w-]*)", r".hx-\1", s)       # .cls → .hx-cls (รวมคลาสต่อกัน .a.b)
        s = re.sub(r"#([a-zA-Z_][\w-]*)", r"#hx-\1", s)        # #id → #hx-id
        if s in (":root", "body", "html"):
            out.append("#hwx")
        elif s.startswith("body ") or s.startswith("html "):
            out.append("#hwx " + s.split(" ", 1)[1])
        else:
            out.append("#hwx " + s)
    return ",".join(out)

def walk(text: str) -> str:
    res, i = [], 0
    while i < len(text):
        j = text.find("{", i)
        if j < 0:
            res.append(text[i:]); break
        head = text[i:j].strip()
        # หาวงเล็บปิดคู่กัน
        depth, k = 0, j
        while k < len(text):
            if text[k] == "{": depth += 1
            elif text[k] == "}":
                depth -= 1
                if depth == 0: break
            k += 1
        body = text[j + 1:k]
        if head.startswith("@media") or head.startswith("@supports"):
            res.append(head + "{" + walk(body) + "}")
        elif head.startswith("@keyframes") or head.startswith("@font-face"):
            res.append(head + "{" + body + "}")
        else:
            res.append(selector(head) + "{" + body + "}")
        i = k + 1
    return "\n".join(res)

css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
css = walk(css)
# หน้าต่างลอยบนเกม: พื้นหลังโปร่งแทนพื้นทึบของหน้าเดโม · ไม่ล็อกการเลื่อนของหน้าเกม
css += "\n#hwx{position:fixed;inset:0;z-index:9000;min-height:0;background:rgba(10,3,5,.62)!important;overflow:hidden}\n#hwx[hidden]{display:none}\n#hwx .hx-xg{display:grid}\n"
(ROOT / "client/src/ui/hwExchange.css").write_text("/* สร้างโดย tools/import_hw_exchange_ui.py จากแพ็ก siam_halloween_pack (html/exchange.html) — ห้ามแก้มือ */\n" + css, encoding="utf-8")

# 3) ยักษ์ + ไอคอน
for i in range(8):
    shutil.copy(PK / f"giant_idle/idle_{i}.png", OUT / f"giant_{i}.png")
shutil.copy(PK / "icons/candy_128.png", OUT / "candy_ic.png")
print("ภาพ", len(list(OUT.glob("*"))), "ไฟล์ · CSS", len(css) // 1024, "KB · keyframes", sorted(kf))
