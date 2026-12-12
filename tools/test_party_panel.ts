// เทสต์โมเดลแผง "ปาร์ตี้" (client/src/ui/partyPanelModel.ts) รันด้วย: node tools/run_test_party_panel.mjs  (--mutations = พิสูจน์ว่าเทสต์จับโค้ดที่ถูกแก้ผิดได้)
import { MAX_NEARBY, checkNameInput, inviteCooldownLeft, markInvited, nearbyList, panelMode, panelSig, pruneInvited } from "../client/src/ui/partyPanelModel";
import { PARTY_INVITE_TTL_MS } from "../shared/chatConfig";
import type { PartyMemberView, PartyView } from "../shared/protocol";

let pass = 0, fail = 0;
const ok = (cond: boolean, name: string, info?: unknown) => { if (cond) pass++; else { fail++; console.log(`  ✗ ${name}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const mem = (id: string, name: string): PartyMemberView => ({ id, name, online: true, hp: 10, maxHp: 10, level: 5, map: "ban-pak-ao" });
const party = (...ms: PartyMemberView[]): PartyView => ({ id: "P", leader: ms[0].id, members: ms });

group("รายชื่อผู้เล่นในแมพที่ชวนได้ (nearbyList)");
{ const names = ["Eve", "Bob", "คุณ", "Dan", "bob", "  ", "", "Cat"];
  ok(nearbyList(names, "คุณ", null).join() === "Bob,Cat,Dan,Eve", "ตัดตัวเอง + ชื่อซ้ำ (ไม่สนตัวพิมพ์) + ชื่อว่าง · เรียงชื่อ", nearbyList(names, "คุณ", null));
  ok(!nearbyList(["Me", "Zed"], "ME", null).includes("Me"), "ตัดตัวเองแบบไม่สนตัวพิมพ์ใหญ่/เล็ก");
  const p = party(mem("a", "Alice"), mem("b", "Bob"));
  ok(nearbyList(["Alice", "BOB", "Cat"], "me", p).join() === "Cat", "ตัดคนที่อยู่ในปาตี้เราแล้ว (ไม่สนตัวพิมพ์)");
  ok(nearbyList(["Cat"], "me", null).join() === "Cat" && nearbyList([], "me", null).length === 0, "ไม่มีปาตี้: ไม่ตัดใครเพิ่ม · รายชื่อว่างได้");
  const many = Array.from({ length: 200 }, (_, i) => `P${String(i).padStart(3, "0")}`);
  ok(nearbyList(many, "me", null).length === MAX_NEARBY && nearbyList(many, "me", null)[0] === "P000", "จำกัดจำนวนสูงสุด (ไม่ล้นแผง) เรียงก่อนตัด");
  ok(nearbyList(["a", "b"], "me", null, 0).length === 0 && nearbyList(["a", "b"], "me", null, -3).length === 0, "max 0/ติดลบ = ว่าง ไม่ล้ม");
  const src = ["B", "A"]; nearbyList(src, "me", null); ok(src.join() === "B,A", "ไม่แก้ array ต้นทาง"); }

group("ตรวจชื่อที่พิมพ์เชิญ (checkNameInput)");
{ const p = party(mem("a", "Alice"));
  ok(checkNameInput("  Bob  ", "me", null).ok && (checkNameInput("  Bob  ", "me", null) as any).name === "Bob", "ตัดช่องว่างหัวท้าย");
  ok(!checkNameInput("", "me", null).ok && !checkNameInput("   ", "me", null).ok, "ว่าง → ไม่ผ่าน + เหตุผล", checkNameInput("", "me", null));
  ok(!checkNameInput("a", "me", null).ok && !checkNameInput("x".repeat(17), "me", null).ok, "สั้นกว่า 2 / ยาวกว่า 16 → ไม่ผ่าน");
  ok(!checkNameInput("ชื่อ มีช่องว่าง", "me", null).ok && !checkNameInput("a-b", "me", null).ok && !checkNameInput("<b>", "me", null).ok, "อักขระที่ NAME_RE ไม่รับ → ไม่ผ่าน");
  ok(checkNameInput("ข้าวเหนียว_9", "me", null).ok && checkNameInput("Ab", "me", null).ok && checkNameInput("x".repeat(16), "me", null).ok, "ชื่อไทย/ตัวเลข/_ และความยาว 2–16 ผ่าน");
  const self = checkNameInput("ME", "me", null); ok(!self.ok && (self as any).reason.includes("ตัวเอง"), "ชวนตัวเองไม่ได้ (ไม่สนตัวพิมพ์)", self);
  const inP = checkNameInput("alice", "me", p); ok(!inP.ok && (inP as any).reason.includes("ปาตี้แล้ว"), "ชื่อคนที่อยู่ในปาตี้แล้ว → ไม่ผ่าน", inP);
  ok(checkNameInput("alice", "me", null).ok, "ไม่มีปาตี้ ชื่อเดียวกันผ่าน (server ตัดสินต่อ)"); }

group("กันกดชวนรัว (cooldown ตามอายุคำเชิญ 30 วิ)");
{ const sent: Record<string, number> = {};
  ok(inviteCooldownLeft(sent, "Bob", 1000) === 0, "ยังไม่เคยชวน = ชวนได้");
  markInvited(sent, "Bob", 1000);
  ok(inviteCooldownLeft(sent, "bob", 1000) === PARTY_INVITE_TTL_MS && inviteCooldownLeft(sent, "BOB", 1000 + 12_500) === PARTY_INVITE_TTL_MS - 12_500, "ชวนแล้ว: ปิดปุ่มคนนั้นจนหมดเวลา (ไม่สนตัวพิมพ์)");
  ok(inviteCooldownLeft(sent, "Bob", 1000 + PARTY_INVITE_TTL_MS) === 0 && inviteCooldownLeft(sent, "Bob", 1000 + PARTY_INVITE_TTL_MS - 1) === 1, "ครบ 30 วิพอดี = ชวนได้อีก");
  ok(inviteCooldownLeft(sent, "Cat", 2000) === 0, "คนอื่นไม่ได้รับผลกระทบ");
  markInvited(sent, "Cat", 5000); pruneInvited(sent, 1000 + PARTY_INVITE_TTL_MS + 10);
  ok(!("bob" in sent) && "cat" in sent, "pruneInvited ล้างเฉพาะที่หมดเวลา"); }

group("โหมดแผง + ลายเซ็นรีเฟรช");
{ ok(panelMode(null) === "solo" && panelMode(party(mem("a", "A"))) === "party", "ไม่มีปาตี้ = solo · มีปาตี้ = party");
  const p = party(mem("a", "A"), mem("b", "B"));
  const base = panelSig("solo", ["X", "Y"], null, null, []);
  ok(base === panelSig("solo", ["X", "Y"], null, null, []), "ข้อมูลเดิม ลายเซ็นเดิม (ไม่วาดซ้ำ)");
  ok(base !== panelSig("solo", ["X"], null, null, []), "ผู้เล่นในแมพเปลี่ยน → เปลี่ยน");
  ok(base !== panelSig("solo", ["X", "Y"], null, null, ["x"]), "cooldown ของปุ่มเปลี่ยน → เปลี่ยน");
  const ps = panelSig("party", [], p, null, []);
  ok(ps !== panelSig("party", [], { ...p, leader: "b" }, null, []), "หัวหน้าเปลี่ยน → เปลี่ยน");
  ok(ps !== panelSig("party", [], { ...p, members: [{ ...p.members[0], hp: 3 }, p.members[1]] }, null, []), "HP สมาชิกเปลี่ยน → เปลี่ยน");
  ok(ps !== panelSig("party", [], p, { hp: 5, maxHp: 10, level: 5 }, []), "ค่าตัวเองเปลี่ยน → เปลี่ยน");
  ok(ps !== panelSig("party", [], { ...p, members: [p.members[0]] }, null, []), "จำนวนสมาชิกเปลี่ยน → เปลี่ยน"); }

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
