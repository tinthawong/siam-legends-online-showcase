"""นำเข้าแพ็กกาชาปีก v2 (wing_ui13 · ผู้ใช้สั่ง 2026-11-01 "เอามาแทนอันเก่า อันเก่าเป็นของลิมิเต็ดไป") เข้าเกม
    python tools/import_wing_gacha_v2.py <โฟลเดอร์แพ็ก>      (มี assets/ และ source/wing_gacha_prototype.html)
ทำ:
  1. ปีกใหม่ 8 แบบ (wing2-<id>) → kind ในเกม v2_<id> (ไม่ชนปีกร้านทอง phoenix/crystal เดิม)
     - client/public/ui/gacha/wing/wing-<kind>.webp      ภาพเต็มใบ (หน้ากาชา/คัทซีน/ลองใส่)
     - client/public/sprites/wings/v2/<kind>.png         ภาพปีกนิ่งบนตัวละครในเกม ขนาด 2 เท่า (สูง 154 px · แสดงครึ่งหนึ่ง กรองเรียบ · client/src/v2Wings.ts)
     - client/public/sprites/wings/gacha/<kind>.png      ภาพปีกนิ่ง 1 เท่า (สูง 77 px) สำหรับหน้าโปรไฟล์ (gachaWings.ts gachaWingSheet)
     - client/public/sprites/items/wing-<kind>-{16,32,64}.png   ไอคอนกระเป๋า (ย่อแบบเรียบ ภาพวาด ไม่ใช่พิกเซลอาร์ต)
     - client/public/ui/book/wings/wing-<kind>.png      ภาพในสมุดปีก
  2. CSS + โครง HTML ของต้นแบบ v2 (ครอบ #wgx) → client/src/ui/wingGachaMarkup.ts (ไฟล์สร้างอัตโนมัติ ห้ามแก้มือ · ส่วนที่เคยเพิ่มเอง = EXTRA_CSS ด้านล่าง)
ภาพลูกแก้ว/วงเวท/แสงระเบิด/ตัวละครลองใส่ ใช้ชุดเดิมใน client/public/ui/gacha/wing/ (ต้นแบบ v2 ใช้ภาพชุดเดียวกัน)
ปีกชุดแรก 8 แบบ (garuda ... night) ไม่แตะ = ปีกลิมิเต็ด (shared/data/wingGacha.json limited: true)
"""
import json, re, shutil, sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PACK = Path(sys.argv[1])
UI = ROOT / "client/public/ui/gacha/wing"
WV2 = ROOT / "client/public/sprites/wings/v2"
WG = ROOT / "client/public/sprites/wings/gacha"
ITEMS = ROOT / "client/public/sprites/items"
BOOK = ROOT / "client/public/ui/book/wings"
IDS = ["thunder", "golden", "phoenix", "crystal", "peacock", "wave", "jade", "leaf"]
P = "/ui/gacha/wing/"
for d in (UI, WV2, WG, ITEMS, BOOK): d.mkdir(parents=True, exist_ok=True)

def fit_h(im: Image.Image, h: int) -> Image.Image:
    return im.resize((max(1, round(im.width * h / im.height)), h), Image.LANCZOS)

# 1) ภาพปีก
for i in IDS:
    kind = f"v2_{i}"
    full = Image.open(PACK / "assets" / f"wing2-{i}_full.png").convert("RGBA")
    full = full.crop(full.getbbox())
    full.save(UI / f"wing-{kind}.webp", quality=90, method=6)
    fit_h(full, 154).save(WV2 / f"{kind}.png", optimize=True)
    fit_h(full, 77).save(WG / f"{kind}.png", optimize=True)
    b = full.copy(); b.thumbnail((366, 351), Image.LANCZOS); b.save(BOOK / f"wing-{kind}.png", optimize=True)
    s = 60 / max(full.size); ic = full.resize((max(1, round(full.width * s)), max(1, round(full.height * s))), Image.LANCZOS)
    c = Image.new("RGBA", (64, 64)); c.alpha_composite(ic, ((64 - ic.width) // 2, (64 - ic.height) // 2))
    c.save(ITEMS / f"wing-{kind}-64.png", optimize=True)
    c.resize((32, 32), Image.LANCZOS).save(ITEMS / f"wing-{kind}-32.png", optimize=True)
    c.resize((16, 16), Image.LANCZOS).save(ITEMS / f"wing-{kind}-16.png", optimize=True)

# 2) CSS + HTML (วิธีเดียวกับ tools/import_wing_gacha.py)
proto = (PACK / "source/wing_gacha_prototype.html").read_text(encoding="utf-8")
nob = re.sub(r"data:[a-z/+]+;base64,[A-Za-z0-9+/=]+", "DATA", proto)
css = "\n".join(re.findall(r"<style>(.*?)</style>", nob, re.S))
css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
css = css.replace("border-image:url(DATA)", f"border-image:url({P}frame_window.png)")
css = css.replace("background:url(DATA) center/contain no-repeat;cursor:pointer", f"background:url({P}btn_close_round.png) center/contain no-repeat;cursor:pointer")
css = css.replace("#f9eed1 url(DATA) 0 0/360px 360px", f"#f9eed1 url({P}bg_kranok_cream.webp) 0 0/360px 360px")
css = css.replace('background:url("DATA") center/contain', f'background:url("{P}icon_gold_bar.png") center/contain')
assert "DATA" not in css, "ยังมีรูปฝังใน CSS ที่ไม่ได้แทน"

def scope(css: str) -> str:
    names = set(re.findall(r"@keyframes\s+([\w-]+)", css))
    for n in names: css = re.sub(rf"(?<![\w-]){n}(?![\w-])", f"wgx-{n}", css)
    def block(s: str) -> str:
        res, j = [], 0
        while j < len(s):
            k = s.find("{", j)
            if k < 0: res.append(s[j:]); break
            sel = s[j:k].strip()
            depth, e = 1, k + 1
            while depth and e < len(s):
                depth += {"{": 1, "}": -1}.get(s[e], 0); e += 1
            body = s[k + 1:e - 1]
            if sel.startswith("@media") or sel.startswith("@supports"):
                res.append(f"{sel}{{{block(body)}}}")
            elif sel.startswith("@keyframes") or sel.startswith("@font-face"):
                res.append(f"{sel}{{{body}}}")
            else:
                parts = []
                for p in sel.split(","):
                    p = p.strip()
                    if not p: continue
                    p = re.sub(r"^(:root|html|body)(?![\w-])", "#wgx", p)
                    p = re.sub(r"^#wgx,?\s*", "#wgx", p) if p.startswith("#wgx") else f"#wgx {p}"
                    parts.append(p)
                res.append(f"{','.join(parts)}{{{body}}}")
            j = e
        return "".join(res)
    return block(css)

css = scope(css)
# ส่วนที่เพิ่มเองหลังสร้างจากต้นแบบชุดแรก (commit 4be0ca37): โบนัสตัดบรรทัด · กรอบการ์ดตามระดับ (ตำนานทองวิบวับ)
css = css.replace("#wgx .sb{display:inline-flex;align-items:center;gap:3px;font:700 11.5px var(--ui);color:#ffe9a8;background:#00000055;border:1px solid #e0b05088;border-radius:99px;padding:1px 9px 1px 7px;margin-top:2px;white-space:nowrap}",
                  "#wgx .sb{display:inline-flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:3px;font:700 11.5px var(--ui);line-height:1.35;color:#ffe9a8;background:#00000055;border:1px solid #e0b05088;border-radius:10px;padding:2px 8px;margin-top:2px;white-space:normal;max-width:100%;text-align:center}")
EXTRA_CSS = """
#wgx .cc.t3{background:linear-gradient(160deg,#9fd3ff,var(--t3) 45%,#1f3f66)}#wgx .cc.t4{background:linear-gradient(160deg,#e3b8ff,var(--t4) 45%,#3d1866)}#wgx .cc.t5{background:linear-gradient(115deg,#7a4a10 0%,#ffcf3a 30%,#fff6c8 50%,#ffcf3a 70%,#7a4a10 100%);background-size:250% 100%;animation:wgxLegFrame 2.4s linear infinite,wgxLegGlow 1.6s ease-in-out infinite}#wgx .cc.t5 .ci{position:relative;overflow:hidden}#wgx .cc.t5 .ci::after{content:"";position:absolute;inset:-30%;background:linear-gradient(115deg,transparent 42%,#fff6c855 50%,transparent 58%);transform:translateX(-70%);animation:wgxLegShine 3s linear infinite;pointer-events:none}@keyframes wgxLegFrame{0%{background-position:0% 0}100%{background-position:250% 0}}
@keyframes wgxLegGlow{0%,100%{box-shadow:0 0 6px #ffcf3a88}50%{box-shadow:0 0 22px #ffdf6acc}}
@keyframes wgxLegShine{0%{transform:translateX(-70%)}55%,100%{transform:translateX(70%)}}
@media (prefers-reduced-motion:reduce){#wgx .cc.t5,#wgx .cc.t5 .ci::after{animation:none}}
#wgx .lim{grid-column:1/-1;margin:14px 0 2px;padding-top:10px;border-top:1.5px dashed #b5832a88}#wgx .lim h4{margin:0;font:700 15px var(--ser);color:#7a1420}#wgx .lim p{margin:2px 0 0;font-size:12.5px;color:#6b4a2a}
#wgx .rv:has(.pvn) .wimg{max-height:30vh}#wgx .rv canvas.pvn{width:min(200px,22vh);height:min(200px,22vh)}
#wgx .rv{padding-bottom:calc(76px + env(safe-area-inset-bottom,0px))}@media(max-height:480px){#wgx .rv{gap:3px;padding-top:6px;padding-bottom:58px}#wgx .rv .wimg,#wgx .rv:has(.pvn) .wimg{max-height:24vh}#wgx .rv canvas.pvc,#wgx .rv canvas.pvn{width:76px;height:76px}#wgx .rv .rn{font-size:20px}#wgx .ovb{bottom:8px}}
#wgx .cc .ltag{display:inline-block;font:700 11px var(--ui);color:#2a0508;background:linear-gradient(#fff0b8,#f2c14e);border-radius:99px;padding:0 8px;margin-top:2px}
"""
css += EXTRA_CSS
body = re.search(r"<body>(.*?)<script>", nob, re.S).group(1)
body = re.sub(r'<button class="pull launch" id="launch">.*?</button>', "", body)
body = re.sub(r'<button class="mini" id="topup"[^>]*>.*?</button>', '<button class="mini" id="topup" style="margin:0">+ เติมทอง</button>', body)
body = re.sub(r'<p style="margin:10px 0 0"><button class="mini" id="fakeann".*?</p>', "", body, flags=re.S)
body = re.sub(r'<p class="hint" style="margin-top:8px">ตัวเลขอัตราสุ่ม.*?</p>', "", body, flags=re.S)
body = re.sub(r"<style>.*?</style>", "", body, flags=re.S)
body = body.replace('<img class="pic" src="DATA"', f'<img class="pic" src="{P}icon_wing_shard.png"')
assert "DATA" not in body, "ยังมีรูปฝังใน HTML ที่ไม่ได้แทน"
body = re.sub(r"\n\s*\n", "\n", body).strip()
NL = chr(10)
ts = ("// สร้างอัตโนมัติโดย tools/import_wing_gacha_v2.py จากต้นแบบกาชาปีก v2 (art/gacha/wing_v2) — ห้ามแก้มือ (CSS ครอบด้วย #wgx)" + NL
      + f"export const WG_CSS = {json.dumps(css, ensure_ascii=False)};" + NL
      + f"export const WG_HTML = {json.dumps(body, ensure_ascii=False)};" + NL)
(ROOT / "client/src/ui/wingGachaMarkup.ts").write_text(ts, encoding="utf-8", newline=chr(10))
print("CSS", len(css), "HTML", len(body))
