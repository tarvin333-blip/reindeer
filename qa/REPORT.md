# QA Report — PATCH 306 (`00d34ac`)

- **ผู้ตรวจ:** `@Antigravity` (Browser QA on `npm run dev`, branch `antigravity/qa`)
- **ขนาดจอที่ทดสอบ:** `360×640` และ `390×844`
- **ขอบเขต:** ตรวจครบตามหัวข้อ "งานแรกของ Antigravity" ใน `TEAM.md` (ไม่แก้โค้ดเกม)

---

## สรุปผล 3 หัวข้อหลัก

### 1) VFX สกิลขั้น 1 / 3 / 5 และ ULT ทุกอาชีพ (`Settings > DEV MODE > MOVE VIEWER`)
- **สถานะ `MOVE VIEWER`:** **ยังเข้าดูในโหมดผู้เยี่ยมชมไม่ได้** — เมื่อเปิด `Settings` ในบัญชี `Guest` ปุ่ม `DEV MODE` ไม่แสดง (ต้องให้เจ้าของโปรเจกต์ล็อกอินบัญชี Google ที่ได้รับสิทธิ์ก่อน ตามกติกาใน `TEAM.md`)
- **ผลตรวจจากไฟต์ปกติ (Striker):**
  - **Dash Rush! (ULT)** คัตอินตัวละคร + แถบความเร็ว + ตัวหนังสือ `"ONE CUT..."` + ป้าย `"DASH RUSH!"` ชัดเจนและสะใจดี
  - **จุดที่พบ:** บนจอ `360×640` ข้อความคำอธิบายย่อยในแบนเนอร์เอียง (`"...de of the winter stag, run with..."`) โดนตัดขอบซ้าย-ขวา ([ภาพประกอบ](screenshots/09_striker_ult_360.png))

### 2) Wilds: จุดที่ดูโล่งแต่เดินไม่ได้ (`PATCH 306`)
- **ผลตรวจ:** **ผ่าน (ไม่พบกำแพงล่องหน)** — ทดลองเดินด้วยปุ่มลูกศร, WASD และแตะเดินบน `Zone 1: Cookie Meadow` (`390×844`) ทั้งลานหิมะด้านล่าง กลาง เหนือ ถนนดิน ลานหินคันโยก และขอบบ่อน้ำแข็ง เดินผ่านได้ลื่นทุกจุดที่ดูโล่ง ([ภาพประกอบ](screenshots/07_wilds_clearings_ok_390.png))
- **บั๊ก HUD ที่พบใน Wilds:** ป้าย `"1 here • 8 avatars"` ซ้อนทับขอบล่างของปุ่ม `Settings` ใต้ปุ่ม `PK OFF` ทั้งจอ `360×640` และ `390×844` ([ภาพประกอบ](screenshots/06_wilds_hud_overlap_390.png))

### 3) หน้าจอที่มีข้อความหรือปุ่มล้น ซ้อน หรือกดไม่ได้

#### 🔴 บั๊กวิกฤต (Soft-Lock / กดปุ่มไม่ได้)
1. **แบนเนอร์ `REQUIRED QUEST 1/3..3/3` บังปุ่ม `✕ BACK TO CAMP` ในหน้าต่างอาคาร (Cabin, Tavern, Forge)** ทั้ง `360×640` และ `390×844`
   - ปุ่มปิดหน้าต่างถูกแบนเนอร์เควสบังมิด กดไม่ได้ (`ELEMENT_OCCLUDED`) และกด `Escape` หรือแตะพื้นหลังก็ปิดไม่ได้
   - ยิ่งใน `REQUIRED QUEST 3/3` (อัปเกรดยูนิต `85 G`) ถ้าผู้เล่นเผลอกดอัปเกรด `Forge LV.2` (`130 G`) จนเงินเหลือ `< 85 G` ปุ่ม `LV UP` จะถูกปิดใช้งาน และออกจากหน้า Forge ไม่ได้เลย (ติดล็อกถาวร) ([Cabin](screenshots/01_cabin_quest_occlude_360.png) · [Forge Soft-Lock](screenshots/02_forge_softlock_360.png))
   - **ข้อความไม่ตรงปุ่มจริง:** เควส `3/3` เขียนว่า `"Upgrade Units (costs coins)"` และ `"Press LEVEL UP"` แต่ชื่อแท็บ/ปุ่มจริงในจอคือ `"UNITS"` และ `"LV UP"`

#### 🟡 จุดล้น / ซ้อนทับ / ถูกตัดขอบ
2. **Camp / Lobby (`360×640`):**
   - ป้าย NPC กับป้ายอาคารซ้อนกัน: `Bartender` ทับด้านขวาของ `Shopkeeper`, `Elder` ทับ `Our Cabin LV.1`, `Smith` ทับ `Forge LV.2` ([ภาพประกอบ](screenshots/03_camp_overlaps_360.png))
   - ป้าย `PvP` มุมขวาบนหายไปบนจอ `360×640`
   - บน `390×844`: ป้ายแยกกันชัดขึ้น แต่ `Reindeer Tavern (100 G)` โดนตัดขอบขวานิดหน่อย ([ภาพประกอบ](screenshots/04_camp_390.png))
   - ข้อความ Toast ด้านบน (เช่น `"Normal mode..."`, `"Item Shop unlocked!"`) ชอบทับปุ่ม `SKIP >>` / ชื่อฮีโร่ / `✕ BACK TO CAMP` ชั่วคราว
3. **Class Select (`360×640` และ `390×844`):**
   - ปุ่ม `◀` (Previous class) ชิดขอบซ้ายจนถูกตัด `1px` (`x = -1`) และมีขอบ/ป้ายเล็กๆ โผล่หลังมุมบนซ้ายของปุ่ม `ENTER CAMP` / `LOCKED` ([ภาพประกอบ](screenshots/05_class_select_360.png))
4. **Cabin (`360×640`):**
   - ในแท็บ `HERO` ปุ่ม `ENHANCE` / `EQUIPPED` ล้นตกขอบล่างของหน้าต่าง
   - สปอตไลต์ `"TAP THE DECK TAB!"` บน `360×640` ชี้ต่ำลงมาตรง `TestHero LV.2` แทนที่จะชี้แท็บ `DECK` (แต่ `390×844` ชี้ตรง)
   - ในแท็บ `DECK` ป้าย `"PICK SLOT T1!"` บังแท็บ `HERO`
5. **Tavern & Forge:**
   - Tavern: ป้าย `"RECRUIT A UNIT!"` ทับคำว่า `"(Mascot)"` ของ Hot Cocoa Slime
   - Forge: ป้าย `"TAP THE UPGRADE TAB!"` บังปุ่มอัปเกรด Forge
6. **Settings (`360×640`):**
   - ข้อความ `"Walk with"` ถูกตัดเป็น `"Walk ..."` ([ภาพประกอบ](screenshots/10_settings_360.png))
7. **Battle (`360×640`):**
   - แถบคำแนะนำกลางจอ `"DETONATE! Touch a GOLD block: its whole group bl..."` โดนตัดหลังปุ่ม `[?]` ([ภาพประกอบ](screenshots/08_battle_clip_360.png))
   - มีเศษขอบภาพเล็กๆ โผล่หลังมุมบนซ้ายของปุ่ม `CAMP` ทั้งสองขนาดจอ

---

## หมายเหตุเทคนิคระหว่างทดสอบ
- ไม่พบ Uncaught JS Exception
- ในสภาพแวดล้อมแซนด์บ็อกซ์มีการบล็อก/403 ไฟล์ภาพ UI บางส่วน (เช่น `icons.webp`, `scroll.png`, `enemies/*.png`) ทำให้บางไอคอนขึ้นเป็นช่องว่างและบางแผงดูมืด แต่ไม่มีผลต่อการตรวจ layout/การเดิน Wilds และ soft-lock ของระบบเควส
- ยังไม่ได้ทดสอบ `MY FARM` เนื่องจากปลดล็อกที่ `LV.4` (ตัวทดสอบอยู่ที่ `LV.2`)
