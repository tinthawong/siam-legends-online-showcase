"""ประกอบแมพสวนซากุระทิพย์ (id "sakura-garden") 96×64 ช่อง (3072×2048 px) — ผู้ใช้ส่งพื้น + ผังวางของ + builder 2026-10-30
เกาะสวรรค์ 2 ต่อจากลานบัวทิพย์ (ผังเรียก heaven-2 · heaven-1 = lotus-landing) · ประตูมิติซ้าย = กลับลานบัวทิพย์ · ขวา = เกาะถัดไป (ยังไม่มีแมพ)
มอน 6 ตัว (mob079–084 · Lv230–245) เกิดตาม zones ในผัง (MON_ALIAS)

    python tools/assemble_sakura_garden.py --import-sources --layout <heaven2_map_v2.json> --builder <heaven2_builder.html> --ground <Sakura Floating Island with Lotus Ponds.png>
        นำเข้าต้นฉบับครั้งเดียว → art/_incoming/map/sakura-garden/ (ผัง + พื้น + ภาพของตั้งชุด hv-main/hv-small)
    python tools/assemble_sakura_garden.py
        ประกอบ (ห้ามแก้ผลลัพธ์ตรง ๆ แก้ที่สคริปต์นี้): shared/data/maps/sakura-garden.json · client/public/maps/sakura-garden/ground.webp
        · client/public/sprites/props/hv/ (+ props.json) · client/public/loading/sakura-garden/
"""
import argparse, base64, io, json, shutil, sys
from pathlib import Path

from PIL import Image

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "art/_incoming/map/sakura-garden"
T = 32
MAP_ID = "sakura-garden"
MAP_NAME = "สวนซากุระทิพย์"
SET_ID = "hv"
SIZE = (3072, 2048)
W, H = 96, 64
NOT_SOLID: set = set()
# ชื่อแมพในผัง (builder) → id แมพในเกม · ปลายทางที่ยังไม่มีแมพ = เดินเข้าแล้วขึ้น "เส้นทางนี้ยังไม่เปิด"
MAP_ALIAS = {"heaven-1": "lotus-landing", "heaven-3": "bamboo-lion"}   # heaven-3 = ป่าไผ่สิงห์หิน (2026-11-04)
ENTRY_ALIAS = {("lotus-landing", "east"): "nanthawan"}   # จุดเข้าลานบัวทิพย์ฝั่งทางไปสวน (ประตูเหนือ)
# ชื่อมอนในผัง (zones) → ชื่อใน layout (MOB_ID) · 3 ตัวท้ายผังเดิมชื่ออื่น ผู้ใช้ส่งรายชื่อจริงทีหลัง (2026-10-30) แทนตามลำดับเลเวล
MON_ALIAS = {"ผีเสื้อกลีบทิพย์": "heavenly-butterfly", "เต่าศิลาลอย": "floating-stone-turtle", "นกกระสาแก้ว": "crystal-crane",
             "หงส์ทองไฟ": "jade-rabbit", "สิงห์โตหินเทวา": "sakura-deer", "ครุฑจอมเพลิง (บอส)": "sakura-golem"}


def read_builder(path):
    html = Path(path).read_text(encoding="utf-8")
    data, _ = json.JSONDecoder().raw_decode(html[html.index("const DATA = ") + len("const DATA = "):])
    return data


def import_sources(a):
    SRC.mkdir(parents=True, exist_ok=True)
    layout = json.loads(Path(a.layout).read_text(encoding="utf-8"))
    assert layout["map"] == "heaven-2" and layout["size"] == list(SIZE) and layout["cell"] == T, "ไฟล์ผังไม่ตรงแมพ/ขนาด"
    shutil.copyfile(a.layout, SRC / "layout96x64.json")
    g = Image.open(a.ground).convert("RGB")   # พื้นต้นฉบับ 1536×1024 → ขยาย 2 เท่าเต็มแมพ (ภาพวาด ไม่ใช่ pixel art)
    assert g.size == (SIZE[0] // 2, SIZE[1] // 2), "ภาพพื้นไม่ใช่ 1536×1024"
    g.save(SRC / "ground_1536x1024.png")
    data = read_builder(a.builder)
    (SRC / "builder").mkdir(exist_ok=True)
    out = []
    for p in data["props"]:
        if p.get("set") not in ("hv-main", "hv-small"): continue
        png = base64.b64decode(p["img"].split(",", 1)[1])
        assert Image.open(io.BytesIO(png)).size == (p["w"], p["h"]), p["name"]
        (SRC / "builder" / f"{p['name']}.png").write_bytes(png)
        out.append({k: p[k] for k in ("name", "set", "w", "h", "ax", "ay", "sh")})
    (SRC / "builder_props.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"นำเข้าแล้ว: ของตั้ง {len(out)} ชนิด")


def loading_screen(src: Image.Image):
    d = ROOT / "client/public/loading" / MAP_ID
    d.mkdir(parents=True, exist_ok=True)
    def crop(img, w, h):   # ตัดกลางให้ได้สัดส่วน w:h แล้วย่อ
        r = w / h
        iw, ih = img.size
        if iw / ih > r: cw, ch = int(ih * r), ih
        else: cw, ch = iw, int(iw / r)
        x0, y0 = (iw - cw) // 2, (ih - ch) // 2
        return img.crop((x0, y0, x0 + cw, y0 + ch)).resize((w, h), Image.LANCZOS)
    crop(src, 1600, 900).save(d / "wide.webp", "WEBP", quality=82, method=6)
    crop(src, 720, 1280).save(d / "tall.webp", "WEBP", quality=82, method=6)
    info = {"id": MAP_ID, "name": MAP_NAME, "subtitle": "เกาะซากุระเหนือเมฆ", "levelMin": 230, "levelMax": 245,
            "image": "wide.webp", "imagePortrait": "tall.webp",
            "layout": {"wide": {"align": "left", "x": 0.06, "y": 0.62}, "portrait": {"align": "center", "x": 0.5, "y": 0.72}},
            "tips": ["เกาะซากุระลอยฟ้า ต่อจากลานบัวทิพย์ · มอน Lv.230–245", "ประตูมิติฝั่งซ้ายพากลับลานบัวทิพย์"],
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
    src = Image.open(SRC / "ground_1536x1024.png").convert("RGB")
    src.resize(SIZE, Image.LANCZOS).save(out_dir / "ground.webp", "WEBP", quality=86, method=6)
    loading_screen(src)

    used = {p["name"] for p in L["props"]}
    pdir = ROOT / "client/public/sprites/props" / SET_ID
    pdir.mkdir(parents=True, exist_ok=True)
    hdir = ROOT / "client/public/sprites/props/hires"
    meta = {}
    for p in json.loads((SRC / "builder_props.json").read_text(encoding="utf-8")):
        n = p["name"]
        if n not in used: continue   # ส่งเฉพาะชนิดที่ผังใช้
        (pdir / f"{n}.png").write_bytes((SRC / "builder" / f"{n}.png").read_bytes())
        (hdir / f"{n}.png").write_bytes((SRC / "builder" / f"{n}.png").read_bytes())   # scale ≠ 1: เกมย่อ/ขยายจากต้นฉบับนี้
        meta[n] = {"file": f"{n}.png", "width": p["w"], "height": p["h"], "anchor": {"x": p["ax"], "y": p["ay"]}, "shadowWidth": p["sh"]}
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
    spawns = []
    for z in L.get("zones", []):   # กรอบเป็นช่อง (x1/y1 รวมขอบ) → พิกเซล
        sp = {"monster": MON_ALIAS[z["monster"]], "count": z["count"], "x": z["x0"] * T, "y": z["y0"] * T, "w": (z["x1"] - z["x0"] + 1) * T, "h": (z["y1"] - z["y0"] + 1) * T}
        n_ok = sum((x, y) in seen for y in range(z["y0"], z["y1"] + 1) for x in range(z["x0"], z["x1"] + 1))
        assert n_ok > 0, f"โซนมอน {z['monster']} ไม่มีช่องที่เดินถึง"
        spawns.append(sp)
    ban = json.loads((ROOT / "shared/data/maps/ban-pak-ao.json").read_text(encoding="utf-8"))
    layout = {"id": MAP_ID, "name": MAP_NAME, "width": W, "height": H, "tile": T, "legend": ban["legend"],
              "terrain": ["".join("G" if ch == "1" else "W" for ch in r) for r in walk],
              "props": props_out, "blocked": [], "bridge": [], "start": cc(START),
              "entries": entries, "exits": exits, "dummies": [], "npcs": [], "spawns": spawns}
    (ROOT / f"shared/data/maps/{MAP_ID}.json").write_text(json.dumps(layout, ensure_ascii=False, indent=1), encoding="utf-8")
    import subprocess, sys as _sys; subprocess.run([_sys.executable, str(ROOT / "tools/fix_heaven_gates.py"), MAP_ID], check=True)   # วงวาปตรงประตูในภาพ + เดินเข้าได้ (ผู้ใช้สั่ง 2026-11-26)
    print(f"เขียน shared/data/maps/{MAP_ID}.json {W}x{H} · props {len(props_out)} · ทางออก {[(e['to'], e['entry']) for e in exits]} · จุดเข้า {[e['name'] for e in entries]}")
    print(f"มอน: {[(z['monster'], z['count']) for z in spawns]} รวม {sum(z['count'] for z in spawns)} ตัว (ในเกมตามนี้ ไม่คูณ · MOB_COUNT_MUL_MAP)")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--import-sources", action="store_true")
    ap.add_argument("--layout"); ap.add_argument("--builder"); ap.add_argument("--ground")
    a, _ = ap.parse_known_args()
    if a.import_sources:
        if not (a.layout and a.builder and a.ground): raise SystemExit("--import-sources ต้องมี --layout --builder --ground")
        import_sources(a)
    else:
        build()
