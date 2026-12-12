"""สร้างข้อมูลสไปรต์รายอาชีพ (ระบบอาชีพ: ชาย 4 สาย) จาก art-src/class_sprites/

อ่าน class_anim_map.json (แถว 0-based ต่อท่า/ทิศ) + sheet.png ของแต่ละอาชีพ แล้ว
  1) ตรวจแผ่น: ขนาดตรงช่อง×คอลัมน์×แถว, เฟรมที่แมปไว้ไม่ว่าง, ช่องหลังจำนวนเฟรมว่าง, แถวซ้ำ (ทิศเดียวกันสองแถว)
  2) วัดเส้นเท้า (แถวล่างสุดของภาพในท่ายืน) กับยอดหัว เพื่อวางจุดยึดให้เท้าอยู่เส้นพื้นเดียวกันทุกท่า
  3) คัดลอกแผ่นไป client/public/sprites/class/<ชื่อ>/sheet.png (เกมใช้เป็น spritesheet ช่องละ cell×cell ตรง ๆ)
  4) เขียน client/public/sprites/class/class_anims.json — ข้อมูลล้วน (ท่า/ทิศ/แถว/เฟรม/ms/เฟรมเกิดผล) ไม่ฝังในโค้ด

รัน:  python tools/build_class_sprites.py            (เขียนไฟล์)
      python tools/build_class_sprites.py --check    (ตรวจอย่างเดียว ไม่เขียน · exit 1 ถ้าผิด)
ต้องมี Pillow + numpy
"""
import json
import shutil
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "art-src" / "class_sprites"
SRC_F = ROOT / "art-src" / "class_sprites_f"   # ตัวละครหญิง (tools/make_female_class_map.py) → คีย์อาชีพ "<id>_f" โฟลเดอร์ภาพ "<art>_f"
OUT = ROOT / "client" / "public" / "sprites" / "class"

# โฟลเดอร์ต้นฉบับ → id อาชีพในเกม (shared/classConfig.ts CLASS_IDS)
ART_TO_CLASS = {"muay": "muay", "dual": "twinblade", "hermit": "mage", "gun": "gun", "shaman": "shaman"}
# ตัวละครหญิงใช้แผ่นชายตัวเดียวกัน (ผู้ใช้สั่ง 2026-10-28 หมอผีหญิง = สไปรต์ตัวนี้) → เขียนคีย์ "<id>_f" ชี้แผ่นเดียวกัน
FEMALE_SAME_ART = {"shaman"}

# ---- เวลา (ms) แก้ได้ที่นี่แล้วรันใหม่ ----
TIMING = {
    "attackFrameMs": 65,   # ตีปกติ (combo)
    "skillFrameMs": 75,    # สกิล
    "idleFrameMs": 200,    # ยืน (เท่าท่ายืนเดิม 5 fps)
    "walkFrameMs": 100,    # เดิน — จูนด้วยตาในเกม (ท่าเดินเดิมของ base ใช้ 160)
    "hurtFrameMs": 60,     # โดนตี (เท่าเดิม)
    "pickupFrameMs": 90,   # ก้มเก็บ
    "dashFrameMs": 50,     # ท่าแดช (เวลาจริงที่ใช้ คิดจากกติกาแดชเดิม shared/dash.ts — ค่านี้ไว้อ้างอิง)
    "comboWindowMs": 600,  # หลังท่าจบมีเวลานี้ให้ตีต่อคอมโบ เกินแล้วกลับท่า 1
    "skillEventAt": 0.45,  # สกิล: ผลเกิดที่สัดส่วนนี้ของจำนวนเฟรม (ปรับได้)
}

# ---- เฟรมที่เกิดผลของท่าตีปกติ (เศษส่วน เฟรม/จำนวนเฟรมอ้างอิง) · เฟรมนับจาก 1 ----
# ถ้าแถวจริงมีจำนวนเฟรมต่างจากตัวส่วน (9 ↔ 11) สเกลตามสัดส่วนแล้วปัดเศษ
HIT_SPEC = {
    "muay": {"combo1": (5, 9, "hit"), "combo2": (5, 9, "hit"), "combo3": (6, 11, "hit"), "combo4": (6, 11, "hit")},
    "dual": {"combo1": (4, 9, "hit"), "combo2": (4, 9, "hit"), "combo3": (5, 9, "hit"), "combo4": (4, 9, "hit")},
    "hermit": {"combo1": (5, 9, "hit"), "combo2": (5, 9, "hit"), "combo3": (5, 9, "projectile")},
    "gun": {"combo1": (4, 9, "projectile"), "combo2": (4, 9, "projectile"), "combo3": (5, 9, "hit")},
    "shaman": {"combo1": (5, 9, "projectile")},   # ร่ายมือซ้าย = ปล่อยพลัง (ระยะไกลแบบฤๅษี)
}
HIT_NOTES = {("dual", "combo3"): "ฟันไขว้ 2 ฮิตในภาพ — server ส่งดาเมจครั้งเดียว ใช้เฟรมฮิตแรก"}

# ท่าที่ใช้แทนกัน (ท่านี้ไม่มีในแผ่น → ใช้ท่าไหน) · ตามคำสั่งผู้ใช้
REUSE = {
    "muay": {}, "dual": {},
    "hermit": {"skill_a1": "skill_buff", "skill_a2": "combo3"},
    "gun": {"skill_a1": "skill_a3"},
    "shaman": {},
}
# เหตุการณ์ของสกิลเมื่อถึงเฟรมเกิดผล (ต่อ id สกิล) · hermit a1 = ฮีล / a2 = ลำแสง (ปล่อยพลัง)
SKILL_EVENT = {
    "default": {"flurry": "hit", "golden_fist": "hit", "a1": "hit", "a2": "hit", "a3": "aoe", "buff": "buff"},
    "mage": {"a1": "heal", "a2": "projectile"},
}
# id สกิลในเกม → ท่า (ท่านี้ไม่มีในอาชีพ: ลอง reuse ของอาชีพ แล้วค่อยไล่ตาม SKILL_FALLBACK)
SKILL_POSE = {"flurry": "skill_flurry", "golden_fist": "skill_a1", "a1": "skill_a1", "a2": "skill_a2", "a3": "skill_a3", "buff": "skill_buff"}
SKILL_FALLBACK = {"skill_flurry": ["skill_a2", "skill_a1", "skill_a3"], "skill_a1": ["skill_a3", "skill_buff"], "skill_a2": ["skill_a1", "skill_a3"], "skill_a3": ["skill_a1"], "skill_buff": ["skill_a1"]}

# ระยะประชิด (ช่อง) · เงื่อนไขคอมโบตามอาชีพ
COMBO_RULES = {
    "muay": {"meleeOnly": [], "farRepeat": None},
    "dual": {"meleeOnly": [], "farRepeat": None},
    "hermit": {"meleeOnly": [], "farRepeat": "combo3"},   # เป้าไกล = ท่า 3 ซ้ำ
    "gun": {"meleeOnly": ["combo3"], "farRepeat": None},  # พานท้ายเฉพาะประชิด ไม่งั้นข้ามกลับท่า 1
    "shaman": {"meleeOnly": [], "farRepeat": None},   # ท่าเดียว ร่ายซ้ำ
}
MELEE_CELLS = 1

# แถวที่ตรวจแล้วว่าเป็นของซ้ำ/ไม่ใช่ทิศที่แมปไว้ → ไม่ใช้ (ผลตรวจรายงานตอนรัน)
DUP_CHECKS = [("hermit", "combo2", "north", "north-east")]

ATTACK_ANIMS = ("combo1", "combo2", "combo3", "combo4")
SKILL_ANIMS = ("skill_a1", "skill_a2", "skill_a3", "skill_buff", "skill_flurry")
LOOP = {"idle": True, "walk": True}


def frame_ms(anim: str) -> int:
    if anim in ATTACK_ANIMS:
        return TIMING["attackFrameMs"]
    if anim in SKILL_ANIMS:
        return TIMING["skillFrameMs"]
    return {"idle": TIMING["idleFrameMs"], "walk": TIMING["walkFrameMs"], "hurt": TIMING["hurtFrameMs"],
            "pickup": TIMING["pickupFrameMs"], "dash": TIMING["dashFrameMs"]}.get(anim, TIMING["attackFrameMs"])


def scale_hit(num: int, den: int, frames: int) -> int:
    return max(1, min(frames, int(round(num * frames / den))))


def main() -> int:
    check_only = "--check" in sys.argv
    amap = json.loads((SRC / "class_anim_map.json").read_text(encoding="utf-8"))
    amap_f = json.loads((SRC_F / "class_anim_map.json").read_text(encoding="utf-8")) if (SRC_F / "class_anim_map.json").exists() else {}
    errors: list[str] = []
    notes: list[str] = []
    classes: dict = {}

    jobs = [(art, cid, False) for art, cid in ART_TO_CLASS.items()] + [(art, cid, True) for art, cid in ART_TO_CLASS.items() if art in amap_f]
    for art, base_id, fem in jobs:
        cls_id = base_id + "_f" if fem else base_id
        d = (amap_f if fem else amap)[art]
        SRC_DIR = SRC_F if fem else SRC
        art_dir = art + "_f" if fem else art
        label = art_dir
        cell, cols, nrows = d["cell"], d["columns"], d["rows"]
        sheet_path = SRC_DIR / art / "sheet.png"
        im = Image.open(sheet_path).convert("RGBA")
        if im.size != (cols * cell, nrows * cell):
            errors.append(f"{art}: ขนาดแผ่น {im.size} ไม่ตรง {cols}×{cell} คูณ {nrows}×{cell}")
            continue
        px = np.array(im)
        alpha = px[..., 3] > 16

        def cell_mask(row: int, col: int):
            return alpha[row * cell:(row + 1) * cell, col * cell:(col + 1) * cell]

        # ---- แถวซ้ำ: (key,dir) ซ้ำ ----
        seen: dict = {}
        entries = [e for e in d["entries"] if e["dir"] != "all8"]
        drop_rows: set = set()
        for e in entries:
            k = (e["key"], e["dir"])
            if k in seen:
                errors.append(f"{art}: {k} ซ้ำที่แถว {seen[k]} กับ {e['row']}")
            seen[k] = e["row"]
        # ---- ตรวจแถวที่สงสัยว่าซ้ำ (เช่นฤๅษี combo2 'north' = เฟรมแรกตรงกับ north-east ทุกพิกเซลหรือไม่) ----
        for a, key, dname, vs in ([] if fem else DUP_CHECKS):
            if a != art:
                continue
            r1, r2 = seen.get((key, dname)), seen.get((key, vs))
            if r1 is None or r2 is None:
                continue
            same0 = bool((px[r1 * cell:(r1 + 1) * cell, 0:cell] == px[r2 * cell:(r2 + 1) * cell, 0:cell]).all())
            idle_n = seen.get(("idle", "north"))
            diff_idle = None
            if idle_n is not None:
                m1, m2 = cell_mask(r1, 0), cell_mask(idle_n, 0)
                diff_idle = float((m1 & m2).sum() / max(1, (m1 | m2).sum()))
            if same0:
                drop_rows.add(r1)
                notes.append(f"{art}: {key} '{dname}' แถว {r1} เฟรมแรกเหมือน '{vs}' แถว {r2} ทุกพิกเซล "
                             f"(ความซ้อนกับ idle north = {diff_idle:.2f}) → ไม่ใช่ทิศเหนือจริง ไม่ใช้ · ทิศเหนือใช้ {vs}")
            else:
                notes.append(f"{art}: {key} '{dname}' แถว {r1} ต่างจาก '{vs}' → ใช้ตามแมป")

        # ---- ตรวจเฟรม + วัดเส้นเท้า/ยอดหัว ----
        foots, heads = [], []
        anims: dict = {}
        for e in entries:
            row, n = e["row"], e["frames"]
            if row in drop_rows:
                continue
            if not 0 <= row < nrows or n > cols:
                errors.append(f"{art}: {e['key']}/{e['dir']} แถว {row} จำนวนเฟรม {n} เกินแผ่น")
                continue
            real = 0
            for c in range(cols):
                filled = bool(cell_mask(row, c).any())
                if c < n and not filled:
                    errors.append(f"{art}: {e['key']}/{e['dir']} แถว {row} เฟรม {c + 1} ว่าง")
                if c >= n and filled:
                    errors.append(f"{art}: {e['key']}/{e['dir']} แถว {row} มีภาพเกินจำนวนเฟรม (ช่อง {c + 1})")
                real += 1 if filled else 0
            if e["key"] == "idle":
                for c in range(n):
                    ys = np.where(cell_mask(row, c).any(axis=1))[0]
                    foots.append(int(ys.max()))
                    heads.append(int(ys.min()))
            anims.setdefault(e["key"], {})[e["dir"]] = {"row": row, "frames": n}
        if not foots:
            errors.append(f"{art}: ไม่มีท่ายืนให้วัดเส้นเท้า")
            continue
        foot, head = int(np.median(foots)), int(np.median(heads))

        # ---- ประกอบข้อมูลต่อท่า/ทิศ ----
        out_anims: dict = {}
        hs = HIT_SPEC.get(art, {})
        for name, dirs in anims.items():
            out_anims[name] = {}
            for dname, leaf in dirs.items():
                frames = leaf["frames"]
                events: dict = {}
                if name in hs:
                    num, den, ev = hs[name]
                    events[str(scale_hit(num, den, frames))] = ev
                elif name in SKILL_ANIMS:
                    # ผลเกิดที่ ~45% ของจำนวนเฟรม (ชื่อเหตุการณ์จริงเลือกตามสกิลที่เรียกท่านี้ตอนเล่น → ที่นี่เก็บเฟรมไว้)
                    events[str(max(1, min(frames, int(round(TIMING["skillEventAt"] * frames)))))] = "buff" if name == "skill_buff" else "hit"
                out_anims[name][dname] = {
                    "anim": name, "row": leaf["row"], "frames": frames, "frameMs": frame_ms(name),
                    "loop": LOOP.get(name, False), "events": events, "holds": {}, "move": None,
                }
        combos = [a for a in ATTACK_ANIMS if a in out_anims]
        chain_ok = combos == list(ATTACK_ANIMS[:len(combos)])
        if not chain_ok:
            errors.append(f"{art}: ท่าคอมโบไม่ต่อเนื่อง {combos}")
        for need in ("idle", "walk", "hurt", "pickup", "dash"):
            if need not in out_anims:
                errors.append(f"{art}: ไม่มีท่า {need}")
        for (a2, c2), msg in HIT_NOTES.items():
            if a2 == art:
                notes.append(f"{art}: {c2} — {msg}")

        classes[cls_id] = {
            "art": art_dir, "gender": "female" if fem else "male", "cell": cell, "columns": cols, "rows": nrows,
            "sheet": f"sprites/class/{art_dir}/sheet.png",
            "foot": foot, "head": head,
            "melee": MELEE_CELLS,
            "combos": combos,
            "comboRules": {"meleeOnly": [], "farRepeat": None} if fem else COMBO_RULES[art],
            "reuse": ({"skill_a1": "skill_a3"} if art == "gun" else {}) if fem else REUSE[art],
            "skillEvents": {**SKILL_EVENT["default"], **SKILL_EVENT.get(base_id, {})},
            "anims": out_anims,
        }

        if not check_only:
            dst = OUT / art_dir
            dst.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(sheet_path, dst / "sheet.png")
        if art in FEMALE_SAME_ART and not fem:
            classes[cls_id + "_f"] = {**classes[cls_id], "gender": "female"}   # หญิงใช้แผ่นเดียวกัน
        print(f"{art_dir}->{cls_id}: cell {cell} แผ่น {im.size} เท้าแถว {foot} หัวแถว {head} ท่า {sorted(out_anims)}")

    doc = {
        "_note": ("สร้างโดย tools/build_class_sprites.py — อย่าแก้ด้วยมือ (แก้ค่าที่สคริปต์แล้วรันใหม่) · "
                  "แผ่นสไปรต์ใช้เป็น spritesheet ช่อง cell×cell: เฟรมที่ i ของแถว r = index r×columns+i · "
                  "events = {เลขเฟรม(นับจาก 1): ชื่อเหตุการณ์ hit|projectile|heal|buff|aoe} · holds = {เลขเฟรม: ms ที่ค้างเพิ่ม} · "
                  "ทิศฝั่งตะวันตก = กลับภาพทิศตะวันออก (ฝั่งเกม) · ไม่มีทิศเหนือของท่านั้นใช้ north-east"),
        "version": 1,
        "timing": TIMING,
        "skillPose": SKILL_POSE,
        "skillFallback": SKILL_FALLBACK,
        "classes": classes,
    }
    for n in notes:
        print("หมายเหตุ:", n)
    if errors:
        print("\nผิดพลาด:")
        for e in errors:
            print(" -", e)
        return 1
    if not check_only:
        OUT.mkdir(parents=True, exist_ok=True)
        (OUT / "class_anims.json").write_text(json.dumps(doc, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        print(f"\nเขียน {OUT / 'class_anims.json'}")
    print("ผ่านทั้งหมด" if not errors else "")
    return 0


if __name__ == "__main__":
    sys.exit(main())
