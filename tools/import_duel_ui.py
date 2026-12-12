"""ภาพ UI ระบบดวล 1v1 (duel_1v1_pack · ผู้ใช้ส่ง 2026-12-03) art/duel_1v1/{ui,bg}/*.png → client/public/ui/duel/*.webp
ย่อให้ด้านยาวไม่เกินขนาดที่ใช้จริงบนจอ (ภาพวาด ไม่ใช่ pixel art จึงย่อแบบนุ่มได้) · ปุ่ม 9-slice ไม่ย่อ (ขอบ 9-slice อิงพิกเซลต้นฉบับ)"""
from pathlib import Path
from PIL import Image
ROOT = Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / "art/duel_1v1", ROOT / "client/public/ui/duel"
OUT.mkdir(parents=True, exist_ok=True)
KEEP = {"btn_gold_bar", "btn_gold_down_bar", "btn_red", "btn_red_down", "btn_off", "btn_spire", "btn_lotus"}   # 9-slice / ชิ้นประกอบปุ่ม
MAXS = {"bg": 1672, "board": 900, "plate": 900, "hp": 700, "ribbon": 760, "fx": 560, "result": 560, "icon_duel": 560, "spin": 420}
for f in sorted((SRC / "ui").glob("*.png")) + sorted((SRC / "bg").glob("*.png")):
    im = Image.open(f).convert("RGBA" if f.parent.name == "ui" else "RGB")
    n = f.stem
    if n not in KEEP:
        m = next((v for k, v in MAXS.items() if n.startswith(k)), 300)
        if max(im.size) > m: im.thumbnail((m, m), Image.LANCZOS)
    im.save(OUT / f"{n}.webp", "WEBP", quality=86, method=6)
print(len(list(OUT.glob("*.webp"))), "ไฟล์", sum(p.stat().st_size for p in OUT.glob("*.webp")) // 1024, "KB")
