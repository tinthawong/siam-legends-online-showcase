"""วาดพื้นแมพเป็นภาพเดียวจากลายพื้นชุด v2 ตามป้ายพื้นต่อช่อง 32 px (+ ทางไม้ตามเส้นจาก tools/ref_boardwalks.py)

    python tools/bake_ground_v2.py maps/ban-pak-ao.ground.json client/public/maps/ban-pak-ao/ground.webp

ไฟล์ป้ายพื้น: {"rows": ["...", ...], "boardwalks": [{"pts": [[col,row],...], "width": px}]}  1 ตัวอักษรต่อ 1 ช่อง
  .  หญ้า (lush a/b ผสม)     j  หญ้าป่า (jungle)      d  ถนนดิน       c  ลานหิน (cobble)
  b  ทรายหาด (a/b ผสม)       e  ทรายเปียก             m  โคลนชายเลน (ลาย mangrove-mud ตรง ๆ)   r/k  พื้นหิน (ลาย rock-ground ตรง ๆ)
  p  นาข้าว                  L  น้ำบัว                W  ทะเล/น้ำ        h  น้ำตื้นติดทราย (เดินลุยได้ วาดเป็นน้ำ)

ลายที่ใช้ (ปูขนาดจริง ไม่ย่อ/ขยาย):
  น้ำ 384×384  art/tiles_v2/bake_ready/water-shallow.png, water.png, water-deep.png  (ชุดเดียวกับ asset pack — art/tiles/ มีไฟล์ชื่อเดียวกันแต่เป็นของแมพเก่า ไม่เขียนทับ)
  ชายทะเลใหญ่ art/tiles_v2/bake_ready/shore-strip.png 1536×1024 (SHORE_ROW=161 วิธีเดียวกับ tools/bake_sea.py: แถว = SHORE_ROW + ระยะจากฝั่ง)
  พื้นบก 64×64 art/tiles_v2/*.png: grass-lush-a/b, grass-jungle, dirt-road, cobble-plaza, sand-beach-a/b, sand-wet, mangrove-mud, rock-ground, paddy, water-lotus
  ทางไม้ plank-deck 64×64 (หมุน 90° ตามทิศของช่วงเส้น) · ไม่มีปะการัง/หย่อมสีใต้น้ำ
ขอบระหว่างพื้นบกโค้งด้วย noise + ผสมนุ่มระหว่างลาย (สีของลายไม่ถูกปรับ) · ต้องมี Pillow, numpy, scipy
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage

sys.stdout.reconfigure(encoding="utf-8")
sys.path.insert(0, str(Path(__file__).resolve().parent))
import ref_boardwalks

lab_path, out_path = sys.argv[1], sys.argv[2]
tiles_dir = sys.argv[3] if len(sys.argv) > 3 else "art/tiles_v2"
data = json.load(open(lab_path, encoding="utf-8"))
rows = data["rows"]
T = 32
SHORE_ROW = 161
FACE_H = 64          # ความสูงผนังหน้าผา (px) ที่ขอบล่างของก้อนหินผา k — ความสูงหลอกแบบมุมมองเอียง
GH, GW = len(rows), len(rows[0])
H, W = GH * T, GW * T
rng = np.random.default_rng(7)


def noise(scale, amp):
    n = rng.random((H // scale + 3, W // scale + 3)).astype(np.float32)
    big = np.asarray(Image.fromarray((n * 255).astype(np.uint8)).resize((W + scale * 3, H + scale * 3), Image.BICUBIC)).astype(np.float32) / 255
    return big[:H, :W] * amp


def tex(name, folder=None):
    t = np.asarray(Image.open(f"{folder or tiles_dir}/{name}.png").convert("RGB")).astype(np.float32)
    return np.tile(t, (H // t.shape[0] + 1, W // t.shape[1] + 1, 1))[:H, :W]   # ปูซ้ำขนาดจริงตามพิกัดโลก


grid = np.array([[ord(c) for c in r] for r in rows], dtype=np.int32)
# ขยายป้ายเป็นพิกัดพิกเซล ดึงพิกัดให้เบี้ยวด้วย noise ขอบจึงโค้ง
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
wx = np.clip(xx + (noise(56, 34) - 17) + (noise(20, 12) - 6) + (noise(8, 5) - 2.5), 0, W - 1).astype(np.int32)
wy = np.clip(yy + (noise(56, 34) - 17) + (noise(20, 12) - 6) + (noise(8, 5) - 2.5), 0, H - 1).astype(np.int32)
lab = grid[wy // T, wx // T]
water = np.isin(lab, [ord("W"), ord("h")])
land_chars = [c for c in ".jdcbemrpLk" if (lab == ord(c)).any()]

# ---------------- พื้นบก (ใช้ลายตรง ๆ ไม่ปรับสี) ----------------
t = {k: tex(k) for k in ["grass-lush-a", "grass-lush-b", "grass-jungle", "dirt-road", "cobble-plaza", "sand-beach-a", "sand-beach-b",
                         "sand-wet", "mangrove-mud", "rock-ground", "paddy", "water-lotus"]}
mix = noise(90, 1.0)[..., None]
layer = {
    ".": t["grass-lush-a"] * (1 - mix) + t["grass-lush-b"] * mix,
    "j": t["grass-jungle"], "d": t["dirt-road"], "c": t["cobble-plaza"],
    "b": t["sand-beach-a"] * (1 - mix) + t["sand-beach-b"] * mix,
    "e": t["sand-wet"], "m": t["mangrove-mud"], "r": t["rock-ground"], "k": t["rock-ground"], "p": t["paddy"], "L": t["water-lotus"],
}
acc = np.zeros((H, W, 3), np.float32); wsum = np.zeros((H, W, 1), np.float32)
for c in land_chars:
    m = ndimage.gaussian_filter((lab == ord(c)).astype(np.float32), 7.0 if c in "be" else 3.0 if c in "cdm" else 2.2)[..., None] + 1e-4
    acc += layer[c] * m; wsum += m
ground = acc / wsum

# ---------------- ทะเล: วิธีเดียวกับ tools/bake_sea.py (ลายน้ำ 384 + แถบชายฝั่ง) ----------------
bake_ready = f"{tiles_dir}/bake_ready"
shallow, mid, deep = tex("water-shallow", bake_ready), tex("water", bake_ready), tex("water-deep", bake_ready)
d = ndimage.distance_transform_edt(water)               # ระยะจากฝั่ง (px) ในน้ำ
dl = ndimage.distance_transform_edt(~water)             # ระยะจากน้ำ ฝั่งบก
dd = d + noise(48, 60) - 30
w1 = np.clip(1 - (dd - 20) / 80, 0, 1)                  # ตื้น
w3 = np.clip((dd - 170) / 140, 0, 1)                    # ลึก
w2 = np.clip(1 - w1 - w3, 0, 1)
sea = shallow * w1[..., None] + mid * w2[..., None] + deep * w3[..., None]
use_strip = np.zeros((H, W), bool)
strip_path = Path(bake_ready) / "shore-strip.png"
if strip_path.exists():
    ST = np.asarray(Image.open(strip_path).convert("RGB")).astype(np.float32)
    SH, SW = ST.shape[:2]
    core = d > 150                                      # ทะเลใหญ่ = น้ำกว้าง (ลึกจากฝั่ง > 150 px) ลำคลอง/บ่อ/ลากูนแคบใช้ลายน้ำ 384 ตามระยะจากฝั่ง
    use_strip = water & (ndimage.distance_transform_edt(~core) < 110) if core.any() else use_strip
    ds = ndimage.gaussian_filter(d, 5)
    srow = np.clip((SHORE_ROW + ds).astype(int), 0, SH - 1)
    scol = np.broadcast_to(np.arange(W) % SW, (H, W))
    sample = ST[srow, scol]
    fade = np.clip((SHORE_ROW + ds - (SH - 60)) / 60, 0, 1)[..., None]
    sea = np.where(use_strip[..., None], sample * (1 - fade) + sea * fade, sea)
# ฟองคลื่นของน้ำแคบ (ทะเลใหญ่ใช้ฟองจากแถบชายฝั่ง)
foam = np.clip(1 - d / 13, 0, 1) * (0.55 + noise(5, 0.8)) + np.clip(1 - abs(d - 15) / 3, 0, 1) * (noise(7, 1) > 0.5) * 0.6
bands = np.zeros((H, W), np.float32)
for dist, wid, a in [(22, 4, 0.55), (46, 3, 0.35), (78, 3, 0.2)]:
    bands += np.exp(-((d - (dist + noise(40, 14) - 7)) / wid) ** 2) * a * (noise(10, 1.0) > 0.45)
white = np.clip(foam + bands, 0, 1) * water * (~use_strip)
sea = sea * (1 - white[..., None]) + 255 * white[..., None]
out = np.where(water[..., None], sea, ground)
# ทรายเปียกริมน้ำฝั่งหาด
wet = (~water) & (dl < 7) & np.isin(lab, [ord(c) for c in "b.ec"])
out[wet] = out[wet] * 0.85 + np.array([120, 95, 60], np.float32) * 0.15

# ---------------- หน้าผา (ความสูงหลอก) จากรูปทรงช่อง k — ไม่ใช้ภาพผาสำเร็จรูป ----------------
# ผนัง = ส่วนล่างสุดของก้อน k (นับต่อคอลัมน์จากขอบล่างของก้อน) สูงไม่เท่ากันเป็นช่วงยาว 2–6 ช่อง (สุ่ม seed คงที่) ยอดผา = ส่วนที่เหลือด้านบน
# แสงจากซ้ายบน (ปลายขวาของผนังเข้มกว่า) · ผนัง/เงาฐาน/กองหินวาดทับฟองคลื่นและน้ำ (วาดหลังขั้นน้ำทั้งหมด)
# ช่องบันได/ทางลาด (ground json "stairs" = สี่เหลี่ยมพิกเซล) ข้ามการวาดผนัง ใช้พื้นหินลานแทน
FACE_HEIGHTS = (40, 56, 72, 88)   # ความสูงผนังที่สุ่มต่อช่วง (px)
FACE_TINT = {                      # โทนผนังเทาน้ำตาลอมน้ำเงิน (วัดจากเนื้อหินของ cliff-wall.png/karst-spire.png: มืด ≈ (122,85,63) กลาง ≈ (170,136,100) สว่าง ≈ (217,195,140)
    "dark": (58, 52, 64),          #   แต่ปรับเย็นลงเป็นเทาอมน้ำเงินตามที่ผู้ใช้กำหนด) · ลายเนื้อหินใช้ความสว่างของ rock-ground เท่านั้น
    "mid": (128, 118, 122),
    "light": (176, 164, 158),
    "edge": (206, 170, 120),       # ไฮไลต์ขอบบนอุ่นเล็กน้อย
}
JAG = 12            # ขอบบนผนังหยักแหลมสูงสุด (px)
SEG_CELLS = (2, 6)  # ความยาวช่วงผนัง (ช่อง 32 px)
NOTCH_MAX = 8       # แนวผนังยาวเกินนี้ (ช่อง) ตัดด้วยรอยบากมืด 1 ช่อง (ไม่เปลี่ยนรูปทรงพื้น)
K = lab == ord("k")
stair_mask = np.zeros((H, W), bool)
for x0, y0, x1, y1 in data.get("stairs", []):
    stair_mask[max(0, y0):y1, max(0, x0):x1] = True
if (K & ~stair_mask).any():
    rs = np.random.default_rng(21)
    rock, jungle = tex("rock-ground"), tex("grass-jungle")
    Kc = K & ~stair_mask
    run = np.zeros((H + 1, W), np.int32)
    for y in range(H - 1, -1, -1):
        run[y] = np.where(Kc[y], run[y + 1] + 1, 0)
    run = run[:H]
    # ความสูงผนังต่อคอลัมน์: ช่วงยาว 2–6 ช่อง สุ่มจาก FACE_HEIGHTS · รอยต่อเป็นขั้นเฉียงสั้น ~8 px · ขอบบนหยักแหลม ≤ JAG
    hcol = np.zeros(W, np.float32)
    x = 0
    while x < W:
        seg = int(rs.integers(SEG_CELLS[0], SEG_CELLS[1] + 1)) * T
        hcol[x:x + seg] = rs.choice(FACE_HEIGHTS)
        x += seg
    hcol = ndimage.uniform_filter1d(hcol, 9, mode="nearest")        # ขั้นเฉียงสั้น
    jag = np.zeros(W, np.float32)
    v = 0.0
    for x in range(W):
        v = np.clip(v + rs.uniform(-4, 4), 0, JAG)
        jag[x] = v
    hcol = hcol + (jag - JAG / 2) * 0.9
    face = Kc & (run <= hcol[None, :])
    top = Kc & ~face
    # ยอดผา: หินผสมหญ้าป่า สีเข้มกว่าพื้นเล็กน้อย
    mixn = noise(30, 1.0)[..., None]
    topc = (rock * 0.80 * (1 - 0.45 * mixn) + jungle * 0.88 * (0.45 * mixn + 0.15)) * 0.97
    out[top] = topc[top]
    out[K & stair_mask] = rock[K & stair_mask]               # ใต้บันได = พื้นหิน (ลานบอสใช้ rock ตรง ๆ ตามเดิม)
    # ผนัง: ลายเนื้อหิน = ความสว่างของ rock-ground · สี = ไล่ dark→mid→light ตามความสว่างลาย · แถบแนวตั้งกว้าง 8–15 px สุ่มความสว่าง
    lum = rock.mean(-1) / 255.0
    lum = (lum - lum.min()) / max(1e-6, lum.max() - lum.min())
    edges = np.cumsum(rs.integers(8, 16, size=W // 8 + 8))
    sid = np.searchsorted(edges, np.arange(W))
    bright = rs.uniform(0.82, 1.12, size=len(edges) + 1)[sid]
    tt = np.clip(lum * bright[None, :], 0, 1)[..., None]
    dk, md, lt, ed = (np.array(FACE_TINT[k], np.float32) for k in ("dark", "mid", "light", "edge"))
    fc = np.where(tt < 0.5, dk + (md - dk) * (tt / 0.5), md + (lt - md) * ((tt - 0.5) / 0.5)).astype(np.float32)
    seam = np.isin(np.arange(W), edges) | np.isin(np.arange(W), edges + 1)
    fc[:, seam] *= 0.62
    crack = np.zeros((H, W), bool)
    for _ in range(W // 6):
        cx, cy, ln = int(rs.integers(0, W - 3)), int(rs.integers(0, H - 40)), int(rs.integers(10, 40))
        for i in range(ln):
            crack[min(H - 1, cy + i), min(W - 1, cx + (i // 8) % 2)] = True
    fc[crack] *= 0.55
    hcolf = np.maximum(hcol, 1.0)[None, :]
    tfrac = np.clip(1 - run / hcolf, 0, 1)                   # 0 = ขอบบนผนัง · 1 = ฐาน
    fc *= (1.10 - 0.42 * tfrac)[..., None]
    # ขอบบนผนังไฮไลต์อุ่น 2 px + ตะไคร่ห้อยไม่เท่ากัน
    topedge = face & np.roll(top, 1, axis=0)
    dist = np.full((H, W), 99, np.int32)
    for dy in range(0, 8):
        layer = np.roll(topedge, dy, axis=0) & face
        dist[layer & (dist == 99)] = dy
    hi = (dist <= 1)
    fc[hi] = fc[hi] * 0.45 + ed * 0.55
    moss = (dist < 1 + noise(4, 6.0)) & face & ~hi
    fc[moss] = fc[moss] * 0.35 + np.array([72, 124, 52], np.float32) * 0.65
    # ฐานผามืดไล่นุ่ม (smoothstep ตามระยะจากฐานผนัง)
    sm = np.clip(1 - run / 14.0, 0, 1) ** 1.6
    fc *= (1 - 0.5 * sm)[..., None]
    # แสงจากซ้ายบน: ต่อชิ้นผนัง ปลายขวาเข้มกว่าปลายซ้าย
    lbl, nl = ndimage.label(face)
    gx = np.ones((H, W), np.float32)
    notch = np.zeros((H, W), bool)
    for i, sl in enumerate(ndimage.find_objects(lbl), 1):
        xs0, xs1 = sl[1].start, sl[1].stop
        m = lbl[sl] == i
        gx[sl][m] = (1.10 - 0.34 * (np.arange(xs0, xs1)[None, :] - xs0) / max(1, xs1 - xs0 - 1) * np.ones((sl[0].stop - sl[0].start, 1)))[m]
        # แนวผนังยาว > NOTCH_MAX ช่อง: รอยบากมืดกว้าง 1 ช่องทุก ≤ 8 ช่อง (มุมมืด ไม่เปลี่ยนรูปทรงพื้น)
        pos = xs0
        while xs1 - pos > NOTCH_MAX * T:
            nx = pos + int(rs.integers(5, NOTCH_MAX)) * T
            notch[sl[0], nx:nx + T] |= m[:, nx - xs0:nx - xs0 + T] if nx - xs0 + T <= m.shape[1] else False
            pos = nx + T
    fc *= gx[..., None]
    fc[notch[:, :]] *= 0.45
    out[face] = fc[face]
    # ขอบซ้าย-ขวาของก้อน: แถบเงาแคบ 4 px (ไม่เห็นผนังข้าง)
    side = Kc & (~np.roll(Kc, 4, axis=1) | ~np.roll(Kc, -4, axis=1))
    out[side] *= 0.68
    # ผนังยื่นลงทับน้ำ/ฟองคลื่น 4 px + เงาฐานนุ่ม 10 px ทับพื้น/น้ำ (ผนังและเงาอยู่เหนือฟองคลื่น)
    lip = np.zeros((H, W), bool)
    for dy in range(1, 5):
        lip |= np.roll(face, dy, axis=0) & ~K
    out[lip] = (fc.mean(axis=(0, 1)) * 0.0 + np.array(FACE_TINT["dark"], np.float32) * 0.9 + out[lip] * 0.1)
    shade = np.zeros((H, W), np.float32)
    for dy in range(5, 15):
        shade = np.maximum(shade, (np.roll(face, dy, axis=0) & ~K).astype(np.float32) * (1 - (dy - 4) / 11.0))
    out *= (1 - 0.45 * shade)[..., None]
    # กองหินเล็ก/กรวดเป็นแถวตามฐาน สูงสุ่ม 4–14 px (ทับน้ำ/ฟองได้)
    footline = np.zeros((H, W), bool)
    footline[:-1] = face[:-1] & ~Kc[1:]                        # แถวล่างสุดของผนัง
    foot_x = np.where(footline.any(axis=0))[0]
    fy = {int(x): int(np.where(footline[:, x])[0].max()) for x in foot_x}
    x = int(foot_x.min()) if len(foot_x) else 0
    stoneL, stoneM = np.array([150, 142, 140], np.float32), np.array([100, 92, 94], np.float32)
    while len(foot_x) and x <= int(foot_x.max()):
        if x in fy and not stair_mask[min(H - 1, fy[x] + 2), x]:
            hgt = int(rs.integers(4, 15)); wid = int(hgt * rs.uniform(1.0, 1.7))
            cy = fy[x] + 3
            yy_, xx_ = np.ogrid[:H, :W]
            ell = (((xx_ - x) / max(2.0, wid / 2)) ** 2 + ((yy_ - cy) / max(2.0, hgt / 2)) ** 2) <= 1
            ell &= ~Kc
            shade_e = np.clip(1 - ((yy_ - (cy - hgt * 0.3)) / hgt), 0.35, 1.0)
            col = stoneM[None, None, :] + (stoneL - stoneM)[None, None, :] * shade_e[..., None] * np.ones((1, W, 1))
            out[ell] = col[ell]
            out[ndimage.binary_dilation(ell, iterations=1) & ~ell & ~Kc] *= 0.55   # ขอบมืด 1 px
            x += int(rs.integers(max(3, wid // 2), max(5, wid + 6)))
        else:
            x += 3

# ---------------- ทางไม้ (ตามเส้นใน tools/ref_boardwalks.py) ----------------
bw = data.get("boardwalks")
if bw:
    ref_boardwalks.BOARDWALKS[:] = [(b["name"], [tuple(p) for p in b["pts"]], b.get("width")) for b in bw]
allm, hm, vm = ref_boardwalks.masks(W, H)
if allm.any():
    plank_h = tex("plank-deck")                                 # แผ่นไม้วิ่งแนวตั้งในภาพ = ตั้งฉากกับทางแนวนอน
    # ทางแนวตั้ง: หมุน tile 64×64 ไป 90° แล้วปูใหม่ที่ขนาดจริง (ไม่ย่อ/ขยาย)
    t90 = np.rot90(np.asarray(Image.open(f"{tiles_dir}/plank-deck.png").convert("RGB")).astype(np.float32))
    plank_v = np.tile(t90, (H // 64 + 1, W // 64 + 1, 1))[:H, :W]
    # เงาใต้ทางไม้บนน้ำ (เลื่อนลง 5–9 px)
    sh = np.zeros((H, W), bool)
    for dy in range(4, 10):
        sh |= np.roll(allm, dy, axis=0)
    out[sh & ~allm & water] *= 0.78
    out = np.where(vm[..., None], plank_v, np.where(hm[..., None], plank_h, out))
    # คานเข้มขอบล่าง (5 px) และขอบข้าง (3 px) ขอบบนไฮไลต์ 2 px
    below = allm & ~np.roll(allm, -5, axis=0)
    left = allm & ~np.roll(allm, 3, axis=1)
    right = allm & ~np.roll(allm, -3, axis=1)
    top = allm & ~np.roll(allm, 2, axis=0)
    out[left | right] = out[left | right] * 0.45 + np.array([58, 32, 18], np.float32) * 0.55
    out[below] = out[below] * 0.35 + np.array([48, 26, 14], np.float32) * 0.65
    out[top] = out[top] * 0.85 + np.array([210, 150, 90], np.float32) * 0.15

img = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))
img.save(out_path, quality=92, method=6) if out_path.endswith(".webp") else img.save(out_path)
print(f"วาดพื้น {W}×{H} → {out_path}")
