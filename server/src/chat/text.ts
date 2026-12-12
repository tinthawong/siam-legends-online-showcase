// ประมวลผลข้อความแชท (ฟังก์ชันล้วน ไม่แตะ Cloudflare จึงเทสต์ได้) — normalize / ตรวจลิงก์ / กรองคำหยาบ / แท็ก

// อักขระล่องหน/ควบคุม: ควบคุม C0/C1, soft hyphen, zero-width, bidi, word joiner, BOM, Mongolian vowel sep, variation selectors, tag chars
const INVISIBLE = /[\u0000-\u001f\u007f-\u009f\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180b-\u180e\u200b-\u200f\u202a-\u202e\u2060-\u206f\u3164\ufe00-\ufe0f\ufeff\uffa0\u{e0000}-\u{e007f}]/gu;
// ตัวประสมไทย: ั ิ-ฺ ็-๎ (สระบน/ล่าง วรรณยุกต์ ฯลฯ)
const THAI_MARK = /[\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]/;
const THAI_TONE = /[\u0e48-\u0e4c]/g;   // ไม้เอก โท ตรี จัตวา ทัณฑฆาต (ใช้ตัดตอนจับคู่คำหยาบ)

/** normalize ข้อความที่จะแสดง: NFC, ตัดอักขระควบคุม/ล่องหน, ยุบตัวประสมไทยซ้อนผิดปกติ, ยุบช่องว่าง, ตัดหัวท้าย */
export function normalize(input: string): string {
  let s = input.normalize("NFC").replace(INVISIBLE, "");
  // ตัวประสมไทยติดกัน: ตัวเดิมซ้ำให้เหลือตัวเดียว และติดกันเกิน 2 ตัว (สระ+วรรณยุกต์) ตัดส่วนที่เกิน
  let out = "", run = 0, prev = "";
  for (const ch of s) {
    if (THAI_MARK.test(ch)) {
      if (ch === prev) continue;
      if (++run > 2) continue;
    } else run = 0;
    out += ch; prev = ch;
  }
  return out.replace(/[\s\u00a0\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]+/g, " ").trim();
}

const THAI_DIGITS = "๐๑๒๓๔๕๖๗๘๙";
/** แปลงเลขไทยเป็นอารบิก + ตัวพิมพ์เล็ก (ใช้ตอนตรวจ ไม่ใช้แสดง) */
const fold = (s: string) => s.toLowerCase().replace(/[๐-๙]/g, (d) => String(THAI_DIGITS.indexOf(d)))
  .replace(/[\uff01-\uff5e]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));   // ตัวเต็มความกว้าง → ปกติ

// ---------------------------------------------------------------- ลิงก์/ช่องทางติดต่อภายนอก
const TLDS = "com|net|org|co|th|xyz|info|biz|io|me|tv|cc|us|in|ru|cn|jp|kr|app|site|online|store|shop|top|club|link|live|vip|asia|dev|gg|ly|to|fm|be|ws|bet|win|fun|pro|cloud|page";
const LINE_WORDS = ["lineid", "line:", "ไลน์ไอดี", "ไอดีไลน์", "ไลน์:", "แอดไลน์", "addline", "line@", "@line", "ติดต่อไลน์", "ทักไลน์", "ไลน์ผม", "ไลน์หนู", "id line", "lineofficial"];
const SOCIAL_WORDS = ["facebook", "เฟสบุ๊ค", "เฟซบุ๊ก", "instagram", "telegram", "เทเลแกรม", "discord.gg", "wa.me", "t.me", "whatsapp", "tiktok"];

export function hasExternalContact(raw: string): boolean {
  const s = fold(raw.normalize("NFC").replace(INVISIBLE, ""));
  // 1) URL / www
  if (/(?:https?|ftp):\/\/|\bwww\s*[.\u3002]/.test(s) || /\bhttps?\s*:/.test(s)) return true;
  // 2) แปลงรูปแบบแอบ: (dot) [.] "จุด" "dot" และตัดช่องว่างรอบจุด แล้วหา โดเมน.tld
  const dotted = s
    .replace(/[\(\[\{<]\s*(?:dot|\.|จุด)\s*[\)\]\}>]/g, ".")
    .replace(/\s+(?:dot|d0t|จุด)\s+/g, ".")
    .replace(/[,\u3002\uff0e\u2024]/g, ".")
    .replace(/\s*\.\s*/g, ".");
  if (new RegExp(String.raw`[a-z0-9\u0e01-\u0e5b-]{2,}\.(?:${TLDS})(?![a-z0-9])`).test(dotted)) return true;
  // ตัวอักษรเว้นวรรค/คั่นทีละตัว เช่น "w w w . x y z . c o m" → รวมตัวอักษรแล้วหาซ้ำ
  const squashed = dotted.replace(/(?<=[a-z0-9])[\s_\-*]+(?=[a-z0-9])/g, "");
  if (new RegExp(String.raw`[a-z0-9-]{2,}\.(?:${TLDS})(?![a-z0-9])`).test(squashed) || /\bwww\./.test(squashed)) return true;
  // 3) คำชวนไปช่องทางอื่น (เทียบแบบตัดช่องว่าง/เครื่องหมาย)
  const key = s.replace(/[\s_\-.*'"`~|\\/]+/g, "");
  for (const w of [...LINE_WORDS, ...SOCIAL_WORDS]) if (key.includes(w.replace(/[\s_\-.*]+/g, ""))) return true;
  if (/\bline\s*(?:id|:|@)/.test(s) || /(?:^|\s)(?:ไอดี|id)\s*(?:ไลน์|line)/.test(s)) return true;
  // 4) เบอร์โทร: 0/66 ตามด้วย 8/9 หลัก (คั่นด้วยเว้นวรรค - . _ ได้) หรือเลขติดกัน ≥ 10 หลัก
  if (/(?:\+?66|0)[\s\-._]*[2-9](?:[\s\-._]*\d){7,8}/.test(s)) return true;
  if (/\d{10,}/.test(s)) return true;
  if (/(?:\d[ \-._]){9,}\d/.test(s)) return true;   // เลขล้วนคั่นทีละหลัก เช่น 0 8 1 2 3 4 5 6 7 8
  return false;
}

// ---------------------------------------------------------------- คำหยาบ
/** คีย์สำหรับจับคู่: ตัดทุกอย่างที่ไม่ใช่ตัวอักษร (ช่องว่าง ตัวเลข เครื่องหมาย) ตัดวรรณยุกต์ ยุบตัวอักษรซ้ำติดกัน — คืนตำแหน่งในข้อความต้นฉบับด้วย */
export function matchKey(text: string): { key: string; map: number[] } {
  let key = "", prev = ""; const map: number[] = [];
  let i = 0;
  for (const ch0 of text.normalize("NFC")) {
    const idx = i; i += ch0.length;
    const ch = fold(ch0.replace(INVISIBLE, "").replace(THAI_TONE, ""));
    if (!ch || !/[\p{L}\p{M}]/u.test(ch)) continue;
    if (ch === prev) continue;
    key += ch; prev = ch; map.push(idx);
    for (let k = 1; k < ch.length; k++) map.push(idx);
  }
  return { key, map };
}

export class BadWordFilter {
  private words: string[];
  private allow: string[];
  /** allow = คำปกติที่มีคำต้องห้ามซ่อนอยู่ (เช่น หีบ ↔ หี) · คำต้องห้ามที่อยู่ภายในคำเหล่านี้ไม่ถูกกรอง */
  constructor(list: string[], allow: string[] = []) {
    this.words = [...new Set(list.map((w) => matchKey(w).key).filter((k) => k.length >= 2))].sort((a, b) => b.length - a.length);
    this.allow = [...new Set(allow.map((w) => matchKey(w).key).filter((k) => k.length >= 2))];
  }
  /** คืนข้อความหลังแทนคำหยาบด้วย mask (ถ้าไม่เจอ = null) */
  mask(text: string, mask: string): string | null {
    const { key, map } = matchKey(text);
    const spans: [number, number][] = [];
    const ok: [number, number][] = [];   // ช่วงของคำปกติใน key
    for (const w of this.allow) { let at = 0; while ((at = key.indexOf(w, at)) >= 0) { ok.push([at, at + w.length]); at += 1; } }
    for (const w of this.words) {
      let at = 0;
      while ((at = key.indexOf(w, at)) >= 0) {
        if (ok.some(([a, b]) => a <= at && at + w.length <= b)) { at += 1; continue; }
        const start = map[at], endIdx = at + w.length - 1;
        let end = nextIndex(text, map[endIdx]);
        const last = key[endIdx];   // ตัวอักษรท้ายคำที่พิมพ์ซ้ำ (เหี้ยยยย) ปิดรวมไปด้วย
        while (end < text.length) { const ch = String.fromCodePoint(text.codePointAt(end)!); if (fold(ch.replace(THAI_TONE, "")) !== last) break; end = nextIndex(text, end); }
        spans.push([start, end]);
        at += w.length;
      }
    }
    if (!spans.length) return null;
    spans.sort((a, b) => a[0] - b[0]);
    const merged: [number, number][] = [];
    for (const s of spans) { const l = merged[merged.length - 1]; if (l && s[0] <= l[1]) l[1] = Math.max(l[1], s[1]); else merged.push([...s] as [number, number]); }
    let out = "", pos = 0;
    for (const [a, b] of merged) { out += text.slice(pos, a) + mask; pos = b; }
    return out + text.slice(pos);
  }
  has(text: string): boolean { return this.mask(text, "") !== null; }
}
/** ปลายช่วง = ตำแหน่งตัวอักษรที่จับคู่ + ความยาวตัวนั้น + ตัวประสม/วรรณยุกต์ที่ตามมา */
function nextIndex(text: string, idx: number): number {
  let j = idx + 1;
  const cp = text.codePointAt(idx);
  if (cp !== undefined && cp > 0xffff) j = idx + 2;
  while (j < text.length && (THAI_MARK.test(text[j]) || THAI_TONE.test(text[j]) || /[\u200b-\u200f\u2060\ufeff]/.test(text[j]))) { THAI_TONE.lastIndex = 0; j++; }
  THAI_TONE.lastIndex = 0;
  return j;
}

// ---------------------------------------------------------------- แท็ก @ชื่อ
/** หา @ชื่อ ทั้งหมดในข้อความ (ชื่อตามกติกา NAME_RE: ไทย/อังกฤษ/ตัวเลข/_ 2–16 ตัว) */
export function mentionNames(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/@([\p{L}\p{M}\p{N}_]{2,16})/gu)) out.push(m[1]);
  return [...new Set(out)];
}

// ---------------------------------------------------------------- โทเค็นไอเทม [#1] [#2]
export const ITEM_TOKEN = /\[#([1-9])\]/g;
export const itemTokenIndexes = (text: string): number[] => [...text.matchAll(ITEM_TOKEN)].map((m) => Number(m[1]) - 1);
export const stripItemTokens = (text: string): string => text.replace(ITEM_TOKEN, " ");
