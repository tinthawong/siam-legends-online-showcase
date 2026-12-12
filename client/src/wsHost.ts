// ซ็อกเก็ตเกม/แชทต่อตรงเข้าเครื่อง VPS ไม่ผ่าน Cloudflare (ผู้ใช้สั่ง 2026-10-21: ปิงผ่าน Cloudflare กระตุก)
// ต่อตรงไม่สำเร็จ (ยังไม่เคยเปิดได้) = ใช้ทางเดิมผ่าน Cloudflare ตลอดแท็บนี้ · ?cfws = บังคับผ่าน Cloudflare (เทียบ/แก้ปัญหา)
export const DIRECT_WS_HOST = "ws.example.com";
export const DIRECT_WS_ENABLED = false;
const MAIN = /^(www\.)?siamlegendsonline\.com$/;
const KEY = "wsDirectFail";

let failed = false;
try { failed = sessionStorage.getItem(KEY) === "1"; } catch { /* ไม่มี storage */ }

/** ต้นทาง wss://host สำหรับเปิดซ็อกเก็ต */
export function wsBase(): string {
  const proto = location.protocol === "https:" ? "wss" : "ws";
  return `${proto}://${useDirect() ? DIRECT_WS_HOST : location.host}`;
}

export function useDirect(): boolean {
  if (!DIRECT_WS_ENABLED || failed || !MAIN.test(location.hostname)) return false;
  try { if (new URLSearchParams(location.search).has("cfws")) return false; } catch { /* ข้าม */ }
  return true;
}

/** ซ็อกเก็ตที่ต่อตรงปิดลงโดยยังไม่เคยเปิดได้ → ครั้งต่อไปผ่าน Cloudflare */
export function directFailed(url: string): void {
  if (!url.includes(`//${DIRECT_WS_HOST}/`)) return;
  failed = true;
  try { sessionStorage.setItem(KEY, "1"); } catch { /* ไม่มี storage */ }
  console.warn("[ws] ต่อตรงไม่ได้ ใช้ทางผ่าน Cloudflare แทน");
}
