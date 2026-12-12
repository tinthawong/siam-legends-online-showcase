"""ขยายภาพพื้นแมพ 2 เท่าด้วย EDSR (super-resolution) แบบแบ่งเป็นช่องซ้อนกัน — คมกว่า Lanczos มาก (ขอบใบไม้/หินไม่เบลอ)
    python tools/sr_upscale.py <ภาพเข้า.png> <ภาพออก.png> --model <EDSR_x2.pb>
ต้องมี: pip install opencv-contrib-python-headless numpy pillow · ไฟล์โมเดล EDSR_x2.pb (38 MB) โหลดจาก
  https://raw.githubusercontent.com/Saafke/EDSR_Tensorflow/master/models/EDSR_x2.pb (ไม่เก็บใน git) · ใช้เวลานาน (CPU ~10 นาทีต่อภาพ 1500×1050)
ช่อง 192 px ซ้อน 16 px: ผสมขอบด้วยน้ำหนักเส้นตรง กันรอยต่อ
"""
import sys, time
import cv2
import numpy as np

src, dst = sys.argv[1], sys.argv[2]
model = sys.argv[sys.argv.index("--model") + 1]
img = cv2.imread(src)
H, W = img.shape[:2]
sr = cv2.dnn_superres.DnnSuperResImpl_create(); sr.readModel(model); sr.setModel("edsr", 2)
TILE, OV = 192, 16
out = np.zeros((H * 2, W * 2, 3), np.float32); wsum = np.zeros((H * 2, W * 2, 1), np.float32)
pad = cv2.copyMakeBorder(img, OV, OV, OV, OV, cv2.BORDER_REFLECT)
ys = list(range(0, H, TILE)); xs = list(range(0, W, TILE)); n = len(ys) * len(xs); k = 0; t0 = time.time()
for y in ys:
    for x in xs:
        y1, x1 = min(y + TILE, H), min(x + TILE, W)
        tile = pad[y:y1 + 2 * OV, x:x1 + 2 * OV]
        up = sr.upsample(tile).astype(np.float32)
        h, w = (y1 - y) * 2, (x1 - x) * 2
        core = up[OV * 2:OV * 2 + h, OV * 2:OV * 2 + w]
        # น้ำหนักลดลงที่ขอบช่อง (ผสมกับช่องข้าง ๆ เฉพาะแถบซ้อน)
        wy = np.ones(h, np.float32); wx = np.ones(w, np.float32)
        r = OV * 2
        if y > 0: wy[:r] = np.linspace(0.05, 1, r)
        if x > 0: wx[:r] = np.linspace(0.05, 1, r)
        wgt = (wy[:, None] * wx[None, :])[..., None]
        out[y * 2:y * 2 + h, x * 2:x * 2 + w] += core * wgt; wsum[y * 2:y * 2 + h, x * 2:x * 2 + w] += wgt
        k += 1
        if k % 10 == 0: print(f"{k}/{n} ช่อง · {time.time() - t0:.0f}s", flush=True)
res = np.clip(out / np.maximum(wsum, 1e-6), 0, 255).astype(np.uint8)
cv2.imwrite(dst, res)
print("เสร็จ", res.shape, f"{time.time() - t0:.0f}s")
