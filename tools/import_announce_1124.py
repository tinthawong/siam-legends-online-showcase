"""นำเข้าแพ็ก announce_1124 (ข่าว 2 รายการ: แมพบึงบัวมังกรทอง + ต้นไม้ทองคำ) เข้าหน้าประกาศในเกม
รัน: python tools/import_announce_1124.py <โฟลเดอร์ announce_1124> "<วันเปิดต้นไม้ทองคำ เช่น 25 พ.ย. 2569>"
- แบนเนอร์ assets/b_*.png → client/public/ui/announce/banners/<ชื่อ>.webp (กว้าง 1672)
- ไอคอนรางวัล: บึงบัว ic_m4_* จากแพ็ก (96 px) · ต้นไม้ทองคำ = ไอคอนวัตถุดิบจริงในเกม (แพ็กเป็นทีเซอร์ ป้ายไม่ตรงของในเกม)
- news_add.json → รูปแบบ announcements.json ใส่บนสุดตามลำดับแพ็ก · แก้ข้อความให้ตรงเกม (FIX) · รันซ้ำได้
"""
import json, re, sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1]); OPEN5 = sys.argv[2]
BN = ROOT / "client/public/ui/announce/banners"; IC = ROOT / "client/public/ui/announce/icons"


def icon(src: Path, name: str) -> None:
    im = Image.open(src).convert("RGBA"); s = 96
    im.thumbnail((s, s), Image.LANCZOS); c = Image.new("RGBA", (s, s)); c.alpha_composite(im, ((s - im.width) // 2, (s - im.height) // 2))
    c.save(IC / f"{name}.webp", quality=90, method=6)


for f in sorted((SRC / "assets").glob("b_*.png")):
    im = Image.open(f).convert("RGB")
    if im.width > 1672: im = im.resize((1672, round(im.height * 1672 / im.width)), Image.LANCZOS)
    im.save(BN / f"{f.stem}.webp", quality=86, method=6)
for f in sorted((SRC / "assets/icons").glob("ic_m4_*.png")): icon(f, f.stem)
H5 = [("goldfruit", "ผลทองคำ"), ("goldhoney", "น้ำผึ้งทองทิพย์"), ("peacockplume", "ขนหางนกยูงทอง"), ("goldroot", "รากพฤกษ์ทอง"), ("goldspore", "สปอร์เห็ดทอง"), ("giantfang", "เขี้ยวยักษ์ทอง")]
for k, _ in H5: icon(ROOT / f"client/public/sprites/items/mat-{k}-64.png", f"ic_h5_{k}")
H5_RW = "${rw([" + ",".join(f"['ic_h5_{k}','{n}']" for k, n in H5) + "])}"

# ปุ่ม cta → เหตุการณ์ในเกม (ANN_EVENTS ใน client/src/ui/announceModel.ts)
GO = {
    "map_heaven4": {"event": "go-heaven4"},                              # ยังไม่จุติ = แจ้ง · บนเกาะสวรรค์ = เดินไป · ข้างล่าง = ไปหาเทพธิดา
    "map_heaven5": {"event": "open-worldmap", "map": "golden-tree"},     # แผนที่สวรรค์ เลื่อนไปโซน 5
}
FIX = {
    "map_heaven4": [
        ("ให้ EXP มากกว่าโซนก่อนเกือบเท่าตัว", "ให้ EXP มากกว่าโซนก่อนกว่าเท่าตัว"),   # ~240,000 เทียบป่าไผ่ ~110,000
        ("\n<ul><li>มีโอกาสได้ <b>แร่รุ้ง</b> จากมอนทุกตัว บอสมีโอกาสดรอปมากกว่า</li></ul>", ""),   # แร่รุ้งดรอปเฉพาะสระอโนดาต
        ("<p><b>เปิด (วันที่เปิด)</b></p>", "<p><b>เปิดตั้งแต่อัปเดตวันที่ 23 พ.ย. 2569</b></p>"),
    ],
    "map_heaven5": [
        ("มอนชุดใหม่ 5 ตัว และบอส <b>รุกขเทพพิทักษ์ทอง</b> ผู้เฝ้าต้นไม้", "มอนชุดใหม่ 5 ตัว และบอส <b>ท้าวยักษ์ทองพิทักษ์พฤกษ์</b> ผู้เฝ้าต้นไม้"),   # ชื่อบอสในเกม
        ("${rw([['ic_h5_tree','ต้นไม้ทอง'],['ic_h5_mush','เห็ดทอง'],['ic_h5_crys','ผลึกอำพัน']])}", H5_RW),   # วัตถุดิบที่ดรอปจริง
        ("<p><b>เร็วๆ นี้ ติดตามประกาศวันเปิด</b></p>", f"<p><b>เปิดตั้งแต่อัปเดตวันที่ {OPEN5}</b></p>"),
    ],
}
TITLE = {"map_heaven5": ("เร็วๆ นี้! ต้นไม้ทองคำ", "แมพใหม่! ต้นไม้ทองคำ")}
DATE = {"map_heaven5": OPEN5}


def conv(html: str) -> str:
    def rw(m: re.Match) -> str:
        arr = json.loads(m.group(1).replace("'", '"'))
        return "\n<rewards>" + json.dumps(arr, ensure_ascii=False) + "</rewards>\n"
    s = re.sub(r"\$\{rw\((\[.*?\])\)\}", rw, html, flags=re.S)
    s = re.sub(r"<h3>(.*?)</h3>", lambda m: "\n# " + m.group(1) + "\n", s, flags=re.S)
    s = re.sub(r"<li>(.*?)</li>", lambda m: "\n- " + m.group(1).strip() + "\n", s, flags=re.S)
    s = re.sub(r"<p>(.*?)</p>", lambda m: "\n" + m.group(1).strip() + "\n", s, flags=re.S)
    s = re.sub(r"</?ul>", "\n", s)
    s = re.sub(r"<b>(.*?)</b>", r"**\1**", s, flags=re.S)
    assert "<" not in re.sub(r"<rewards>.*?</rewards>", "", s), s
    return "\n".join(l.strip() for l in s.split("\n") if l.strip())


news = json.loads((SRC / "news_add.json").read_text(encoding="utf-8"))
out = []
for n in news:
    body, title = n["body"], n["title"]
    for a, b in FIX.get(n["id"], []):
        assert a in body, (n["id"], a); body = body.replace(a, b)
    if n["id"] in TITLE: a, b = TITLE[n["id"]]; assert a in title; title = title.replace(a, b)
    assert "—" not in body + title and "(วันที่เปิด)" not in body
    item = {"id": n["id"], "tab": n["tag"], "tag": n["tag"], "title": title, "date": DATE.get(n["id"], n["date"]), "banner": f"{n['img']}.webp", "body": conv(body)}
    item["go"] = {"label": n["cta"], **GO[n["id"]]}
    out.append(item)

P = ROOT / "shared/data/announcements.json"
d = json.loads(P.read_text(encoding="utf-8"))
ids = {x["id"] for x in out}
d["items"] = out + [x for x in d["items"] if x["id"] not in ids]
P.write_text(json.dumps(d, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
print("ข่าว", len(out), "รายการ ·", ", ".join(x["id"] for x in out))
