"""นำเข้าแพ็ก announce_heaven8 (ข่าวพายุฟ้าม่วง) เข้าหน้าประกาศ
รัน: python tools/import_announce_heaven8.py <โฟลเดอร์ announce_heaven8> "<วันเปิด เช่น 25 พ.ย. 2569>"
- แมพเปิดพร้อมข่าว: เปลี่ยนทีเซอร์เป็น "แมพใหม่!" + ท้ายข่าวเป็นวันเปิด (ข้อ 3 ในแพ็ก) · ปุ่ม = แผนที่สวรรค์โซน 8
"""
import json, re, sys
from pathlib import Path
from PIL import Image
ROOT = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1]); OPEN = sys.argv[2]
BN = ROOT / "client/public/ui/announce/banners"; IC = ROOT / "client/public/ui/announce/icons"
for f in sorted((SRC / "assets").glob("b_*.png")):
    im = Image.open(f).convert("RGB")
    if im.width > 1672: im = im.resize((1672, round(im.height * 1672 / im.width)), Image.LANCZOS)
    im.save(BN / f"{f.stem}.webp", quality=86, method=6)
for f in sorted((SRC / "assets/icons").glob("ic_*.png")):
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
out = []
for n in json.loads((SRC / "news_add.json").read_text(encoding="utf-8")):
    body, title = n["body"], n["title"]
    a = "<p><b>เร็วๆ นี้ ติดตามประกาศวันเปิด</b></p>"; assert a in body; body = body.replace(a, f"<p><b>เปิดตั้งแต่อัปเดตวันที่ {OPEN}</b></p>")
    assert title.startswith("เร็วๆ นี้!"); title = title.replace("เร็วๆ นี้!", "แมพใหม่!", 1)
    assert "—" not in body + title
    out.append({"id": n["id"], "tab": n["tag"], "tag": n["tag"], "title": title, "date": OPEN, "banner": f"{n['img']}.webp", "body": conv(body),
                "go": {"label": n["cta"], "event": "open-worldmap", "map": "violet-storm"}})
P = ROOT / "shared/data/announcements.json"
d = json.loads(P.read_text(encoding="utf-8"))
ids = {x["id"] for x in out}
d["items"] = out + [x for x in d["items"] if x["id"] not in ids]
P.write_text(json.dumps(d, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
print("ข่าว", [x["id"] for x in out], [x["id"] for x in d["items"][:4]])
