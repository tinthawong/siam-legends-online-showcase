"""ขยายตารางสมดุลถึงเลเวล 300 (สำหรับมอนเกาะสวรรค์ที่เลเวลเกิน 250) + เพิ่มมอนป่าไผ่สิงห์หิน mob085–090 ท้ายชีต มอน — รันครั้งเดียว (2026-11-04)
หลังรัน: เปิดไฟล์ด้วย Excel คำนวณใหม่แล้ว Save (tools/recalc_excel.ps1) แล้วรัน python tools/export_balance.py

- ชีต เลเวล / สายเลี้ยงตัว: ต่อแถวเลเวล 251–300 (แถว 255–304) ด้วยสูตรเดิมของแถวสุดท้าย (แปลตำแหน่งอ้างอิง ไม่ใส่ค่าตายตัว)
- ช่วงอ้างอิง $5:$254 ทุกชีต → $5:$304 (INDEX ของมอนเลเวล > 250 ใช้ได้)
- **เลเวลสูงสุดของผู้เล่นคงที่ 250** (ตั้งค่า!C6 ไม่แตะ): export อ่านแถวเลเวลแค่ C6 แถว → levels.json เท่าเดิม ·
  สูตรเวลาเล่น (ตั้งค่า!C10 SUMPRODUCT เฉพาะ A < C6) เท่าเดิม · MIN(เลเวล,250) ในสูตรมอน (ค่าพลังผู้เล่นสายตีอ้างอิง) คงไว้ = ผู้เล่นตันที่ 250
- มอน: คัดลอกสูตรจากแถวมอนปกติ/บอสของสวนซากุระทิพย์ (mob083 / mob084) · ตัวคูณ HP/EXP = 1 เหมือนกัน
"""
import copy
import re
from pathlib import Path
from openpyxl import load_workbook
from openpyxl.formula.translate import Translator

OLD_LAST, NEW_LAST = 254, 304
root = Path(__file__).resolve().parent.parent
path = root / "balance" / "siam-legends-balance.xlsx"
wb = load_workbook(path)
lv, mo, bd = wb["เลเวล"], wb["มอน"], wb["สายเลี้ยงตัว"]
assert lv.max_row == OLD_LAST and bd.cell(OLD_LAST, 1).value == 250 and bd.cell(OLD_LAST + 1, 1).value is None, "ขยายไปแล้ว?"

# ---- 1) ช่วงอ้างอิง $5:$254 → $5:$304 ----
rng = re.compile(r"(\$[A-Z]+\$5:\$[A-Z]+\$)254\b")
n_fix = 0
for ws in wb:
    for row in ws.iter_rows():
        for c in row:
            if isinstance(c.value, str) and c.value.startswith("="):
                nv = rng.sub(rf"\g<1>{NEW_LAST}", c.value)
                if nv != c.value: c.value = nv; n_fix += 1

# ---- 2) ต่อแถวเลเวล 251–300 ----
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

# ---- 3) มอนป่าไผ่สิงห์หิน (เกาะสวรรค์ 3 · Lv250–265 · ต่อจากสวนซากุระทิพย์ ขั้นละ 3 เลเวล) ท้ายชีตเสมอ ----
NEW = [("เสือดาวไผ่ใบ", 250, False), ("ลิงศิลาไผ่", 253, False), ("งูเขียวไผ่หยก", 256, False),
       ("เต่าไผ่หินทิพย์", 259, False), ("กวางมรกตไผ่", 262, False), ("สิงห์หินจักรพรรดิ", 265, True)]
r = 5
while mo.cell(r, 1).value: r += 1
assert r == 89 and mo.cell(88, 1).value == "โกเลมศิลาซากุระ", f"แถวมอนไม่ตรงที่คาด ({r})"
for name, lvl, boss in NEW:
    srow = 88 if boss else 87   # ต้นแบบ: โกเลมศิลาซากุระ (บอส) / กวางเขาซากุระ (ปกติ)
    for ci in range(1, mo.max_column + 1):
        src, dst = mo.cell(srow, ci), mo.cell(r, ci)
        dst._style = copy.copy(src._style)
        if isinstance(src.value, str) and src.value.startswith("="):
            dst.value = Translator(src.value, origin=src.coordinate).translate_formula(dst.coordinate)
        else:
            dst.value = src.value
    mo.cell(r, 1).value = name
    mo.cell(r, 2).value = "ป่าไผ่สิงห์หิน"
    mo.cell(r, 3).value = lvl
    mo.cell(r, 4).value = "บอส" if boss else "ปกติ"
    r += 1
wb.save(path)
print(f"แก้ช่วงอ้างอิง {n_fix} สูตร · ต่อแถวเลเวลถึง {NEW_LAST - 4} · มอนรวม {r - 5} ตัว (mob085–090 ใหม่)")
