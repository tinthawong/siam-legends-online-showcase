// ตรรกะหน้าต่างประกาศข่าวสาร (ไม่แตะ DOM · ทดสอบได้: tools/test_announce_window.ts)
// ข้อมูล = shared/data/announcements.json (ทีมงานแก้ไฟล์นี้ · build แล้วออกเป็น /announce/news.json ให้เกมโหลดตอนเปิด
//   แก้ news.json บนเซิร์ฟได้เลยโดยไม่ต้องอัปเดตตัวเกม · โหลดไม่ได้ = ใช้ชุดที่ติดมากับตัวเกม)

export type AnnCat = "ev" | "up" | "nt";
export type AnnTag = "up" | "ev" | "mt" | "nw" | "fx" | "nt";
/** หนึ่งประกาศในไฟล์ · banner = ชื่อไฟล์ใน /ui/announce/banners/ หรือพาธเต็ม (ขึ้นต้น /) · go = ปุ่มไปหน้าต่างในเกม */
/** tab = ช่องเดิมของไฟล์ (ไม่ใช้จัดแท็บแล้ว) · tag = ประเภท → แท็บและป้าย (catOf)
 *  need = ประกาศของระบบที่ต้องเปิดในเกมก่อนจึงแสดง (ui/announceFeatures.ts · ไม่รู้จัก = ซ่อน) · go.map = แมพที่ปุ่ม open-worldmap เลื่อนไป */
export interface Notice {
  id: string; tab: "up" | "ev" | "mt" | "nt"; tag: AnnTag; title: string; date: string;
  ver?: string; sub?: string; body: string; banner?: string; need?: string; go?: { label: string; event: string; map?: string; cat?: string; page?: string };
  /** id ประกาศที่มาแทน: ประกาศนั้นแสดงอยู่เมื่อไร อันนี้ซ่อนเอง (ทีเซอร์ → ประกาศเปิดตัว · ผู้ใช้สั่ง 2026-11-06) */
  hideAfter?: string;
  /** 1 = ป้าย NEW ค้างตลอด (ไม่หายแม้อ่านแล้ว · แพ็ก announce_1127) · ไม่มี = ไม่ขึ้น NEW (ตัวเลขแดงบนแท็บยังนับยังไม่อ่านเหมือนเดิม) */
  isNew?: number;
}

/** go.event พิเศษ: เปิดเพจ Facebook ในแท็บใหม่ · ปุ่ม "รับทราบ" ด้านล่างเปลี่ยนเป็นปุ่มนี้ตอนเลือกประกาศนั้น (ไม่มีปุ่มในเนื้อหาซ้ำ · ผู้ใช้สั่ง 2026-11-06 ทีเซอร์คอสตูม) */
export const FB_EVENT = "open-facebook";
/** เหตุการณ์ที่เปิดหน้าต่างในเกมได้จริง (มีตัวฟังใน main.ts) · ปุ่ม cta แสดงเฉพาะเหตุการณ์ในรายการนี้ */
export const ANN_EVENTS: ReadonlySet<string> = new Set([
  "open-referral", "open-dungeon", "open-spass", "open-hw-event", "open-friends", "open-mount",
  "open-mall", "open-daily", "open-gacha", "open-cardgacha", "open-topup", "open-achievement", "open-siampack",
  "open-book", "open-bot-settings", "open-worldmap", "open-mail", "open-smith", "open-duel",
  "open-rebirth", "open-loy-event", "open-tsmith",
  "open-siege",   // ข่าวเปิดศึกชิงเมือง (guildwar_open): go.page "reg" = เปิดแท็บลงชื่อ
  "go-heaven4",
  "go-arena",   // ข่าวเปิดแมพนัว (arena_open · 2026-12-08): วาปเข้าแมพนัว (server ตรวจเลเวล)
  "go-map", "go-potion-shop", "open-tower-rewards",   // ข่าว 27 พ.ย. (announce_1127): วาปไปแมพตาม go.map · ไปร้านยาแล้วเลื่อนไปยาใหม่   // ข่าว 24 พ.ย. (announce_1124): ไปบึงบัวมังกรทอง (ต้องจุติ 1)   // ข่าว 18 พ.ย. (announce_1118): หน้าจุติ · กิจกรรมลอยกระทง (page topup = แท็บโปรเติม) · เดินไปยักษ์ช่างทอง
  FB_EVENT,
]);
export const goOk = (n: Notice): boolean => !!n.go && typeof n.go.label === "string" && ANN_EVENTS.has(n.go.event) && (n.go.map === undefined || typeof n.go.map === "string") && (n.go.cat === undefined || typeof n.go.cat === "string") && (n.go.page === undefined || typeof n.go.page === "string");
/** ประกาศที่แสดงได้: ไม่มี need หรือระบบนั้นเปิดแล้ว (has) · ระบบยังไม่เปิด = ไม่อยู่ในรายการ ไม่นับยังไม่อ่าน ไม่ถูกติ๊กอ่านแล้ว (เปิดระบบทีหลัง = ขึ้น NEW เอง) */
export function visibleNotices(list: readonly Notice[], has: (need: string) => boolean): Notice[] {
  const on = list.filter((n) => !n.need || has(n.need)), ids = new Set(on.map((n) => n.id));
  return on.filter((n) => !n.hideAfter || !ids.has(n.hideAfter));
}

/** แท็บ 2×2 ตามแพ็ก: ทั้งหมด / กิจกรรม / อัปเดต / ประกาศ (ไม่มีแท็บซ่อมบำรุงแยก) */
export const ANN_TABS: readonly [string, string][] = [["all", "ทั้งหมด"], ["ev", "กิจกรรม"], ["up", "อัปเดต"], ["nt", "ประกาศ"]];
/** ประเภทจากป้ายเดิม (แพ็ก "แปลงประกาศเดิมในระบบ"): อัปเดต/แก้บั๊ก → อัปเดต · กิจกรรม/ใหม่ (Siam Pass, รางวัล) → กิจกรรม · ซ่อมบำรุง/ประกาศทั่วไป → ประกาศ */
export const catOf = (n: Notice): AnnCat => (n.tag === "up" || n.tag === "fx" ? "up" : n.tag === "ev" || n.tag === "nw" ? "ev" : "nt");
const CAT_TEXT: Record<AnnCat, string> = { ev: "กิจกรรม", up: "อัปเดต", nt: "ประกาศ" };
export const tagText = (n: Notice): string => CAT_TEXT[catOf(n)];

/** วันตามเวลาไทย (UTC+7) "YYYY-MM-DD" · ใช้กับ "ไม่แสดงอีกวันนี้" (หมดตอนเที่ยงคืนไทย ไม่ขึ้นกับโซนเวลาเครื่อง) */
export const thaiDay = (now: number): string => new Date(now + 7 * 3_600_000).toISOString().slice(0, 10);
/** เด้งเองตอนเข้าเกมทุกครั้ง เว้นวันนี้ (เวลาไทย) ติ๊ก "ไม่แสดงอีกวันนี้" ไว้ · ไม่มีประกาศ = ไม่เด้ง */
export const shouldAutoPop = (count: number, hideDay: string | null, now: number): boolean => count > 0 && hideDay !== thaiDay(now);

export const unreadIds = (list: readonly Notice[], read: ReadonlySet<string>): string[] => list.filter((n) => !read.has(n.id)).map((n) => n.id);
export function tabCounts(list: readonly Notice[], read: ReadonlySet<string>): Record<string, number> {
  const c: Record<string, number> = { all: 0, ev: 0, up: 0, nt: 0 };
  for (const n of list) if (!read.has(n.id)) { c.all++; c[catOf(n)]++; }
  return c;
}
export const inTab = (n: Notice, tab: string): boolean => tab === "all" || catOf(n) === tab;
/** ประกาศที่เลือกตอนเปิด: ที่ยังไม่อ่านอันแรก ไม่มีก็อันแรกสุด */
export const firstPick = (list: readonly Notice[], read: ReadonlySet<string>): string | null => (list.find((n) => !read.has(n.id)) ?? list[0])?.id ?? null;

/** ตรวจ/กรองไฟล์ประกาศ (จากเซิร์ฟ) · รายการไม่ครบช่องจำเป็นถูกข้าม · id ซ้ำเอาอันแรก */
export function parseNotices(raw: unknown): Notice[] | null {
  const items = (raw as { items?: unknown } | null)?.items;
  if (!Array.isArray(items)) return null;
  const seen = new Set<string>(), out: Notice[] = [];
  for (const x of items as Partial<Notice>[]) {
    if (!x || typeof x.id !== "string" || !x.id || typeof x.title !== "string" || typeof x.body !== "string" || seen.has(x.id)) continue;
    seen.add(x.id);
    const tag = (["up", "ev", "mt", "nw", "fx", "nt"] as const).find((t) => t === x.tag) ?? "nt";
    if (x.need !== undefined && typeof x.need !== "string") continue;
    if (x.hideAfter !== undefined && typeof x.hideAfter !== "string") continue;   // need ผิดรูป = ไม่รู้ว่าผูกกับระบบไหน → ไม่แสดง
    out.push({ ...x, tab: x.tab === "ev" || x.tab === "up" || x.tab === "mt" || x.tab === "nt" ? x.tab : "nt", tag, date: typeof x.date === "string" ? x.date : "" } as Notice);
  }
  return out;
}

export const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
/** พาธภาพแบนเนอร์ที่ปลอดภัย: ชื่อไฟล์ล้วน → /ui/announce/banners/<ชื่อ> (.jpg/.png ในไฟล์ตัวอย่าง = .webp ที่แปลงแล้ว) · พาธเต็มขึ้นต้น / ใช้ตามนั้น */
export function bannerUrl(b: string | undefined): string | null {
  if (!b) return null;
  if (/^[a-z0-9_-]+\.(webp|png|jpg)$/i.test(b)) return `/ui/announce/banners/${b.replace(/\.(png|jpg)$/i, ".webp")}`;
  if (/^\/[A-Za-z0-9_\-/]+\.(webp|png|jpg)$/.test(b) && !b.includes("//")) return b;
  return null;
}
const iconUrl = (i: string): string | null => {
  const m = /^([a-z0-9_-]+)(\.(png|webp))?$/i.exec(i);
  return m ? `/ui/announce/icons/${m[1]}.webp` : null;
};

/** เนื้อหาประกาศ (ข้อความถูก escape ทั้งหมด):
 *  "# หัวข้อ" = หัวข้อย่อย · "- ข้อความ" = รายการ · "| ช่อง | ช่อง |" = แถวตาราง · **ตัวหนา**
 *  "<rewards>[["gold","ทอง 300"],["xexp","บัตร x2 EXP"]]</rewards>" ทั้งบรรทัด = แถวไอคอนรางวัล (ไอคอนใน /ui/announce/icons/) · บรรทัดอื่น = ย่อหน้า */
export function bodyHtml(body: string): string {
  const out: string[] = []; let open: "" | "ul" | "table" = "";
  const inl = (t: string) => esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
  const to = (k: "" | "ul" | "table") => { if (open === k) return; if (open) out.push(`</${open}>`); if (k) out.push(k === "table" ? '<table class="an-tb">' : "<ul>"); open = k; };
  for (const raw of body.split("\n")) {
    const l = raw.trim();
    const rw = /^<rewards>(.*)<\/rewards>$/.exec(l);
    if (rw) {
      to("");
      let arr: unknown = null; try { arr = JSON.parse(rw[1]); } catch { /* ไม่ใช่ JSON = ข้าม */ }
      if (Array.isArray(arr)) out.push(`<div class="an-rw">${arr.filter((r): r is [string, string] => Array.isArray(r) && typeof r[0] === "string" && typeof r[1] === "string").map(([i, t]) => { const u = iconUrl(i); return `<div class="an-ri"><span class="an-ric">${u ? `<img src="${u}" alt="">` : ""}</span><span>${inl(t)}</span></div>`; }).join("")}</div>`);
      continue;
    }
    if (l.startsWith("- ")) { to("ul"); out.push(`<li>${inl(l.slice(2))}</li>`); continue; }
    if (l.startsWith("|")) { to("table"); out.push(`<tr>${l.replace(/^\||\|$/g, "").split("|").map((c) => `<td>${inl(c.trim())}</td>`).join("")}</tr>`); continue; }
    to("");
    if (l.startsWith("# ")) out.push(`<h3>${inl(l.slice(2))}</h3>`);
    else if (l) out.push(`<p>${inl(l)}</p>`);
  }
  to("");
  return out.join("");
}
