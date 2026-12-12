// ตัวต่อหน้าต่างดันเจี้ยน (dungeonWindow.ts · แพ็กดีไซน์ 2026-11-03) เข้าเกม: เปิดจากปุ่ม "ดันเจี้ยน" ในเมนูเพิ่มเติม (เหตุการณ์ open-dungeon)
// ที่นี่แค่ส่งคำขอ/ส่งต่อสถานะ · server ตัดสินทุกอย่าง (อยู่ล็อบบี้ไหม · เลเวล · สิทธิ์วันนี้ · ห้อง · รางวัล)
// ลำดับ: นอกล็อบบี้กด "เข้าดันเจี้ยน" = วาปไปล็อบบี้ (เปิดหน้าต่างต่อให้เมื่อถึง) · ในล็อบบี้ = "เริ่มดันเจี้ยน (ระดับ)"
import type { DgwDungeon, DgwMember, DgwPerson, DgwState, DungeonWindow } from "./dungeonWindow";
import type { ClientMsg, FriendView, GuildMemberView, PartyView, ServerMsg } from "../../../shared/protocol";
import { DUNGEON_DEFS } from "../../../shared/dungeon";
import { MOBS } from "../../../shared/game";

const A = "/ui/dungeon2";
export const DG_LOBBY = "dungeon-lobby";
const tiersOf = (k: string) => (DUNGEON_DEFS[k]?.tiers ?? []).filter((t) => t.open).map((t) => ({ key: t.key, label: t.label, lv: t.minLevel }));
export const DG_LIST: DgwDungeon[] = [
  { id: "mirror", name: DUNGEON_DEFS.mirror.name, boss: "จอมพลออร์คผลึกกระจก", tiers: tiersOf("mirror"), splash: `${A}/art/maya_splash.webp`, thumb: `${A}/art/x_bs_maya.webp`, exp: true, fp: "50% 8%" },
  { id: "tiger", name: DUNGEON_DEFS.tiger.name, boss: "เจ้าพยัคฆ์ยันต์ทอง", tiers: tiersOf("tiger"), splash: `${A}/art/tiger_splash.webp`, thumb: `${A}/art/x_bs_tiger.png`, exp: false, fp: "50% 25%" },
  // แพ็ก dungeon_ui_v3 (2026-11-13 · ชาละวันเปิด 2026-11-14 แพ็ก dungeon_chalawan): ชาละวัน + ปู่ร้อยพระ ป้าย "ใหม่"
  { id: "chalawan", name: DUNGEON_DEFS.chalawan.name, boss: "พญาชาละวัน", tiers: tiersOf("chalawan"), splash: `${A}/art/chalawan_splash.webp`, thumb: `${A}/art/x_bs_chalawan.png`, exp: false, fp: "60% 35%", tag: "new" },
  { id: "puroi", name: DUNGEON_DEFS.puroi.name, boss: "ปู่ร้อยพระ", tiers: tiersOf("puroi"), splash: `${A}/art/puroi_splash.webp`, thumb: `${A}/art/x_bs_puroi.png`, exp: false, fp: "78% 15%", tag: "new" },
  // แพ็ก 03 dungeon_select (2026-11-17): สระอโนดาตต้องสาป รายการที่ 5 ป้าย "ใหม่" · ไม่ต้องจุติ (ผู้ใช้สั่ง 2026-11-18) · วันละ 3 รอบ (shared/anodat.ts)
  { id: "anodat", name: DUNGEON_DEFS.anodat.name, boss: "พญามกรบัว", tiers: tiersOf("anodat"), splash: `${A}/art/anodat_splash.webp`, thumb: `${A}/art/x_bs_makara.png`, exp: false, fp: "72% 40%", tag: "new",
    pre: "Lv.250 ขึ้นไป", chips: ["แดนสวรรค์ · ไม่จำกัดรอบ", "ชนะได้เศษกลีบ 1 ชิ้นทุกรอบ · ครบ 100 ชิ้น = 1 กลีบ"] },
];
/** ธาตุบอส (ผู้เล่นถาม 2026-11-19 "บอสดันมีธาตุไหม ดูได้ตรงไหน") · อ่านจาก MOBS ของบอสระดับแรก (ทุกระดับธาตุเดียวกัน) */
for (const d of DG_LIST) d.el = MOBS[DUNGEON_DEFS[d.id]?.tiers[0]?.mob ?? ""]?.element;

export interface DungeonMenuDeps {
  level: () => number; name: () => string; myId: () => string; cls: () => string | null | undefined; toast: (t: string) => void;
  nearby: () => string[]; invite: (name: string) => boolean; kick: (id: string) => boolean; send: (m: ClientMsg) => void;
  mapId: () => string; mapName: () => string;
  social: () => { party: PartyView | null; friends: FriendView[]; guild: GuildMemberView[] };
}
type DgMsg = Extract<ServerMsg, { t: "dg_room" | "dg_rooms" | "dg_stats" }>;

export function mountDungeonMenu(deps: DungeonMenuDeps): { open: (dun?: string) => void; handleMsg: (m: DgMsg) => void; arrived: (mapId: string) => void } {
  let win: DungeonWindow | null = null, loading = false, poll = 0, openAfterWarp = false, sig = "";
  const buf: Partial<DgwState> = {};   // สถานะที่มาก่อนหน้าต่างโหลดเสร็จ
  const put = (p: Partial<DgwState>) => { if (win) win.set(p); else Object.assign(buf, p); };
  /** ข้อมูลของเรา + ปาร์ตี้/เพื่อน/กิลด์/ใกล้ตัว (วาดใหม่เฉพาะเมื่อเปลี่ยน) */
  const sync = (force = false) => {
    const s = deps.social(), me = deps.myId(), lead = s.party?.leader;
    const party: DgwMember[] = (s.party?.members ?? []).map((m) => ({ id: m.id, name: m.name, leader: m.id === lead, me: m.id === me, online: m.online, level: m.level }));
    const friends: DgwPerson[] = s.friends.map((f) => ({ id: f.id, name: f.name, level: f.level, cls: f.cls ?? null, online: f.online }));
    const guild: DgwPerson[] = s.guild.filter((g) => g.id !== me).map((g) => ({ id: g.id, name: g.name, level: g.level, cls: g.cls ?? null, online: g.online }));
    const nearby: DgwPerson[] = [...new Set(deps.nearby())].map((n) => ({ name: n, online: true }));
    const st: Partial<DgwState> = { me: { id: me, name: deps.name(), level: deps.level(), cls: deps.cls() ?? null }, mapName: deps.mapName(), inLobby: deps.mapId() === DG_LOBBY, party, friends, guild, nearby };
    const k = JSON.stringify(st);
    if (!force && k === sig) return;
    sig = k; put(st);
  };
  const ask = () => { deps.send({ t: "dg_room_info" }); deps.send({ t: "dg_room_list" }); };
  const startPoll = () => { clearInterval(poll); poll = window.setInterval(() => { if (!win?.isOpen()) { clearInterval(poll); return; } ask(); sync(); }, 3000); };
  const handleMsg = (m: DgMsg) => {
    if (m.t === "dg_rooms") put({ rooms: m.rooms });
    else if (m.t === "dg_room") put({ myRoom: m.room, reqs: m.reqs ?? [], myReq: m.myReq ?? null });
    else put({ stats: m, left: m.left, max: m.max, ...(m.rb !== undefined ? { rb: m.rb } : {}), ...(m.adg !== undefined ? { adg: m.adg, adgMax: m.adgMax } : {}) });
  };
  const open = (dun?: string) => {   // dun = เปิดพร้อมเลือกดันนั้น (ปุ่มในหน้าประกาศ detail.page)
    if (win) { if (win.isOpen()) { if (!dun) { win.close(); return; } win.open(undefined, dun); return; } sync(true); win.open(undefined, dun); ask(); startPoll(); return; }
    if (loading) return;
    loading = true;
    void import("./dungeonWindow").then((mod) => {
      win = mod.mountDungeonWindow({
        dungeons: DG_LIST,
        onClose: () => win?.close(),
        onWarp: () => { openAfterWarp = true; deps.send({ t: "dg_lobby" }); win?.close(); },
        onLeaveLobby: () => { deps.send({ t: "dg_lobby_out" }); win?.close(); },
        onStart: (dg, tier) => { const n = deps.social().party?.members.length ?? 0; deps.send({ t: "dungeon_enter", ...(n <= 1 ? { solo: true } : {}), dg, tier }); },
        onCreate: (f) => deps.send({ t: "dg_room_create", form: { name: f.name, dg: f.dg, tier: f.tier, min: f.min, priv: f.priv, want: f.want, auto: f.auto } }),
        onJoin: (code) => deps.send({ t: "dg_room_join", code }),
        onCancelReq: () => deps.send({ t: "dg_room_cancel" }),
        onDisband: () => deps.send({ t: "dg_room_disband" }),
        onAnswer: (id, ok) => deps.send({ t: "dg_room_answer", id, ok }),
        onInvite: (name) => deps.invite(name),
        onKick: (id, name) => { if (deps.kick(id)) deps.toast(`เตะ ${name} ออกจากปาร์ตี้แล้ว`); },
        onStats: (dg) => deps.send({ t: "dg_stats", dg }),
        onRefresh: () => deps.send({ t: "dg_room_list" }),
        toast: deps.toast,
      });
      win.set(buf);
      sync(true); win.open(undefined, dun); ask(); startPoll();
    }).catch(() => deps.toast("เปิดหน้าต่างดันเจี้ยนไม่สำเร็จ ลองรีเฟรชหน้าเกม")).finally(() => { loading = false; });
  };
  /** เข้าแมพใหม่: อัปเดตตำแหน่ง · วาปมาล็อบบี้จากปุ่ม "เข้าดันเจี้ยน" = เปิดหน้าต่างต่อ */
  const arrived = (mapId: string) => {
    sync();
    if (!openAfterWarp) return;
    openAfterWarp = false;
    if (mapId === DG_LOBBY) setTimeout(() => { if (!win?.isOpen()) open(); deps.toast("มาถึงล็อบบี้ดันเจี้ยนแล้ว สร้างห้องหรือเริ่มเล่นได้เลย"); }, 300);
  };
  return { open, handleMsg, arrived };
}
