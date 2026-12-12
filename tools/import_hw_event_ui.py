"""นำเข้าหน้ากิจกรรมฮาโลวีน (ภาพรวม · กาชา · ร้านแลก · ลองใส่) จากแพ็กผู้ใช้ siam_halloween_pack_v3.zip (halloween_event.html · 2026-10-24 · v2 ไม่มีลองใส่) → หน้าต่างในเกม
    python tools/import_hw_event_ui.py <โฟลเดอร์ที่แตกจาก zip>
ทำ:
  1. ภาพที่ฝังใน CSS (data: URI) → client/public/ui/halloween/ev/<แฮช>.png|jpg
  2. CSS ทั้งหมดครอบด้วย #hwev · คลาส/ไอดีขึ้นต้น he- · keyframes ขึ้นต้น he- (กันชน CSS ของเกม) → client/src/ui/hwEvent.css
  3. ภาพในตัวแปร D ของหน้าเดโม (ไอคอน ไข่ ปีก/กรอบชื่อ/สกินตัวอย่าง) → client/public/ui/halloween/ev/<กลุ่ม>_<ชื่อ>.png|jpg
  4. ลองใส่ (v3): สไปรต์ตัวละคร 8 แบบ + มาสก์อาวุธ (D.tr) · ปีก 4 มุม (D.wg) → ev/tryon/ + tryon.json
     โค้ดเอฟเฟกต์ของแพ็ก (source/fx.js WeaponCostumeFx + dm.js DamageSkinFx) (ครอบตัวเองอยู่แล้ว) → ev/tryon/fx.js ส่งออก window.HwTryFx
โค้ดหน้าต่างอยู่ที่ client/src/ui/hwEvent.ts (เขียนมือ ตามโครง source/ev2.html + ev2.js ในแพ็ก)
"""
import base64, hashlib, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PK = Path(sys.argv[1])
OUT = ROOT / "client/public/ui/halloween/ev"
OUT.mkdir(parents=True, exist_ok=True)
URL = "/ui/halloween/ev/"
RID, PFX = "hwev", "he-"

html = (PK / "halloween_event.html").read_text(encoding="utf-8")
css = re.search(r"<style>(.*?)</style>", html, re.S).group(1)


def save(m):
    kind, data = m.group(1), m.group(2)
    raw = base64.b64decode(data)
    name = hashlib.sha1(raw).hexdigest()[:12] + (".jpg" if kind == "jpeg" else ".png")
    (OUT / name).write_bytes(raw)
    return f"url({URL}{name})"


css = re.sub(r"url\(data:image/(png|jpeg);base64,([A-Za-z0-9+/=]+)\)", save, css)

kf = set(re.findall(r"@keyframes\s+([\w-]+)", css))
css = re.sub(r"@keyframes\s+([\w-]+)", lambda m: f"@keyframes {PFX}{m.group(1)}", css)


def anim(m):
    if not kf:
        return m.group(0)
    return m.group(1) + re.sub(r"\b(" + "|".join(map(re.escape, sorted(kf, key=len, reverse=True))) + r")\b", PFX + r"\1", m.group(2))


css = re.sub(r"(animation(?:-name)?\s*:)([^;}]*)", anim, css)


def selector(sel: str) -> str:
    out = []
    for part in sel.split(","):
        s = part.strip()
        if not s:
            continue
        s = re.sub(r"\.([a-zA-Z_][\w-]*)", "." + PFX + r"\1", s)
        s = re.sub(r"#([a-zA-Z_][\w-]*)", "#" + PFX + r"\1", s)
        if s in (":root", "body", "html", "*"):
            out.append(f"#{RID}" if s != "*" else f"#{RID} *")
        elif s.startswith("body ") or s.startswith("html "):
            out.append(f"#{RID} " + s.split(" ", 1)[1])
        else:
            out.append(f"#{RID} " + s)
    return ",".join(out)


def walk(text: str) -> str:
    res, i = [], 0
    while i < len(text):
        j = text.find("{", i)
        if j < 0:
            res.append(text[i:])
            break
        head = text[i:j].strip()
        depth, k = 0, j
        while k < len(text):
            if text[k] == "{":
                depth += 1
            elif text[k] == "}":
                depth -= 1
                if depth == 0:
                    break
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
# หน้าต่างลอยบนเกม: พื้นหลังโปร่ง · ไม่ล็อกการเลื่อนของหน้าเกม
css += f"\n#{RID}{{position:fixed;inset:0;z-index:9000;min-height:0;background:rgba(10,3,5,.62)!important;overflow:hidden}}\n#{RID}[hidden]{{display:none}}\n"
# ตั้งค่า "ลดการเคลื่อนไหว" ของเกม (body.reduce-motion ปิด animation ทั้งหน้า): การ์ดผลสุ่มเริ่มโปร่งใสแล้วโผล่ด้วย animation → ต้องแสดงตรง ๆ (ผู้ใช้แจ้ง 2026-10-25 ผลสุ่มว่าง)
css += f"body.reduce-motion #{RID} .{PFX}rg .{PFX}it{{opacity:1!important;scale:1!important}}\n"
(ROOT / "client/src/ui/hwEvent.css").write_text("/* สร้างโดย tools/import_hw_event_ui.py จากแพ็ก siam_halloween_pack_v2 (halloween_event.html) — ห้ามแก้มือ */\n" + css, encoding="utf-8")

# ภาพในตัวแปร D
i = html.find("const D=")
D, _ = json.JSONDecoder().raw_decode(html[i + 8:])


def put(name: str, uri: str):
    m = re.match(r"data:image/(png|jpeg);base64,(.*)", uri, re.S)
    if not m:
        return
    (OUT / (name + (".jpg" if m.group(1) == "jpeg" else ".png"))).write_bytes(base64.b64decode(m.group(2)))


for g in ("ic", "i7", "i8", "wings", "nps", "wpn"):
    for k, v in D[g].items():
        put(f"{g}_{k}", v)
for n, v in enumerate(D["egg"]):
    put(f"egg_{n}", v)

TRY = OUT / "tryon"
TRY.mkdir(exist_ok=True)
meta = {"tr": {}, "wg": {}}
for k, v in D.get("tr", {}).items():
    m = re.match(r"data:image/png;base64,(.*)", v["s"], re.S); (TRY / f"tr_{k}.png").write_bytes(base64.b64decode(m.group(1)))
    m = re.match(r"data:image/png;base64,(.*)", v["m"], re.S); (TRY / f"tr_{k}_m.png").write_bytes(base64.b64decode(m.group(1)))
    meta["tr"][k] = {"n": v["n"], "w": v["w"]}
for k, v in D.get("wg", {}).items():
    m = re.match(r"data:image/png;base64,(.*)", v["src"], re.S); (TRY / f"wg_{k}.png").write_bytes(base64.b64decode(m.group(1)))
    meta["wg"][k] = v["n"]
(TRY / "tryon.json").write_text(json.dumps(meta, ensure_ascii=False), encoding="utf-8")
fx = (PK / "source/fx.js").read_text(encoding="utf-8") + "\n" + (PK / "source/dm.js").read_text(encoding="utf-8")
(TRY / "fx.js").write_text(
    "/* โค้ดเอฟเฟกต์ลองใส่จากแพ็ก siam_halloween_pack_v3 (source/fx.js + dm.js) — สร้างโดย tools/import_hw_event_ui.py ห้ามแก้มือ */\n"
    + fx + "\nwindow.HwTryFx={WeaponCostumeFx:window.WeaponCostumeFx,DamageSkinFx:window.DamageSkinFx};\n", encoding="utf-8")   # สคริปต์แพ็กครอบตัวเองแล้ว ผูกคลาสไว้ที่ window
print("ภาพ", len(list(OUT.glob("*"))), "ไฟล์ · CSS", len(css) // 1024, "KB · keyframes", sorted(kf))
