# XMAS MERGE RPG — Project Rules & Art Direction

## 1. Visual & Color Direction (Strict)
- **Theme:** Cozy Winter Pastel Minimal Pixel Art.
- **No Pure White / No Pure Black:** ห้ามใช้ `#FFFFFF` หรือ `#000000` เป็นพื้นหลังหรือเส้นขอบ ให้ใช้โทนครีมอบอุ่น (`#e8dfd0`, `#ddd2bf`), สีฟ้าหม่นสำหรับแท่นตัวละคร (`#9eb2c0`), และสีพลัมเข้ม (`#43394f`) สำหรับข้อความ/กรอบ UI
- **Lineless Shaded Sprites:** สไปรต์ตัวละคร ยูนิต และไอเทมให้ใช้การไล่แสง-เงา (Highlight / Midtone / Shadow) แทนการตัดเส้นขอบดำ 1px เพื่อให้มินิมอลและมีพื้นที่เก็บรายละเอียด
- **True Pixel UI:** กรอบหน้าต่าง ปุ่ม และหลอดเลือดต้องเป็นสไตล์พิกเซลสันคม (`border-radius: 0`, `image-rendering: pixelated`) ไม่มีเงาเบลอ ไม่มี CSS Gradient และไม่ใช้อีโมจิแทนไอคอน

## 2. Character, Fixed-Gender Classes & 20-Unit Roster Rules
- **Reindeer-Only Fixed-Gender Classes:** ตัดระบบเลือกเผ่า/เพศออก เหลือเผ่ากวางเรนเดียร์ล้วน โดยล็อกเพศตาม 4 อาชีพหลัก:
  - **Striker** (กวางชาย) — สายบุก ATK / CRIT
  - **Vanguard** (กวางชาย) — อัศวินสายแทงค์ HP / DEF
  - **Frost Mage** (กวางหญิง) — จอมเวทหิมะ MAG / CTRL
  - **Cleric** (กวางหญิง) — เอลฟ์บาริสต้า HEAL / SUP
- **Direct Class Selection:** กดเริ่มเกมใหม่เข้าหน้าเลือกคลาสพร้อมตั้งชื่อและปรับแต่งทรงผม/สีผมได้ทันที และล็อกคลาสถาวรเมื่อเข้าแคมป์
- **3-Slot Paper Doll System:** แยกเลเยอร์อุปกรณ์ 3 ช่องหลักคือ **หัว (Head)**, **มือ (Weapon)**, **ตัว (Outfit)** รองรับ Drag & Drop จากกระเป๋าที่มีแท็บกรองแยกหมวด
- **20 Unique Units & 5-Unit Active Deck:** ยูนิตมีตัวตนและเพศชัดเจน 20 ชนิดพร้อมสไปรต์พิกเซล 16×16 ที่มีเอกลักษณ์ไม่ซ้ำกัน ผู้เล่นจัดทีม 5 ชนิดลง Deck เพื่อใช้หย่อนรวมร่างในสนามต่อสู้ และสามารถอัปเกรดเลเวลยูนิตด้วยเงินที่ร้าน Craft

## 3. Core Gameplay, Viscous Splatter & Game Feel
- **Flow:** Cinematic Bottom-to-Top Panning Intro -> Title -> Class Selection -> Camp Hub -> Battle.
- **Turn-Based Drop & Merge:** เฟสพัซเซิลหย่อน 4 ลูก/เทิร์น พร้อมแรงดูดคอมโบ + Fever Blast ทุก 3 คอมโบ -> สลับเป็นเฟสต่อสู้ Spotlight
- **Visual Mechanic Feedback:** เวลายูนิตแตก/รวมร่าง มีลูกพลังแยกสีลอยเข้าเกจเป้าหมาย (ส้มแดง=ATK, เขียว=HP, ฟ้า=DEF/Freeze, ม่วง=Skill)
- **Combat Pacing & Viscous Blood Splatter:**
  - แยกจังหวะ Wind-up -> Strike -> Hit-Stop -> Recoil + Critical Hit + Pixel Cut-In Time
  - เอฟเฟกต์เลือดพิกเซลแบบข้นย้อย (Viscous Dripping Physics มีหัวหยดหนา รอยไหลแคบ และแสงสะท้อนเปียก) กระเซ็นลง 3 เลเยอร์แยกเวลาจางหายไม่พร้อมกัน:
    - **กลางจอ (Screen):** จางหายเร็ว 2–3 วินาที เพื่อไม่กวนการเล่น
    - **กรอบ UI รอบๆ (UI Borders):** ค้าง 5–8 วินาทีแล้วค่อยๆ จางหายทีละหยด
    - **บนตัวละครและฉากต่อสู้ (Characters & Stage):** เลอะตัวฮีโร่ บอส และพื้นหลัง ค้าง 5–8 วินาทีแล้วค่อยๆ จางหาย

## 4. Roadmap (Upcoming Phases)
- **Phase B:** ฉากแคมป์ 2D Pixel Art เดินไปมาได้ (กระท่อมเก็บของ/จัดเด็ค, ร้านไอเทม, ร้านตีอาวุธ/อัปยูนิต, บาร์, ประตูออกแมพ) พร้อมระบบปลดล็อก/อัปเกรดอาคารด้วยเงิน
- **Phase C:** แผนที่โลก (Pixel Art World Map)
- **Phase D:** ระบบบาร์ (Tavern): หายูนิตใหม่, เควสบาร์, ระบบสานสัมพันธ์ (Bond/Affinity) & อีเวนท์พิเศษ
- **Phase E:** เจนภาพ Cut-In & สไปรต์ PNG จริง

## 5. Director QA Gate (Mandatory Before Every Delivery)
- ทุกครั้งที่แก้ UI หรือเพิ่มสไปรต์ ต้องรันเกมบนเบราว์เซอร์ ตรวจสอบผ่าน Screenshot ว่า:
  1. ไม่มีชิ้นส่วนหมวก/อาวุธลอย หรือคอ/หัวขาด
  2. ไม่มีพิกเซลเบี้ยวจาก Non-Integer Scaling
  3. พื้นหลังไม่กลืนกับตัวละคร และ layout เต็มจอมือถือ (`100dvh`) ไม่มีพื้นที่ว่างด้านล่าง
