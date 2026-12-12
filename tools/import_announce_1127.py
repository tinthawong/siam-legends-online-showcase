"""นำเข้าแพ็ก announce_1125 (ลานเพลิงเรือทอง/ผลึกอสุรา) + announce_1127 (ยาใหม่ · เร็วๆ นี้ 5 ข่าว · แมพ heaven-9/10/11) เข้าหน้าประกาศ
รัน: python tools/import_announce_1127.py <โฟลเดอร์ announce_1125> <โฟลเดอร์ announce_1127>
- ลำดับ (แพ็ก 1127 ข้อ 2): สกินอัสนีบาต TOP 1 (รุ่น 2 ของแพ็ก) → ยาใหม่ → เร็วๆ นี้ 5 ข่าว → แมพ heaven-11..4 → ข่าวเก่าที่เหลือ (วงวาปบัวทองบาน ไม่มีข่าวในแพ็กใด = ข้าม)
- แมพเปิดแล้วทั้งหมด: ทีเซอร์ → "แมพใหม่!" ท้ายข่าว "เปิดให้เล่นแล้ววันนี้!" · ปุ่มทุกข่าวแมพ "วาปไป(ชื่อแมพ)" (event go-map)
- ป้าย NEW ค้าง (isNew: 1): ยาใหม่ · เร็วๆ นี้ 5 · แมพ heaven-4..11 · ข่าวอื่นเอา NEW ออก
- แก้ชื่อบอสต้นไม้ทองคำ "รุกขเทพพิทักษ์ทอง" → "ท้าวยักษ์ทองพิทักษ์พฤกษ์" (แพ็ก 1125 ข้อ 4)
"""
import json, re, sys
from pathlib import Path
from PIL import Image
ROOT = Path(__file__).resolve().parent.parent
P25, P27 = Path(sys.argv[1]), Path(sys.argv[2])
BN = ROOT / "client/public/ui/announce/banners"; IC = ROOT / "client/public/ui/announce/icons"
OPEN_LINE = "เปิดให้เล่นแล้ววันนี้!"
NL = chr(10)
MAPS = {"map_heaven4": ("golden-lotus-marsh", "บึงบัวมังกรทอง"), "map_heaven5": ("golden-tree", "ต้นไม้ทองคำ"), "map_heaven6": ("flame-barge", "ลานเพลิงเรือทอง"),
        "map_heaven7": ("asura-crystal", "ผลึกอสุรา"), "map_heaven8": ("violet-storm", "พายุฟ้าม่วง"), "map_heaven9": ("wind-gate", "ซากประตูลม"),
        "map_heaven10": ("frost-isle", "เกาะน้ำแข็งทิพย์"), "map_heaven11": ("golden-falls", "ภูผาน้ำตกทอง")}

for src in (P25, P27):   # แบนเนอร์ (b_heaven6/7 ของแพ็ก 1127 แทนของ 1125) + ไอคอนแถวรางวัล
    for f in sorted((src / "assets").glob("b_*.png")):
        im = Image.open(f).convert("RGB")
        if im.width > 1672: im = im.resize((1672, round(im.height * 1672 / im.width)), Image.LANCZOS)
        im.save(BN / f"{f.stem}.webp", quality=86, method=6)
    for f in sorted((src / "assets/icons").glob("ic_*.png")) if (src / "assets/icons").exists() else []:
        im = Image.open(f).convert("RGBA"); s = 96
        im.thumbnail((s, s), Image.LANCZOS); c = Image.new("RGBA", (s, s)); c.alpha_composite(im, ((s - im.width) // 2, (s - im.height) // 2))
        c.save(IC / f"{f.stem}.webp", quality=90, method=6)

def conv(html):
    s = re.sub(r"\$\{rw\((\[.*?\])\)\}", lambda m: "\n<rewards>" + json.dumps(json.loads(m.group(1).replace("'", '"')), ensure_ascii=False) + "</rewards>\n", html, flags=re.S)
    s = re.sub(r"<h3>(.*?)</h3>", lambda m: "\n# " + m.group(1) + "\n", s, flags=re.S)
    s = re.sub(r"<li>(.*?)</li>", lambda m: "\n- " + m.group(1).strip() + "\n", s, flags=re.S)
    s = re.sub(r"<p>(.*?)</p>", lambda m: "\n" + m.group(1).strip() + "\n", s, flags=re.S)
    s = re.sub(r"</?ul>", "\n", s); s = re.sub(r"<b>(.*?)</b>", r"**\1**", s, flags=re.S)
    assert "<" not in re.sub(r"<rewards>.*?</rewards>", "", s), s
    return "\n".join(l.strip() for l in s.split("\n") if l.strip())

def opened(body: str) -> str:
    """ท้ายข่าวแมพ = เปิดให้เล่นแล้ววันนี้! (แทนบรรทัดวันเปิด/ทีเซอร์/วันที่เปิด)"""
    lines = body.split("\n")
    pat = re.compile(r"(เร็วๆ นี้|ติดตามประกาศวันเปิด|เปิดตั้งแต่|วันที่เปิด|เปิดให้เล่น)")
    while lines and pat.search(lines[-1]): lines.pop()
    return "\n".join(lines + [f"**{OPEN_LINE}**"])

def mapGo(nid):
    mid, name = MAPS[nid]
    return {"label": f"วาปไป{name}", "event": "go-map", "map": mid}

new = []
for src in (P27, P25):
    for n in json.loads((src / "news_add.json").read_text(encoding="utf-8")):
        title = n["title"].replace("เร็วๆ นี้!", "แมพใหม่!", 1) if n["id"] in MAPS else n["title"]
        item = {"id": n["id"], "tab": n["tag"], "tag": n["tag"], "title": title, "date": n.get("date", "27 พ.ย. 2569"), "banner": f"{n['img']}.webp", "body": conv(n["body"])}
        if n["id"] == "map_heaven6":   # ในเกมยังไม่มีแร่รุ้ง/การ์ดทศกัณฐ์ดรอป (แพ็ก 1125 ข้อ 6: แก้ข่าวตามจริง)
            item["body"] = NL.join(l for l in item["body"].split(NL) if "แร่รุ้ง" not in l and "การ์ดทศกัณฐ์" not in l)
        if n["id"] in MAPS: item["body"] = opened(item["body"]); item["go"] = mapGo(n["id"])
        elif n["id"] == "item_potion2k5k": item["go"] = {"label": "ไปร้านยา", "event": "go-potion-shop"}
        elif n["id"] == "skin_tw_thunder": item["go"] = {"label": n.get("cta", "ไปหอคอย"), "event": "open-tower-rewards"}   # แพ็ก 1127 รุ่น 2: เปิดหน้าหอคอย แท็บรางวัล
        assert "—" not in item["title"] + item["body"], n["id"]
        new.append(item)
byId = {x["id"]: x for x in new}

P = ROOT / "shared/data/announcements.json"
d = json.loads(P.read_text(encoding="utf-8"))
old = {x["id"]: x for x in d["items"]}
for nid in ("map_heaven4", "map_heaven5", "map_heaven8"):   # ข่าวแมพเดิม: หัวข้อ/ท้ายข่าว/ปุ่ม
    x = old[nid]
    x["title"] = x["title"].replace("เร็วๆ นี้!", "แมพใหม่!", 1)
    x["body"] = opened(x["body"].replace("รุกขเทพพิทักษ์ทอง", "ท้าวยักษ์ทองพิทักษ์พฤกษ์"))
    x["go"] = mapGo(nid)
order = ["skin_tw_thunder", "item_potion2k5k", "soon_guildwar", "soon_yutthahatthi", "soon_guildhouse", "soon_duel1v1", "soon_graphics",
         "map_heaven11", "map_heaven10", "map_heaven9", "map_heaven8", "map_heaven7", "map_heaven6", "map_heaven5", "map_heaven4"]
top = [byId.get(i) or old[i] for i in order]
NEW_IDS = set(order)
rest = [x for x in d["items"] if x["id"] not in NEW_IDS]
for x in top: x["isNew"] = 1
for x in rest: x.pop("isNew", None)
d["items"] = top + rest
assert all("รุกขเทพพิทักษ์ทอง" not in x["body"] for x in d["items"])
P.write_text(json.dumps(d, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
print("ข่าว", len(d["items"]), [x["id"] for x in d["items"][:15]])
