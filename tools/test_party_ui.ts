// เทสต์โมเดลล้วนของ UI ปาตี้ (client/src/ui/partyModel.ts) รันด้วย: node tools/run_test_party_ui.mjs  (--mutations = พิสูจน์ว่าเทสต์จับโค้ดที่ถูกแก้ผิดได้)
import {
  MAX_PENDING_INVITES, MAX_VITALS_STASH, addInvite, canInvite, frameHint, inviteCountdown, liveInvites, memberRows, menuItems, partyErrorText, partyExpText, reconcileVitals, slotsLeft, stashVitals,
  type InviteEntry, type VitalsEntry,
} from "../client/src/ui/partyModel";
import { PARTY_ERRORS, PARTY_MAX } from "../shared/chatConfig";
import type { PartyMemberView, PartyView } from "../shared/protocol";

let pass = 0, fail = 0;
const ok = (cond: boolean, name: string, info?: unknown) => { if (cond) pass++; else { fail++; console.log(`  ✗ ${name}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const mem = (id: string, o: Partial<PartyMemberView> = {}): PartyMemberView => ({ id, name: id.toUpperCase(), online: true, hp: 100, maxHp: 100, level: 10, map: "ban-pak-ao", ...o });
const party = (leader: string, ms: PartyMemberView[]): PartyView => ({ id: "P1", leader, members: ms });
const names = (id: string | null) => (id === "ban-pak-ao" ? "บ้านปากอ่าว" : id === "thung-na" ? "ทุ่งนา" : "");

group("ข้อความผิดพลาด (party_error)");
{ ok(PARTY_ERRORS.every((c) => partyErrorText(c).length > 3), "ทุกรหัสที่ server ส่งมีข้อความไทยสั้น ๆ");
  ok(partyErrorText("NOT_LEADER").includes("หัวหน้า"), "NOT_LEADER บอกว่าเฉพาะหัวหน้า");
  ok(partyErrorText("PARTY_FULL").includes(String(PARTY_MAX)), "PARTY_FULL บอกจำนวนสูงสุด");
  ok(partyErrorText("RATE_LIMITED", { retryAfter: 12_400 }).includes("13 วินาที"), "RATE_LIMITED บอกวินาทีที่ต้องรอ (ปัดขึ้น)");
  ok(partyErrorText("RATE_LIMITED", { retryAfter: 0 }).includes("1 วินาที"), "รออย่างน้อย 1 วินาที");
  ok(partyErrorText("RATE_LIMITED").length > 3, "ไม่มี retryAfter ก็ยังมีข้อความ");
  ok(partyErrorText("???" as any) === "ทำรายการปาตี้ไม่สำเร็จ", "รหัสแปลกหน้า → ข้อความกลาง ๆ"); }

group("แถวสมาชิก");
{ const p = party("a", [mem("a", { hp: 1380, maxHp: 1500, level: 31 }), mem("me", { hp: 640, maxHp: 1050, level: 24 }), mem("c", { map: "thung-na", level: 12, hp: 1, maxHp: 10 })]);
  const rows = memberRows(p, "me", "ban-pak-ao", names);
  ok(rows.map((r) => r.id).join() === "a,me,c", "คงลำดับตาม server (ลำดับเข้า)");
  ok(rows[0].isLeader && !rows[1].isLeader && !rows[2].isLeader, "มงกุฎเฉพาะหัวหน้า");
  ok(rows[1].isMe && !rows[0].isMe, "ทำเครื่องหมายแถวของเรา");
  ok(rows[0].hpText === "1,380 / 1,500" && Math.round(rows[0].hpPct) === 92, "ตัวเลข HP คั่นหลักพัน + เปอร์เซ็นต์ (ตรงภาพ 1,380/1,500 = 92%)", rows[0]);
  ok(rows[1].hpText === "640 / 1,050" && Math.round(rows[1].hpPct) === 61, "แถวเรา 640/1,050 = 61%");
  ok(!rows[0].otherMap && !rows[0].noExp, "แมพเดียวกัน → รับ EXP");
  ok(rows[2].otherMap && rows[2].noExp && rows[2].mapName === "ทุ่งนา", "คนละแมพ → ป้ายชื่อแมพ + ไม่ได้รับ EXP", rows[2]);
  ok(rows[2].sub === "Lv.12 · อยู่คนละแมพ ไม่ได้รับ EXP", "ข้อความใต้แถบตรงภาพ", rows[2].sub); }
group("แถวสมาชิก: หลุด / สลบ / ข้อมูลยังไม่มา / ขอบเขต");
{ const p = party("a", [mem("a"), mem("b", { online: false, map: "thung-na" }), mem("c", { hp: 0 }), mem("d", { hp: null, maxHp: null }), mem("e", { hp: 500, maxHp: 100 })]);
  const r = memberRows(p, "a", "ban-pak-ao", names);
  ok(!r[1].online && r[1].noExp && !r[1].otherMap && r[1].sub.includes("หลุดการเชื่อมต่อ"), "หลุด: ไม่ได้รับ EXP, ไม่ขึ้นว่าคนละแมพ", r[1]);
  ok(r[2].down && r[2].noExp && r[2].sub.includes("สลบ") && r[2].hpPct === 0, "HP 0 = สลบ ไม่ได้รับ EXP", r[2]);
  ok(r[3].hpPct === 0 && r[3].hpText === "" && !r[3].noExp, "ยังไม่มี HP (รอ vitals) ไม่ล้ม ไม่เหมารวมว่าไม่ได้ EXP", r[3]);
  ok(r[4].hpPct === 100, "HP เกินสูงสุดบีบที่ 100%");
  const unk = memberRows(party("a", [mem("a", { map: null })]), "a", null, names);
  ok(!unk[0].otherMap, "ไม่รู้แมพของเราหรือของเขา → ไม่เดาว่าคนละแมพ");
  ok(memberRows(party("a", [mem("a", { name: "" })]), "a", null, names)[0].name === "ผู้เล่น", "ไม่มีชื่อ → ผู้เล่น"); }

group("บรรทัดใบ้ + ช่องว่าง");
{ const p3 = party("a", [mem("a"), mem("b"), mem("c")]);
  ok(slotsLeft(p3) === 1 && slotsLeft(null) === PARTY_MAX, "ช่องว่าง");
  ok(frameHint(p3, "a") === "มี 1 ช่องว่าง · แตะผู้เล่นในแมพเพื่อชวนเข้าปาตี้", "หัวหน้า: ข้อความตรงภาพ");
  ok(frameHint(p3, "b").includes("เฉพาะหัวหน้า"), "สมาชิก: บอกว่าเฉพาะหัวหน้า");
  ok(frameHint(party("a", [mem("a"), mem("b"), mem("c"), mem("d")]), "a") === "ปาตี้เต็มแล้ว", "เต็ม"); }

group("สิทธิ์ชวน");
{ ok(canInvite(null, "x").ok, "ยังไม่มีปาตี้ → ชวนได้ (จะเป็นหัวหน้า)");
  ok(canInvite(party("a", [mem("a"), mem("b")]), "a").ok, "หัวหน้า ชวนได้");
  const m = canInvite(party("a", [mem("a"), mem("b")]), "b"); ok(!m.ok && m.reason.includes("หัวหน้า"), "สมาชิกที่ไม่ใช่หัวหน้า ชวนไม่ได้ + มีเหตุผล", m);
  const f = canInvite(party("a", [mem("a"), mem("b"), mem("c"), mem("d")]), "a"); ok(!f.ok && f.reason.includes("เต็ม"), "เต็มแล้ว ชวนไม่ได้", f); }

group("เมนูแตะผู้เล่น");
{ const solo = menuItems({ party: null, myId: "me", canReport: true });
  ok(solo.map((i) => i.key).join() === "whisper,invite,block,report", "ลำดับตามภาพ: กระซิบ · ชวนเข้าปาตี้ · ปิดเสียง · รายงาน", solo);
  ok(!solo.some((i) => /friend|เพื่อน/.test(i.key + i.label)), "ไม่มี \"เพิ่มเป็นเพื่อน\" (ซ่อนจนกว่าทำระบบเพื่อน)");
  ok(solo.find((i) => i.key === "invite")!.disabled !== true, "ไม่มีปาตี้: ชวนได้");
  const asMember = menuItems({ party: party("a", [mem("a"), mem("me")]), myId: "me", canReport: false });
  const iv = asMember.find((i) => i.key === "invite")!; ok(iv.disabled === true && !!iv.reason, "สมาชิกที่ไม่ใช่หัวหน้า: ปุ่มชวนปิด + เหตุผล", iv);
  ok(!asMember.some((i) => i.key === "report"), "ไม่มีข้อความให้รายงาน → ไม่โชว์รายงาน");
  const asLeader = menuItems({ party: party("me", [mem("me"), mem("b")]), myId: "me", canReport: true });
  ok(asLeader.find((i) => i.key === "invite")!.disabled !== true, "หัวหน้า: ชวนได้");
  const full = menuItems({ party: party("me", [mem("me"), mem("b"), mem("c"), mem("d")]), myId: "me", canReport: true });
  ok(full.find((i) => i.key === "invite")!.disabled === true, "ปาตี้เต็ม: ปุ่มชวนปิด"); }

group("คำเชิญ");
{ const e = (from: string, until: number, ttl = 30_000): InviteEntry => ({ from, name: from, until, ttlMs: ttl });
  let l: InviteEntry[] = [];
  l = addInvite(l, e("a", 1000)); l = addInvite(l, e("b", 2000)); l = addInvite(l, e("a", 3000));
  ok(l.length === 2 && l.map((x) => x.from).join() === "b,a" && l[1].until === 3000, "ผู้เชิญคนเดิมแทนที่ใบเก่า (ไม่ซ้อน)", l);
  let big: InviteEntry[] = []; for (let i = 0; i < MAX_PENDING_INVITES + 3; i++) big = addInvite(big, e("p" + i, i));
  ok(big.length === MAX_PENDING_INVITES && big[0].from === "p3", "เกินเพดาน ทิ้งใบเก่าสุด", big.map((x) => x.from));
  ok(liveInvites([e("a", 1000), e("b", 5000)], 3000).map((x) => x.from).join() === "b", "ตัดใบที่หมดอายุ");
  ok(liveInvites([e("a", 1000)], 1000).length === 0, "ถึงเวลาพอดี = หมดอายุ");
  const c0 = inviteCountdown(e("a", 30_000), 0); ok(c0.pct === 100 && c0.seconds === 30, "เริ่ม: เต็ม 30 วิ", c0);
  const c1 = inviteCountdown(e("a", 30_000), 10_800); ok(Math.round(c1.pct) === 64 && c1.seconds === 20, "เหลือ 19.2 วิ → 64% / ขึ้น 20 (ปัดขึ้น)", c1);
  const c2 = inviteCountdown(e("a", 30_000), 29_500); ok(c2.seconds === 1 && c2.pct > 0, "เหลือ 0.5 วิ ยังขึ้น 1");
  const c3 = inviteCountdown(e("a", 30_000), 40_000); ok(c3.pct === 0 && c3.seconds === 0, "เลยเวลา: 0 ไม่ติดลบ");
  ok(inviteCountdown({ from: "a", name: "a", until: 5, ttlMs: 0 }, 0).pct === 0, "ttl 0 ไม่หารศูนย์"); }

group("แถวของเราใช้ HP ตัวเอง (ไม่รอ server)");
{ const nul = (id: string, o: Partial<PartyMemberView> = {}) => mem(id, { hp: null, maxHp: null, level: 0, ...o });
  const p = party("uncle", [nul("uncle", { hp: 700, maxHp: 1500, level: 31 }), nul("me")]);   // party_state ตอนเข้าปาตี้: ของเรายังเป็น null
  const noSelf = memberRows(p, "me", "ban-pak-ao", names)[1];
  ok(noSelf.hpText === "" && noSelf.hpPct === 0, "ไม่มีค่าตัวเอง: แถวของเราว่าง (พฤติกรรมเดิมที่เป็นบั๊ก)", noSelf);
  const r = memberRows(p, "me", "ban-pak-ao", names, { hp: 54, maxHp: 54, level: 1 });
  ok(r[1].hpText === "54 / 54" && r[1].hpPct === 100 && r[1].sub === "54 / 54" && r[1].level === 1, "party_state ส่ง hp เป็น null แต่แถวของเรายังขึ้น 54 / 54 เต็มหลอด (เข้าปาตี้ตอนเลือดเต็ม)", r[1]);
  ok(r[0].hpText === "700 / 1,500" && r[0].level === 31, "แถวคนอื่นยังใช้ค่าจาก server ไม่ถูกทับด้วยค่าตัวเอง", r[0]);
  const r2 = memberRows(p, "me", "ban-pak-ao", names, { hp: 27, maxHp: 54, level: 2 });
  ok(r2[1].hpPct === 50 && r2[1].hpText === "27 / 54" && r2[1].level === 2, "ค่าตัวเองเปลี่ยน (onStats) → แถวเปลี่ยนตาม");
  const withSrv = party("uncle", [mem("uncle"), mem("me", { hp: 999, maxHp: 999, level: 9 })]);
  ok(memberRows(withSrv, "me", null, names, { hp: 5, maxHp: 10, level: 3 })[1].hpText === "5 / 10", "ค่าตัวเองชนะค่าที่ server ส่งมาสำหรับแถวของเรา");
  ok(memberRows(withSrv, "me", null, names, null)[1].hpText === "999 / 999", "self = null → ใช้ค่าจาก server");
  const dn = memberRows(party("uncle", [mem("uncle"), nul("me")]), "me", null, names, { hp: 0, maxHp: 54, level: 1 })[1];
  ok(dn.down && dn.noExp, "ตัวเอง HP 0 = สลบ ไม่ได้รับ EXP (ใช้ค่าตัวเอง)"); }

group("party_vitals มาก่อน party_state / ล้างค่าที่ค้าง");
{ const V = (hp: number, level = 5): VitalsEntry => ({ hp, maxHp: 100, level, map: "thung-na" });
  const nul = (id: string) => mem(id, { hp: null, maxHp: null, level: 0, map: null });
  const stash = new Map<string, VitalsEntry>();
  stashVitals(stash, "uncle", V(40, 31));
  const st = reconcileVitals(party("uncle", [nul("uncle"), nul("me")]), stash)!;
  ok(st.members[0].hp === 40 && st.members[0].level === 31 && st.members[0].map === "thung-na", "vitals ที่มาก่อน state ถูกใช้ทันทีเมื่อ state มา", st.members[0]);
  ok(st.members[1].hp === null, "คนที่ยังไม่มี vitals ยังเป็น null (ไม่เดา)");
  const keep = reconcileVitals(party("uncle", [mem("uncle", { hp: 80 }), nul("me")]), stash)!;
  ok(keep.members[0].hp === 80, "ค่าที่ server ใส่มาใน party_state ไม่ถูกทับด้วยค่าเก่าใน stash");
  stashVitals(stash, "uncle", V(10)); stashVitals(stash, "uncle", V(20));
  ok(stash.get("uncle")!.hp === 20 && stash.size === 1, "vitals ใหม่ของ id เดิมแทนค่าเก่า");
  stashVitals(stash, "gone", V(1));
  reconcileVitals(party("uncle", [nul("uncle"), nul("me")]), stash);
  ok(!stash.has("gone") && stash.has("uncle"), "id ที่ไม่ได้อยู่ในปาตี้ถูกล้าง (ออก/ถูกไล่)");
  reconcileVitals(party("me", [nul("me"), nul("x")]), stash);
  ok(!stash.has("uncle"), "สมาชิกที่ออกไปแล้ว: ค่าเก่าไม่ค้าง");
  stashVitals(stash, "a", V(1));
  ok(reconcileVitals(null, stash) === null && stash.size === 0, "ออกจากปาตี้ (party = null) → ล้างทั้งหมด");
  for (let i = 0; i < MAX_VITALS_STASH + 10; i++) stashVitals(stash, "p" + i, V(i));
  ok(stash.size === MAX_VITALS_STASH && !stash.has("p0") && stash.has("p" + (MAX_VITALS_STASH + 9)), "stash มีเพดาน ไม่โตไม่จำกัด (ทิ้งเก่าสุด)", stash.size); }

group("ข้ามแมพ: แถวของเราไม่ขึ้น 'คนละแมพ' (แมพเก่าค้างใน party_state)");
{ // เราเดินเข้าพอร์ทัลไปทุ่งนา (client รู้จาก onMapReady) แต่ server ยังส่งแมพเก่า (บ้านปากอ่าว) ให้แถวเรา · เพื่อนยังอยู่บ้านปากอ่าว
  const p = party("uncle", [mem("uncle", { hp: 1380, maxHp: 1500, level: 31, map: "ban-pak-ao" }), mem("me", { hp: null, maxHp: null, level: 0, map: "ban-pak-ao" })]);
  const self = { hp: 54, maxHp: 54, level: 3 };
  const rows = memberRows(p, "me", "thung-na", names, self);
  const me = rows[1], friend = rows[0];
  ok(!me.otherMap && !me.noExp, "แถวเรา: ไม่ขึ้น อยู่คนละแมพ/ไม่ได้รับ EXP แม้ party_state มีแมพเก่า", me);
  ok(!me.sub.includes("คนละแมพ") && !me.tip.includes("ไม่ได้รับ EXP"), "ข้อความแถวเราไม่มีคำว่าคนละแมพ", me);
  ok(me.mapName === "ทุ่งนา", "ป้ายแมพแถวเราเป็นแมพปัจจุบัน (ทุ่งนา) ไม่ใช่แมพเก่า", me.mapName);
  ok(me.hpText === "54 / 54" && me.hpPct === 100 && me.sub === "54 / 54", "หลังเปลี่ยนแมพ แถวเรายังมี HP ของตัวเอง", me);
  ok(friend.otherMap && friend.noExp && friend.sub === "Lv.31 · อยู่คนละแมพ ไม่ได้รับ EXP" && friend.mapName === "บ้านปากอ่าว", "เพื่อนอยู่แมพอื่น: ยังขึ้น อยู่คนละแมพ ไม่ได้รับ EXP + ป้ายแมพของเขา", friend);
  ok(friend.hpPct > 90 && friend.tip.includes("HP 1,380 / 1,500") && friend.tip.includes("ไม่ได้รับ EXP"), "เพื่อนคนละแมพ: หลอดยังแสดง HP ล่าสุด และ tip บอกตัวเลข HP จริง", friend);
  // กลับมาแมพเดียวกัน = ปกติ
  const back = memberRows(p, "me", "ban-pak-ao", names, self);
  ok(!back[0].otherMap && !back[0].noExp && !back[1].otherMap && back[0].sub === "1,380 / 1,500" && back[1].mapName === "บ้านปากอ่าว", "กลับมาแมพเดียวกัน ทุกอย่างปกติ", back);
  // ไม่รู้แมพของเรา (ยังโหลดไม่เสร็จ): แถวเราไม่ถูกตัดสินว่าคนละแมพ
  const unknown = memberRows(p, "me", null, names, self);
  ok(!unknown[1].otherMap && !unknown[1].noExp, "ยังไม่รู้แมพของเรา → ไม่ขึ้นคนละแมพ");
  // เพื่อนไปแมพที่สาม ส่วนเราเปลี่ยนแมพไปมา
  const third = party("uncle", [mem("uncle", { map: "thung-na" }), mem("me", { map: "ban-pak-ao" })]);
  ok(memberRows(third, "me", "thung-na", names, self).every((r) => !r.otherMap), "แมพของเรากับเพื่อนตรงกัน (ทั้งคู่ไปทุ่งนา) แม้ server ยังจำแมพเก่าของเรา → ไม่มีใครคนละแมพ"); }

group("ข้อความ EXP ปาตี้ลอย");
{ const t2 = partyExpText(132, 2); ok(t2.title === "+132 EXP ปาตี้" && t2.sub === "โบนัสปาตี้ +10% · หาร 2 คน", "ตรงภาพ: +132 EXP ปาตี้ / โบนัส +10% หาร 2 คน", t2);
  ok(partyExpText(1234, 4).title === "+1,234 EXP ปาตี้" && partyExpText(40, 4).sub === "โบนัสปาตี้ +30% · หาร 4 คน", "4 คน = +30%");
  ok(partyExpText(10, 1).sub.includes("+0%"), "คนเดียว +0% ไม่ติดลบ"); }

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
