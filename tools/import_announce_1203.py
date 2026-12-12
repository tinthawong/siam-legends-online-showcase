"""นำเข้าข่าว 3 ธ.ค. 2569 (announce_1203_pack รุ่นล่าสุด: สมุดสวรรค์ · เปิดสนามดวล 1 ต่อ 1 · Siam Pass ฤดูกาล 2)
รัน: python tools/import_announce_1203.py [art/announce_1203/announce_1203]
- ลำดับ (แพ็กข้อ 1): heaven_book → duel_open → pass_s2 → ข่าวเดิมตามลำดับเดิม · ทั้ง 3 ข่าว isNew: 1
- ลบข่าว soon_duel1v1 (เปิดแล้ว) + ภาพ b_duel1v1.webp
- ปุ่ม: เปิดสมุดสะสม = open-book (แท็บสมุดสวรรค์) · ไปสนามดวล = open-duel · เปิด Siam Pass = open-spass
- ข้อความตรงเกม (แพ็กข้อ 4 · ผู้ใช้เลือก 2026-12-03):
  · ดวล: เหรียญได้เฉพาะแมตช์จัดอันดับ · คิดแต้มเริ่มคืนนี้ 18:00 · รางวัลสิ้นฤดูกาลประกาศเร็วๆ นี้ (ระบบแจกยังไม่ทำ)
  · พาส: "เปิดแล้ววันนี้ 3 ธ.ค." (ไม่มีเวลา 18:00) · หินตีบวก = เหล็กกล้า/แก่นเสริมแกร่ง สลับขั้น
"""
import json, re, sys
from pathlib import Path
from PIL import Image
ROOT = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "art/announce_1203/announce_1203"
BN = ROOT / "client/public/ui/announce/banners"

for f in sorted((SRC / "assets").glob("b_*.png")):   # แบนเนอร์ 2048×768 → webp กว้าง 1672
    im = Image.open(f).convert("RGB")
    if im.width > 1672: im = im.resize((1672, round(im.height * 1672 / im.width)), Image.LANCZOS)
    im.save(BN / f"{f.stem}.webp", quality=86, method=6)

def conv(html: str) -> str:
    s = re.sub(r"<h3>(.*?)</h3>", lambda m: "\n# " + m.group(1) + "\n", html, flags=re.S)
    s = re.sub(r"<li>(.*?)</li>", lambda m: "\n- " + m.group(1).strip() + "\n", s, flags=re.S)
    s = re.sub(r"<p>(.*?)</p>", lambda m: "\n" + m.group(1).strip() + "\n", s, flags=re.S)
    s = re.sub(r"</?ul>", "\n", s); s = re.sub(r"<b>(.*?)</b>", r"**\1**", s, flags=re.S)
    assert "<" not in s, s
    return "\n".join(l.strip() for l in s.split("\n") if l.strip())

FIX = {   # ข้อความที่ไม่ตรงเกม → ค่าจริง
    "heaven_book": [],
    "duel_open": [
        ("ได้ **เหรียญดวล** ทุกแมตช์ (ชนะ 30 แพ้ 10) และรางวัลตามแรงก์ทุกสิ้นฤดูกาล 30 วัน",
         "ได้ **เหรียญดวล** ทุกแมตช์จัดอันดับ (ชนะ 30 แพ้ 10) · ฤดูกาลละ 30 วัน เริ่มคิดแต้มคืนนี้ 18:00 · รางวัลสิ้นฤดูกาลประกาศเร็วๆ นี้"),
    ],
    "pass_s2": [
        ("**เปิดวันนี้ 3 ธ.ค. เวลา 18:00 น. ถึง 15 ม.ค. 2570**", "**เปิดแล้ววันนี้ 3 ธ.ค. ถึง 15 ม.ค. 2570**"),
        ("พร้อมหินตีบวก ผ้ายันต์", "พร้อมวัสดุตีบวก (เหล็กกล้า/แก่นเสริมแกร่ง) ผ้ายันต์"),
        ("หินตีบวกขั้นละ 20 ถึง 30 ก้อน", "วัสดุตีบวกขั้นละ 20 ถึง 30 ก้อน"),
    ],
}
GO = {"heaven_book": {"event": "open-book", "page": "heaven"}, "duel_open": {"event": "open-duel"}, "pass_s2": {"event": "open-spass"}}
ORDER = ["heaven_book", "duel_open", "pass_s2"]
src = {n["id"]: n for n in json.loads((SRC / "news_add.json").read_text(encoding="utf-8"))}
assert set(src) == set(ORDER), list(src)
new = []
for nid in ORDER:
    n = src[nid]
    body = conv(n["body"])
    for a, b in FIX[nid]:
        assert a in body, (nid, a); body = body.replace(a, b)
    item = {"id": nid, "tab": n["tag"], "tag": n["tag"], "title": n["title"], "date": n["date"], "banner": f"{n['img']}.webp", "body": body,
            "go": {"label": n["cta"], **GO[nid]}, "isNew": 1}
    assert "—" not in item["title"] + item["body"], nid
    new.append(item)

P = ROOT / "shared/data/announcements.json"
raw = P.read_text(encoding="utf-8")
d = json.loads(raw)
rest = [x for x in d["items"] if x["id"] not in ORDER and x["id"] != "soon_duel1v1"]
assert not any(x.get("banner") == "b_duel1v1.webp" for x in rest)
d["items"] = new + rest
P.write_text(json.dumps(d, ensure_ascii=False, indent=1) + ("\n" if raw.endswith("\n") else ""), encoding="utf-8", newline="\n")
old = BN / "b_duel1v1.webp"
if old.exists(): old.unlink()
print("ข่าว", len(d["items"]), [x["id"] for x in d["items"][:6]])
