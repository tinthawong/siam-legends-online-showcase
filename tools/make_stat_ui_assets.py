# ตัดพื้นเขียว/ชมพู (chroma key) ของภาพชุดหน้าสเตตัสใหม่ → client/public/ui/stats2/<ชื่อ>.png (+ย่อไอคอน)
# ต้นฉบับ art/_incoming/stat-ui/NN.png · ใช้: python tools/make_stat_ui_assets.py
import os, numpy as np
from PIL import Image
SRC = "art/_incoming/stat-ui"; DST = "client/public/ui/stats2"
NAMES = {94: "g-magic", 95: "g-attack", 96: "i-mdef", 97: "i-def", 98: "i-hp", 99: "i-flee", 100: "i-hit", 101: "i-sp", 102: "i-aspd",
         103: "i-cri", 105: "frame-tall", 106: "close", 107: "bar-gold", 108: "btn-gold", 109: "btn-bronze", 110: "crown", 111: "gem-pt",
         112: "frame", 113: "i-matk", 114: "g-defense", 115: "i-atk", 116: "portrait", 117: "plaque",
         118: "luk", 119: "dex", 120: "int", 121: "vit", 122: "agi", 123: "str"}
os.makedirs(DST, exist_ok=True)
def key(im):
    from scipy import ndimage as ndi
    a = np.array(im.convert("RGBA")).astype(int); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    # สีพื้นเกือบเป๊ะ (เขียว 0,255,0 / ชมพู 255,0,255) ลบทั้งภาพ (รวมช่องในกรอบ) · สีใกล้เคียงลบเฉพาะที่ต่อกับขอบภาพ (ไม่แตะสีเขียวในลวดลาย)
    strict = ((g > 235) & (r < 40) & (b < 40)) | ((r > 235) & (b > 235) & (g < 40))
    loose = ((g > 170) & (r < 110) & (b < 110)) | ((r > 170) & (b > 170) & (g < 110))
    lab, n = ndi.label(loose)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = strict | np.isin(lab, list(border))
    ring = ndi.binary_dilation(bg, iterations=2) & ~bg   # พิกเซลขอบที่ติดสีพื้นหลัง: ดึงสีเขียว/ชมพูออก
    gg = ring & (g - np.maximum(r, b) > 25); mm = ring & (np.minimum(r, b) - g > 25)
    a[..., 1] = np.where(gg, np.maximum(r, b), a[..., 1])
    a[..., 0] = np.where(mm, g, a[..., 0]); a[..., 2] = np.where(mm, g, a[..., 2])
    a[..., 3] = np.where(bg, 0, 255)
    im = Image.fromarray(a.astype("uint8"), "RGBA"); return im.crop(im.getbbox()) if im.getbbox() else im
for n, name in NAMES.items():
    im = key(Image.open(f"{SRC}/{n}.png"))
    cap = 256 if name.startswith(("i-", "g-", "str", "agi", "vit", "int", "dex", "luk", "close", "gem")) else 1024
    if max(im.size) > cap: im.thumbnail((cap, cap), Image.LANCZOS)
    im.save(f"{DST}/{name}.png", optimize=True); print(name, im.size)
