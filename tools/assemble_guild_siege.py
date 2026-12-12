"""ศึกชิงเมือง (guild_siege_pack 2026-12-07): ประกอบแมพ guildwar-1 + ภาพของในศึก/HUD/เอฟเฟกต์ เข้าเกม

ต้นฉบับ: art/guild_siege/ (คัดจากแพ็ก ไม่รวม _preview และ fx/frames)
    python tools/assemble_guild_siege.py

ผล:
  shared/data/maps/guildwar-1.json      แมพ (walk จาก map/guildwar-1.json · ของตั้งนิ่ง: ลังเสบียง + ธงค่าย)
  shared/data/guildSiegeObjects.json    ตำแหน่งวัตถุศึก (ประตู ป้อม ปืนใหญ่ ศิลา) + ช่องที่ประตูบล็อก + ขนาด/จุดยึดภาพ
  shared/data/guildSiegeRules.json      ค่าศึก (คัดลอก guild_siege_rules.json)
  client/public/maps/guildwar-1/ground.webp
  client/public/sprites/props/gw/       ของตั้งนิ่ง (props.json)
  client/public/ui/siege/{obj,hud,icons,fx}/ ภาพวัตถุ/HUD/ไอคอน/เอฟเฟกต์ (webp ขนาดเต็ม ไม่ย่อ)
"""
import json, shutil, sys
from pathlib import Path

from PIL import Image

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "art/guild_siege"
T = 32
W, H = 96, 64
MID = "guildwar-1"


def webp(src: Path, dst: Path, q=90):
    dst.parent.mkdir(parents=True, exist_ok=True)
    im = Image.open(src)
    im = im.convert("RGBA") if im.mode in ("RGBA", "LA", "P") else im.convert("RGB")
    im.save(dst, "WEBP", quality=q, method=6)
    return im.size


def bbox_anchor(png: Path):
    """จุดยึดกลางฐาน = กึ่งกลางแนวนอนของพิกเซลทึบ · ขอบล่างของพิกเซลทึบ"""
    im = Image.open(png).convert("RGBA")
    bb = im.getchannel("A").point(lambda a: 255 if a > 24 else 0).getbbox()
    w, h = im.size
    if not bb: return w, h, w // 2, h - 1
    return w, h, (bb[0] + bb[2]) // 2, bb[3] - 1


def main():
    L = json.loads((SRC / "map/guildwar-1.json").read_text(encoding="utf-8"))
    rules = json.loads((SRC / "guild_siege_rules.json").read_text(encoding="utf-8"))
    walk = L["walk"]
    assert L["map"] == MID and L["size"] == [W * T, H * T] and L["cell"] == T
    assert len(walk) == H and all(len(r) == W and set(r) <= {"0", "1"} for r in walk)
    ok = lambda x, y: 0 <= x < W and 0 <= y < H and walk[y][x] == "1"
    ent = {e["name"]: e for e in L["entries"]}
    for k in ("red", "blue", "fort_top", "fort_bottom", "outer_gate", "inner_gate", "city_stone"):
        assert k in ent, f"ผังไม่มีจุด {k}"

    # ---- ประตู: ช่องที่ต้องบล็อกจนกว่าประตูพัง = ช่องว่างผ่านกำแพงตรงจุดยึด ----
    def gate_cells(px, py):
        gx, gy = int(px // T), int(py // T)
        rows = [r for r in range(gy - 8, gy + 3) if ok(gx, r)]
        # แถวช่องว่าง = แถวที่ต่อเนื่องกันที่ gx ใกล้จุดยึด
        top, bot = min(rows), max(rows)
        wall = set()
        for r in (top - 1, bot + 1):
            c = gx
            while 0 <= c and not ok(c, r) and gx - c < 6: wall.add(c); c -= 1
            c = gx + 1
            while c < W and not ok(c, r) and c - gx < 6: wall.add(c); c += 1
        assert wall, f"หาแนวกำแพงที่ประตู ({gx},{gy}) ไม่เจอ"
        c0, c1 = min(wall), max(wall)
        cells = [[c, r] for r in range(top, bot + 1) for c in range(c0, c1 + 1) if ok(c, r)]
        return cells, (c0, c1, top, bot)

    props = L["props"]
    gates = sorted([p for p in props if p["name"] == "gw-gate_0"], key=lambda p: p["x"])
    rings = sorted([p for p in props if p["name"] == "gw-ring_white"], key=lambda p: p["y"])
    flags = sorted([p for p in props if p["name"] == "gw-flag_white"], key=lambda p: p["y"])
    cannons = sorted([p for p in props if p["name"] == "gw-cannon"], key=lambda p: p["y"])
    stone = [p for p in props if p["name"] == "gw-citystone"]
    assert len(gates) == 2 and len(rings) == 2 and len(flags) == 2 and len(cannons) == 2 and len(stone) == 1
    og, ig = gates
    ogc, ogb = gate_cells(og["x"], og["y"]); igc, igb = gate_cells(ig["x"], ig["y"])

    # ภาพวัตถุ (จุดยึดกลางฐานจากพิกเซลทึบ)
    obj_dir = ROOT / "client/public/ui/siege/obj"
    imgs = {}
    for f in sorted((SRC / "props").glob("*.png")):
        w, h, ax, ay = bbox_anchor(f)
        webp(f, obj_dir / (f.stem + ".webp"))
        imgs[f.stem] = {"w": w, "h": h, "ax": ax, "ay": ay}

    fort = lambda i: {"ring": {"x": rings[i]["x"], "y": rings[i]["y"]}, "flag": {"x": flags[i]["x"], "y": flags[i]["y"]},
                      "cannon": {"x": cannons[i]["x"], "y": cannons[i]["y"]},
                      "center": {"x": ent[("fort_top", "fort_bottom")[i]]["x"], "y": ent[("fort_top", "fort_bottom")[i]]["y"]}}
    objects = {
        "map": MID,
        "gates": {
            "outer": {"x": og["x"], "y": og["y"], "cells": ogc, "box": ogb},
            "inner": {"x": ig["x"], "y": ig["y"], "cells": igc, "box": igb},
        },
        "forts": {"top": fort(0), "bottom": fort(1)},
        "stone": {"x": stone[0]["x"], "y": stone[0]["y"]},
        "spawn": {"red": {"x": ent["red"]["x"], "y": ent["red"]["y"]}, "blue": {"x": ent["blue"]["x"], "y": ent["blue"]["y"]}},
        "img": imgs,
    }
    # ศิลาเมืองตั้งบนพื้น: บล็อกช่องฐาน (แถบล่างกว้าง ~40% ของภาพ สูง 2 ช่อง) ให้ตีจากรอบ ๆ
    st = imgs["citystone"]; sx, sy = stone[0]["x"], stone[0]["y"]
    half = st["w"] * 0.2
    objects["stone"]["cells"] = [[c, r] for r in range(int(sy // T) - 2, int(sy // T) + 1) for c in range(int((sx - half) // T), int((sx + half) // T) + 1) if ok(c, r)]

    # ทางลับรอบคูน้ำ (บน/ล่าง) เดินช้าลง 30%: ช่องเดินได้ที่ข้ามแนวคูน้ำ/กำแพงนอก (คอลัมน์ 15-32) แถวบนสุด 0-4 และล่างสุด 61-63
    objects["slow"] = [[c, r] for r in list(range(0, 5)) + list(range(H - 3, H)) for c in range(15, 33) if ok(c, r)]
    # ---- ของตั้งนิ่ง (ชุด gw): ลังเสบียง ธงค่ายแดง/น้ำเงิน ----
    static = [p for p in props if p["name"] in ("gw-crates", "gw-flag_red", "gw-flag_blue")]
    gw_dir = ROOT / "client/public/sprites/props/gw"; gw_dir.mkdir(parents=True, exist_ok=True)
    pj = {}
    for k, src in (("gw-crates", "crates"), ("gw-flag_red", "flag_red"), ("gw-flag_blue", "flag_blue")):
        w, h, ax, ay = bbox_anchor(SRC / "props" / f"{src}.png")
        shutil.copyfile(SRC / "props" / f"{src}.png", gw_dir / f"{k}.png")
        pj[k] = {"file": f"{k}.png", "width": w, "height": h, "anchor": {"x": ax, "y": ay}, "shadowWidth": 0}
    (gw_dir / "props.json").write_text(json.dumps(pj, ensure_ascii=False, indent=1), encoding="utf-8")

    out_dir = ROOT / "client/public/maps" / MID
    gsz = webp(SRC / "map/guildwar-1_ground.jpg", out_dir / "ground.webp", q=86)
    assert gsz == (W * T, H * T), gsz

    ban = json.loads((ROOT / "shared/data/maps/ban-pak-ao.json").read_text(encoding="utf-8"))
    lp = [{"name": p["name"], "x": p["x"], "y": p["y"], **({"flipX": True} if p.get("flipX") else {}), **({"solid": False} if p["name"] != "gw-crates" else {})} for p in static]
    start = {"x": ent["red"]["x"], "y": ent["red"]["y"]}
    layout = {"id": MID, "name": rules["map"]["name"], "width": W, "height": H, "tile": T, "legend": ban["legend"],
              "terrain": ["".join("G" if ch == "1" else "W" for ch in r) for r in walk],
              "props": lp, "blocked": [], "bridge": [], "start": start,
              "entries": [{"name": e["name"], "x": e["x"], "y": e["y"]} for e in L["entries"]],
              "exits": [], "dummies": [], "npcs": [], "spawns": []}
    (ROOT / f"shared/data/maps/{MID}.json").write_text(json.dumps(layout, ensure_ascii=False, indent=1), encoding="utf-8")
    (ROOT / "shared/data/guildSiegeObjects.json").write_text(json.dumps(objects, ensure_ascii=False, indent=1), encoding="utf-8")
    shutil.copyfile(SRC / "guild_siege_rules.json", ROOT / "shared/data/guildSiegeRules.json")

    # ---- HUD / ไอคอน / เอฟเฟกต์ ----
    for sub in ("hud", "icons"):
        for f in sorted((SRC / "ui" / sub).glob("*.png")):
            webp(f, ROOT / f"client/public/ui/siege/{sub}/{f.stem}.webp")
    fx = json.loads((SRC / "fx/fx.json").read_text(encoding="utf-8"))
    for k, v in fx.items():
        sz = webp(SRC / v["sheet"], ROOT / f"client/public/ui/siege/fx/{k}.webp", q=88)
        assert sz == (v["frame_w"] * v["frames"], v["frame_h"]), (k, sz)
    (ROOT / "shared/data/guildSiegeFx.json").write_text(json.dumps(
        {k: {kk: v[kk] for kk in ("anchor", "scale", "fps", "frames", "frame_w", "frame_h") + (("loop_frame",) if "loop_frame" in v else ())} for k, v in fx.items()},
        ensure_ascii=False, indent=1), encoding="utf-8")

    # ทุกจุดสำคัญเดินถึงจากค่ายแดงเมื่อประตูพัง · และเดินไม่ถึงศิลาถ้าประตูนอก+ในยังอยู่ ยกเว้นทางลับ (ทางลับผ่านกำแพงนอกเท่านั้น)
    def reach(block):
        s = (int(start["x"] // T), int(start["y"] // T)); seen = {s}; st_ = [s]
        while st_:
            x, y = st_.pop()
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                n = (x + dx, y + dy)
                if n not in seen and ok(*n) and n not in block: seen.add(n); st_.append(n)
        return seen
    allb = {tuple(c) for c in ogc + igc + objects["stone"]["cells"]}
    open_ = reach({tuple(c) for c in objects["stone"]["cells"]})
    for k in ("blue", "fort_top", "fort_bottom", "city_stone"):
        e = ent[k]; assert (int(e["x"] // T), int(e["y"] // T)) in open_ or k == "city_stone", f"จุด {k} เดินไม่ถึงเมื่อประตูพัง"
    closed = reach(allb)
    blue_c = (int(ent["blue"]["x"] // T), int(ent["blue"]["y"] // T))
    assert blue_c not in closed, "ประตูในยังไม่พังแต่เดินถึงค่ายน้ำเงินได้ (ประตูในบล็อกไม่ครบ)"
    print(f"เขียน {MID}: ประตูนอก {len(ogc)} ช่อง {ogb} · ประตูใน {len(igc)} ช่อง {igb} · ศิลา {len(objects['stone']['cells'])} ช่อง · "
          f"ป้อมบน/ล่างเดินถึงตอนประตูนอกยังอยู่ (ทางลับ): {[(int(ent[k]['x']//T), int(ent[k]['y']//T)) in closed for k in ('fort_top','fort_bottom')]}")


if __name__ == "__main__":
    main()
