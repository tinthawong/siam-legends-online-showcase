// Siam Pass ฤดู 2 หน้าลองใส่ แท็บ "สัตว์ขี่": ปลาอานนท์ + ตัวละครของเรานั่งบนหลัง (แพ็ก anon_mount 2026-12-03) · ทำที่ client อย่างเดียว ลองได้ทุกคน
// สูตรวางผู้ขี่เหมือนในเกม (client/src/mountRig.ts): x จาก seats.idle_<ทิศ>[0] y จากท่าปัจจุบัน คูณ scale + _rider_seat_adjust ของปลา · เงาวงรี → ปลา (ลอย ANON_LIFT) → ผู้ขี่
// ลงทะเบียนกับ spassTry (registerSpassTry) ตอนโหลดหน้าต่าง Siam Pass (main.ts) · riderKey = ชีตท่านั่งของอาชีพ/เพศเรา (ไม่มีชีต = ตัวละครพื้นฐาน)
import { ANON_LIFT, ANON_NAME, ANON_SHADOW_RX, ANON_SOURCE, ANON_SPEED_PCT } from "../../../shared/mountConfig";
import { registerSpassTry, type SpTryCtx } from "./spassTry";

interface AnonJson {
  cell: number; tex: number; scale: number; columns: number; feetY: number;
  rows: Record<"walk" | "idle", Record<string, number>>;
  frames: Record<string, number>;
  seats: Record<string, [number, number][]>;
  _rider_seat_adjust: Record<string, [number, number] | string>;
}
interface RiderInfo { w: number; cut: number[]; ax: number[] }

const FACES = ["S", "SE", "E", "NE", "N", "NW", "W", "SW"] as const;
const D8: Record<string, { dir: string; flip: boolean }> = { S: { dir: "S", flip: false }, SE: { dir: "SE", flip: false }, E: { dir: "E", flip: false }, NE: { dir: "NE", flip: false }, N: { dir: "N", flip: false }, SW: { dir: "SE", flip: true }, W: { dir: "E", flip: true }, NW: { dir: "NE", flip: true } };
const DI: Record<string, number> = { S: 0, SE: 1, E: 2, NE: 3, N: 4 };
/** ผู้ขี่ให้เลือกลอง (ชีตท่านั่ง riders_sit.json ชุดเดียวกับระบบสัตว์ขี่ · ชีตที่ไม่มีในไฟล์ไม่แสดง) */
const RIDER_OPTS: readonly { k: string; label: string }[] = [
  { k: "base_m", label: "พื้นฐานชาย" }, { k: "base_f", label: "พื้นฐานหญิง" }, { k: "muay_m2", label: "นักมวยชาย" }, { k: "muay_f", label: "นักมวยหญิง" },
  { k: "gun_m", label: "นักปืนชาย" }, { k: "gun_f", label: "นักปืนหญิง" }, { k: "dual_f", label: "ดาบคู่หญิง" }, { k: "hermit_f", label: "ฤๅษีหญิง" }, { k: "shaman_m", label: "หมอผีชาย" },
];
const SPIN_MS = 1000;   // หมุนอัตโนมัติ: เปลี่ยนทิศทุก ~1 วิ
const VW = 150, VH = 140, FOOT = 124, Z = 3, DRAG_PX = 28;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const loadImg = (src: string) => new Promise<HTMLImageElement | null>((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });

let dataP: Promise<{ a: AnonJson; img: HTMLImageElement; riders: Record<string, unknown> } | null> | null = null;
const loadData = () => (dataP ??= Promise.all([
  fetch("/sprites/mount/anon/anon_mount.json").then((r) => r.json() as Promise<AnonJson>),
  loadImg("/sprites/mount/anon/anon.webp"),
  fetch("/sprites/mount/riders/riders_sit.json").then((r) => r.json() as Promise<Record<string, unknown>>),
]).then(([a, img, riders]) => (img ? { a, img, riders } : null)).catch(() => { dataP = null; return null; }));
const riderImgs = new Map<string, HTMLImageElement | null | "loading">();
function riderImg(key: string): HTMLImageElement | null {
  const v = riderImgs.get(key);
  if (v === undefined) { riderImgs.set(key, "loading"); void loadImg(`/sprites/mount/riders/${key}.png`).then((i) => riderImgs.set(key, i)); return null; }
  return v === "loading" ? null : v;
}

function anonTab(ctx: SpTryCtx, riderKey: () => string): () => void {
  let face = 1, walk = false, rider = true, spin = false, spinT = 0, raf = 0, last = -1, t = 0, pick: string | null = null;   // pick = ผู้ขี่ที่เลือก (null = ตัวละครของเรา)
  ctx.body.innerHTML = `<div class="spass-tryv"><button class="spass-ghost" data-r="-1" aria-label="หมุนซ้าย">‹</button><canvas width="${VW * Z}" height="${VH * Z}" aria-label="ตัวอย่างการขี่${esc(ANON_NAME)} ลากซ้าย-ขวาเพื่อหมุน"></canvas><button class="spass-ghost" data-r="1" aria-label="หมุนขวา">›</button></div>
    <div class="spass-trycn">${esc(ANON_NAME)} · สัตว์ขี่ถาวร</div>
    <div class="spt-mtog"><button data-t="walk">ท่าเดิน</button><button data-t="spin">หมุนอัตโนมัติ</button><button data-t="rider">แสดงผู้ขี่</button></div>
    <div class="spt-mtog spt-riders" role="radiogroup" aria-label="เลือกตัวละครผู้ขี่" style="flex-wrap:wrap;gap:6px"></div>
    <p class="spass-note">ความเร็วเดินเมื่อขี่ +${ANON_SPEED_PCT}% · ได้จาก ${esc(ANON_SOURCE)}<br>ลากซ้าย-ขวาหรือกดลูกศรเพื่อหมุน 8 ทิศ · เลือกตัวละครผู้ขี่ได้ · ลองดูเท่านั้น รับรางวัลแล้วกดใช้ในกระเป๋า แล้วกด R เพื่อขี่</p>`;
  const cv = ctx.body.querySelector("canvas")!, g = cv.getContext("2d")!;
  const curRider = (): string => { const own = riderKey(); return pick ?? (D?.riders[own] && (D.riders[own] as RiderInfo).ax ? own : "base_m"); };
  const sync = () => {
    ctx.body.querySelectorAll<HTMLElement>("[data-t]").forEach((b) => { const on = b.dataset.t === "walk" ? walk : b.dataset.t === "spin" ? spin : rider; b.classList.toggle("spass-on", on); b.setAttribute("aria-pressed", String(on)); });
    const rk = curRider();
    ctx.body.querySelectorAll<HTMLElement>("[data-rk]").forEach((b) => { const on = b.dataset.rk === rk; b.classList.toggle("spass-on", on); b.setAttribute("aria-checked", String(on)); });
  };
  /** สร้างปุ่มผู้ขี่หลังโหลด riders_sit.json (แสดงเฉพาะชีตที่มี · ตัวของเราอยู่หน้าสุดพร้อมป้าย "ตัวเรา") */
  const buildRiders = () => {
    const box = ctx.body.querySelector<HTMLElement>(".spt-riders"); if (!box || !D) return;
    const own = riderKey(), ok = (k: string) => !!(D!.riders[k] as RiderInfo | undefined)?.ax;
    const opts = RIDER_OPTS.filter((o) => ok(o.k)).map((o) => ({ ...o, label: o.k === own ? `${o.label} (ตัวเรา)` : o.label }));
    opts.sort((x, y) => Number(y.k === own) - Number(x.k === own));
    box.innerHTML = opts.map((o) => `<button type="button" role="radio" data-rk="${esc(o.k)}">${esc(o.label)}</button>`).join("");
    sync();
  };
  const turn = (n: number) => { face = (face + n + FACES.length) % FACES.length; };
  const onClick = (e: Event) => {
    const el = e.target as HTMLElement;
    const r = el.closest<HTMLElement>("[data-r]"); if (r) { turn(Number(r.dataset.r)); return; }
    const rb = el.closest<HTMLElement>("[data-rk]"); if (rb) { pick = rb.dataset.rk!; if (!rider) rider = true; sync(); return; }
    const tg = el.closest<HTMLElement>("[data-t]"); if (tg) { if (tg.dataset.t === "walk") walk = !walk; else if (tg.dataset.t === "spin") { spin = !spin; clearInterval(spinT); spinT = spin ? window.setInterval(() => { if (!cv.isConnected) { clearInterval(spinT); spinT = 0; return; } turn(1); }, SPIN_MS) : 0; } else rider = !rider; sync(); }
  };
  ctx.body.addEventListener("click", onClick);
  let x0: number | null = null;
  cv.addEventListener("pointerdown", (e) => { x0 = e.clientX; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener("pointermove", (e) => { if (x0 === null) return; const d = e.clientX - x0; if (Math.abs(d) >= DRAG_PX) { turn(d > 0 ? -1 : 1); x0 = e.clientX; } });
  const up = () => { x0 = null; };
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);

  let D: { a: AnonJson; img: HTMLImageElement; riders: Record<string, unknown> } | null = null;
  void loadData().then((d) => { D = d; if (!cv.isConnected) return; if (!d) ctx.body.querySelector<HTMLElement>(".spass-trycn")!.textContent = "โหลดภาพสัตว์ขี่ไม่สำเร็จ"; else buildRiders(); });
  const draw = (now: number) => {
    const dt = last < 0 ? 0 : Math.min(0.05, (now - last) / 1000); last = now;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    if (!D) return;
    const { a, img } = D, W = a.cell, T = a.tex, k = a.scale, fc = FACES[face], { dir: bd, flip } = D8[fc], kind = walk ? "walk" : "idle", key = `${kind}_${bd}`, n = a.frames[key] ?? 1;
    t += dt * (walk ? 10 : 6);
    const f = Math.floor(t) % n, DW = W * k * Z, mx = (VW / 2) * Z - DW / 2, my = (FOOT - a.feetY * k - ANON_LIFT) * Z;
    g.fillStyle = "rgba(0,0,0,.3)"; g.beginPath(); g.ellipse((VW / 2) * Z, FOOT * Z, (ANON_SHADOW_RX[bd] ?? 24) * Z, 5 * Z, 0, 0, 7); g.fill();
    g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
    if (flip) { g.translate(mx * 2 + DW, 0); g.scale(-1, 1); }
    g.drawImage(img, f * T, a.rows[kind][bd] * T, T, T, mx, my, DW, DW);
    g.restore();
    if (!rider) return;
    const rk = curRider();
    const rd = D.riders[rk] as RiderInfo | undefined, ri = riderImg(rk);
    if (!rd || !ri) return;
    const adv = a._rider_seat_adjust[`${rk}|${fc}`], ad = Array.isArray(adv) ? adv : [0, 0];
    const sx = a.seats[`idle_${bd}`][0][0], sy = a.seats[key][f][1], sxm = flip ? W - sx : sx;
    const seatX = mx + (sxm * k + ad[0]) * Z, seatY = my + (sy * k + ad[1]) * Z;
    const di = DI[bd], w = rd.w, ax = rd.ax[di], ct = rd.cut[di];
    const cx = seatX - ((flip ? w - ax : ax) - w / 2) * Z, cy = seatY + Z - (ct - w / 2) * Z;
    g.save(); g.imageSmoothingEnabled = false;
    if (flip) { g.translate(cx * 2, 0); g.scale(-1, 1); }
    g.drawImage(ri, 0, di * w, w, w, cx - (w * Z) / 2, cy - (w * Z) / 2, w * Z, w * Z);
    g.restore();
  };
  const loop = (now: number) => {
    if (!cv.isConnected) { raf = 0; clearInterval(spinT); spinT = 0; return; }
    try { draw(now); } catch (e) { console.error("anonMountTry", e); }
    raf = requestAnimationFrame(loop);
  };
  sync();
  raf = requestAnimationFrame(loop);
  return () => { cancelAnimationFrame(raf); clearInterval(spinT); spinT = 0; ctx.body.removeEventListener("click", onClick); };
}

/** ลงทะเบียนแท็บสัตว์ขี่ของหน้าลองใส่ Siam Pass (riderKey = ชีตท่านั่งของตัวละครเรา) */
export function registerAnonMountTry(riderKey: () => string): void { registerSpassTry("mount", (ctx) => anonTab(ctx, riderKey)); }
