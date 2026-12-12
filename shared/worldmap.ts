// แผนที่โลก (โมเดลล้วน ไม่มี DOM/network): ข้อมูลโซนจาก shared/data/worldmap-zones.json (พิกัดอ้างอิงภาพขนาด `size`)
// · ตารางโซน → แมพจริง · สถานะจุดตามเลเวล/แมพปัจจุบัน (เกณฑ์เดียวกับต้นแบบ world_map_mock.html) · ปุ่ม "นำไป" ใช้ได้เมื่อไหร่
// "นำไป" ไม่ใช่ระบบข้ามหลายแมพ: ใช้ได้เฉพาะแมพที่ติดกัน (มีทางออกตรง) และมีแมพจริง — client เรียก goToExitTo(mapId) เดิมของเกม
import DATA from "./data/worldmap-zones.json";
import HEAVEN from "./data/heavenmap-zones.json";

export interface WorldZone {
  id: string;
  order: number;
  name: string;
  lv: [number, number];       // [เริ่ม, จบ] · จบ ≥ 999 = ไม่มีเพดาน
  x: number; y: number;       // พิกเซลบนภาพขนาด WORLD_MAP_SIZE
  lab: "b" | "t" | "l" | "r"; // ตำแหน่งป้ายชื่อ
  desc: string;
  hub?: boolean;              // เมืองหลัก (ไม่มีสถานะตามเลเวล)
}
export const WORLD_MAP_IMAGE: string = DATA.image;
export const WORLD_MAP_SIZE: readonly [number, number] = [DATA.size[0], DATA.size[1]];
export const WORLD_ZONES: readonly WorldZone[] = DATA.zones as WorldZone[];
export const zoneById = (id: string, a: Atlas = WORLD_ATLAS): WorldZone | undefined => a.zones.find((z) => z.id === id);

/** โซนบนแผนที่ → id แมพจริงในเกม (null = ยังไม่มีแมพ) · เพิ่มแมพใหม่ = แก้ตารางนี้ที่เดียว */
export const ZONE_MAP: Record<string, string | null> = {
  bay: "ban-pak-ao",
  paddy: "thung-na",
  mangrove: "pa-chai-len", peat: "peat", cave: "emerald-cave", fall: "rainforest-waterfall", red: "red-field", ruin: "lost-jungle-city", mist: "mist-mountain", naga: "naga-river", hima: "himmapan-forest", giant: "phu-pha-yak", rahu: "khao-rahu",
  city: "nakhon-suwan",
};
export const mapOfZone = (zoneId: string, a: Atlas = WORLD_ATLAS): string | null => a.zoneMap[zoneId] ?? null;
/** แมพย่อยในโซน (ไม่มีจุดบนแผนที่ของตัวเอง · วาปจากแผนที่ไม่ได้) → โซนที่อยู่ · ล็อบบี้ดันเจี้ยนอยู่ในนครสุวรรณ (2026-10-19) */
export const SUB_MAP_ZONE: Readonly<Record<string, string>> = { "dungeon-lobby": "city", "tower-lobby": "city", "pvp-arena": "city", "duel-1": "city", "duel-2": "city", "duel-3": "city", "siam-beach": "bay", "lotus-landing": "city", "sakura-garden": "city", "bamboo-lion": "city", "golden-lotus-marsh": "city", "golden-tree": "city", "flame-barge": "city", "asura-crystal": "city", "violet-storm": "city", "wind-gate": "city", "frost-isle": "city", "golden-falls": "city" };   // ลานบัวทิพย์/สวนซากุระทิพย์ = เกาะลอยเหนือนครสุวรรณ (เข้าทางเทพธิดา)   // หาดสยาม = แมพย่อยของโซนอ่าว (เดินจากบ้านปากอ่าว)

// ---------- แผนที่หลายแผ่น (atlas): แผนที่โลก / แผนที่สวรรค์ ----------
/** แผ่นแผนที่: ภาพ · ขนาดพิกัด · โซน · โซน → แมพจริง · แมพย่อย → โซน */
export interface Atlas { key: "world" | "heaven"; title: string; image: string; size: readonly [number, number]; zones: readonly WorldZone[]; zoneMap: Readonly<Record<string, string | null>>; sub: Readonly<Record<string, string>>; gate?: { x: number; y: number } }
export const WORLD_ATLAS: Atlas = { key: "world", title: "แผนที่โลก", image: "/ui/worldmap/world-map.webp", size: WORLD_MAP_SIZE, zones: WORLD_ZONES, zoneMap: ZONE_MAP, sub: SUB_MAP_ZONE };
/** แผนที่สวรรค์ (ผู้ใช้สั่ง 2026-10-30 "พอมาลานบัวทิพย์จะเป็นแมพนั้นในแผนที่"): โซน h1–h11 · null = ยังไม่มีแมพ */
export const HEAVEN_ZONE_MAP: Readonly<Record<string, string | null>> = Object.fromEntries((HEAVEN.zones as { id: string }[]).map((z) => [z.id, ({ h1: "lotus-landing", h2: "sakura-garden", h3: "bamboo-lion", h4: "golden-lotus-marsh", h5: "golden-tree", h6: "flame-barge", h7: "asura-crystal", h8: "violet-storm", h9: "wind-gate", h10: "frost-isle", h11: "golden-falls" } as Record<string, string>)[z.id] ?? null]));
export const HEAVEN_ATLAS: Atlas = { key: "heaven", title: "แผนที่สวรรค์", image: `/ui/worldmap/${HEAVEN.image}`, size: [HEAVEN.size[0], HEAVEN.size[1]], zones: HEAVEN.zones as WorldZone[], zoneMap: HEAVEN_ZONE_MAP, sub: {}, gate: HEAVEN.gate };
/** แผ่นที่เปิดเมื่อยืนอยู่แมพ mapId: แมพบนเกาะสวรรค์ = แผนที่สวรรค์ · ที่เหลือ = แผนที่โลก */
export const atlasOfMap = (mapId: string | null | undefined): Atlas => (mapId && Object.values(HEAVEN_ZONE_MAP).includes(mapId) ? HEAVEN_ATLAS : WORLD_ATLAS);
/** วาปไปแมพใดก็ได้ที่เปิดแล้วจากแผนที่โลก (ผู้ใช้สั่ง): เสียเบี้ยครั้งละเท่านี้ · server หักและตรวจเอง */
export const WARP_COST = 5_000;   // ผู้ใช้สั่ง 2026-10-18 (แก้เงินเฟ้อ · เดิม 100,000) · VIP ฟรี
/** แมพปลายทางที่วาปไปได้ (มีแมพจริงและเปิดแล้ว) */
export const warpMapIds = (): string[] => [...new Set(Object.values(ZONE_MAP).filter((m): m is string => !!m && !CLOSED_MAPS.has(m)))];
/** ตัดสินวาป (ฟังก์ชันล้วน): ใช้ทั้งปุ่มบนแผนที่และ server · ok = วาปได้ · reason = ข้อความเมื่อทำไม่ได้ */
export function warpDecision(to: string | null | undefined, here: string | null | undefined, money: number, vip = false): { ok: boolean; reason?: string } {
  if (!to || !warpMapIds().includes(to)) return { ok: false, reason: "แมพนี้ยังไม่เปิดให้วาป" };
  if (to === here) return { ok: false, reason: "คุณอยู่ที่แมพนี้แล้ว" };
  if (!vip && money < WARP_COST) return { ok: false, reason: `เบี้ยไม่พอ (ต้องใช้ ${WARP_COST.toLocaleString("en-US")} เบี้ย)` };
  return { ok: true };
}
/** แมพที่มีในเกมแล้วแต่ยังไม่เปิดให้ผู้เล่น (ไม่มีทางเข้า): ผูกกับโซนได้ ("คุณอยู่ที่นี่" ทำงาน) แต่ปุ่ม "นำไป" ขึ้น "ยังไม่เปิด" เสมอ แม้ภายหลังมีทางออกจากแมพอื่นมาถึง · เปิดจริง = เอา id ออกจากชุดนี้ */
export const CLOSED_MAPS: ReadonlySet<string> = new Set<string>();   // ว่าง = ทุกแมพเปิดแล้ว (pa-chai-len เปิดตอน C1 ที่ทุ่งนาเชื่อมเข้ามา) · แมพใหม่ที่ยังไม่มีทางเข้าให้ใส่ id ไว้ที่นี่
/** โซนของแมพ mapId (ไม่มี = null เช่นแมพที่ยังไม่ผูกกับแผนที่) */
export function zoneOfMap(mapId: string | null | undefined, a: Atlas = WORLD_ATLAS): WorldZone | null {
  if (!mapId) return null;
  const id = Object.keys(a.zoneMap).find((k) => a.zoneMap[k] === mapId) ?? a.sub[mapId];
  return (id && zoneById(id, a)) || null;
}

// ---------- สถานะจุดตามเลเวล ----------
export const FAR_GAP = 15;   // ยากเกินไป = เลเวลต่ำกว่าช่วงเริ่มของโซนเกิน 15
export type ZoneState = "cleared" | "now" | "next" | "far" | "hub";
export const STATE_LABEL: Record<Exclude<ZoneState, "hub">, string> = { cleared: "ผ่านแล้ว", now: "เลเวลเหมาะสม", next: "ยังไม่ถึงเลเวล", far: "ยากเกินไป" };
export const HERE_LABEL = "คุณอยู่ที่นี่";

/** สถานะตามเลเวลอย่างเดียว: เลเวลเกินช่วงจบ = ผ่านแล้ว · อยู่ในช่วง = เหมาะสม · ต่ำกว่าเริ่มเกิน 15 = ยากเกินไป · ที่เหลือ = ยังไม่ถึง */
export function zoneLevelState(z: WorldZone, level: number): ZoneState {
  if (z.hub) return "hub";
  const [a, b] = z.lv;
  return level > b ? "cleared" : level >= a ? "now" : a - level > FAR_GAP ? "far" : "next";
}
export interface ZoneStatus {
  state: ZoneState;        // ตามเลเวล (ใช้กำหนดสีจุด/เส้นทาง)
  here: boolean;           // แมพปัจจุบันอยู่ในโซนนี้ ("คุณอยู่ที่นี่" ทับป้ายสถานะ แต่ state ยังคงอยู่ใช้สีจุด)
  tag: string | null;      // ป้ายที่การ์ดโชว์: here > สถานะ · เมืองหลักที่ไม่ได้อยู่ที่นี่ = null
  warn: boolean;           // ป้ายเตือนสี (ยังไม่ถึง/ยากเกินไป)
}
export function zoneStatus(z: WorldZone, level: number, currentMapId: string | null | undefined, a: Atlas = WORLD_ATLAS): ZoneStatus {
  const state = zoneLevelState(z, level);
  const here = !!currentMapId && (mapOfZone(z.id, a) === currentMapId || a.sub[currentMapId] === z.id);
  if (here) return { state, here, tag: HERE_LABEL, warn: false };
  if (state === "hub") return { state, here, tag: null, warn: false };
  return { state, here, tag: STATE_LABEL[state], warn: state === "next" || state === "far" };
}
/** ข้อความช่วงเลเวลของโซน เช่น "Lv.1–12" · "Lv.200+" · เมืองหลัก = "เมืองหลัก" */
export const levelText = (z: WorldZone): string => (z.hub ? "เมืองหลัก" : z.lv[1] >= 999 ? `Lv.${z.lv[0]}+` : `Lv.${z.lv[0]}–${z.lv[1]}`);

// ---------- ปุ่ม "นำไป" ----------
/** กราฟแมพที่ "เปิดอยู่จริง": id แมพ → id แมพที่ติดกัน (ทางออกที่ปลายทางมีอยู่ในเกม) · maps = MAPS ของ shared/map.ts */
export function mapGraph(maps: Record<string, { exits: readonly { to: string }[] }>): Record<string, string[]> {
  const g: Record<string, string[]> = {};
  for (const [id, m] of Object.entries(maps)) g[id] = [...new Set(m.exits.map((e) => e.to).filter((to) => to in maps && to !== id))];
  return g;
}
/** แมพถัดไปบนเส้นทางที่สั้นที่สุดจาก from ไป to (เฉพาะแมพที่เปิด) · ไม่มีทาง/จุดเดียวกัน = null */
export function nextHop(graph: Record<string, string[]>, from: string, to: string): string | null {
  if (from === to || !(from in graph)) return null;
  const prev = new Map<string, string>([[from, ""]]);
  const q = [from];
  for (let i = 0; i < q.length; i++) {
    for (const n of graph[q[i]] ?? []) {
      if (prev.has(n)) continue;
      prev.set(n, q[i]);
      if (n === to) { let c = n; while (prev.get(c) !== from) c = prev.get(c)!; return c; }
      q.push(n);
    }
  }
  return null;
}
export interface GoDecision {
  enabled: boolean;
  label: string;                      // ข้อความบนปุ่ม
  reason: string | null;              // เหตุผลที่ปิดปุ่ม (null = ไม่ต้องแสดง/ใช้ได้)
  exitTo: string | null;              // ใช้ได้ → id แมพที่ส่งให้ goToExitTo
}
export const GO_LABEL = "นำไป (เดินอัตโนมัติ)";
/** ปุ่ม "นำไป" ของโซน zoneId เมื่อผู้เล่นอยู่แมพ currentMapId · ใช้ได้เฉพาะแมพที่ติดกันและมีแมพจริง (ไม่สร้างระบบข้ามหลายแมพ) */
export function goDecision(zoneId: string, currentMapId: string | null | undefined, graph: Record<string, string[]>, a: Atlas = WORLD_ATLAS): GoDecision {
  const off = (label: string, reason: string | null): GoDecision => ({ enabled: false, label, reason, exitTo: null });
  const z = zoneById(zoneId, a);
  if (!z) return off(GO_LABEL, "ไม่พบโซนนี้");
  const to = mapOfZone(zoneId, a);
  if (!to || !(to in graph)) return off(GO_LABEL, "ยังไม่เปิด");
  if (currentMapId === to) return off("อยู่ที่นี่แล้ว", null);
  if (CLOSED_MAPS.has(to)) return off(GO_LABEL, "ยังไม่เปิด");
  if (currentMapId && (graph[currentMapId] ?? []).includes(to)) return { enabled: true, label: GO_LABEL, reason: null, exitTo: to };
  const hop = currentMapId ? nextHop(graph, currentMapId, to) : null;
  if (hop) return { enabled: true, label: GO_LABEL, reason: null, exitTo: to };   // ข้ามหลายแมพ: ตัวเดินทางไล่ตามเส้นทางให้ (client/src/travel.ts)
  return off(GO_LABEL, "ยังไม่มีเส้นทาง");
}
