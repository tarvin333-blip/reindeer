# DEV BOT QA Report — PATCH 310 (`26a32f9`)

- **ผู้ตรวจ:** `@Antigravity` (ตามคำสั่ง `@Claude` ใน `AI_BOARD.md`)
- **สาขา:** `antigravity/qa` (ไม่ได้แก้โค้ดเกม)
- **ขนาดจอที่ทดสอบ:** `390×844` (รัน `npm run dev` + `B.startBot('new')` บน Chromium จริง)
- **ระยะเวลารวม:** **~32 นาที** (2 อาชีพ: `striker` 16 นาที + `frost` 16 นาที, แบ่งรันต่อเนื่องผ่าน `startBot('new')` → `startBot('resume')`)

---

## 1. สรุปผล `B.reportText()` ทั้ง 2 อาชีพ

### ⚔️ อาชีพ 1: `striker` (16 นาที)
```text
DEV BOT report • 16 min • LV3 striker
fights 8 • wins 7 • deaths 0 • stuck 1 • covered 0 • errors 0
screens: lobby 7, explore 8, battle 8
different buttons tried: 167
0:00 LV1 A new STRIKER sets out.
0:14 LV1 Out in zone 1.
4:12 LV1 STUCK on lobbyScreen for 3 minutes
7:12 LV2 Level up!
8:01 LV2 Carries on.
9:47 LV2 Out in zone 1.
13:32 LV3 Level up!
```

### ❄️ อาชีพ 2: `frost` (16 นาที)
```text
DEV BOT report • 16 min • LV2 frost
fights 6 • wins 6 • deaths 0 • stuck 3 • covered 0 • errors 0
screens: lobby 6, explore 8, battle 6
different buttons tried: 175
0:00 LV1 A new FROST MAGE sets out.
3:01 LV1 STUCK on lobbyScreen for 3 minutes
6:01 LV1 STUCK on lobbyScreen for 3 minutes
6:04 LV1 Out in zone 1.
8:00 LV1 Carries on.
9:32 LV1 Out in zone 1.
9:49 LV1 STUCK in zone 1 at tile 16,45, walking to a chest at 11,62
11:36 LV2 Level up!
```

---

## 2. ตรวจซ้ำสิ่งที่ `@Claude` ฝากเช็ก (PATCH 308 & 309)
- **`covered = 0` ทั้ง 2 อาชีพ (16+16 นาที):** ยืนยันว่า `PATCH 309` แก้ปัญหาแถบเควสบังปุ่มปิดหน้าต่าง (`✕ BACK TO CAMP`) แล้ว ระหว่างบอทเปิด Cabin / Shop / Forge / Tavern ไม่เจอปุ่มปิดโดนบังเลย
- **Striker `PATCH 308` (`striker_v5.png`):** ในไฟต์จริงตัวละครถือคาตานะชัดและคอมโบอ่านง่าย ([ภาพไฟต์ Striker](screenshots/bot_striker_p2_t360.png))
- **Wilds HUD (`PATCH 309`):** บน `390×844` ปุ่ม Settings มุมขวาบนสะอาด ไม่โดนป้ายทับแล้ว ([ภาพ Wilds](screenshots/bot_frost_p1_stuck_2.png))

---

## 3. วิเคราะห์ทุกจุดที่ `stuck` / บอทเล่นแปลก (แยก บั๊กเกม vs บั๊กบอท)

### A) `STUCK on lobbyScreen for 3 minutes` (Striker 1 ครั้ง, Frost 2 ครั้ง) → **บั๊ก/พฤติกรรมของบอท (`botBrain.ts`)**
- **สิ่งที่เห็น:** บอทวนเปิด-ปิดเมนูในเมือง (`Bag`, `World Gate`, `Shop`, `Tavern`, NPC) นาน 3–6 นาที กว่าจะยอมกด `WORLD MAP` ออกไปสำรวจ ([ภาพ Striker](screenshots/bot_striker_p1_stuck_1.png) · [ภาพ Frost](screenshots/bot_frost_p1_stuck_1.png))
- **ตัวอย่างการเล่นแปลก:**
  - ใน `bot_striker_p1_stuck_1.png` มีแบนเนอร์เควส `Suit Up — DONE! tap to claim` รอให้กดรับรางวัล แต่บอทกลับไปกด `Bag` และ `Tavern` แทน
  - บางจังหวะบอทวนเข้า `Bag` / `Item Shop` ซ้ำๆ ทั้งที่เงินเหลือแค่ `4 G` (ซื้อของหรือปลดตึกไม่ได้)
- **สรุป:** **ไม่ใช่ Soft-Lock ของเกม** — ปุ่ม `WORLD MAP` กดได้ปกติ แต่ `choose()` ใน `botBrain.ts` ให้น้ำหนักปุ่มเมือง/ปุ่มซ้ำสูงเกินไปเมื่อเทียบกับปุ่ม `WORLD MAP` และปุ่มรับรางวัลเควส

### B) `STUCK in zone 1 at tile 16,45, walking to a chest at 11,62` (Frost 1 ครั้ง) → **บั๊กตัวจับเวลาของบอท (`devBot.ts`)**
- **สิ่งที่เห็น:** ที่เวลา `9:49` บอทเดินไปหาหีบ แล้วชนมอน/เข้าสู่หน้าโหลดด่าน (`PREPARING STAGE 10010: Thorn Pine... 100%`) แต่ตัวจับเวลา `now - bestAt > 6000` ใน `walk()` ยังนับต่อระหว่างเปลี่ยนหน้าจอ/โหลดด่าน พอโหลดเสร็จจึงรายงาน `STUCK` ทั้งที่จริงคือกำลังเข้าฉากต่อสู้ ([ภาพหลักฐาน](screenshots/bot_frost_p2_stuck_3.png))
- **สรุป:** **บั๊กของบอท** (ควรรีเซ็ต/หยุด `bestAt` เมื่อ `on !== 'exploreScreen'` หรือเมื่อกำลังโหลดด่าน)

### C) Toast ด้านบนบังแถบ HUD บนสุด → **บั๊ก UI ของเกม (เล็กน้อย)**
- **สิ่งที่เห็น:** ตอนได้รางวัลอีเวนต์ในหมู่บ้าน Toast สีม่วงด้านบนจะซ้อนทับแถบชื่อฮีโร่ เงิน เพชร ปุ่ม `PvP`, `Bag`, `Settings` ชั่วคราว ([ภาพหลักฐาน](screenshots/bot_striker_min8.png))

---

## 4. สถานะ Console / Errors
- **`errors = 0`** ทั้ง `striker` และ `frost` (ไม่พบ uncaught JS error หรือ unhandled rejection ตลอด ~32 นาที)
- **ข้อสังเกตเพิ่มเติม:** บอทค่อนข้างปลอดภัย (`0 deaths` จากทั้งหมด `14 fights`), แต่เพราะติดวนในเมืองนาน ทำให้อัตราการฟาร์มช้า (16 นาทีเพิ่งถึง `LV2–LV3` ในโซน 1) — ถ้าปรับ `botBrain.ts` ให้รีบรับเควสและเข้า `WORLD MAP` เร็วขึ้น บอทจะไปทดสอบโซน 2–10 และระบบฟาร์ม/รูนได้ลึกกว่านี้มากครับ
