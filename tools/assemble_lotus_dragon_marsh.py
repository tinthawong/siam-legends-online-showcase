"""ประกอบแมพบึงบัวมังกรทอง (id "golden-lotus-marsh") 96×64 ช่อง (3072×2048 px) · เกาะสวรรค์ 4 (ผังเรียก heaven-4) ต่อจากป่าไผ่สิงห์หิน (heaven-3)
ผู้ใช้ส่งผัง + builder 2026-11-23 "พื้นแมพใหม่ เอาเข้าเลย" · ประตูมิติซ้าย = กลับป่าไผ่สิงห์หิน (จุดเข้า east) · ขวา = heaven-5 (ยังไม่มีแมพ → "เส้นทางนี้ยังไม่เปิด")
มอน 5 ชนิด + บอส (mob091–096 · Lv270–285 · heaven4_lotus_marsh_pack) ตาม zones ในผัง (MON_ALIAS)

    python tools/assemble_lotus_dragon_marsh.py --import-sources --layout <lotus-landing-map (6).json> --builder <heaven4_builder.html>
        นำเข้าต้นฉบับครั้งเดียว → art/_incoming/map/golden-lotus-marsh/ (ผัง + พื้นเต็มขนาดจาก builder + ภาพของตั้งชุด h4-a/h4-b/h4-c จาก builder)
    python tools/assemble_lotus_dragon_marsh.py
        ประกอบ (ห้ามแก้ผลลัพธ์ตรง ๆ แก้ที่สคริปต์นี้): shared/data/maps/golden-lotus-marsh.json · client/public/maps/golden-lotus-marsh/ground.webp
        · client/public/sprites/props/hv4/ (+ props.json) · client/public/sprites/props/hires/
หน้าโหลด: art/_incoming/map/<id>/loading_src.png → client/public/loading/<id>/ (ดู LOADING)
"""
import argparse, base64, io, json, shutil, sys
from pathlib import Path

from PIL import Image

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "art/_incoming/map/golden-lotus-marsh"
T = 32
MAP_ID = "golden-lotus-marsh"
MAP_NAME = "บึงบัวมังกรทอง"
SET_ID = "hv4"
SETS = ("h4-a", "h4-b", "h4-c")
SIZE = (3072, 2048)
W, H = 96, 64
NOT_SOLID: set = set()   # ชนิดที่ builder ตั้ง solid:false มากับผังทีละชิ้นอยู่แล้ว
FADE_BEHIND: set = set()
# ชื่อแมพในผัง → id แมพในเกม · ปลายทางที่ยังไม่มีแมพ (heaven-5) = เดินเข้าแล้วขึ้น "เส้นทางนี้ยังไม่เปิด"
MAP_ALIAS = {"heaven-3": "bamboo-lion", "heaven-5": "golden-tree"}   # heaven-5 = ต้นไม้ทองคำ (2026-11-24)
ENTRY_ALIAS: dict = {}
# ชื่อมอนในผัง (zones) → ชื่อใน layout (MOB_ID) · ภาพ/ค่าพลังจาก heaven4_lotus_marsh_pack (2026-11-23 · mob091–096)
MON_ALIAS = {"ปูทองก้ามบัว": "golden-lotus-crab", "นกกระยางหยก": "jade-egret", "แมงปอทองปีกแก้ว": "glasswing-dragonfly",
             "ควายน้ำแบกบัว": "lotus-water-buffalo", "ภูตน้ำมังกรหยก": "jade-dragon-water-spirit", "ทหารเกล็ดมังกร (บอส)": "dragon-scale-guard"}
SPAWNS_ON = True
LOADING = {"cx": 887, "subtitle": "บึงบัวทองเหนือเมฆ", "lv": (270, 285), "tips": ["บึงบัวลอยฟ้า ต่อจากป่าไผ่สิงห์หิน · มอน Lv.270–285", "นกกระยางกับภูตน้ำยิงไกล ภูตน้ำโดนแล้วเดินช้า", "บอสทหารเกล็ดมังกรแทงเป็นเส้น ดูช่องแดงบนพื้นแล้วหลบ"]}   # หน้าโหลด: ภาพผู้ใช้ "Golden Naga Lotus Guardian.png" 1774×887 (2026-11-24) · แนวตั้งตัดรอบทหารกลางภาพ


def read_builder(path):
    html = Path(path).read_text(encoding="utf-8")
    data, _ = json.JSONDecoder().raw_decode(html[html.index("const DATA = ") + len("const DATA = "):])
    return data


def import_sources(a):
    SRC.mkdir(parents=True, exist_ok=True)
    layout = json.loads(Path(a.layout).read_text(encoding="utf-8"))
    assert layout["map"] == "heaven-4" and layout["size"] == list(SIZE) and layout["cell"] == T, "ไฟล์ผังไม่ตรงแมพ/ขนาด"
    shutil.copyfile(a.layout, SRC / "layout96x64.json")
    data = read_builder(a.builder)
    g = Image.open(io.BytesIO(base64.b64decode(data["ground"].split(",", 1)[1]))).convert("RGB")   # พื้นใน builder ขนาดเต็มแมพแล้ว
    assert g.size == SIZE, f"ภาพพื้นไม่ใช่ {SIZE}"
    g.save(SRC / "ground_3072x2048.png")
    (SRC / "builder").mkdir(exist_ok=True)
    out = []
    for p in data["props"]:
        if p.get("set") not in SETS: continue
        png = base64.b64decode(p["img"].split(",", 1)[1])
        assert Image.open(io.BytesIO(png)).size == (p["w"], p["h"]), p["name"]
        (SRC / "builder" / f"{p['name']}.png").write_bytes(png)
        out.append({k: p[k] for k in ("name", "set", "w", "h", "ax", "ay", "sh", "label", "solid") if k in p})
    (SRC / "builder_props.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"นำเข้าแล้ว: ของตั้ง {len(out)} ชนิด")


def loading_screen():
    """หน้าโหลด: ภาพผู้ใช้ (art/_incoming/map/<id>/loading_src.png) → wide 1600×900 + tall 720×1280 (ตัดรอบตัวละครกลางภาพ) + info.json แบบป่าไผ่สิงห์หิน"""
    src_p = SRC / "loading_src.png"
    if not src_p.exists(): return
    src = Image.open(src_p).convert("RGB")
    d = ROOT / "client/public/loading" / MAP_ID
    d.mkdir(parents=True, exist_ok=True)
    def crop(img, w, h, cx=None):
        r = w / h
        iw, ih = img.size
        if iw / ih > r: cw, ch = int(ih * r), ih
        else: cw, ch = iw, int(iw / r)
        x0 = (iw - cw) // 2 if cx is None else min(max(0, cx - cw // 2), iw - cw)
        y0 = (ih - ch) // 2
        return img.crop((x0, y0, x0 + cw, y0 + ch)).resize((w, h), Image.LANCZOS)
    crop(src, 1600, 900).save(d / "wide.webp", "WEBP", quality=82, method=6)
    crop(src, 720, 1280, LOADING["cx"]).save(d / "tall.webp", "WEBP", quality=82, method=6)
    info = {"id": MAP_ID, "name": MAP_NAME, "subtitle": LOADING["subtitle"], "levelMin": LOADING["lv"][0], "levelMax": LOADING["lv"][1],
            "image": "wide.webp", "imagePortrait": "tall.webp",
            "layout": {"wide": {"align": "left", "x": 0.06, "y": 0.62}, "portrait": {"align": "center", "x": 0.5, "y": 0.72}},
            "tips": LOADING["tips"],
            "font": {"title": "Pridi", "weightTitle": 600, "body": "Sarabun", "weightBody": 600}, "titleSize": {"wide": 0.115, "portrait": 0.075}}
    (d / "info.json").write_text(json.dumps(info, ensure_ascii=False, indent=1), encoding="utf-8")


def build():
    L = json.loads((SRC / "layout96x64.json").read_text(encoding="utf-8"))
    walk = L["walk"]
    assert (len(walk[0]), len(walk)) == (W, H) and all(len(r) == W for r in walk) and all(set(r) <= {"0", "1"} for r in walk)
    ok = lambda x, y: 0 <= x < W and 0 <= y < H and walk[y][x] == "1"
    START = tuple(L["start"])
    assert ok(*START), "จุดเกิด (start) ไม่ใช่ช่องเดินได้"

    out_dir = ROOT / "client/public/maps" / MAP_ID
    out_dir.mkdir(parents=True, exist_ok=True)
    Image.open(SRC / "ground_3072x2048.png").convert("RGB").save(out_dir / "ground.webp", "WEBP", quality=86, method=6)
    loading_screen()

    used = {p["name"] for p in L["props"]}
    pdir = ROOT / "client/public/sprites/props" / SET_ID
    pdir.mkdir(parents=True, exist_ok=True)
    hdir = ROOT / "client/public/sprites/props/hires"
    meta = {}
    for p in json.loads((SRC / "builder_props.json").read_text(encoding="utf-8")):
        n = p["name"]
        if n not in used: continue   # ส่งเฉพาะชนิดที่ผังใช้
        png = (SRC / "builder" / f"{n}.png").read_bytes()
        (pdir / f"{n}.png").write_bytes(png)   # ขนาดที่แสดงในเกม
        (hdir / f"{n}.png").write_bytes(png)   # ไม่มีต้นฉบับใหญ่กว่า builder (scale ≠ 1 ใช้ภาพนี้)
        meta[n] = {"file": f"{n}.png", "width": p["w"], "height": p["h"], "anchor": {"x": p["ax"], "y": p["ay"]}, "shadowWidth": p["sh"]}
        if n in FADE_BEHIND: meta[n]["fadeBehind"] = True
    (pdir / "props.json").write_text(json.dumps(dict(sorted(meta.items())), ensure_ascii=False, indent=1), encoding="utf-8")

    cc = lambda c: {"x": c[0] * T + T // 2, "y": c[1] * T + T // 2}
    props_out = []
    for p in L["props"]:
        n = p["name"]
        if n not in meta: raise SystemExit(f"ไม่พบชนิดของตั้ง {n}")
        sc = round(float(p.get("scale", 1.0)), 2)
        item = {"name": n, "x": p["x"], "y": p["y"]}
        if p.get("flipX"): item["flipX"] = True
        if sc != 1: item["scale"] = sc
        if p.get("solid") is False or n in NOT_SOLID: item["solid"] = False
        props_out.append(item)

    exits = []
    for e in L["exits"]:
        to = MAP_ALIAS.get(e["to"], e["to"])
        exits.append({"to": to, "entry": ENTRY_ALIAS.get((to, e["entry"]), e["entry"]), "label": e["label"], "x": e["x"], "y": e["y"], "w": e["w"], "h": e["h"]})
    for e in exits:   # ทางออกต้องมีช่องเดินได้อยู่ข้างใน
        cells = [(x, y) for y in range(e["y"] // T, (e["y"] + e["h"] - 1) // T + 1) for x in range(e["x"] // T, (e["x"] + e["w"] - 1) // T + 1)]
        assert any(ok(*c) for c in cells), f"ทางออก {e['label']} ไม่มีช่องเดินได้"
    entries = [{"name": e["name"], "x": e["x"], "y": e["y"]} for e in L["entries"]]
    for e in entries: assert ok(e["x"] // T, e["y"] // T), f"จุดเข้า {e['name']} ไม่ใช่ช่องเดินได้"

    # ตรวจเดินถึง (กฎฐานเดียวกับ shared/map.ts)
    blocked = set()
    for p in props_out:
        if p.get("solid") is False: continue
        sc = min(3.0, max(0.3, p.get("scale", 1.0)))
        w = meta[p["name"]]["width"] * sc
        if w < T / 2: continue
        half, rows, py = w * 0.35, (2 if w > T * 3 else 1), int((p["y"] - 1) // T)
        for yy in range(py - rows + 1, py + 1):
            for xx in range(int((p["x"] - half) // T), int((p["x"] + half - 1) // T) + 1):
                if 0 <= xx < W and 0 <= yy < H: blocked.add((xx, yy))
    openc = lambda x, y: ok(x, y) and (x, y) not in blocked
    seen, stack = {START}, [START]
    while stack:
        cx, cy = stack.pop()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            n_ = (cx + dx, cy + dy)
            if n_ not in seen and openc(*n_): seen.add(n_); stack.append(n_)
    total = sum(r.count("1") for r in walk)
    print(f"เดินถึงจาก start {len(seen)}/{total} ช่อง")
    for e in entries: assert (e["x"] // T, e["y"] // T) in seen, f"จุดเข้า {e['name']} เดินไม่ถึงจาก start"
    for e in exits:   # ทางออกทั้งสองฝั่งต้องเดินถึง
        cells = [(x, y) for y in range(e["y"] // T, (e["y"] + e["h"] - 1) // T + 1) for x in range(e["x"] // T, (e["x"] + e["w"] - 1) // T + 1)]
        assert any(c in seen for c in cells), f"ทางออก {e['label']} เดินไม่ถึงจาก start"
    spawns = []
    for z in L.get("zones", []):   # กรอบเป็นช่อง (x1/y1 รวมขอบ) → พิกเซล
        n_ok = sum((x, y) in seen for y in range(z["y0"], z["y1"] + 1) for x in range(z["x0"], z["x1"] + 1))
        assert n_ok > 0, f"โซนมอน {z['monster']} ไม่มีช่องที่เดินถึง"
        if SPAWNS_ON:
            spawns.append({"monster": MON_ALIAS[z["monster"]], "count": z["count"], "x": z["x0"] * T, "y": z["y0"] * T, "w": (z["x1"] - z["x0"] + 1) * T, "h": (z["y1"] - z["y0"] + 1) * T})
    ban = json.loads((ROOT / "shared/data/maps/ban-pak-ao.json").read_text(encoding="utf-8"))
    layout = {"id": MAP_ID, "name": MAP_NAME, "width": W, "height": H, "tile": T, "legend": ban["legend"],
              "terrain": ["".join("G" if ch == "1" else "W" for ch in r) for r in walk],
              "props": props_out, "blocked": [], "bridge": [], "start": cc(START),
              "entries": entries, "exits": exits, "dummies": [], "npcs": [], "spawns": spawns}
    (ROOT / f"shared/data/maps/{MAP_ID}.json").write_text(json.dumps(layout, ensure_ascii=False, indent=1), encoding="utf-8")
    import subprocess, sys as _sys; subprocess.run([_sys.executable, str(ROOT / "tools/fix_heaven_gates.py"), MAP_ID], check=True)   # วงวาปตรงประตูในภาพ + เดินเข้าได้ (ผู้ใช้สั่ง 2026-11-26)
    print(f"เขียน shared/data/maps/{MAP_ID}.json {W}x{H} · props {len(props_out)} ({len(meta)} ชนิด) · ทางออก {[(e['to'], e['entry']) for e in exits]} · จุดเข้า {[e['name'] for e in entries]}")
    print(f"มอนในผัง {len(L.get('zones', []))} โซน{'' if SPAWNS_ON else ' (ยังไม่เกิด รอภาพ/ค่าพลัง)'}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--import-sources", action="store_true")
    ap.add_argument("--layout"); ap.add_argument("--builder")
    a, _ = ap.parse_known_args()
    if a.import_sources:
        if not (a.layout and a.builder): raise SystemExit("--import-sources ต้องมี --layout --builder")
        import_sources(a)
    else:
        build()
