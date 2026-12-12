// ย้ายโดเมน vps.siamlegendsonline.com → siamlegendsonline.com (เตรียม 2026-10-21)
// session ของ Supabase อยู่ใน localStorage แยกตามโดเมน: ย้ายเฉย ๆ = ทุกคนหลุดล็อกอิน และ Guest ที่ไม่ได้ผูก Google เข้าตัวละครเดิมไม่ได้อีก
// จึงส่ง refresh token ไปกับลิงก์ส่วน # (ไม่ถูกส่งถึงเซิร์ฟเวอร์ ไม่ลง log) → โดเมนใหม่ใช้ refreshSession รับ session ต่อ แล้วลบ # ออกจากแถบที่อยู่ทันที
// MOVE_TO = "" = ยังไม่ย้าย (ไม่ทำอะไร) · ตอนย้ายจริงตั้งเป็น "siamlegendsonline.com" แล้ว deploy
import type { SupabaseClient } from "@supabase/supabase-js";

export const MOVE_TO = "siamlegendsonline.com";
const OLD_HOST = "vps.siamlegendsonline.com";
const KEY = "sl_handoff";
const carry = (k: string, v: string) => !/^sb-/.test(k) && v.length <= 4000;   // ค่าตั้งเกมในเครื่อง (เสียง บอท ฯลฯ) ส่งตามไปด้วย · ไม่เอา session ของ Supabase / ค่าที่ใหญ่

/** อ่านแล้วลบ token ที่ส่งมาจากโดเมนเก่า (เรียกก่อน createClient) */
export function takeHandoff(): { rt: string; ls: Record<string, string> } | null {
  const h = new URLSearchParams(location.hash.slice(1));
  const rt = h.get(KEY);
  if (!rt) return null;
  history.replaceState(null, "", location.pathname + location.search);
  let ls: Record<string, string> = {};
  try { ls = JSON.parse(h.get("ls") ?? "{}"); } catch { /* ไม่มีค่าตั้ง */ }
  return { rt, ls };
}

/** โดเมนใหม่: รับ session ต่อจาก token + คืนค่าตั้งในเครื่อง (ทับเสมอ: ค่าที่ผู้เล่นใช้จริงอยู่โดเมนเก่า · เข้าโดเมนใหม่ตรง ๆ ก่อน = ได้ค่าเริ่มต้น) */
export async function applyHandoff(sb: SupabaseClient, ho: { rt: string; ls: Record<string, string> }): Promise<void> {
  for (const [k, v] of Object.entries(ho.ls)) { try { if (carry(k, v)) localStorage.setItem(k, v); } catch { /* ไม่มี storage */ } }
  if (ho.rt === "-") return;
  const { data } = await sb.auth.getSession();
  if (data.session) return;   // ล็อกอินโดเมนใหม่อยู่แล้ว ไม่ทับ
  await sb.auth.refreshSession({ refresh_token: ho.rt }).catch(() => undefined);
}

/** โดเมนเก่า: ส่งไปโดเมนใหม่พร้อม session · คืน true = กำลังเปลี่ยนหน้า (หยุดโหลดเกม) */
export async function redirectIfMoved(sb: SupabaseClient): Promise<boolean> {
  if (!MOVE_TO || location.hostname !== OLD_HOST) return false;
  if (new URLSearchParams(location.search).has("stay")) return false;   // ?stay = อยู่โดเมนเก่า (เทียบความลื่นกับโดเมนใหม่)
  const { data } = await sb.auth.getSession();
  const h = new URLSearchParams();
  h.set(KEY, data.session?.refresh_token ?? "-");   // "-" = ไม่ได้ล็อกอิน ส่งแค่ค่าตั้ง
  const ls: Record<string, string> = {};
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!, v = localStorage.getItem(k) ?? ""; if (carry(k, v)) ls[k] = v; } } catch { /* ไม่มี storage */ }
  h.set("ls", JSON.stringify(ls));
  location.replace(`https://${MOVE_TO}/play${location.search}#${h.toString()}`);
  return true;
}
