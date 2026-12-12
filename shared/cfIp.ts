// ช่วง IP ของ Cloudflare (https://www.cloudflare.com/ips/) · คำขอที่ผ่านเมฆส้ม nginx เห็น IP ของ Cloudflare ไม่ใช่ของผู้เล่น
// ใช้แยกว่า IP ไหนเป็นของ Cloudflare (ห้ามใช้เป็น IP ผู้เล่น) และเชื่อ header cf-connecting-ip เฉพาะเมื่อมาจาก Cloudflare จริง
const V4 = ["173.245.48.0/20", "103.21.244.0/22", "103.22.200.0/22", "103.31.4.0/22", "141.101.64.0/18", "108.162.192.0/18", "190.93.240.0/20", "188.114.96.0/20",
  "197.234.240.0/22", "198.41.128.0/17", "162.158.0.0/15", "104.16.0.0/13", "104.24.0.0/14", "172.64.0.0/13", "131.0.72.0/22"];
const V6 = ["2400:cb00", "2606:4700", "2803:f800", "2405:b500", "2405:8100", "2c0f:f248"];   // /32 ทั้งหมด (เทียบ 2 กลุ่มแรก) · 2a06:98c0::/29 ตรวจแยก

const v4num = (ip: string): number | null => {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip);
  if (!m) return null;
  const p = m.slice(1).map(Number);
  return p.some((x) => x > 255) ? null : ((p[0] << 24) | (p[1] << 16) | (p[2] << 8) | p[3]) >>> 0;
};
const RANGES = V4.map((c) => { const [a, b] = c.split("/"); const bits = Number(b); return { base: v4num(a)!, mask: bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0 }; });

export function isCloudflareIp(raw: string): boolean {
  const ip = raw.trim().toLowerCase().replace(/^::ffff:/, "");
  const n = v4num(ip);
  if (n !== null) return RANGES.some((r) => ((n & r.mask) >>> 0) === ((r.base & r.mask) >>> 0));
  if (!ip.includes(":")) return false;
  const g = ip.split(":");
  if (V6.includes(`${g[0]}:${g[1]}`)) return true;
  return g[0] === "2a06" && (parseInt(g[1] || "0", 16) & 0xfff8) === 0x98c0;
}
