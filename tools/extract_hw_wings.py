"""ปีกฮาโลวีน 4 มุมแบบหน้าลองใส่ (แพ็ก v3) → ปีกล้วนสำหรับใส่ในเกม (ผู้ใช้สั่ง 2026-10-25 "อยากให้เหมือนกัน")
    python tools/extract_hw_wings.py
ภาพในแพ็ก (ui/halloween/ev/tryon/wg_<แบบ><มุม>.png · เฟรม 104×80) มีตัวละครดาบคู่ชาย (สไปรต์เกม sprites/class/dual/sheet.png) วาดติดอยู่
เฟรม f ของปีก = ท่ายืนเฟรม f ของทิศนั้น (จำนวนเฟรมตรงกัน 9/11/11/11) → หาตำแหน่งตัวละครทุกเฟรมแล้วลบพิกเซลที่ตรงกับตัวละคร เหลือปีกล้วน
มุม: 0 หน้า · 1 เฉียงหน้า · 2 ข้าง · 4 หลัง (ปีกอยู่หน้าตัว) → client/public/sprites/wings/hw/<kind>-<มุม>.png (แถบเฟรม 104×80)
"""
import json
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
T = ROOT / "client/public/ui/halloween/ev/tryon"
OUT = ROOT / "client/public/sprites/wings/hw"
KINDS = {"pumpkin": "hw_pumpkin", "bat": "hw_batcandy", "ghost": "hw_ghost", "skull": "hw_skull"}
VIEWS = {"0": 32, "1": 33, "2": 34, "4": 36}   # มุมปีก → แถวท่ายืน (idle) ทิศ S, SE, E, N ในแผ่นดาบคู่ (class_anims.json)
FW, FH, CW = 104, 80, 64
TOL = 14


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    char = np.asarray(Image.open(ROOT / "client/public/sprites/class/dual/sheet.png").convert("RGBA")).astype(int)
    meta = json.loads((T / "tryon.json").read_text(encoding="utf-8"))["wg"]
    report = {}
    for pk, kind in KINDS.items():
        for v, d in VIEWS.items():
            strip = np.asarray(Image.open(T / f"wg_{pk}{v}.png").convert("RGBA")).astype(int)
            n = meta[f"{pk}{v}"]
            out = strip.copy()
            scores = []
            for f in range(n):
                c = char[d * CW:(d + 1) * CW, f * CW:(f + 1) * CW]   # ท่ายืนเฟรม f ของทิศนี้
                op = c[..., 3] > 200
                fr = strip[:, f * FW:(f + 1) * FW]
                best = (-1, (20, 15))
                for oy in range(11, 20):
                    for ox in range(16, 25):
                        sub = fr[oy:oy + CW, ox:ox + CW]
                        if sub.shape[:2] != (CW, CW):
                            continue
                        eq = (np.abs(sub[..., :3] - c[..., :3]).sum(-1) < TOL) & (sub[..., 3] > 200) & op
                        if eq.sum() > best[0]:
                            best = (int(eq.sum()), (ox, oy))
                ox, oy = best[1]
                sub = fr[oy:oy + CW, ox:ox + CW]
                hit = (np.abs(sub[..., :3] - c[..., :3]).sum(-1) < TOL) & op
                o = out[:, f * FW:(f + 1) * FW]
                o[oy:oy + CW, ox:ox + CW][hit] = 0
                scores.append(round(best[0] / max(1, op.sum()), 2))
            Image.fromarray(out.astype(np.uint8), "RGBA").save(OUT / f"{kind}-{v}.png", optimize=True)
            report[f"{kind}-{v}"] = {"frames": n, "match": min(scores)}
    (OUT / "meta.json").write_text(json.dumps({k: r["frames"] for k, r in report.items()}), encoding="utf-8")
    for k, r in report.items():
        print(k, r)


if __name__ == "__main__":
    main()
