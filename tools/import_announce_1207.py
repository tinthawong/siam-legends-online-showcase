"""นำเข้าข่าว 7 ธ.ค. 2569 (announce_1207_pack: เปิดแล้ว! ศึกชิงเมือง 10 ต่อ 10)
รัน: python tools/import_announce_1207.py [art/announce_1207]
- ข่าว guildwar_open ไว้บนสุด (isNew: 1) · ลบข่าว soon_guildwar + ภาพ b_guildwar.webp (ไม่มีที่อื่นใช้)
- ปุ่ม "ไปลงชื่อศึก" = open-siege แท็บลงชื่อ (client/src/ui/gsUi.ts)
- ข้อความตรงค่าจริงในเกม (แพ็กข้อ 4 · shared/guildSiege.ts):
  · รอบคัดเลือก: สายแข่งแพ้คัดออก กิลด์ต่อกิลด์ รับสูงสุด 8 กิลด์ (เลเวลเฉลี่ยตัวแทนสูงสุด) 3 รอบ 20:00 / 20:25 / 20:50 (ผู้ใช้เลือก 2026-12-07)
  · ภาษี 2% เข้าแต้มกิลด์ (ไม่มีคลังเงินกิลด์) · ป้ายชื่อกิลด์เจ้าเมืองที่นครสุวรรณ
"""
import json, re, sys
from pathlib import Path
from PIL import Image
ROOT = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "art/announce_1207"
BN = ROOT / "client/public/ui/announce/banners"

im = Image.open(SRC / "b_guildwar_open.png").convert("RGB")   # 2048×768 → webp กว้าง 1672
if im.width > 1672: im = im.resize((1672, round(im.height * 1672 / im.width)), Image.LANCZOS)
im.save(BN / "b_guildwar_open.webp", quality=86, method=6)

def conv(html: str) -> str:
    s = re.sub(r"<h3>(.*?)</h3>", lambda m: "\n# " + m.group(1) + "\n", html, flags=re.S)
    s = re.sub(r"<li>(.*?)</li>", lambda m: "\n- " + m.group(1).strip() + "\n", s, flags=re.S)
    s = re.sub(r"<p>(.*?)</p>", lambda m: "\n" + m.group(1).strip() + "\n", s, flags=re.S)
    s = re.sub(r"</?ul>", "\n", s); s = re.sub(r"<b>(.*?)</b>", r"**\1**", s, flags=re.S)
    assert "<" not in s, s
    return "\n".join(l.strip() for l in s.split("\n") if l.strip())

FIX = [
    ("(หัวกิลด์เลือกตัวจริง 10 คน ตัวสำรอง 2 คน เลเวล 100 ขึ้นไป)", "(หัวกิลด์หรือรองหัวกิลด์เลือกตัวจริง 10 คน ตัวสำรอง 2 คน เลเวล 100 ขึ้นไป)"),
    ("**รอบคัดเลือก** เสาร์ 12 ธ.ค. 20:00 กิลด์ที่ลงชื่อแข่งกันชิงสิทธิ์บุกเมือง",
     "**รอบคัดเลือก** เสาร์ 12 ธ.ค. 20:00 / 20:25 / 20:50 สายแข่งแพ้คัดออก กิลด์ต่อกิลด์ 10 ต่อ 10 ชิงสิทธิ์บุกเมือง (รับสูงสุด 8 กิลด์ ลงเกินคัดจากเลเวลเฉลี่ยตัวแทน)"),
    ("กล่องคลังเมืองทุกวัน และภาษี **2%** จากร้านค้า NPC ในเมืองเข้าคลังกิลด์", "กล่องคลังเมืองทุกวัน และภาษี **2%** จากร้านค้า NPC ในนครสุวรรณเข้าแต้มกิลด์"),
    ("ชื่อกิลด์ขึ้นป้ายเมือง และธงกิลด์ขึ้นบนกำแพงเมือง", "ชื่อกิลด์ขึ้นป้ายเจ้าเมืองที่นครสุวรรณ"),
    ("แล้วปักธงกิลด์ไว้บนกำแพงให้ทั้งสยามเห็น", "แล้วยึดเมืองให้ทั้งสยามเห็น"),
]
src = json.loads((SRC / "news_add.json").read_text(encoding="utf-8"))
assert len(src) == 1 and src[0]["id"] == "guildwar_open"
n = src[0]
body = conv(n["body"])
for a, b in FIX:
    assert a in body, a; body = body.replace(a, b)
item = {"id": n["id"], "tab": n["tag"], "tag": n["tag"], "title": n["title"], "date": n["date"], "banner": "b_guildwar_open.webp", "body": body,
        "go": {"label": n["cta"], "event": "open-siege", "page": "reg"}, "isNew": 1}
assert "—" not in item["title"] + item["body"]

P = ROOT / "shared/data/announcements.json"
raw = P.read_text(encoding="utf-8")
d = json.loads(raw)
rest = [x for x in d["items"] if x["id"] not in ("guildwar_open", "soon_guildwar")]
assert not any(x.get("banner") == "b_guildwar.webp" for x in rest)
d["items"] = [item] + rest
P.write_text(json.dumps(d, ensure_ascii=False, indent=1) + ("\n" if raw.endswith("\n") else ""), encoding="utf-8", newline="\n")
old = BN / "b_guildwar.webp"
if old.exists(): old.unlink()
print("ข่าว", len(d["items"]), [x["id"] for x in d["items"][:5]])
