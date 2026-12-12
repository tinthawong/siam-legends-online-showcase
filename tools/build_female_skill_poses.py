"""สร้างแผ่นท่าสกิลตัวละครหญิง + ตารางข้อมูลเอฟเฟกต์ จากแพ็ก art-src/female_skills_pack/ (แพ็กสกิลหญิงจากผู้ใช้)

อ่านจากเดโม *_demo.html ของแพ็ก: IDX (ชื่อท่า→ช่องในแผ่น), SEQ/MZP/HP/HM (ลำดับท่า/จุดอ้างอิงปากกระบอก-มือ-ไม้เท้า), AR/DY (ดาบคู่)
ผลลัพธ์
  client/public/sprites/class/<art>_f/skill-poses.png   แผ่นท่าสกิล (แถบเฟรม cell×cell · ดาบคู่เป็นตารางหลายแถว)
  client/src/classSprites/vfx/femaleSkillData.ts        ตารางข้อมูล (สร้างอัตโนมัติ อย่าแก้ด้วยมือ)
รัน:  python tools/build_female_skill_poses.py
"""
import base64
import io
import json
import re
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PK = ROOT / "art-src" / "female_skills_pack"
OUT = ROOT / "client" / "public" / "sprites" / "class"
TS = ROOT / "client" / "src" / "classSprites" / "vfx" / "femaleSkillData.ts"


def txt(p): return (PK / p).read_text(encoding="utf-8")


def grab(src: str, name: str):
    """อ่านค่า const <name>=<JSON> ในเดโม (ตัดตามวงเล็บให้สมดุล)"""
    m = re.search(r"\b" + re.escape(name) + r"\s*=\s*", src)
    assert m, name
    i = m.end(); open_c = src[i]; close_c = {"{": "}", "[": "]"}[open_c]
    d = 0
    for j in range(i, len(src)):
        if src[j] == open_c: d += 1
        elif src[j] == close_c:
            d -= 1
            if d == 0: return src[i:j + 1]
    raise AssertionError(name)


def jgrab(src, name):
    s = grab(src, name)
    s = re.sub(r"([{,])\s*([A-Za-z0-9_]+)\s*:", r'\1"\2":', s)   # คีย์ไม่มีเครื่องหมายคำพูด (muay IDX)
    return json.loads(s)


def merge_strips(parts, cell):
    """parts = [(png, idx)] → แถบเดียว + idx รวม (ชื่อซ้ำใช้ภาพแรก)"""
    idx, frames = {}, []
    for png, ix in parts:
        im = Image.open(png).convert("RGBA")
        for k, n in sorted(ix.items(), key=lambda kv: kv[1]):
            if k in idx: continue
            idx[k] = len(frames); frames.append(im.crop((n * cell, 0, (n + 1) * cell, cell)))
    out = Image.new("RGBA", (cell * len(frames), cell))
    for i, f in enumerate(frames): out.paste(f, (i * cell, 0))
    return out, idx


def main():
    data = {}
    # ---- มวย: แผ่นฝังในเดโม (64) ----
    h = txt("muay/muay_female_v2_demo.html")
    m = re.search(r'SPR\.src="data:image/png;base64,([^"]+)"', h)
    im = Image.open(io.BytesIO(base64.b64decode(m.group(1)))).convert("RGBA")
    d = OUT / "muay_f"; d.mkdir(parents=True, exist_ok=True); im.save(d / "skill-poses.png")
    data["muay"] = {"cell": 64, "idx": jgrab(h, "IDX")}
    # ---- ปืน: V1+V2 รวมแถบเดียว ----
    g1, g2 = txt("gun/gun_female_v1_demo.html"), txt("gun/gun_female_v2_demo.html")
    img, idx = merge_strips([(PK / "gun/gun_female_v1_atlas.png", jgrab(g1, "IDX")), (PK / "gun/gun_female_v2_atlas.png", jgrab(g2, "IDX"))], 68)
    d = OUT / "gun_f"; d.mkdir(parents=True, exist_ok=True); img.save(d / "skill-poses.png")
    eye = re.search(r"const EYE=\[CX-CELL/2\+(\d+), SY\+(\d+)\]", g1)
    data["gun"] = {"cell": 68, "idx": idx, "v1": {"SEQ": jgrab(g1, "SEQ"), "MZP": jgrab(g1, "MZP"), "EYE": [int(eye.group(1)), int(eye.group(2))]}, "v2": {"SEQ": jgrab(g2, "SEQ"), "MZP": jgrab(g2, "MZP")}}
    # ---- ฤๅษี: แถบเดียวใช้ทั้ง V1/V2 ----
    hv = txt("hermit/hermit_female_v1_all_demo.html"); h2 = txt("hermit/hermit_female_v2_demo.html")
    ix = jgrab(hv, "IDX")
    assert Image.open(PK / "hermit/hermit_female_atlas.png").size[0] == 68 * (max(ix.values()) + 1), "แผ่นฤๅษีกับ IDX ไม่ตรงกัน"
    d = OUT / "hermit_f"; d.mkdir(parents=True, exist_ok=True); Image.open(PK / "hermit/hermit_female_atlas.png").convert("RGBA").save(d / "skill-poses.png")
    head = re.search(r"HEAD=\[CX\+(\d+),SY\+(\d+)\]", hv)
    data["hermit"] = {"cell": 68, "idx": ix, "HM": jgrab(hv, "HM"), "HP": jgrab(h2, "HP"), "HEAD": [int(head.group(1)), int(head.group(2))]}
    # ---- ดาบคู่: ตารางหลายแถว ----
    dd = txt("dual/dual_female_v2_demo.html")
    d = OUT / "dual_f"; d.mkdir(parents=True, exist_ok=True); Image.open(PK / "dual/dual_female_atlas.png").convert("RGBA").save(d / "skill-poses.png")
    data["dual"] = {"cell": 64, "AR": jgrab(dd, "AR"), "DY": jgrab(dd, "DY")}
    body = "// สร้างโดย tools/build_female_skill_poses.py จากแพ็กสกิลหญิง (art-src/female_skills_pack) — อย่าแก้ด้วยมือ\nexport const F_DATA = " + json.dumps(data, ensure_ascii=False) + " as const;\n"
    TS.write_text(body, encoding="utf-8")
    print("เขียน", TS, len(body), "ไบต์ · gun frames", len(idx), "hermit frames", max(ix.values()) + 1, "muay frames", len(data["muay"]["idx"]))


if __name__ == "__main__":
    main()
