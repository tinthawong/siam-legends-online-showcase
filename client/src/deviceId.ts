// รหัสเครื่อง (สุ่มครั้งแรกแล้วเก็บใน localStorage) — ส่งไปกับ /ws (?dv=) ให้ server ใช้ตรวจ "ชวนเพื่อนจากเครื่องเดียวกัน" (server/src/referral.ts)
// ไม่ใช่ข้อมูลส่วนตัว: เป็นเลขสุ่ม ล้างข้อมูลเว็บแล้วได้เลขใหม่ · เก็บไม่ได้ (โหมดส่วนตัว) = ใช้เลขชั่วคราวของแท็บนี้
const KEY = "slo_dev";
let mem = "";
const rand = (): string => {
  const a = new Uint8Array(12);
  try { crypto.getRandomValues(a); } catch { for (let i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256); }
  return Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
};
export function deviceId(): string {
  try {
    let v = localStorage.getItem(KEY);
    if (!v || !/^[A-Za-z0-9_-]{8,64}$/.test(v)) { v = rand(); localStorage.setItem(KEY, v); }
    return v;
  } catch { return (mem ||= rand()); }
}
