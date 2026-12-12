"""สร้างไฟล์เสียง placeholder สังเคราะห์ให้ครบทุกเหตุการณ์ (ไว้ทดสอบระบบเสียงก่อนมีไฟล์จริง)
  python tools/gen_placeholder_audio.py                  สร้าง client/public/audio/placeholder/{sfx,bgm}/*.wav
  python tools/gen_placeholder_audio.py --write-manifest เขียน client/public/audio/manifest.json ใหม่ (เฉพาะถ้ายังไม่มี หรือใส่ --force)
ใช้แค่ไลบรารีมาตรฐาน · ผลซ้ำได้ทุกครั้ง (seed คงที่) · SFX 22.05kHz 16bit mono ≤ ~30KB · เพลง 16kHz 16bit mono วน 6 วิ
"""
import json, math, random, struct, sys, wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / "client" / "public" / "audio"
SR, BR = 22050, 16000

# ---------- ตัวสร้างเสียงพื้นฐาน ----------
def env(n, a=0.01, r=0.5, sr=SR):
    """ซองเสียง: attack a วินาที แล้วลดเป็นเลขชี้กำลัง (r = สัดส่วนที่เหลือ ณ ท้ายเสียง ยิ่งน้อยยิ่งจบเร็ว)"""
    out, na = [], max(1, int(a * sr))
    for i in range(n):
        up = min(1.0, i / na)
        out.append(up * (r ** (i / max(1, n - 1))) * (1 - (i / n) ** 8))   # ปลายลงศูนย์เพื่อไม่ให้เกิดเสียงดีด
    return out

def sweep(f0, f1, dur, wave_="sin", r=0.05, a=0.005, sr=SR, vib=0.0):
    n = int(dur * sr); e = env(n, a, r, sr); ph = 0.0; out = []
    for i in range(n):
        f = f0 + (f1 - f0) * (i / max(1, n - 1)) + (vib * math.sin(i / sr * 40) if vib else 0)
        ph += 2 * math.pi * f / sr
        s = math.sin(ph) if wave_ == "sin" else (1.0 if math.sin(ph) >= 0 else -1.0) if wave_ == "sq" else (2 * ((ph / (2 * math.pi)) % 1) - 1)
        out.append(s * e[i])
    return out

def noise(dur, r=0.02, a=0.002, lp=1.0, seed=1, sr=SR):
    rnd = random.Random(seed); n = int(dur * sr); e = env(n, a, r, sr); y = 0.0; out = []
    for i in range(n):
        x = rnd.uniform(-1, 1); y += lp * (x - y); out.append(y * e[i])
    return out

def mix(*parts, gains=None):
    n = max(len(p) for p in parts); out = [0.0] * n
    for k, p in enumerate(parts):
        g = gains[k] if gains else 1.0
        for i, v in enumerate(p): out[i] += v * g
    return out

def cat(*parts, gap=0.0, sr=SR):
    out = []
    for p in parts: out += p + [0.0] * int(gap * sr)
    return out

def delay(p, t, sr=SR): return [0.0] * int(t * sr) + p

def norm(p, peak=0.8):
    m = max(1e-9, max(abs(v) for v in p)); return [v / m * peak for v in p]

def save(path, samples, sr):
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes(b"".join(struct.pack("<h", int(max(-1, min(1, v)) * 32000)) for v in samples))

N = lambda semis: 440.0 * 2 ** ((semis) / 12)    # semis นับจาก A4

# ---------- เสียงเอฟเฟกต์ (สูตรต่อเหตุการณ์) ----------
def sfx(name):
    if name == "ui_click": return sweep(1500, 1100, 0.05, "sq", 0.05)
    if name == "ui_open": return sweep(400, 900, 0.16, "sin", 0.3)
    if name == "ui_close": return sweep(900, 400, 0.14, "sin", 0.3)
    if name == "buy": return cat(sweep(1300, 1300, 0.09), sweep(1750, 1750, 0.2, r=0.02))
    if name == "sell": return cat(sweep(1750, 1750, 0.09), sweep(1300, 1300, 0.2, r=0.02))
    if name == "notify_chat": return cat(sweep(880, 880, 0.07), sweep(1100, 1100, 0.1), gap=0.02)
    if name == "notify_party": return cat(sweep(660, 660, 0.08), sweep(880, 880, 0.08), sweep(1100, 1100, 0.14))
    if name == "attack_muay": return mix(noise(0.14, 0.01, lp=0.25, seed=2), sweep(170, 70, 0.16, r=0.02), gains=[0.7, 1.0])
    if name == "attack_gunner": return mix(noise(0.22, 0.004, lp=0.9, seed=3), sweep(110, 60, 0.12, r=0.01), gains=[1.0, 0.7])
    if name == "attack_hermit": return mix(sweep(520, 980, 0.34, "sin", 0.1, vib=18), sweep(1040, 1960, 0.34, "sin", 0.05), gains=[1.0, 0.4])
    if name == "attack_dual": return mix(noise(0.09, 0.02, lp=0.7, seed=4), delay(noise(0.09, 0.02, lp=0.7, seed=5), 0.1), gains=[0.8, 0.8])
    if name == "attack_default": return noise(0.16, 0.02, lp=0.5, seed=6)
    if name == "hit_taken": return mix(sweep(230, 70, 0.2, "sq", 0.03), noise(0.12, 0.02, lp=0.3, seed=7), gains=[0.6, 0.7])
    if name == "hit_crit": return mix(sweep(1000, 600, 0.22, "sq", 0.03), noise(0.2, 0.01, lp=0.9, seed=8), sweep(180, 70, 0.2, r=0.02), gains=[0.4, 0.6, 0.8])
    if name == "death": return sweep(440, 100, 0.7, "saw", 0.08, vib=8)
    if name == "dash": return noise(0.26, 0.05, a=0.04, lp=0.35, seed=9)
    if name == "skill_cast": return mix(sweep(300, 1300, 0.42, "sin", 0.2, vib=25), sweep(600, 2600, 0.42, "sin", 0.1), gains=[1.0, 0.35])
    if name == "levelup": return cat(sweep(N(-9), N(-9), 0.13), sweep(N(-5), N(-5), 0.13), sweep(N(-2), N(-2), 0.13), sweep(N(3), N(3), 0.36, r=0.02))
    if name == "quest_accept": return cat(sweep(N(-5), N(-5), 0.1), sweep(N(0), N(0), 0.22, r=0.03))
    if name == "quest_complete": return cat(sweep(N(-5), N(-5), 0.1), sweep(N(0), N(0), 0.1), sweep(N(4), N(4), 0.3, r=0.02))
    if name == "pickup_coin": return cat(sweep(1650, 1650, 0.05, "sq", 0.1), sweep(2200, 2200, 0.14, "sq", 0.03))
    if name == "pickup_item": return sweep(600, 1100, 0.12, "sin", 0.1)
    if name == "potion": return cat(sweep(300, 520, 0.08, r=0.2), sweep(340, 600, 0.08, r=0.2), sweep(380, 700, 0.1, r=0.1), gap=0.02)
    if name == "equip": return mix(sweep(1900, 1500, 0.06, "sq", 0.05), delay(sweep(1200, 900, 0.1, "sq", 0.03), 0.05), gains=[0.6, 0.7])
    if name == "class_choose": return mix(*[sweep(N(s), N(s), 0.5, r=0.05, a=0.02) for s in (-9, -5, 0)], gains=[0.5, 0.5, 0.5])
    raise KeyError(name)

# ---------- เพลง (วนลูป 6 วิ · โน้ตแต่ละตัวจบก่อนเส้นแบ่ง จึงต่อวนเนียน) ----------
BGM = {  # ชื่อ: (โน้ตบันได semis จาก A4, ลำดับโน้ต 12 ตัว)
    "bgm_login": ([-12, -9, -7, -4, -2], [0, 2, 4, 2, 1, 3, 4, 3, 2, 0, 1, 2]),
    "bgm_ban-pak-ao": ([-9, -7, -5, -2, 0], [0, 1, 2, 4, 2, 1, 0, 2, 3, 4, 3, 1]),
    "bgm_thung-na": ([-7, -5, -2, 0, 2], [0, 2, 1, 3, 2, 4, 3, 2, 1, 2, 0, 1]),
    "bgm_nakhon-suwan": ([-10, -9, -5, -3, 0], [0, 2, 1, 3, 4, 3, 2, 1, 0, 3, 2, 1]),
}
def bgm(name):
    scale, seq = BGM[name]; step = 0.5; out = []
    for k, idx in enumerate(seq):
        f = N(scale[idx]); n = int(step * BR); e = env(n, 0.02, 0.02, BR)
        note = [(math.sin(2 * math.pi * f * i / BR) + 0.35 * math.sin(2 * math.pi * 2 * f * i / BR)) * e[i] * 0.5 for i in range(n)]
        if k % 4 == 0:   # เสียงเบสทุกจังหวะที่ 1
            note = [v + 0.5 * math.sin(2 * math.pi * f / 2 * i / BR) * e[i] for i, v in enumerate(note)]
        out += note
    return norm(out, 0.5)

SFX_NAMES = ["ui_click", "ui_open", "ui_close", "buy", "sell", "notify_chat", "notify_party", "attack_muay", "attack_gunner", "attack_hermit", "attack_dual", "attack_default",
             "hit_taken", "hit_crit", "death", "dash", "skill_cast", "levelup", "quest_accept", "quest_complete", "pickup_coin", "pickup_item", "potion", "equip", "class_choose"]
VOL = {"ui_click": 0.5, "ui_open": 0.5, "ui_close": 0.5, "notify_chat": 0.6, "pickup_coin": 0.6, "hit_taken": 0.8}
MAX = {"ui_click": 2, "ui_open": 2, "ui_close": 2, "attack_muay": 4, "attack_gunner": 4, "attack_hermit": 4, "attack_dual": 4, "attack_default": 4, "hit_taken": 3, "hit_crit": 3,
       "pickup_coin": 3, "pickup_item": 3, "death": 1, "levelup": 1, "dash": 2, "skill_cast": 3, "quest_accept": 1, "quest_complete": 1, "class_choose": 1, "buy": 2, "sell": 2}

def manifest():
    ev = {}
    for n in SFX_NAMES:
        ev[n] = {"file": f"sfx/{n}.mp3", "fallback": f"placeholder/sfx/{n}.wav", "volume": VOL.get(n, 0.8), "max": MAX.get(n, 3)}
    for n in BGM:
        ev[n] = {"file": f"bgm/{n[4:]}.mp3", "fallback": f"placeholder/bgm/{n[4:]}.wav", "volume": 0.7, "max": 1}
    return {"version": 1, "events": ev}

if __name__ == "__main__":
    for n in SFX_NAMES: save(ROOT / "placeholder" / "sfx" / f"{n}.wav", norm(sfx(n)), SR)
    for n in BGM: save(ROOT / "placeholder" / "bgm" / f"{n[4:]}.wav", bgm(n), BR)
    print(f"สร้าง placeholder แล้ว: sfx {len(SFX_NAMES)} ไฟล์, bgm {len(BGM)} ไฟล์ ที่ {ROOT / 'placeholder'}")
    if "--write-manifest" in sys.argv:
        mp = ROOT / "manifest.json"
        if mp.exists() and "--force" not in sys.argv: print("manifest.json มีอยู่แล้ว ไม่เขียนทับ (ใส่ --force ถ้าต้องการ)")
        else: mp.write_text(json.dumps(manifest(), ensure_ascii=False, indent=2) + "\n", encoding="utf8"); print("เขียน manifest.json แล้ว")
