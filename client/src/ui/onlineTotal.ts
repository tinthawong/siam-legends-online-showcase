// จำนวนผู้เล่นออนไลน์ทั้งเซิร์ฟเวอร์ + ต่อช่อง (ChatHub ส่ง chat_online) — แถบสถานะ/ปุ่มช่องใช้ · null = ยังไม่ได้รับ
let total: number | null = null;
let perChannel: number[] | null = null;
let perMapCh: number[] | null = null;
export const setOnlineTotal = (n: number, ch?: number[], mc?: number[]) => {
  if (Number.isFinite(n) && n >= 0) total = Math.floor(n);
  perMapCh = Array.isArray(mc) ? mc.map((v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0)) : null;
  if (Array.isArray(ch)) perChannel = ch.map((v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0));
};
export const getOnlineTotal = (): number | null => total;
/** จำนวนคนในช่อง c (1..N) · ยังไม่รู้ = null */
export const getChannelCount = (c: number): number | null => (perChannel && c >= 1 && c <= perChannel.length ? perChannel[c - 1] : null);
/** จำนวนคนในช่อง c ของแมพที่เราอยู่ · ยังไม่รู้ = null */
export const getMapChannelCount = (c: number): number | null => (perMapCh && c >= 1 && c <= perMapCh.length ? perMapCh[c - 1] : null);
