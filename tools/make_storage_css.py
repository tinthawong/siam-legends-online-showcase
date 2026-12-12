"""แปลง CSS ดีไซน์หน้าคลัง (art/ui/storage-design.css) → client/src/ui/storageWindow.css · ทุกกฎอยู่ใต้ #sg-ov
ใช้: python tools/make_storage_css.py   (อยากแก้หน้าตา แก้ที่ art/ui/storage-design.css แล้วรันใหม่ — ห้ามแก้ไฟล์ผลลัพธ์ตรง ๆ)"""
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "art", "ui", "storage-design.css")
OUT = os.path.join(ROOT, "client", "src", "ui", "storageWindow.css")
SC = "#sg-ov"

css = re.sub(r"/\*.*?\*/", "", open(SRC, encoding="utf8").read(), flags=re.S)
# id ของดีไซน์ชนกับ id ของเกม (#bag ฯลฯ) → ใช้คลาส g-*
for k in ("bag", "sto", "mid", "foot"):
    css = css.replace(f"#{k}{{", f".g-{k}{{")


def split_top(s, ch=","):
    parts, depth, cur = [], 0, ""
    for c in s:
        if c in "([":
            depth += 1
        elif c in ")]":
            depth -= 1
        if c == ch and depth == 0:
            parts.append(cur)
            cur = ""
        else:
            cur += c
    parts.append(cur)
    return parts


def scope_sel(sel):
    out = []
    for p in split_top(sel):
        p = p.strip()
        if not p:
            continue
        if p.startswith(":root"):
            out.append(SC)
        elif p == "*":
            out.append(f"{SC} *")
        else:
            out.append(f"{SC} {p}")
    return ",".join(out)


def parse(text):
    res, i, n = [], 0, len(text)
    while i < n:
        j = text.find("{", i)
        if j < 0:
            break
        sel = text[i:j].strip()
        depth, k = 1, j + 1
        while k < n and depth:
            if text[k] == "{":
                depth += 1
            elif text[k] == "}":
                depth -= 1
            k += 1
        body = text[j + 1:k - 1]
        i = k
        if sel.startswith("@media"):
            inner = parse(body)
            if inner.strip():
                res.append(f"{sel}{{{inner}}}")
        elif sel.startswith("@keyframes"):
            res.append(f"@keyframes sg-{sel.split()[1]}{{{body}}}")
        else:
            s2 = scope_sel(sel)
            if s2:
                res.append(f"{s2}{{{body}}}")
    return "\n".join(res)


res = parse(css)
res = re.sub(r"animation:(glow|pop) ", lambda m: "animation:sg-" + m.group(1) + " ", res)
res = res.replace("Pridi,serif", "@@T@@").replace("Sarabun,sans-serif", "@@U@@")
res = re.sub(r"\bSarabun\b", "@@U@@", res).replace("@@T@@", "var(--font-title,Pridi,serif)").replace("@@U@@", "var(--font-ui,Sarabun,sans-serif)")
res = res.replace("var(--font-ui,var(--font-ui,Sarabun,sans-serif),sans-serif)", "var(--font-ui,Sarabun,sans-serif)")

HEAD = """/* หน้าคลัง (ดีไซน์ผู้ใช้) — สร้างจาก art/ui/storage-design.css ด้วย tools/make_storage_css.py · ทุกกฎอยู่ใต้ #sg-ov
 * overlay เต็มจอ + หน้าต่างกลางจอ (เลื่อนที่ตัวครอบเมื่อสูงเกินจอ)
 */
#sg-ov{--ink:#4a2f1a;--cream:#f7edd3;--gold:#d9b45a;--red:#a02024;--red2:#6a1014;--deep:#561210;--mute:#7a5a3a;
  position:fixed;inset:0;z-index:66;overflow:auto;display:flex;background:rgba(8,4,2,.72);color:var(--ink);font:15px/1.4 var(--font-ui,Sarabun,sans-serif);
  padding:max(10px,env(safe-area-inset-top,0px)) max(10px,env(safe-area-inset-right,0px)) max(10px,env(safe-area-inset-bottom,0px)) max(10px,env(safe-area-inset-left,0px))}
#sg-ov[hidden]{display:none}
"""
TAIL = """
#sg-ov .win{margin:auto;width:100%}
/* เกมเพิ่ม: ปุ่มที่ยังไม่เปิดให้ใช้ (ขยายช่อง/เบี้ยในคลัง) · ช่องว่างท้ายตารางไม่ต้องกดได้ */
#sg-ov .fc.soon{opacity:.75}
#sg-ov .sl.e{pointer-events:none}
#sg-ov .gr .sl img{image-rendering:pixelated}
"""
open(OUT, "w", encoding="utf8").write(HEAD + res + TAIL)
print("เขียน", OUT, len(res), "ตัวอักษร")
