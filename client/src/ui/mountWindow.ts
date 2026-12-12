// หน้าต่างสัตว์ขี่ (ดีไซน์ผู้ใช้ mount_ui/design-reference.html 2026-11-01 · คลาส mount- ขอบเขตใน #mount-ov)
// ที่นี่แค่แสดงผลและส่งความตั้งใจ (mount_open / mount_ride / mount_saddle) · server ตัดสินทุกอย่างแล้วส่ง mount_state กลับ
// เวที: ควาย idle/walk ×3 + ผู้ขี่ท่านั่งเฟรมแรก · สูตรจุดนั่งเหมือน loop() ในหน้าออกแบบทุกบรรทัด (seats ของ mount.json, _sit_seat_offset, _rider_seat_adjust, _idle_bob)
// ไก่ชนยักษ์ (แพ็ก rooster_mount 2026-11-01): คอกเลือกตัว (mount_select) · ไก่ใช้ seats/ค่าปรับผู้ขี่ของ rooster_mount.json + หัวไก่ทับผู้ขี่ · ชุดอานแสดงเฉพาะควาย · ไก่แสดงวันหมดอายุ + ปุ่มไปร้านทอง
// เต่ายักษ์ศึก (แพ็ก turtle_mount 2026-11-01): ถาวร · ได้จาก Siam Pass พรีเมียมขั้น 1 · วางผู้ขี่แบบไก่ (ค่าปรับ key tur:) · ไม่มีหัวทับ · ผ้าอานสีเดียว
// ปลาอานนท์ (แพ็ก anon_mount 2026-12-03): ถาวร · Siam Pass ฤดูกาล 2 พรีเมียมขั้น 1 · ภาพละเอียด (tex) ย่อแบบเรียบด้วย scale 0.65 · วางผู้ขี่แบบลิง ไม่มีหัวทับ ไม่ใช้ค่าเลื่อนทิศ S +4
import "./mountWindow.css";
import { ANON_ID, ANON_LIFT, ANON_NAME, ANON_SHADOW_RX, ANON_SOURCE, ANON_SPEED_PCT, ELEPHANT_ID, ELEPHANT_NAME, ELEPHANT_SOURCE, ELEPHANT_SPEED_PCT, MONKEY_ID, MONKEY_NAME, MONKEY_SOURCE, MONKEY_SPEED_PCT, LOCKED_MOUNTS, MOUNT_ID, MOUNT_NAME, ROOSTER_ID, ROOSTER_NAME, ROOSTER_SPEED_PCT, TURTLE_ID, TURTLE_NAME, TURTLE_SPEED_PCT, SADDLE_KEYS, SADDLE_NAMES, saddleSource, type MountId, type MountState, type SaddleKey } from "../../../shared/mountConfig";
import type { ClientMsg, ServerMsg } from "../../../shared/protocol";

export interface MountWindowDeps { send(m: ClientMsg): void; toast(text: string): void; riderKey(): string; openShop(): void }
export interface MountWindowApi { handle(m: Extract<ServerMsg, { t: "mount_state" }>): void; open(): void; close(): void; toggle(): void; isOpen(): boolean }

type Dir5 = "S" | "SE" | "E" | "NE" | "N";
interface MountJson {
  cell: number; feetY: number;
  rows: Record<"walk" | "idle", Record<Dir5, number>>;
  frames: Record<string, number>;
  seats: Record<string, [number, number][]>;
}
interface RoosterJson extends MountJson { headOverlay?: { dirs: string[] }; _rider_seat_adjust: Record<string, [number, number] | string>; tex?: number; scale?: number }
type MountRow = NonNullable<MountState["mounts"]>[number];
interface RiderInfo { w: number; cut: number[]; ax: number[] }
type RidersJson = Record<string, unknown> & {
  _sit_seat_offset: Record<string, [number, number] | string>;
  _rider_seat_adjust: Record<string, [number, number] | string>;
  _idle_bob: Record<string, number[] | string>;
};

const FACES = ["S", "SE", "E", "NE", "N", "NW", "W", "SW"] as const;
const D8: Record<string, { dir: Dir5; flip: boolean }> = { S: { dir: "S", flip: false }, SE: { dir: "SE", flip: false }, E: { dir: "E", flip: false }, NE: { dir: "NE", flip: false }, N: { dir: "N", flip: false }, SW: { dir: "SE", flip: true }, W: { dir: "E", flip: true }, NW: { dir: "NE", flip: true } };
const DI: Record<Dir5, number> = { S: 0, SE: 1, E: 2, NE: 3, N: 4 };
const SCALE = 3, CW = 420, CH = 386;
const BUFFALO_SOURCE = "Top 5 ยอดเติมเงิน";
const LOCK_SVG = '<svg viewBox="0 0 24 24" fill="#6a4630" aria-hidden="true"><path d="M7 10V7a5 5 0 0 1 10 0v3h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h1zm2 0h6V7a3 3 0 0 0-6 0v3z"/></svg>';
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const loadImg = (src: string) => new Promise<HTMLImageElement | null>((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });

// ภาพ/ข้อมูลโหลดครั้งเดียวตอนเปิดหน้าต่างครั้งแรก
let MT: MountJson | null = null, RJ: RidersJson | null = null, RT: RoosterJson | null = null;
let ROO_IMG: HTMLImageElement | null = null, ROO_HEAD: HTMLImageElement | null = null;
let TT: RoosterJson | null = null, TUR_IMG: HTMLImageElement | null = null;
let ET: RoosterJson | null = null, ELE_IMG: HTMLImageElement | null = null, ELE_HEAD: HTMLImageElement | null = null;   // ช้างเผือกน้อย
let MK: RoosterJson | null = null, MON_IMG: HTMLImageElement | null = null, MON_HEAD: HTMLImageElement | null = null;   // ลิงศึก
let AT: RoosterJson | null = null, ANO_IMG: HTMLImageElement | null = null;   // ปลาอานนท์
const SHEETS = new Map<string, HTMLImageElement>(), RIDERS = new Map<string, HTMLImageElement | null>();
let dataP: Promise<void> | null = null;
const loadData = () => (dataP ??= (async () => {
  const [m, r] = await Promise.all([
    fetch("/sprites/mount/mount.json").then((x) => x.json() as Promise<MountJson>),
    fetch("/sprites/mount/riders/riders_sit.json").then((x) => x.json() as Promise<RidersJson>),
  ]);
  MT = m; RJ = r;
  await Promise.all([
    ...SADDLE_KEYS.map(async (k) => { const i = await loadImg(`/sprites/mount/buffalo_${k}.png`); if (i) SHEETS.set(k, i); }),
    (async () => {   // ไก่ชนยักษ์ (โหลดไม่ได้ = เวทีไก่ว่าง ส่วนอื่นใช้ได้)
      RT = await fetch("/sprites/mount/rooster/rooster_mount.json").then((x) => x.json() as Promise<RoosterJson>).catch(() => null);
      [ROO_IMG, ROO_HEAD] = await Promise.all([loadImg("/sprites/mount/rooster/rooster.png"), loadImg("/sprites/mount/rooster/rooster_head_over.png")]);
    })(),
    (async () => {   // เต่ายักษ์ศึก
      TT = await fetch("/sprites/mount/turtle/turtle_mount.json").then((x) => x.json() as Promise<RoosterJson>).catch(() => null);
      TUR_IMG = await loadImg("/sprites/mount/turtle/turtle.png");
    })(),
    (async () => {   // ช้างเผือกน้อย
      ET = await fetch("/sprites/mount/elephant/elephant_mount.json").then((x) => x.json() as Promise<RoosterJson>).catch(() => null);
      [ELE_IMG, ELE_HEAD] = await Promise.all([loadImg("/sprites/mount/elephant/elephant.png"), loadImg("/sprites/mount/elephant/elephant_head_over.png")]);
    })(),
    (async () => {   // ลิงศึก
      MK = await fetch("/sprites/mount/monkey/monkey_mount.json").then((x) => x.json() as Promise<RoosterJson>).catch(() => null);
      [MON_IMG, MON_HEAD] = await Promise.all([loadImg("/sprites/mount/monkey/monkey.png"), loadImg("/sprites/mount/monkey/monkey_head_over.png")]);
    })(),
    (async () => {   // ปลาอานนท์
      AT = await fetch("/sprites/mount/anon/anon_mount.json").then((x) => x.json() as Promise<RoosterJson>).catch(() => null);
      ANO_IMG = await loadImg("/sprites/mount/anon/anon.webp");
    })(),
  ]);
})().catch((e) => { dataP = null; throw e; }));
const riderOf = (key: string): RiderInfo | null => {
  const v = RJ?.[key] as RiderInfo | undefined;
  return v && typeof v === "object" && Array.isArray(v.ax) ? v : null;
};

export function createMountWindow(d: MountWindowDeps): MountWindowApi {
  const ov = document.createElement("div"); ov.id = "mount-ov"; ov.hidden = true; document.body.appendChild(ov);
  const S = {
    st: null as MountState | null, sel: null as SaddleKey | null,
    /** ตัวที่ดูอยู่ในเวที (กดการ์ดในคอก) · null = ตัวที่เลือกไว้ (st.sel) */
    view: null as MountId | null,
    face: 0, rider: true, walk: false, ready: false, err: false,
  };
  let toastTimer = 0, raf = 0, fi = 0, acc = 0, last = 0, hop = 0;
  let drag: { x: number; f: number } | null = null;

  const $ = <T extends HTMLElement>(sel: string) => ov.querySelector<T>(sel);
  const toast = (t: string) => {
    const e = $<HTMLElement>(".mount-toast"); if (!e) { d.toast(t); return; }
    e.textContent = t; e.classList.add("mount-on"); clearTimeout(toastTimer); toastTimer = window.setTimeout(() => e.classList.remove("mount-on"), 1600);
  };
  const skinOf = (): SaddleKey => S.st?.skin ?? "lacquer";
  const selOf = (): SaddleKey => S.sel ?? skinOf();
  /** สัตว์ขี่ทุกตัว (server เก่าไม่มี mounts = ควายตัวเดียว) */
  const mountsOf = (st: MountState): MountRow[] => (st.mounts?.length ? st.mounts : [{ id: MOUNT_ID, name: MOUNT_NAME, owned: st.owned, speedPct: st.speedPct }]);
  const rowOf = (st: MountState, id: MountId): MountRow => mountsOf(st).find((m) => m.id === id) ?? { id, name: id === ROOSTER_ID ? ROOSTER_NAME : id === TURTLE_ID ? TURTLE_NAME : id === ELEPHANT_ID ? ELEPHANT_NAME : id === MONKEY_ID ? MONKEY_NAME : id === ANON_ID ? ANON_NAME : MOUNT_NAME, owned: false, speedPct: id === ROOSTER_ID ? ROOSTER_SPEED_PCT : id === TURTLE_ID ? TURTLE_SPEED_PCT : id === ELEPHANT_ID ? ELEPHANT_SPEED_PCT : id === MONKEY_ID ? MONKEY_SPEED_PCT : id === ANON_ID ? ANON_SPEED_PCT : st.speedPct };
  const selId = (st: MountState): MountId => st.sel ?? MOUNT_ID;
  const viewId = (st: MountState): MountId => S.view ?? selId(st);
  const buffaloOwned = (st: MountState) => rowOf(st, MOUNT_ID).owned;
  const hasSaddle = (k: SaddleKey) => !!S.st && buffaloOwned(S.st) && S.st.saddles.includes(k);
  const fmtUntil = (ms: number) => { const t = new Date(ms); return `${t.toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "2-digit" })} ${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")} น.`; };
  const daysLeft = (ms: number) => Math.max(0, Math.ceil((ms - Date.now()) / 86_400_000));

  /** รูปย่อ: ทิศ SE ท่ายืนเฟรมแรก (ควายครอปเหมือนหน้าออกแบบ [8,10,84] · ไก่ครอปตัวไก่ในเซลล์ 112) */
  function thumb(c: HTMLCanvasElement | null, k: SaddleKey | "rooster" | "turtle" | "elephant" | "monkey" | "anon") {
    if (!c) return;
    const q = c.getContext("2d")!; q.imageSmoothingEnabled = false; q.clearRect(0, 0, c.width, c.height);
    if (k === "anon") { if (!ANO_IMG || !AT) return; const T = AT.tex ?? AT.cell, r = AT.rows.idle.SE, m = Math.round(T * 0.08); q.imageSmoothingEnabled = true; q.imageSmoothingQuality = "high"; q.drawImage(ANO_IMG, m, r * T + m, T - 2 * m, T - 2 * m, 0, 0, c.width, c.height); return; }
    if (k === "monkey") { if (!MON_IMG || !MK) return; const W = MK.cell, r = MK.rows.idle.SE; q.drawImage(MON_IMG, 14, r * W + 14, 80, 80, 0, 0, c.width, c.height); return; }
    if (k === "elephant") { if (!ELE_IMG || !ET) return; const W = ET.cell, r = ET.rows.idle.SE; q.drawImage(ELE_IMG, 12, r * W + 12, 80, 80, 0, 0, c.width, c.height); return; }
    if (k === "turtle") { if (!TUR_IMG || !TT) return; const W = TT.cell, r = TT.rows.idle.SE; q.drawImage(TUR_IMG, 16, r * W + 16, 80, 80, 0, 0, c.width, c.height); return; }
    if (k === "rooster") { if (!ROO_IMG || !RT) return; const W = RT.cell, r = RT.rows.idle.SE; q.drawImage(ROO_IMG, 16, r * W + 16, 80, 80, 0, 0, c.width, c.height); return; }
    const sh = SHEETS.get(k); if (!sh || !MT) return;
    const W = MT.cell, r = MT.rows.idle.SE;
    q.drawImage(sh, 8, r * W + 10, 84, 84, 0, 0, c.width, c.height);
  }

  // ---------- ส่วนย่อย ----------
  const stableView = (st: MountState) => {
    const vid = viewId(st), sid = selId(st), list = mountsOf(st);
    const card = (m: MountRow) => {
      const on = m.id === vid ? "mount-on" : "", roo = m.id === ROOSTER_ID, tur = m.id === TURTLE_ID, ele = m.id === ELEPHANT_ID, mon = m.id === MONKEY_ID, ano = m.id === ANON_ID;
      const badge = m.owned && m.id === sid ? (st.riding ? "<em>กำลังขี่</em>" : '<em class="mount-main">ตัวหลัก</em>') : "";
      if (!m.owned) {
        const why = roo ? (m.until ? "หมดอายุแล้ว · เช่าที่ร้านทอง" : "เช่า/ซื้อที่ร้านทอง") : tur ? "ได้จาก: Siam Pass พรีเมียม ขั้น 1" : ele ? ELEPHANT_SOURCE : mon ? MONKEY_SOURCE : ano ? `ได้จาก: ${ANON_SOURCE}` : `ได้จาก: ${BUFFALO_SOURCE}`;
        return `<button class="mount-card mount-lock ${on}" data-card="${m.id}"><div class="mount-pic">${LOCK_SVG}</div><div><b>${esc(m.name)}</b><span>${esc(why)}</span></div></button>`;
      }
      const sub = roo && m.until ? `ความเร็วเดิน +${m.speedPct}% · เหลือ ${daysLeft(m.until)} วัน` : `ความเร็วเดิน +${m.speedPct}%`;
      return `<button class="mount-card ${on}" data-card="${m.id}"><div class="mount-pic"><canvas width="54" height="54" data-thumb="${roo ? "rooster" : tur ? "turtle" : ele ? "elephant" : mon ? "monkey" : ano ? "anon" : "1"}"></canvas></div><div><b>${esc(m.name)}</b><span>${esc(sub)}</span>${badge}</div></button>`;
    };
    const rest = LOCKED_MOUNTS.map((n) => `<button class="mount-card mount-lock" data-lock="${esc(n)}"><div class="mount-pic">${LOCK_SVG}</div><div><b>${esc(n)}</b><span>เร็ว ๆ นี้</span></div></button>`).join("");
    const have = list.filter((m) => m.owned).length;
    return `<section class="mount-stable"><h3 class="mount-h">คอกสัตว์ขี่</h3><div class="mount-list">${list.map(card).join("")}${rest}</div><div class="mount-count">มีแล้ว ${have} / ${list.length + LOCKED_MOUNTS.length} ตัว</div></section>`;
  };
  const stageView = (st: MountState) => {
    const v = rowOf(st, viewId(st)), sid = selId(st), ridingThis = st.riding && v.id === sid;
    let ride: string;
    if (v.owned) ride = `<button class="mount-btn ${ridingThis ? "mount-red" : ""}" data-act="ride">${ridingThis ? "ลงจากหลัง" : "ขี่"}</button>`;
    else if (v.id === ROOSTER_ID) ride = `<button class="mount-btn" data-act="shop">เช่าที่ร้านทอง</button>`;
    else if (v.id === TURTLE_ID || v.id === ANON_ID) ride = `<button class="mount-btn" data-act="spass">ไปที่ Siam Pass</button>`;
    else ride = `<button class="mount-btn" data-act="ride" disabled>ขี่</button>`;
    const main = `<button class="mount-btn" data-act="main" ${v.owned && v.id !== sid ? "" : "disabled"}>${v.owned && v.id === sid ? "ตัวหลักแล้ว" : "ตั้งเป็นตัวหลัก"}</button>`;
    return `<section class="mount-stagecol">
    <div class="mount-stage"><canvas width="${CW}" height="${CH}" aria-label="${esc(v.name)}"></canvas>
      <div class="mount-name"><h3 class="mount-h mount-nocrest"><span>${esc(v.name)}</span></h3></div>
      <button class="mount-rot mount-l" data-rot="-1" aria-label="หมุนซ้าย"></button><button class="mount-rot mount-r" data-rot="1" aria-label="หมุนขวา"></button>
      <div class="mount-tog"><button class="mount-pill ${S.rider ? "mount-on" : ""}" data-tog="rider">แสดงผู้ขี่</button><button class="mount-pill ${S.walk ? "mount-on" : ""}" data-tog="walk">ท่าเดิน</button></div>
      <div class="mount-dir">หันหน้า ${FACES[S.face]}</div></div>
    <div class="mount-acts">${ride}${main}</div>
    <p class="mount-hint">กด <kbd>R</kbd> ในเกมเพื่อขึ้น / ลงสัตว์ขี่ตัวหลัก · ขึ้นขี่ไม่ได้ระหว่างต่อสู้</p></section>`;
  };
  const speedBox = (pct: number) => `<div class="mount-box mount-speed"><img class="mount-ic" src="/ui/mount/ico_speed.png" alt=""><div><span>ความเร็วเดินเมื่อขี่</span><b>+${pct}%</b></div></div>`;
  const sideView = (st: MountState) => {
    const v = rowOf(st, viewId(st));
    if (v.id === ELEPHANT_ID || v.id === MONKEY_ID) {   // ช้างเผือกน้อย / ลิงศึก: ถาวร สีเดียว · ทางได้รอผู้ใช้กำหนด
      const ele = v.id === ELEPHANT_ID;
      return `<section class="mount-side">${speedBox(v.speedPct)}
      <div class="mount-box"><p class="mount-skininfo"><b>${esc(ele ? ELEPHANT_NAME : MONKEY_NAME)}</b><br>สัตว์ขี่ถาวร · ${ele ? "ผ้าคลุมสีเดียว" : "อานสีเดียว"}<br>ได้จาก: ${esc(ele ? ELEPHANT_SOURCE : MONKEY_SOURCE)}</p></div></section>`;
    }
    if (v.id === ANON_ID) {   // ปลาอานนท์: ถาวร อานสีเดียว · Siam Pass ฤดูกาล 2
      return `<section class="mount-side">${speedBox(v.speedPct)}
      <div class="mount-box"><p class="mount-skininfo"><b>${esc(ANON_NAME)}</b><br>สัตว์ขี่ถาวร · อานสีเดียว<br>ได้จาก: ${esc(ANON_SOURCE)}${v.owned ? "" : "<br>รับรางวัลแล้วกดใช้ไอเทมในกระเป๋า"}</p></div>
      ${v.owned ? "" : '<button class="mount-btn mount-wear" data-act="spass">ไปที่ Siam Pass</button>'}</section>`;
    }
    if (v.id === TURTLE_ID) {   // เต่า: ถาวร ผ้าอานสีเดียว
      return `<section class="mount-side">${speedBox(v.speedPct)}
      <div class="mount-box"><p class="mount-skininfo"><b>${esc(TURTLE_NAME)}</b><br>สัตว์ขี่ถาวร · ผ้าอานสีเดียว<br>ได้จาก: Siam Pass พรีเมียม ขั้น 1</p></div>
      ${v.owned ? "" : '<button class="mount-btn mount-wear" data-act="spass">ไปที่ Siam Pass</button>'}</section>`;
    }
    if (v.id === ROOSTER_ID) {   // ไก่: ไม่มีชุดอานหลายสี · แสดงวันหมดอายุ + ปุ่มเช่า/ต่ออายุ
      const exp = v.owned && !v.until ? "<b>ถาวร</b><br>ขี่ได้ตลอดไป"   // ไก่ถาวร (ร้านทอง 1,200 ทอง · 2026-11-02)
        : v.owned && v.until
        ? `<b>ใช้ได้ถึง ${esc(fmtUntil(v.until))}</b><br>เหลืออีก ${daysLeft(v.until)} วัน · ใช้ตั๋วเพิ่มเพื่อต่ออายุ`
        : v.until ? `<b>หมดอายุแล้ว</b><br>เมื่อ ${esc(fmtUntil(v.until))}` : "<b>ยังไม่มี</b><br>ร้านทอง: เช่า 7 วัน 300 · 14 วัน 550 · ถาวร 1,200 ทอง";
      return `<section class="mount-side">${speedBox(v.speedPct)}
      <h3 class="mount-h">ระยะเวลาเช่า</h3>
      <div class="mount-box"><p class="mount-skininfo">${exp}</p></div>
      <div class="mount-box"><p class="mount-skininfo"><b>${esc(ROOSTER_NAME)}</b><br>ได้จาก: ร้านทอง เช่า 7 วัน</p></div>
      <button class="mount-btn mount-wear" data-act="shop">${v.owned ? "ต่ออายุที่ร้านทอง" : "เช่าที่ร้านทอง"}</button></section>`;
    }
    const sel = selOf(), own = buffaloOwned(st), worn = (k: SaddleKey) => own && k === st.skin;
    const grid = SADDLE_KEYS.map((k) => {
      const has = hasSaddle(k), tag = worn(k) ? "ใส่อยู่" : has ? "มีแล้ว" : "ล็อก";
      return `<button class="mount-skin ${k === sel ? "mount-on" : ""} ${has ? "" : "mount-lock"}" data-skin="${k}"><div class="mount-pic"><canvas width="72" height="72" data-thumb="${k}"></canvas></div>${esc(SADDLE_NAMES[k])}<span class="mount-tag">${tag}</span></button>`;
    }).join("");
    let wearTxt = "สวมชุดอานนี้", wearDis = false, shop = false;
    if (!own) wearDis = true;
    else if (worn(sel)) { wearTxt = "ใส่อยู่แล้ว"; wearDis = true; }
    else if (!hasSaddle(sel)) { wearTxt = "ซื้อที่ร้านทอง"; shop = true; }
    return `<section class="mount-side">${speedBox(v.speedPct)}
      <h3 class="mount-h">ชุดอาน <small>เปลี่ยนแค่หน้าตา</small></h3>
      <div class="mount-skins">${grid}</div>
      <div class="mount-box"><p class="mount-skininfo"><b>${esc(SADDLE_NAMES[sel])}</b><br>ได้จาก: ${esc(saddleSource(sel))}</p></div>
      <button class="mount-btn mount-wear" data-act="${shop ? "shop" : "wear"}" ${wearDis ? "disabled" : ""}>${wearTxt}</button></section>`;
  };

  function render() {
    const inner = $<HTMLElement>(".mount-inner"), keepY = inner?.scrollTop ?? 0, keepX = $<HTMLElement>(".mount-list")?.scrollLeft ?? 0;
    const st = S.st;
    const body = !st || !S.ready
      ? `<div class="mount-inner mount-wait">${S.err ? "โหลดข้อมูลสัตว์ขี่ไม่สำเร็จ" : "กำลังโหลด..."}</div>`
      : `<div class="mount-inner">${stableView(st)}${stageView(st)}${sideView(st)}</div>`;
    ov.innerHTML = `<div class="mount-win" role="dialog" aria-label="สัตว์ขี่"><div class="mount-cream"></div><div class="mount-fr"></div>
      <div class="mount-plaque">สัตว์ขี่</div><button class="mount-close" data-act="close" aria-label="ปิด"></button>${body}<div class="mount-toast" role="status"></div></div>`;
    const ni = $<HTMLElement>(".mount-inner"); if (ni) ni.scrollTop = keepY;
    const nl = $<HTMLElement>(".mount-list"); if (nl) nl.scrollLeft = keepX;
    if (st && S.ready) {
      thumb($<HTMLCanvasElement>('canvas[data-thumb="1"]'), skinOf());
      thumb($<HTMLCanvasElement>('canvas[data-thumb="rooster"]'), "rooster");
      thumb($<HTMLCanvasElement>('canvas[data-thumb="turtle"]'), "turtle");
      thumb($<HTMLCanvasElement>('canvas[data-thumb="elephant"]'), "elephant");
      thumb($<HTMLCanvasElement>('canvas[data-thumb="monkey"]'), "monkey");
      thumb($<HTMLCanvasElement>('canvas[data-thumb="anon"]'), "anon");
      for (const k of SADDLE_KEYS) thumb($<HTMLCanvasElement>(`canvas[data-thumb="${k}"]`), k);
      const cv = $<HTMLCanvasElement>(".mount-stage canvas");
      cv?.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, f: S.face }; cv.setPointerCapture?.(e.pointerId); });
      startLoop();
    }
  }

  // ---------- เวที (สูตรเดียวกับ loop() ในหน้าออกแบบ) ----------
  function draw(t: number) {
    raf = 0;
    if (ov.hidden || !MT || !RJ || !S.st) return;
    const cv = $<HTMLCanvasElement>(".mount-stage canvas"); if (!cv) return;
    const X = cv.getContext("2d")!; X.imageSmoothingEnabled = false;
    const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
    const vid0 = viewId(S.st), tur = vid0 === TURTLE_ID && !!TT, ele = vid0 === ELEPHANT_ID && !!ET, mon = vid0 === MONKEY_ID && !!MK, an = vid0 === ANON_ID && !!AT, roo = (vid0 === ROOSTER_ID && !!RT) || tur || ele || mon || an, rt = tur ? TT : ele ? ET : mon ? MK : an ? AT : RT;   // roo = วางผู้ขี่แบบไก่ (ไก่/เต่า)
    const M: MountJson = roo && rt ? rt : MT;
    const W = M.cell, k = an ? (M as RoosterJson).scale ?? 1 : 1, T = an ? (M as RoosterJson).tex ?? W : W, face = FACES[S.face], { dir: bd, flip } = D8[face], kind = S.walk ? "walk" : "idle", key = `${kind}_${bd}`, n = M.frames[key] ?? 1;
    acc += dt * (S.walk ? 10 : 6); if (acc >= 1) { acc = 0; fi++; }
    const f = fi % n, Sc = SCALE;
    X.clearRect(0, 0, CW, CH);
    const ox = 210, oy = 352 - (hop > 0 ? Math.sin(hop * Math.PI) * 14 : 0); if (hop > 0) hop = Math.max(0, hop - dt * 2.2);
    X.fillStyle = an ? "rgba(0,0,0,.3)" : "rgba(0,0,0,.4)"; X.beginPath(); X.ellipse(ox, 354, an ? (ANON_SHADOW_RX[bd] ?? 24) * Sc : (bd === "E" ? 56 : 42) * (roo ? 0.7 : 1), an ? 5 * Sc : 9, 0, 0, 7); X.fill();
    const DW = W * k * Sc, mx = ox - DW / 2, my = oy - (M.feetY * k + (an ? ANON_LIFT : 0)) * Sc, row = M.rows[kind][bd], sheet = tur ? TUR_IMG : ele ? ELE_IMG : mon ? MON_IMG : an ? ANO_IMG : roo ? ROO_IMG : SHEETS.get(skinOf());
    const drawCell = (img: HTMLImageElement | null | undefined) => { if (!img) return; X.save(); if (an) { X.imageSmoothingEnabled = true; X.imageSmoothingQuality = "high"; } if (flip) { X.translate(mx * 2 + DW, 0); X.scale(-1, 1); } X.drawImage(img, f * T, row * T, T, T, mx, my, DW, DW); X.restore(); };   // ปลาอานนท์: ย่อแบบเรียบ
    drawCell(sheet);
    if (S.rider) {
      let rk = d.riderKey(); if (!riderOf(rk)) rk = "base_m";
      const rid = riderOf(rk), rimg = RIDERS.get(rk);
      if (rimg === undefined) { RIDERS.set(rk, null); void loadImg(`/sprites/mount/riders/${rk}.png`).then((i) => RIDERS.set(rk, i)); }
      if (rid && rimg) {
        // ไก่: ไม่ใช้ _sit_seat_offset / _idle_bob ของควาย · ค่าปรับผู้ขี่ใช้ของไก่ (rooster_mount.json)
        const sbv = roo ? undefined : RJ._sit_seat_offset[bd], sb = Array.isArray(sbv) ? sbv : [0, 0];
        const adv = (roo && rt ? rt._rider_seat_adjust : RJ._rider_seat_adjust)[`${tur ? "tur:" : ""}${rk}|${face}`], ad = Array.isArray(adv) ? adv : [0, 0];
        const bob = roo ? undefined : RJ._idle_bob[key]; const bobF = Array.isArray(bob) ? bob[f] ?? 0 : 0;
        const sx = M.seats[`idle_${bd}`][0][0], sy = M.seats[key][f][1] + bobF;
        const sxm = flip ? W - sx : sx, seatX = mx + (sxm * k + (flip ? -sb[0] : sb[0]) + ad[0]) * Sc, seatY = my + (sy * k + sb[1] + ad[1] + (bd === "S" && !an ? 4 : 0)) * Sc;
        const di = DI[bd], w = rid.w, ax = rid.ax[di], ct = rid.cut[di];
        const cx = seatX - ((flip ? w - ax : ax) - w / 2) * Sc, cy = seatY + Sc - (ct - w / 2) * Sc;
        X.save(); if (flip) { X.translate(cx * 2, 0); X.scale(-1, 1); } X.drawImage(rimg, 0, di * w, w, w, cx - (w * Sc) / 2, cy - (w * Sc) / 2, w * Sc, w * Sc); X.restore();
        if (roo && !tur && !an && rt && (rt.headOverlay?.dirs ?? ["S", "SE", "E", "SW", "W"]).includes(face)) drawCell(ele ? ELE_HEAD : mon ? MON_HEAD : ROO_HEAD);   // หัวไก่/หัวช้างทับผู้ขี่
      }
    }
    const de = $<HTMLElement>(".mount-dir"); if (de) de.textContent = `หันหน้า ${face}`;
    raf = requestAnimationFrame(draw);
  }
  const startLoop = () => { if (!raf) { last = 0; raf = requestAnimationFrame(draw); } };
  const stopLoop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; };

  window.addEventListener("pointermove", (e) => { if (!drag || ov.hidden) return; const dd = Math.round((e.clientX - drag.x) / 40); S.face = (((drag.f - dd) % 8) + 8) % 8; });
  window.addEventListener("pointerup", () => { drag = null; });
  window.addEventListener("pointercancel", () => { drag = null; });

  // ---------- ปุ่ม ----------
  ov.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    if (t === ov) { api.close(); return; }
    const a = t.closest<HTMLButtonElement>("[data-act]");
    if (a?.dataset.act === "close") { api.close(); return; }
    const st = S.st; if (!st) return;
    const rot = t.closest<HTMLElement>("[data-rot]"); if (rot) { S.face = (S.face + 8 + Number(rot.dataset.rot)) % 8; return; }
    const tg = t.closest<HTMLElement>("[data-tog]");
    if (tg) { if (tg.dataset.tog === "rider") S.rider = !S.rider; else S.walk = !S.walk; tg.classList.toggle("mount-on", tg.dataset.tog === "rider" ? S.rider : S.walk); return; }
    const lk = t.closest<HTMLElement>("[data-lock]"); if (lk) { toast(`${lk.dataset.lock} ยังไม่ได้ปลดล็อก`); return; }
    const cd = t.closest<HTMLElement>("[data-card]");
    if (cd) {   // กดการ์ด: ดูตัวนั้น · มีแล้ว = เลือกเป็นตัวหลัก (ขี่อยู่ = server สลับตัวทันที)
      const id: MountId = cd.dataset.card === ROOSTER_ID ? ROOSTER_ID : cd.dataset.card === TURTLE_ID ? TURTLE_ID : cd.dataset.card === ELEPHANT_ID ? ELEPHANT_ID : cd.dataset.card === MONKEY_ID ? MONKEY_ID : cd.dataset.card === ANON_ID ? ANON_ID : MOUNT_ID;
      S.view = id;
      if (rowOf(st, id).owned && id !== selId(st)) d.send({ t: "mount_select", id });
      render(); return;
    }
    const sk = t.closest<HTMLElement>("[data-skin]"); if (sk) { S.sel = sk.dataset.skin as SaddleKey; render(); return; }
    if (!a || a.disabled) return;
    const vid = viewId(st), vrow = rowOf(st, vid);
    if (a.dataset.act === "ride") {
      if (!vrow.owned) return;
      if (st.riding && vid === selId(st)) { d.send({ t: "mount_ride", on: false }); return; }
      if (vid !== selId(st)) d.send({ t: "mount_select", id: vid });
      if (!st.riding) d.send({ t: "mount_ride", on: true });
      return;
    }
    if (a.dataset.act === "main") { if (vrow.owned && vid !== selId(st)) d.send({ t: "mount_select", id: vid }); return; }
    if (a.dataset.act === "wear") { const k = selOf(); if (buffaloOwned(st) && hasSaddle(k) && k !== st.skin) d.send({ t: "mount_saddle", skin: k }); return; }
    if (a.dataset.act === "shop") { api.close(); d.openShop(); }
    if (a.dataset.act === "spass") { api.close(); document.dispatchEvent(new CustomEvent("open-spass")); }
  });
  // กันคีย์ไม่ให้ไปถึงเกมตอนโฟกัสอยู่ในหน้าต่าง · Esc ปิด
  ov.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape") api.close(); });
  ov.addEventListener("keyup", (e) => e.stopPropagation());
  window.addEventListener("keydown", (e) => { if (e.key === "Escape" && !ov.hidden) api.close(); });

  const api: MountWindowApi = {
    handle(m) {
      const prev = S.st, st = m.s;
      S.st = st;
      if (S.sel && !SADDLE_KEYS.includes(S.sel)) S.sel = null;
      if (ov.hidden) return;
      if (prev && S.ready && !prev.riding && st.riding) { S.rider = true; hop = 1; }   // ขึ้นขี่: โชว์ผู้ขี่ + เด้งเบา ๆ
      const selChanged = !!prev && S.ready && !!st.sel && prev.sel !== st.sel;
      if (selChanged && S.view === st.sel) S.view = null;   // เลือกตัวสำเร็จ: เวทีตามตัวที่เลือก
      render();   // render สร้าง toast ใหม่ จึงแจ้งหลัง render
      const nm = rowOf(st, selId(st)).name;
      if (prev && S.ready && prev.riding !== st.riding) toast(st.riding ? `ขึ้นขี่ ${nm}` : `ลงจากหลัง ${rowOf(prev, selId(prev)).name}`);
      else if (selChanged) toast(st.riding ? `สลับไปขี่ ${nm}` : `ตั้ง ${nm} เป็นตัวหลัก`);
      else if (prev && S.ready && prev.skin !== st.skin) toast(`เปลี่ยนชุดอานเป็น ${SADDLE_NAMES[st.skin]}`);
    },
    open() {
      ov.hidden = false; S.sel = null; S.view = null; S.err = false; render();
      d.send({ t: "mount_open" });
      if (!S.ready) void loadData().then(() => { S.ready = true; if (!ov.hidden) render(); }, () => { S.err = true; if (!ov.hidden) render(); });
    },
    close() { ov.hidden = true; drag = null; stopLoop(); },
    toggle() { if (ov.hidden) api.open(); else api.close(); },
    isOpen: () => !ov.hidden,
  };
  return api;
}
