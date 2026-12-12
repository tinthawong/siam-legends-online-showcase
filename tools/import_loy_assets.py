# กิจกรรมลอยกระทง: แปลงภาพแพ็ก 05_loy_krathong_event เป็นภาพขนาดใช้งานในเกม (การ์ดอยู่ที่ tools/import_loy_cards.py)
# ใช้: python tools/import_loy_assets.py <pack>/05_loy_krathong_event
import sys, os
from PIL import Image

PACK = sys.argv[1]
A = os.path.join(PACK, "assets")
PUB = "client/public"
UI = f"{PUB}/ui/loy"
ITEMS = f"{PUB}/sprites/items"
os.makedirs(UI, exist_ok=True)


def load(*p):
    return Image.open(os.path.join(A, *p)).convert("RGBA")


def fit(im, w=None, h=None):
    if w and not h:
        h = round(im.height * w / im.width)
    if h and not w:
        w = round(im.width * h / im.height)
    return im.resize((w, h), Image.LANCZOS)


def square(im, s):
    """ย่อให้พอดีช่องสี่เหลี่ยม s×s (คงสัดส่วน กลางช่อง)"""
    bb = im.getbbox() or (0, 0, im.width, im.height)
    im = im.crop(bb)
    k = s / max(im.width, im.height)
    t = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
    out = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    out.paste(t, ((s - t.width) // 2, (s - t.height) // 2), t)
    return out


def icons(im, name):
    for s in (16, 32, 64):
        square(im, s).save(f"{ITEMS}/{name}-{s}.png", optimize=True)


def webp(im, path, q=86):
    im.save(path, "WEBP", quality=q, method=6)


# พื้นหลัง/หัวหน้าต่าง
webp(fit(load("bg", "event_bg.png").convert("RGB"), 1100), f"{UI}/event_bg.webp", 80)
webp(fit(load("bg", "event_header.png").convert("RGB"), 1100), f"{UI}/event_header.webp", 80)
# เหรียญ/แต้ม/ตั๋ว · วัตถุดิบ · ภารกิจ · NPC
for n in ("tok_coin", "tok_merit", "tok_ticket"):
    square(load("tokens", n + ".png"), 96).save(f"{UI}/{n}.png", optimize=True)
icons(load("tokens", "tok_ticket.png"), "loy-ticket")
MATS = ["mat_leaf", "mat_marigold", "mat_candle", "mat_krathong", "mat_goldkt"]
for i, n in enumerate(MATS):
    im = load("materials", n + ".png")
    square(im, 96).save(f"{UI}/{n}.png", optimize=True)
    icons(im, f"loy-m{i + 1}")
for f in os.listdir(os.path.join(A, "missions")):
    square(load("missions", f), 96).save(f"{UI}/{f}", optimize=True)
square(load("npc", "noppamas_avatar.png"), 128).save(f"{UI}/noppamas_avatar.png", optimize=True)
pot = load("items", "potion_loy.png")
square(pot, 96).save(f"{UI}/potion_loy.png", optimize=True)
icons(pot, "loy-potion")
Image.open(os.path.join(A, "items", "monkey_mount_icon.png")).convert("RGBA").save(f"{UI}/monkey_icon.png", optimize=True)

# ฉายา 3 ระดับ → ป้ายฉายาแบบภาพ /ui/titles/loy_<n>-s|l.webp
for n in (1, 2, 3):
    im = load("titles", f"tt_t{n}.png")
    webp(fit(im, 300), f"{PUB}/ui/titles/loy_{n}-s.webp")
    webp(fit(im, 720), f"{PUB}/ui/titles/loy_{n}-l.webp")

# ปีก 4 แบบ: ไอคอน + ภาพปีกนิ่งสำหรับ V2Wings (2 เท่า สูง 154 · 1 เท่า สูง 77) ประกอบจากซ้าย/ขวาของแพ็ก
#   ต้นแบบลองใส่: ปีกสูง 52 หน่วย (ตัวละคร 68) เว้นกลาง 3 หน่วยต่อข้าง → ในภาพ 77 ปีกสูง 58 (75%)
W1 = {}
for k in ("leaf", "lantern", "river", "moon"):
    ic = load("wings", f"wing_{k}.png")
    webp(fit(ic, 220), f"{UI}/wing_{k}.webp")
    icons(ic, f"wing-v2_loy{k}")
    L, Rr = load("wings", f"{k}_L.png"), load("wings", f"{k}_R.png")
    for scale, folder in ((2, "v2"), (1, "gacha")):
        H = 77 * scale
        wh = round(H * 0.75)
        gap = round(wh * 3 / 52)
        l, r = fit(L, h=wh), fit(Rr, h=wh)
        W = l.width + r.width + gap * 2
        cv = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        y = round((H - wh) * 0.42)
        cv.paste(l, (0, y), l)
        cv.paste(r, (l.width + gap * 2, y), r)
        cv.save(f"{PUB}/sprites/wings/{folder}/v2_loy{k}.png", optimize=True)
        if scale == 1:
            W1[k] = W
print("V2_WING_W1", W1)

# กรอบชื่อ 6 แบบ: _L/_M/_R สูง H (แบบยืด) + ภาพเต็ม icon 120 + ไอคอนกระเป๋า + ภาพหน้าร้าน
NP = {"np_leaf": "loy_leaf", "np_lantern": "loy_lantern", "np_moon": "loy_moon", "np_lotus": "loy_lotus", "np_goldkt": "loy_gold", "np_fullmoon": "loy_full"}
NPH = 34
for src, kind in NP.items():
    im = load("nameplates", src + ".png")
    webp(fit(im, 260), f"{UI}/{src}.webp")
    s = fit(im, h=NPH)
    cut = 0.32
    cl = round(s.width * cut)
    mx = round(s.width * (0.4 if src == "np_fullmoon" else 0.37))
    s.crop((0, 0, cl, NPH)).save(f"{PUB}/ui/nameplate/np-{kind}_L.png", optimize=True)
    s.crop((mx, 0, mx + 1, NPH)).save(f"{PUB}/ui/nameplate/np-{kind}_M.png", optimize=True)
    s.crop((s.width - cl, 0, s.width, NPH)).save(f"{PUB}/ui/nameplate/np-{kind}_R.png", optimize=True)
    fit(im, 120).save(f"{PUB}/ui/nameplate/np-{kind}-icon.png", optimize=True)
    icons(im, f"np-{kind}")
    print(kind, "h", NPH, "cl", cl, "w", s.width)
