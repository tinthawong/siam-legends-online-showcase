// Siam Pass ฤดู 2: หน้ารายละเอียดสกินอาวุธคลื่นมหานที (แพ็ก update_20261203 skin_wave_reward) = แท็บ "สกินอาวุธ" ของหน้าลองใส่ (ui/spassTry.ts registerSpassTry)
//  - การ์ดใหญ่ 420×300 วาดสด (weaponSkin/rewardIcon.ts scale 4 · คริเองทุก 3.2 วิ) + ปุ่ม "ลองคริติคอล" / "ลองใส่"
//  - ลองใส่: ตัวละครของเราเอง (ชีต + มาสก์อาวุธของเกม) + เอฟเฟกต์ tw_wave ที่อาวุธ + เลขดาเมจชุด tw_wave · ตีเองทุก 1.15 วิ (ทุกครั้งที่ 3 = คริ)
//    ปุ่ม "ตีปกติ" / "คริ!" / "ถอดออก" (กลับไปการ์ด) · เลือกท่า ยืน/เดิน/ท่าตี + หมุน 8 ทิศ (เริ่มยืนหันหน้าลง)
//  - ดูอย่างเดียว ไม่ส่งอะไรให้ server ไม่เปลี่ยนอุปกรณ์จริง · หยุดวาดเมื่อผ้าใบหลุดจาก DOM (ปิดหน้าต่าง/เปลี่ยนแท็บ) หรือแท็บเบราว์เซอร์ถูกซ่อน
import { ITEMS } from "../../../shared/items";
import { PAD, WeaponFx } from "../weaponSkin/weaponFx";
import { previewWeaponFrame } from "../weaponSkin/layer";
import { RewardSkinIcon } from "../weaponSkin/rewardIcon";
import { DAMAGE_SKINS, WAVE_LIFE, canvasGlow, drawWaveBack, drawWaveFront, fmtDamage, newSkinPart, renderSkinGlyphs, skinGlyphPal, stepSkinPart, waveBurst, wavePose, type SkinPart, type SkinRect } from "../weaponSkin/damageSkin";
import { registerSpassTry, type SpTryCtx } from "./spassTry";
import type { CharFrame } from "./wingPreview";

export const WAVE_ITEM = "skin_wave_weapon";
const KIND = "tw_wave";
const DIRS = ["south", "south-west", "west", "north-west", "north", "north-east", "east", "south-east"];
const DIR_TH: Record<string, string> = { south: "หันหน้า", "south-west": "เฉียงซ้าย", west: "หันซ้าย", "north-west": "หลังซ้าย", north: "หันหลัง", "north-east": "หลังขวา", east: "หันขวา", "south-east": "เฉียงขวา" };
const POSES: readonly { k: string; th: string }[] = [{ k: "idle", th: "ยืน" }, { k: "walk", th: "เดิน" }, { k: "combo1", th: "ท่าตี" }];
const VW = 170, VH = 150, FOOT = 122, Z = 3, DRAG_PX = 28, HIT_EVERY = 1.15;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const cvs = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };

interface Num { img: HTMLCanvasElement; crit: boolean; wave: boolean; age: number; dx: number; parts: SkinPart[]; seed: number }

/** แท็บสกินอาวุธ: การ์ด ↔ ลองใส่ */
function waveTab(ctx: SpTryCtx): () => void {
  const name = ITEMS[WAVE_ITEM]?.name ?? "สกินอาวุธ คลื่นมหานที";
  ctx.body.innerHTML = `<div class="spt-wsk">
    <div class="spt-wsk-st"></div>
    <div class="spt-wsk-bt"></div>
    <div class="spt-wsk-in"><b>${esc(name)}</b><span>รางวัลพรีเมียมขั้น 20 · ถาวร · ผูกตัวละคร</span>
      <ul><li>อาวุธมีคลื่นน้ำไหล ฟองอากาศ และคลื่นเกลียวพันรอบอาวุธ</li><li>เลขดาเมจสีน้ำทะเล ตีคริแล้วคลื่นยักษ์ม้วนพาเลขขึ้นยอดคลื่น</li><li>แต่งตัวอย่างเดียว ไม่มีผลต่อค่าพลัง · กดใช้ในกระเป๋า (แท็บมอล) เพื่อใส่หรือถอด</li></ul></div></div>`;
  const st = ctx.body.querySelector<HTMLElement>(".spt-wsk-st")!, bt = ctx.body.querySelector<HTMLElement>(".spt-wsk-bt")!;
  let raf = 0, last = -1, mode: "card" | "try" = "card";
  let tick: ((dt: number, now: number) => void) | null = null;
  let tryApi: { turn(n: number): void; setPose(p: string): void; hit(crit: boolean): void } | null = null;   // ปุ่มของโหมดลองใส่
  const loop = (now: number) => {
    if (!st.isConnected) { raf = 0; return; }
    const dt = last < 0 ? 0 : Math.min(0.05, (now - last) / 1000); last = now;
    if (document.visibilityState === "visible") { try { tick?.(dt, now); } catch (e) { console.error("waveSkinTry", e); } }
    raf = requestAnimationFrame(loop);
  };

  // ---------- การ์ด ----------
  let big: RewardSkinIcon | null = null;
  const showCard = (msg = "") => {
    mode = "card"; tryApi = null;
    st.innerHTML = `<canvas class="spt-wsk-card" width="420" height="300" aria-label="ตัวอย่างสกินอาวุธคลื่นมหานที"></canvas>`;
    big = new RewardSkinIcon(st.querySelector("canvas")!, { scale: 4, bg: true, critEvery: 3.2 });
    bt.innerHTML = `<button class="spass-ghost" data-w="crit">ลองคริติคอล</button><button class="spass-rbtn" data-w="wear">ลองใส่</button>${msg ? `<p class="spass-note spt-wsk-msg">${esc(msg)}</p>` : ""}`;
    tick = (dt) => big?.frame(dt);
  };

  // ---------- ลองใส่ ----------
  const showTry = () => {
    const probe = ctx.charFrame?.("south", 0) ?? null;
    if (!probe) { showCard("ลองใส่ได้เมื่ออยู่ในเกม"); return; }
    if (!probe.mask) { showCard("ต้องเลือกอาชีพและถืออาวุธอยู่ก่อน ถึงจะลองใส่สกินอาวุธได้"); return; }
    mode = "try"; big = null;
    let dir = 0, pose = "idle", atk0 = -1, atkDur = 0, acc = HIT_EVERY - 0.35, seq = 0;
    const wfx = new WeaponFx(KIND, 7), s = DAMAGE_SKINS[KIND], nums: Num[] = [];
    const off = cvs(VW, VH), o = off.getContext("2d")!;
    st.innerHTML = `<div class="spass-tryv spt-wsk-tv"><button class="spass-ghost" data-r="-1" aria-label="หมุนซ้าย">‹</button><canvas class="spt-wsk-try" width="${VW * Z}" height="${VH * Z}" aria-label="ลองใส่สกินอาวุธบนตัวละครของคุณ ลากซ้าย-ขวาเพื่อหมุน"></canvas><button class="spass-ghost" data-r="1" aria-label="หมุนขวา">›</button></div>
      <div class="spt-mtog spt-wsk-pose" role="radiogroup" aria-label="ท่าตัวละคร">${POSES.map((p) => `<button data-p="${p.k}" role="radio">${p.th}</button>`).join("")}<span class="spt-wsk-dir"></span></div>`;
    bt.innerHTML = `<button class="spass-ghost" data-w="hit">ตีปกติ</button><button class="spass-rbtn" data-w="hitc">คริ!</button><button class="spass-ghost" data-w="off">ถอดออก</button>`;
    const cv = st.querySelector<HTMLCanvasElement>("canvas")!, g = cv.getContext("2d")!, dl = st.querySelector<HTMLElement>(".spt-wsk-dir")!;
    const sync = () => {
      st.querySelectorAll<HTMLElement>("[data-p]").forEach((b) => { const on = b.dataset.p === pose; b.classList.toggle("spass-on", on); b.setAttribute("aria-checked", String(on)); });
      dl.textContent = DIR_TH[DIRS[dir]] ?? "";
    };
    let x0: number | null = null;
    cv.addEventListener("pointerdown", (e) => { x0 = e.clientX; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener("pointermove", (e) => { if (x0 === null) return; const d = e.clientX - x0; if (Math.abs(d) >= DRAG_PX) { dir = (dir + (d > 0 ? -1 : 1) + 8) % 8; x0 = e.clientX; sync(); } });
    const up = () => { x0 = null; }; cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
    const hit = (crit: boolean, now: number) => {
      acc = 0;
      const v = Math.round(crit ? 3000 + Math.random() * 6000 : 800 + Math.random() * 2400), img = renderSkinGlyphs(fmtDamage(v), skinGlyphPal(s, crit));
      const n: Num = { img, crit, wave: crit, age: 0, dx: (Math.random() - 0.5) * 12, parts: [], seed: (Math.random() * 1e6) | 0 };
      for (let i = 0, m = crit ? 14 : 6; i < m; i++) n.parts.push(newSkinPart(s, img.width, img.height));
      if (crit) n.parts.push(...waveBurst());
      nums.push(n); if (nums.length > 6) nums.shift();
      if (crit) wfx.crit();   // อาวุธวาบ + วงแสง + ประกายทองวิ่งตามคลื่น
      if (pose === "idle") { const f = ctx.charFrame?.(DIRS[dir], 0, "combo1"); if (f?.dur) { atk0 = now; atkDur = f.dur; } }   // ยืนอยู่ = เล่นท่าตี 1 รอบ
    };
    tryApi = { turn: (n) => { dir = (dir + n + 8) % 8; sync(); }, setPose: (p) => { pose = p; atk0 = -1; sync(); }, hit: (c) => hit(c, performance.now()) };
    const rect: SkinRect = (x, y, w, h, c, a) => { o.globalAlpha = Math.max(0, Math.min(1, a)); o.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`; o.fillRect(x, y, w, h); };
    const glow = canvasGlow(o);
    const body = (f: CharFrame, x: number, y: number) => {
      const L = Math.round(x - f.sw / 2), T = Math.round(y - f.foot);
      o.save(); if (f.flip) { o.translate(L * 2 + f.sw, 0); o.scale(-1, 1); }
      o.drawImage(f.img, f.sx, f.sy, f.sw, f.sh, L, T, f.sw, f.sh); o.restore();
    };
    const drawNums = (dt: number, x: number, y: number) => {
      for (const n of nums) {
        n.age += dt;
        if (n.wave) {
          if (n.age >= WAVE_LIFE) continue;
          const P = wavePose(n.age), sc = 1.3 * P.sc, w = n.img.width * sc, h = n.img.height * sc, cx = x + P.x, cy = y + P.y;
          drawWaveBack(rect, glow, n.age, cx, cy, w, h, P.a, n.seed);
          o.globalAlpha = Math.max(0, P.a); o.drawImage(n.img, Math.round(cx - w / 2), Math.round(cy - h / 2), Math.round(w), Math.round(h));
          drawWaveFront(rect, glow, n.age, cx, cy, w, h, P.a, n.seed);
          for (const p of n.parts) stepSkinPart(rect, s, p, dt, cx, cy, P.a);
          continue;
        }
        const life = 0.95, t = n.age / life;
        if (t >= 1) continue;
        const rise = 12 * (1 - Math.pow(1 - Math.min(1, t * 1.6), 3)), pk = Math.min(1, n.age / 0.1), sc = 1 + 0.2 * Math.pow(1 - pk, 3), w = n.img.width * sc, h = n.img.height * sc;
        const a = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3, cx = x + n.dx * Math.min(1, t * 2), cy = y - rise;
        o.globalAlpha = a; o.drawImage(n.img, Math.round(cx - w / 2), Math.round(cy - h / 2), Math.round(w), Math.round(h));
        for (const p of n.parts) stepSkinPart(rect, s, p, dt, cx, cy, a);
      }
      o.globalAlpha = 1;
      for (let i = nums.length - 1; i >= 0; i--) if (nums[i].age >= (nums[i].wave ? WAVE_LIFE : 0.95)) nums.splice(i, 1);
    };
    tick = (dt, now) => {
      acc += dt; if (acc >= HIT_EVERY) hit(++seq % 3 === 0, now);   // ตีเองทุก 1.15 วิ · ทุกครั้งที่ 3 = คริ
      const d = DIRS[dir], playing = atk0 >= 0 && now - atk0 < atkDur;
      if (!playing) atk0 = -1;
      const f = ctx.charFrame?.(d, playing ? now - atk0 : now, playing ? "combo1" : pose) ?? null;
      o.setTransform(1, 0, 0, 1, 0, 0); o.globalAlpha = 1; o.imageSmoothingEnabled = false; o.clearRect(0, 0, VW, VH);
      o.fillStyle = "rgba(0,0,0,.3)"; o.beginPath(); o.ellipse(VW / 2, FOOT, 14, 4, 0, 0, 7); o.fill();
      if (f) {
        body(f, VW / 2, FOOT);
        wfx.flipDir = f.flip ? -1 : 1;   // เหมือน WeaponSkinLayer: วาดจากเฟรมไม่กลับ แล้วกลับทั้งผืนตามตัว
        wfx.setFrame(f.mask ? previewWeaponFrame(KIND, f.img, f.sx, f.sy, f.mask, f.sw, f.sh) : null);
        wfx.update(dt); wfx.render();
        const L = Math.round(VW / 2 - f.sw / 2) - PAD, T = Math.round(FOOT - f.foot) - PAD;
        o.save(); if (f.flip) { o.translate(L * 2 + wfx.width, 0); o.scale(-1, 1); }
        o.drawImage(wfx.canvas, L, T); o.restore();
      }
      drawNums(dt, VW / 2, FOOT - 64);
      g.imageSmoothingEnabled = false; g.clearRect(0, 0, cv.width, cv.height); g.drawImage(off, 0, 0, VW * Z, VH * Z);
    };
    sync();
  };

  const onClick = (e: Event) => {
    const t = e.target as HTMLElement;
    const r = t.closest<HTMLElement>("[data-r]"); if (r && mode === "try") { tryApi?.turn(Number(r.dataset.r)); return; }
    const p = t.closest<HTMLElement>("[data-p]"); if (p && mode === "try") { tryApi?.setPose(p.dataset.p!); return; }
    const b = t.closest<HTMLElement>("[data-w]"); if (!b) return;
    const w = b.dataset.w;
    if (w === "crit") big?.crit();
    else if (w === "wear") showTry();
    else if (w === "hit") tryApi?.hit(false);
    else if (w === "hitc") tryApi?.hit(true);
    else if (w === "off") showCard();
  };
  ctx.body.addEventListener("click", onClick);
  showCard();
  raf = requestAnimationFrame(loop);
  return () => { cancelAnimationFrame(raf); raf = 0; tick = null; ctx.body.removeEventListener("click", onClick); };
}

/** ลงทะเบียนแท็บ "สกินอาวุธ" ของหน้าลองใส่ Siam Pass (เรียกก่อนเปิดหน้าต่าง · main.ts / หน้า dev) */
export function registerWaveSkinTry(): void { registerSpassTry("skin", waveTab); }
