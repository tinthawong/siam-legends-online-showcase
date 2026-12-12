# ไอคอนปุ่มเมนูเหรียญ (coin-menu/<ชื่อ>_{512,256,128}.png) จากภาพผู้ใช้พื้นสีสด (เขียว หรือ ชมพู · ดูจากมุมภาพ)
#   python tools/make_menu_icon.py art/ui/menu/element-source.png element   (ปุ่มธาตุ · ผู้ใช้ส่ง 2026-10-23)
#   python tools/make_menu_icon.py art/ui/menu/event-source.png event       (ปุ่มกิจกรรม · ผู้ใช้ส่ง 2026-10-24)
#   python tools/make_menu_icon.py art/ui/menu/wiki-source.png wiki         (ปุ่มวิกิ · ผู้ใช้ส่ง 2026-10-25)
# ลบเฉพาะพื้นที่ต่อกับขอบภาพ (สีเดียวกันข้างในภาพไม่โดน เช่นลูกแก้วเขียว) · ขอบไล่โปร่ง + ลดสีพื้นที่ติดขอบ · ตัดขอบ · จัตุรัส
import sys
import numpy as np
from PIL import Image
from scipy import ndimage

src, name = sys.argv[1], sys.argv[2]
OUT = "client/public/ui/hud/coin-menu/" + name + "_{}.png"

a = np.asarray(Image.open(src).convert("RGB")).astype(np.float32)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
cr, cg, cb = a[2, 2]
if cg > max(cr, cb):          # พื้นเขียว
    excess = g - np.maximum(r, b)
    def despill(m): return r, np.where(m, np.maximum(r, b) + excess * 0.15, g), b
else:                         # พื้นชมพู/ม่วงสด
    excess = np.minimum(r, b) - g
    def despill(m):
        lim = g + excess * 0.15
        return np.where(m, np.minimum(r, lim), r), g, np.where(m, np.minimum(b, lim), b)
lab, _ = ndimage.label(excess > 60)
edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
bg = np.isin(lab, list(edge))
band = ndimage.binary_dilation(bg, iterations=3) & ~bg
alpha = np.where(bg, 0.0, np.where(band, np.clip(1 - (excess - 20) / 80, 0, 1), 1.0))
r2, g2, b2 = despill(band & (excess > 0))
im = Image.fromarray(np.dstack([r2, g2, b2, alpha * 255]).clip(0, 255).astype(np.uint8), "RGBA")
im = im.crop(im.getbbox())
s = max(im.size)
sq = Image.new("RGBA", (s, s), (0, 0, 0, 0))
sq.alpha_composite(im, ((s - im.size[0]) // 2, (s - im.size[1]) // 2))
for n in (512, 256, 128):
    sq.resize((n, n), Image.LANCZOS).save(OUT.format(n))
print("ok", name, im.size)
