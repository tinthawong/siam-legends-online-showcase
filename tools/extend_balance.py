"""ขยายตารางสมดุลเป็นเลเวล 250 และแทนมอนเดิมด้วยมอน 78 ตัว (13 แมพ × 6) — รันครั้งเดียว
หลังรัน: เปิดไฟล์ด้วย Excel คำนวณใหม่แล้ว Save (tools/recalc_excel.ps1) แล้วรัน python tools/export_balance.py
"""
import re, copy
from pathlib import Path
from openpyxl import load_workbook
from openpyxl.formula.translate import Translator

NEW_MAX, OLD_LAST, NEW_LAST = 250, 104, 254
root = Path(__file__).resolve().parent.parent
path = root / "balance" / "siam-legends-balance.xlsx"
wb = load_workbook(path)
st, lv, mo, bd = wb["ตั้งค่า"], wb["เลเวล"], wb["มอน"], wb["สายเลี้ยงตัว"]

# ---- 1) ปรับช่วงอ้างอิงเดิม ($5:$104 และ MIN(x,100)) ----
rng = re.compile(r"(\$[A-Z]+\$5:\$[A-Z]+\$)104\b")
cap = re.compile(r"(MIN\([A-Z]+\d+,)100\)")
def fix(v):
    if isinstance(v, str) and v.startswith("="):
        v = rng.sub(rf"\g<1>{NEW_LAST}", v)
        v = cap.sub(rf"\g<1>{NEW_MAX})", v)
    return v
for ws in wb:
    for row in ws.iter_rows():
        for c in row:
            nv = fix(c.value)
            if nv != c.value: c.value = nv
st["C6"] = NEW_MAX
st["E6"] = f"ตารางรองรับถึง {NEW_MAX}"

# ---- 2) ต่อแถวเลเวล 101–250 ในชีต เลเวล และ สายเลี้ยงตัว (คอลัมน์ A–AC) ----
def extend(ws, last_col):
    for r in range(OLD_LAST + 1, NEW_LAST + 1):
        for ci in range(1, last_col + 1):
            src = ws.cell(OLD_LAST, ci); dst = ws.cell(r, ci)
            if ci == 1: dst.value = r - 4
            elif isinstance(src.value, str) and src.value.startswith("="):
                dst.value = Translator(src.value, origin=src.coordinate).translate_formula(dst.coordinate)
            else: dst.value = src.value
            dst._style = copy.copy(src._style)
extend(lv, 18)
extend(bd, 29)

# ---- 3) มอน 78 ตัวแทนของเดิมทั้งหมด ----
MAPS = [
 ("บ้านปากอ่าว", 1, 12, ["ปูนา","กบบัว","ตั๊กแตนเดียว","ปลาตีน","ปูก้ามดาบ","ตะกวดเฒ่า"]),
 ("ทุ่งนาริมคลอง", 12, 20, ["หนูนาตัวโต","หุ่นไล่กาผีสิง","งูสามเหลี่ยม","ควายคลั่ง","ตะขาบยักษ์","พญาจระเข้ท่าคลอง"]),
 ("ป่าชายเลน", 20, 30, ["ลิงแสม","ปูแสมเกราะเหล็ก","แมงดาทะเลยักษ์","เสือปลา","งูเหลือมโกงกาง","พรายน้ำ"]),
 ("ป่าพรุสวนยาง", 30, 45, ["ยุงยักษ์","ค้างคาวกินผล","หมูป่าพรุ","งูจงอาง","กระสือ","เสือสมิง"]),
 ("เขาหินปูนถ้ำมรกต", 45, 60, ["ค้างคาวถ้ำ","แมงมุมหินปูน","ค่างถ้ำ","หินงอกอสูร","เปรตถ้ำ","พญาแมงป่องมรกต"]),
 ("ป่าดิบชื้นน้ำตก", 60, 80, ["ปลิงป่ายักษ์","ผีเสื้อพิษ","ลิงกังป่า","เสือดาว","กระทิงดุ","พลายคลั่ง"]),
 ("ทุ่งดินแดง", 80, 100, ["ปลวกยักษ์","หมาไนดุ","ตะกวดเกราะแดง","แร้งทุ่ง","โกเลมดินลูกรัง","ยักษ์นักมวย"]),
 ("เมืองโบราณร้าง", 100, 120, ["โครงกระดูกทหาร","ค้างคาวผี","นางรำผี","สิงห์หินเฝ้าเมือง","ยักษ์เฝ้าประตู","ขุนพลพันปี"]),
 ("ดอยหมอก", 120, 140, ["หมาป่าภูเขา","หมีควาย","นกฮูกพราย","ผีหมอก","เสือโคร่งหิมะ","พญาเสือขาว"]),
 ("แม่น้ำนาคา", 140, 160, ["ปลาบึกยักษ์","ปูยักษ์น้ำจืด","ปลาไหลสายฟ้า","ตะโขงเกล็ดทอง","พรายน้ำเงิน","ผู้พิทักษ์สายน้ำ"]),
 ("ป่าหิมพานต์", 160, 180, ["กิเลน","มกร","คชสีห์","ราชสีห์หิมพานต์","เหมราช","โคอุสุภราช"]),
 ("ภูผายักษ์", 180, 200, ["อสูรหินผา","อสูรกระบองเหล็ก","นกอสูรผา","อสูรหิมะ","อสูรขุนผา","ท้าวอสูรภูผา"]),
 ("เขาราหู", 200, 225, ["เงามืด","ผีสุริยคราส","ลาวาโกเลม","อสูรเงา","ปีศาจเขาไฟ","อสูรราหูอมจันทร์"]),
]
tmpl = {c.column: (c.value, copy.copy(c._style)) for c in mo[5]}   # แถวต้นแบบ (สูตร + สไตล์)
for r in range(5, mo.max_row + 1):
    for c in mo[r]: c.value = None
r = 5
for mname, lo, hi, names in MAPS:
    for i, n in enumerate(names):
        lvl = round(lo + i * (hi - lo) / 5)
        boss = i == 5
        for ci, (val, style) in tmpl.items():
            cell = mo.cell(r, ci)
            cell._style = copy.copy(style)
            if isinstance(val, str) and val.startswith("="):
                cell.value = Translator(val, origin=f"{cell.column_letter}5").translate_formula(cell.coordinate)
        mo.cell(r, 1).value = n
        mo.cell(r, 2).value = mname
        mo.cell(r, 3).value = lvl
        mo.cell(r, 4).value = "บอส" if boss else "ปกติ"
        mo.cell(r, 5).value = "ไม่ตีก่อน"
        mo.cell(r, 6).value = 1
        mo.cell(r, 7).value = 1
        r += 1
print("มอน", r - 5, "ตัว, เลเวลสูงสุดในตาราง", NEW_MAX)
wb.save(path)
