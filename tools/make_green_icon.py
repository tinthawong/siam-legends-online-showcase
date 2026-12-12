"""ไอคอนไอเท็มจากภาพพื้นเขียว (chroma key): ลบพื้นเขียว → ตัดชิดขอบ → ย่อพอดี 60px ในกรอบ 64 → 64/32/16
รัน: python tools/make_green_icon.py   (ทำทุกชิ้นในตาราง ICONS · ต้นฉบับ art/items/<ชื่อ>-source.png → client/public/sprites/items/<ชื่อ>-{64,32,16}.png)"""
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ICONS = ["gender-card", "rename-card", "exp-x2-card", "drop-x2-card", "reroll-scroll"]


def make(name: str) -> None:
    im = Image.open(ROOT / f"art/items/{name}-source.png").convert("RGBA")
    a = np.array(im).astype(int)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    green = (g > 150) & (g > r + 60) & (g > b + 60)
    a[green, 3] = 0
    edge = (~green) & (g > r + 25) & (g > b + 25) & (g > 120)   # ขอบกลืนสีเขียว → ลดเขียวส่วนเกิน
    a[edge, 1] = np.minimum(a[edge, 1], np.maximum(a[edge, 0], a[edge, 2]))
    out = Image.fromarray(a.astype("uint8"), "RGBA")
    out = out.crop(out.getbbox())
    s = 60 / max(out.size)
    out = out.resize((max(1, round(out.width * s)), max(1, round(out.height * s))), Image.LANCZOS)
    canvas = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
    canvas.alpha_composite(out, ((64 - out.width) // 2, (64 - out.height) // 2))
    dst = ROOT / "client/public/sprites/items"
    canvas.save(dst / f"{name}-64.png")
    canvas.resize((32, 32), Image.NEAREST if name != "reroll-scroll" else Image.LANCZOS).save(dst / f"{name}-32.png")
    canvas.resize((16, 16), Image.NEAREST if name != "reroll-scroll" else Image.LANCZOS).save(dst / f"{name}-16.png")
    print(name, out.size)


if __name__ == "__main__":
    for n in ICONS:
        make(n)
