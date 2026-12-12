import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";

const clientDir = fileURLToPath(new URL(".", import.meta.url));
const repoRoot = fileURLToPath(new URL("..", import.meta.url));

/** รหัสรุ่นไฟล์เกม = แฮชเนื้อหา client/public ทั้งหมด → เปลี่ยนเฉพาะเมื่อมีไฟล์ภาพ/เสียงเปลี่ยนจริง
 *  (เดิมใช้เวลา build: deploy ทุกครั้ง URL ภาพทั้งเกมเปลี่ยน แคช Cloudflare/เบราว์เซอร์ว่างหมด โหลดเข้าแมพช้ามาก · 2026-10-21) */
function assetVersion(): string {
  const h = createHash("sha1"), pub = clientDir + "public/";
  const walk = (rel: string) => {
    for (const e of readdirSync(pub + rel, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const r = rel + e.name;
      if (e.isDirectory()) walk(r + "/");
      else { h.update(r + "|"); h.update(readFileSync(pub + r)); }
    }
  };
  walk("");
  return h.digest("hex").slice(0, 10);
}

/** แผ่นรวมภาพ (client/src/atlas/index.json · tools/pack_atlases.py) ต้องสร้างจากภาพปัจจุบัน: แฮชวิธีเดียวกับ src_hash ในสคริปต์
 *  ภาพในกลุ่มถูกแก้/เพิ่ม/ลบแต่ยังไม่รันสคริปต์ = หยุด build (กันเกมใช้ภาพเก่าจากแผ่นรวม) */
function checkAtlases(): void {
  const pub = clientDir + "public/";
  const idx = JSON.parse(readFileSync(clientDir + "src/atlas/index.json", "utf8")) as { groups: Record<string, { roots: string[]; src: string }> };
  const pngs = (rel: string): string[] => readdirSync(pub + rel, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? pngs(`${rel}/${e.name}`) : e.name.endsWith(".png") ? [`${rel}/${e.name}`] : []));
  const stale: string[] = [];
  for (const [name, g] of Object.entries(idx.groups)) {
    const h = createHash("sha1");
    for (const r of g.roots.flatMap(pngs).sort()) { h.update(r + "|"); h.update(readFileSync(pub + r)); }
    if (h.digest("hex").slice(0, 10) !== g.src) stale.push(name);
  }
  const npcDirs = readdirSync(pub + "sprites/npcs", { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => `npc-${e.name}`).filter((n) => !idx.groups[n]);
  if (stale.length || npcDirs.length) throw new Error(`แผ่นรวมภาพไม่ตรงกับภาพปัจจุบัน (${[...stale, ...npcDirs].join(", ")}) — รัน: python tools/pack_atlases.py`);
}
checkAtlases();

/** ประกาศในเกม: shared/data/announcements.json → dist/announce/news.json (หน้าต่างประกาศโหลดตอนเปิดเกม · แก้ไฟล์ใน dist บนเซิร์ฟได้โดยไม่ต้อง build ตัวเกมใหม่) */
const announceNews = {
  name: "announce-news",
  generateBundle(this: { emitFile(f: { type: "asset"; fileName: string; source: string }): string }) {
    this.emitFile({ type: "asset", fileName: "announce/news.json", source: readFileSync(repoRoot + "shared/data/announcements.json", "utf8") });
  },
};

export default defineConfig({
  root: clientDir,
  plugins: [announceNews],
  // รหัสรุ่นไฟล์เกม: ต่อท้าย URL ภาพพื้น/ของตั้ง (?v=) ให้เบราว์เซอร์โหลดใหม่เมื่อไฟล์เปลี่ยน — ไฟล์พวกนี้ชื่อเดิมแต่เนื้อหาเปลี่ยนได้ · บั๊ก 2026-10-19 นครสุวรรณใหม่แต่พื้นเก่าค้างแคช
  define: { __ASSET_V__: JSON.stringify(assetVersion()) },
  build: { outDir: "dist", emptyOutDir: true, chunkSizeWarningLimit: 2000, rollupOptions: { input: { index: clientDir + "index.html" } } },
  server: {
    host: true, // เปิดจากมือถือในวง LAN เดียวกันได้
    fs: { allow: [repoRoot] },
    proxy: {
      "/ws": { target: "ws://localhost:8787", ws: true },
      "/api": "http://localhost:8787",
    },
  },
});
