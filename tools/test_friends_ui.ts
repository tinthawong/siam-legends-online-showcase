// เทสต์โมเดลล้วนของ UI เพื่อน (client/src/ui/friendsModel.ts + friendsFlag.ts) · ไม่มี DOM · รัน: node tools/run_test_friends_ui.mjs (--mutations = พิสูจน์ว่าจับโค้ดผิดได้)
import { FRIEND_ERRORS, FRIEND_MAX, FRIEND_OUTGOING_MAX } from "../shared/friendsConfig";
import type { FriendState, PartyView } from "../shared/protocol";
import { friendsEnabled } from "../client/src/ui/friendsFlag";
import { badgeText, checkFriendName, classLabel, cooldownLeft, friendErrorText, friendOkText, friendRows, nearbyCandidates, panelSig, partyInviteState, relationOf } from "../client/src/ui/friendsModel";

let pass = 0, fail = 0;
const ok = (cond: boolean, name: string, info?: unknown) => { if (cond) pass++; else { fail++; console.log(`  ✗ ${name}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const J = (x: unknown) => JSON.stringify(x);

const st = (o: Partial<FriendState> = {}): FriendState => ({
  friends: [
    { id: "a", name: "ข้าวเหนียว", level: 24, online: true, map: "ban-pak-ao", cls: "muay" },
    { id: "b", name: "Bob", level: 12, online: false, map: null },
    { id: "c", name: "แม่นางกวัก", level: 31, online: true, map: null },
  ],
  incoming: [{ id: "d", name: "ลุงหนวด", level: 40, at: 1 }],
  outgoing: [{ id: "e", name: "ป้าแจ่ม", level: 9, at: 2 }],
  max: FRIEND_MAX, outgoingMax: FRIEND_OUTGOING_MAX, ...o,
});
const mapName = (id: string | null) => (id === "ban-pak-ao" ? "บ้านปากอ่าว" : "");

group("แฟล็ก ?friends=1 (ค่าเริ่มต้นปิด)");
{
  ok(friendsEnabled("?friends=1") && friendsEnabled("?x=2&friends=1"), "?friends=1 เปิด");
  ok(friendsEnabled("") && friendsEnabled("?friends=true") && friendsEnabled("?party=1") && friendsEnabled("?friend=1"), "รอบ 2: ไม่ใส่/ค่าอื่น/แฟล็กอื่น = เปิด");
  ok(!friendsEnabled("?friends=0") && !friendsEnabled("?a=1&friends=0"), "?friends=0 = ปิด (กู้เร็ว)");
}

group("ข้อความผิดพลาด/ผลลัพธ์เป็นภาษาไทย ครบทุกรหัส");
{
  ok(FRIEND_ERRORS.every((c) => { const t = friendErrorText(c); return t.length > 5 && !/^[A-Z_]+$/.test(t) && /[ก-๙]/.test(t); }), "ทุกรหัสผิดพลาดมีข้อความไทย");
  ok(friendErrorText("RATE_LIMITED", { retryAfter: 12_300 }).includes("13 วินาที") && friendErrorText("RATE_LIMITED").includes("ถี่"), "RATE_LIMITED ระบุเวลาที่ต้องรอ (ปัดขึ้น)");
  ok(friendErrorText("FRIEND_LIMIT").includes("50") && friendErrorText("OUTGOING_LIMIT").includes("20"), "ข้อความเพดานบอกตัวเลขจริง");
  ok(friendErrorText("NOPE" as never) === "ทำรายการเพื่อนไม่สำเร็จ", "รหัสที่ไม่รู้จักไม่ล้ม");
  ok(friendOkText("sent", "ป้าแจ่ม").includes("ป้าแจ่ม") && friendOkText("auto_accepted", "Bob").includes("เป็นเพื่อนกัน") && friendOkText("accepted", "Bob").includes("Bob") && friendOkText("declined") !== "" && friendOkText("removed", "Bob").includes("Bob") && friendOkText("zzz") === "", "ข้อความผลสำเร็จ");
  ok(classLabel("muay") === "นักมวยไทย" && classLabel("weird") === "weird" && classLabel(undefined) === "", "ชื่ออาชีพ (ไม่มี = ว่าง)");
}

group("ตรวจชื่อที่พิมพ์ก่อนส่ง");
{
  const s = st();
  ok(!checkFriendName("", "ฉัน", s).ok && !checkFriendName("   ", "ฉัน", s).ok, "ว่าง → ไม่ส่ง");
  ok(!checkFriendName("a", "ฉัน", s).ok && !checkFriendName("x".repeat(17), "ฉัน", s).ok && !checkFriendName("a b", "ฉัน", s).ok && !checkFriendName("a;b", "ฉัน", s).ok, "ผิดกติกาชื่อตัวละคร → ไม่ส่ง");
  const self = checkFriendName("ฉัน", "ฉัน", s); ok(!self.ok && (self as { reason: string }).reason.includes("ตัวเอง") && !checkFriendName("BOBBY", "bobby", s).ok, "ชื่อตัวเอง (ไม่สนตัวพิมพ์) → ไม่ส่ง");
  ok(!checkFriendName("bob", "ฉัน", s).ok && (checkFriendName("BOB", "ฉัน", s) as { reason: string }).reason.includes("เป็นเพื่อน"), "เป็นเพื่อนแล้ว (ไม่สนตัวพิมพ์) → ไม่ส่ง");
  ok((checkFriendName("ป้าแจ่ม", "ฉัน", s) as { reason: string }).reason.includes("ส่งคำขอไปแล้ว"), "ส่งคำขอไปแล้ว → ไม่ส่งซ้ำ");
  ok(checkFriendName("ลุงหนวด", "ฉัน", s).ok, "เขาส่งคำขอมาก่อนแล้ว → ยังส่งได้ (server ตอบรับอัตโนมัติ)");
  const good = checkFriendName("  สมชาย_01  ", "ฉัน", s); ok(good.ok && (good as { name: string }).name === "สมชาย_01", "ชื่อปกติ: ตัดช่องว่างแล้วส่งได้");
  ok(checkFriendName("สมชาย", "ฉัน", null).ok, "ยังไม่มีสถานะ (null) ก็ตรวจพื้นฐานได้");
}

group("ความสัมพันธ์ + รายชื่อผู้เล่นในแมพที่ขอเป็นเพื่อนได้");
{
  const s = st();
  ok(relationOf(s, "ข้าวเหนียว") === "friend" && relationOf(s, "bob") === "friend" && relationOf(s, "ป้าแจ่ม") === "sent" && relationOf(s, "ลุงหนวด") === "incoming" && relationOf(s, "ใครก็ไม่รู้") === "none" && relationOf(null, "bob") === "none", "relationOf");
  const out = nearbyCandidates(["Bob", "ข้าวเหนียว", "ป้าแจ่ม", "ลุงหนวด", "ฉัน", "ฉัน", "สมชาย", "Zed", " ", "", "zed", "กานดา"], "ฉัน", s);
  ok(J(out) === J(["กานดา", "สมชาย", "Zed"]), "ตัดตัวเอง/เพื่อน/ส่งแล้ว/ส่งมาแล้ว/ซ้ำ/ว่าง และเรียงชื่อ", out);
  ok(nearbyCandidates(Array.from({ length: 80 }, (_, i) => `P${i}`), "ฉัน", s).length === 30 && nearbyCandidates(["A1", "B2"], "ฉัน", s, 1).length === 1, "จำกัดจำนวนที่แสดง");
  ok(nearbyCandidates(["Bob"], "ฉัน", null).length === 1, "ยังไม่มีสถานะ = ไม่ตัดใคร (ยกเว้นตัวเอง)");
}

group("ป้ายจำนวนคำขอค้าง");
{
  const mk = (n: number): FriendState => st({ incoming: Array.from({ length: n }, (_, i) => ({ id: `i${i}`, name: `N${i}`, level: 1, at: i })) });
  ok(badgeText(null) === null && badgeText(mk(0)) === null && badgeText(mk(1)) === "1" && badgeText(mk(7)) === "7" && badgeText(mk(99)) === "99" && badgeText(mk(100)) === "99+", "ไม่มีคำขอ = ไม่แสดง · มี = ตัวเลข · เกิน 99 = 99+");
}

group("แถวเพื่อน: ออนไลน์เห็นแมพ ออฟไลน์ไม่เห็น");
{
  const rows = friendRows(st(), mapName);
  const [a, b, c] = rows;
  ok(rows.length === 3 && a.sub === "นักมวยไทย · บ้านปากอ่าว" && a.online, "ออนไลน์: อาชีพ · ชื่อแมพ", a);
  ok(b.sub === "ออฟไลน์" && !b.online && !b.tip.includes("บ้านปากอ่าว"), "ออฟไลน์: 'ออฟไลน์' ไม่มีแมพ/อาชีพ", b);
  ok(c.sub === "กำลังย้ายแมพ", "ออนไลน์แต่ยังไม่มีแมพ (กำลังวาป) = 'กำลังย้ายแมพ'", c);
  ok(a.tip.includes("Lv.24") && a.tip.includes("นักมวยไทย"), "tip มีเลเวล/อาชีพ");
  ok(friendRows(null, mapName).length === 0, "ไม่มีสถานะ = ไม่มีแถว");
  const stale = friendRows(st({ friends: [{ id: "o", name: "Old", level: 3, online: false, map: "ban-pak-ao" }] }), mapName)[0];
  ok(stale.sub === "ออฟไลน์" && !stale.tip.includes("บ้านปากอ่าว"), "ออฟไลน์แม้ข้อมูลมีแมพค้าง (server ไม่ควรส่ง) ก็ไม่แสดงแมพ", stale);
  const unk = friendRows(st({ friends: [{ id: "z", name: "Zed", level: 3, online: true, map: "ดินแดนลึกลับ" }] }), mapName);
  ok(unk[0].sub === "ออนไลน์", "แมพที่ client ไม่รู้จักชื่อ = 'ออนไลน์' (ไม่แสดง id ดิบ)", unk[0]);
}

group("ปุ่มชวนเข้าปาร์ตี้ (ตรงกับกติกา server)");
{
  const party = (leader: string, ids: string[]): PartyView => ({ id: "P", leader, members: ids.map((id) => ({ id, name: id, online: true, hp: 1, maxHp: 1, level: 1, map: null })) });
  ok(partyInviteState({ id: "a", online: true }, null, "me").disabled === false, "ไม่มีปาตี้ + เพื่อนออนไลน์ → ชวนได้");
  const off = partyInviteState({ id: "b", online: false }, null, "me"); ok(off.disabled && !!off.reason && off.reason.includes("ออฟไลน์"), "เพื่อนออฟไลน์ → ปิด", off);
  ok(partyInviteState({ id: "a", online: true }, party("me", ["me"]), "me").disabled === false, "เราเป็นหัวหน้า → ชวนได้");
  const mem = partyInviteState({ id: "a", online: true }, party("boss", ["boss", "me"]), "me"); ok(mem.disabled && mem.reason === "เฉพาะหัวหน้า", "เราเป็นสมาชิกที่ไม่ใช่หัวหน้า → ปิดพร้อมเหตุผล", mem);
  const full = partyInviteState({ id: "x", online: true }, party("me", ["me", "1", "2", "3"]), "me"); ok(full.disabled && !!full.reason, "ปาตี้เต็ม → ปิด", full);
  const already = partyInviteState({ id: "a", online: true }, party("me", ["me", "a"]), "me"); ok(already.disabled && already.label === "อยู่ในปาร์ตี้แล้ว", "เพื่อนอยู่ในปาตี้แล้ว → ปิด", already);
}

group("cooldown + ลายเซ็นแผง");
{
  ok(cooldownLeft({ a: 1000 }, "a", 1500, 30_000) === 29_500 && cooldownLeft({ a: 1000 }, "a", 40_000, 30_000) === 0 && cooldownLeft({}, "a", 1, 30_000) === 0, "cooldown ชวนปาร์ตี้");
  const base = panelSig(st(), ["A"], [], null, "ban-pak-ao", false);
  ok(base === panelSig(st(), ["A"], [], null, "ban-pak-ao", false), "ข้อมูลเดิม = ลายเซ็นเดิม (ไม่วาดซ้ำ)");
  const changed = [
    panelSig(st({ incoming: [] }), ["A"], [], null, "ban-pak-ao", false),
    panelSig(st(), ["A", "B"], [], null, "ban-pak-ao", false),
    panelSig(st(), ["A"], ["a"], null, "ban-pak-ao", false),
    panelSig(st(), ["A"], [], { id: "P", leader: "me", members: [] }, "ban-pak-ao", false),
    panelSig(st(), ["A"], [], null, "thung-na", false),
    panelSig(st(), ["A"], [], null, "ban-pak-ao", true),
    panelSig(st({ friends: [{ ...st().friends[0], online: false, map: null }] }), ["A"], [], null, "ban-pak-ao", false),
  ];
  ok(changed.every((x) => x !== base) && new Set(changed).size === changed.length, "ทุกอย่างที่หน้าจอใช้ (คำขอ/ผู้เล่นในแมพ/cooldown/ปาตี้/แมพ/สวิตช์/ออนไลน์) ทำให้ลายเซ็นเปลี่ยน");
}

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
