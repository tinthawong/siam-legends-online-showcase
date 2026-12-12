"""นำเข้าแพ็ก announce_1118 (ข่าว 5 รายการ 18 พ.ย. 2569) เข้าหน้าประกาศในเกม
รัน: python tools/import_announce_1118.py <โฟลเดอร์ announce_1118>
- แบนเนอร์ assets/b_*.png → client/public/ui/announce/banners/<ชื่อ>.webp (กว้าง 1672 แบบ b_dungeon2)
- ไอคอน assets/icons/ic_*.png → client/public/ui/announce/icons/<ชื่อ>.webp (96 px)
- news_add.json (body HTML + ${rw([...])}) → รูปแบบ announcements.json ('# หัวข้อ' / '- รายการ' / **หนา** / <rewards>) ใส่บนสุดตามลำดับแพ็ก
- แก้ข้อความที่ไม่ตรงกับเกมจริง (FIX ด้านล่าง) · id ที่มีอยู่แล้ว = แทนที่ (รันซ้ำได้)
"""
import json, re, sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1])
BN = ROOT / "client/public/ui/announce/banners"; IC = ROOT / "client/public/ui/announce/icons"
for f in sorted((SRC / "assets").glob("b_*.png")):
    im = Image.open(f).convert("RGB")
    if im.width > 1672: im = im.resize((1672, round(im.height * 1672 / im.width)), Image.LANCZOS)
    im.save(BN / f"{f.stem}.webp", quality=86, method=6)
for f in sorted((SRC / "assets/icons").glob("ic_*.png")):
    im = Image.open(f).convert("RGBA"); s = 96
    im.thumbnail((s, s), Image.LANCZOS); c = Image.new("RGBA", (s, s)); c.alpha_composite(im, ((s - im.width) // 2, (s - im.height) // 2))
    c.save(IC / f"{f.stem}.webp", quality=90, method=6)

# ปุ่ม cta → เหตุการณ์ในเกม (ANN_EVENTS ใน client/src/ui/announceModel.ts)
GO = {
    "loy_event": {"event": "open-loy-event"},
    "loy_topup": {"event": "open-loy-event", "page": "topup"},
    "sys_rebirth": {"event": "open-rebirth"},
    "dungeon_anodat": {"event": "open-dungeon", "page": "anodat"},
    "sys_tplus": {"event": "open-tsmith"},
}
OPEN = "เปิดตั้งแต่อัปเดตวันที่ 18 พ.ย. 2569"
# ข้อความในแพ็กที่ต่างจากเกมจริง (แจ้งผู้ใช้แล้ว)
FIX = {
    "loy_event": [("กิจกรรม 17 ถึง 30 พ.ย. 2569", "กิจกรรม 18 ถึง 30 พ.ย. 2569")],   # กิจกรรมเริ่มวันที่ขึ้นเซิร์ฟ (ผู้ใช้เลือก) · ยอดเติมยังนับตั้งแต่ 17
    "sys_rebirth": [
        ("จุติครั้งที่ 1 เปิดทางสู่ <b>แดนสวรรค์โซน 4 บึงบัวมังกรทอง</b> และใส่ <b>อุปกรณ์ T+</b> ได้", "จุติครั้งที่ 1 เข้า <b>ดันเจี้ยนสระอโนดาตต้องสาป</b> ได้ และใส่ <b>อุปกรณ์ T+</b> ได้"),   # แมพบึงบัวมังกรทองยังไม่มีในเกม
        ("<b>ยายบัวทิพย์</b>", "<b>ยายทิพย์</b>"),   # ชื่อ NPC ในเกม
    ],
}


def conv(html: str) -> str:
    def rw(m: re.Match) -> str:
        arr = json.loads(m.group(1).replace("'", '"'))
        return "\n<rewards>" + json.dumps(arr, ensure_ascii=False) + "</rewards>\n"
    s = re.sub(r"\$\{rw\((\[.*?\])\)\}", rw, html, flags=re.S)
    s = s.replace("(วันที่เปิด)", "").replace("<b>เปิด </b>", "").replace("<p><b>เปิด </b></p>", "")
    s = re.sub(r"<h3>(.*?)</h3>", lambda m: "\n# " + m.group(1) + "\n", s, flags=re.S)
    s = re.sub(r"<li>(.*?)</li>", lambda m: "\n- " + m.group(1).strip() + "\n", s, flags=re.S)
    s = re.sub(r"<p>(.*?)</p>", lambda m: "\n" + m.group(1).strip() + "\n", s, flags=re.S)
    s = re.sub(r"</?ul>", "\n", s)
    s = re.sub(r"<b>(.*?)</b>", r"**\1**", s, flags=re.S)
    assert "<" not in re.sub(r"<rewards>.*?</rewards>", "", s), s
    lines = [l.strip() for l in s.split("\n") if l.strip()]
    lines = [l for l in lines if l not in ("**เปิด**", "เปิด")]
    return "\n".join(lines)


news = json.loads((SRC / "news_add.json").read_text(encoding="utf-8"))
out = []
for n in news:
    body = n["body"]
    for a, b in FIX.get(n["id"], []):
        assert a in body, (n["id"], a); body = body.replace(a, b)
    if "(วันที่เปิด)" in body: body = body.replace("<p><b>เปิด (วันที่เปิด)</b></p>", f"<p><b>{OPEN}</b></p>")
    item = {"id": n["id"], "tab": n["tag"], "tag": n["tag"], "title": n["title"], "date": n["date"], "banner": f"{n['img']}.webp", "body": conv(body)}
    if n["id"] in GO: item["go"] = {"label": n["cta"], **GO[n["id"]]}
    out.append(item)

P = ROOT / "shared/data/announcements.json"
d = json.loads(P.read_text(encoding="utf-8"))
ids = {x["id"] for x in out}
items = [x for x in d["items"] if x["id"] not in ids]
for x in items:
    if x["id"] == "loy_teaser": x["hideAfter"] = "loy_event"   # ทีเซอร์ลอยกระทงซ่อนเมื่อประกาศกิจกรรมขึ้น
d["items"] = out + items
P.write_text(json.dumps(d, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
print("ข่าว", len(out), "รายการ ·", ", ".join(x["id"] for x in out))
