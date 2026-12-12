"""ประกาศ deploy รอบ 1 วันที่ 3 ธ.ค. (announce_1203_pack เฉพาะข่าวดวล · ข่าวสมุดสวรรค์/พาสฤดูกาล 2 ใส่รอบ 2)
รัน: python tools/import_announce_1203_duel.py <โฟลเดอร์ announce_1203>
- ข่าว duel_open ขึ้นบนสุด (isNew) · ลบข่าว "เร็วๆ นี้ สนามดวล" (soon_duel1v1) · ปุ่ม "ไปสนามดวล" = open-duel
- แก้ข้อความรางวัลสิ้นฤดูกาลตามที่ผู้ใช้สั่ง (ระบบแจกรางวัลยังไม่ทำ)
"""
import json, re, sys
from pathlib import Path
from PIL import Image
ROOT = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1])
BN = ROOT / "client/public/ui/announce/banners"

im = Image.open(SRC / "assets/b_duel_open.png").convert("RGB")
if im.width > 1672: im = im.resize((1672, round(im.height * 1672 / im.width)), Image.LANCZOS)
im.save(BN / "b_duel_open.webp", quality=86, method=6)

def conv(html):
    s = re.sub(r"<h3>(.*?)</h3>", lambda m: "\n# " + m.group(1) + "\n", html, flags=re.S)
    s = re.sub(r"<li>(.*?)</li>", lambda m: "\n- " + m.group(1).strip() + "\n", s, flags=re.S)
    s = re.sub(r"<p>(.*?)</p>", lambda m: "\n" + m.group(1).strip() + "\n", s, flags=re.S)
    s = re.sub(r"</?ul>", "\n", s); s = re.sub(r"<b>(.*?)</b>", r"**\1**", s, flags=re.S)
    assert "<" not in s, s
    return "\n".join(l.strip() for l in s.split("\n") if l.strip())

n = next(x for x in json.loads((SRC / "news_add.json").read_text(encoding="utf-8")) if x["id"] == "duel_open")
old = "และรางวัลตามแรงก์ทุกสิ้นฤดูกาล 30 วัน"
assert old in n["body"], "ข้อความรางวัลในแพ็กเปลี่ยน"
body = n["body"].replace(old, "· ฤดูกาลละ 30 วัน เริ่มคิดแต้มคืนนี้ 18:00 · รางวัลสิ้นฤดูกาลประกาศเร็วๆ นี้")
item = {"id": "duel_open", "tab": n["tag"], "tag": n["tag"], "title": n["title"], "date": n["date"], "banner": "b_duel_open.webp", "body": conv(body), "isNew": 1,
        "go": {"label": n.get("cta", "ไปสนามดวล"), "event": "open-duel"}}
assert "—" not in item["title"] + item["body"]

P = ROOT / "shared/data/announcements.json"
raw = P.read_text(encoding="utf-8")
d = json.loads(raw)
items = [x for x in d["items"] if x["id"] not in ("duel_open", "soon_duel1v1")]
d["items"] = [item] + items
P.write_text(json.dumps(d, ensure_ascii=False, indent=1) + ("\n" if raw.endswith("\n") else ""), encoding="utf-8", newline="\n" if "\r\n" not in raw else "\r\n")
used = any("b_duel1v1" in json.dumps(x, ensure_ascii=False) for x in d["items"])
print("ok · ข่าวทั้งหมด", len(d["items"]), "· b_duel1v1 ยังมีที่ใช้" if used else "· b_duel1v1 ไม่มีที่ใช้แล้ว")
