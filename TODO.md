# TODO — งานค้างของเกม Reindeer (อัปเดตทุกครั้งที่ทำเสร็จ/มีงานใหม่)

สถานะล่าสุด: PATCH 91

> ⏳ ล็อกอิน Google (PATCH 90) โค้ดเสร็จแล้ว รอ: Web API key + เปิด Google ใน Firebase Authentication + Authorized domain + rule `accounts` · เล่นได้ที่ https://tarvin333-blip.github.io/reindeer/

## 🔴 รอผู้ใช้ (ต้องได้ข้อมูล/ภาพก่อน)
- [ ] คัตอินที่หันผิดทาง — รอบอกว่าตัวไหน
- [ ] Chibi sprite ของ Archer / Scythe (ใช้ PixelLab generate-with-style แบบ Vanguard) — Cleric ชุด PixelLab #5 พร้อมท่าเคลื่อนไหวเก็บไว้แล้ว ยังไม่ได้ใส่ (ตัวเดิมยังโอเค)
- [ ] Striker: เฟรม windup / cast เพิ่ม
- [ ] บอส 2–5 แบบสวยขึ้น (pose set แบบบอส 1) — มอนลูกกระจ๊อกปล่อยไว้
- [ ] แมพหมู่บ้านแนวตั้ง (~9:16) ให้เต็มจอมือถือสูง
- [ ] ภาพ landmark ในป่า (ตอนนี้เป็นภาพวาดด้วยโค้ดชั่วคราว)

## 🟡 ทำได้เลย (เล็ก/เร็ว)
- [ ] ทดสอบ: เพื่อนลองเล่นมอนในป่าบนมือถือหลัง PATCH 66 ว่ายังแล่กไหม

## 🟢 งานเกมเพลย์ (ใหญ่กว่า)
- [ ] ปุ่มใช้ไอเทมระหว่างต่อสู้ (เคยตัดไว้เพราะ pacing — ต้องคุยก่อน)
- [ ] บอส Snowman King
- [ ] NPC เนื้อเรื่องในแมพป่า

## 🔵 ออนไลน์ (ทีหลัง)
- [ ] ล็อกอิน (Firebase Anonymous Auth) + rules เข้มขึ้น + กันโกง
- [ ] Friend Points + รางวัลเทศกาล
- [ ] เห็นผู้เล่นอื่นเดินในแมพป่า (realtime presence)

## ✅ เสร็จล่าสุด
- PATCH 79 Vanguard ชุดใหม่จาก PixelLab (สไตล์เดียวกับ Ice Mage / Striker, หน้าขรึมแบบลุง, เกราะไหล่ม่วง) ทั้งฉากต่อสู้และเดินในแมพ
- PATCH 80 Shield Slam ของ Vanguard ใช้ VFX ที่คุณเจน (วงลม → โซนิคบูม → แสงแฉกปะทะ → เศษแสงสลาย) ตัวละครพุ่งชนด้วยโล่ จังหวะระเบิดตรงกับที่ศัตรูสะดุ้ง
- PATCH 81 แก้ Shield Slam ให้วงลมล้อมโล่จริงและเคลื่อนไปพร้อมตอนพุ่ง + ชื่อสกิลตัวเล็กลง
- PATCH 82 Shield Slam แบบโซนิคบูม: ตัวละครพุ่งทะลุวงลมไปชนศัตรูถึงตัว วงลมค้างอยู่ตรงจุดที่ทะลุ แล้วแสงแฉกแตกตรงจุดปะทะ
- PATCH 83 Bulwark ของ Vanguard ใช้ VFX ที่คุณเจน (วงน้ำที่พื้น → เสาน้ำเกลียว → ประกายสลาย) เสาอยู่หลังตัว วงพื้นด้านหน้าอยู่หน้าเท้า หน้ายังเห็น
- PATCH 84 Bulwark: เสาน้ำบังตัวละครได้เต็มๆ ตามที่คุณบอก
- PATCH 85 Bulwark: เสาแสงพุ่งต่อขึ้นไปจนสุดจอ
- PATCH 86 เพิ่มพิกเซลฟิสิกส์ของผมเองลงบนทุกสกิลที่ใช้ภาพของคุณ (Shield Slam, Bulwark, Flurry, Wind Veil, Adrenaline, Blizzard) ให้ตรงจังหวะเฟรม
- PATCH 87 Earthsplitter ใช้ VFX หินผุดของคุณ (มีรอยแยกวิ่งไปหาศัตรูก่อน + เศษหินฟิสิกส์) และแก้เขา Vanguard เป็นเขาแฉกแบบ Ice Mage ทุกเฟรม
- PATCH 78 เอาตัวละครบอต (RIVAL AI) ออกจาก Hall of Fame / Matchmaking เหลือแต่ผู้เล่นจริง
- PATCH 77 Cleric ชุดใหม่ (หัวโตแบบ chibi เข้ากับ Ice Mage / Striker) ทั้งฉากต่อสู้และเดินในแมพ
- PATCH 76 เก็บสี sprite Vanguard / Cleric (ลดสีจาก JPG, เส้นขอบสีเดียว) ระหว่างรอภาพใหม่
- PATCH 75 ดวลสด: ปุ่ม 🎲 RANDOM MATCH จับคู่กับใครก็ได้ที่กำลังหาอยู่ (ไม่ต้องใช้โค้ด) + คู่มือ Settings อัปเดต
- PATCH 74 Skill tree Archer (MARKSMAN / TRAPPER) + Scythe (REAPER / WINTER SOUL) + อัปเกรด ULT, ULT ของ Archer/Scythe ทำลายบล็อกบนกระดานด้วย → ครบทั้ง 6 คลาส
- PATCH 73 Chibi sprite Cleric (ฉากต่อสู้ + เดินในแมพ)
- PATCH 72 Skill tree Cleric (JUDGEMENT / SANCTUARY) + อัปเกรด ULT LV.2–4
- PATCH 71 Vanguard เดินในหมู่บ้าน/แมพป่าด้วย sprite ใหม่ + เปลี่ยนชื่อ Hammer Slam → Shield Slam
- PATCH 70 Chibi sprite Vanguard ในฉากต่อสู้ (ยืน/หายใจ, ตั้งท่า, กระแทกโล่, เจ็บ, ยกโล่ร่าย)
- PATCH 69 Skill tree Vanguard (HAMMER / FORTRESS) + อัปเกรด ULT LV.2–4
- PATCH 68 ไอคอนอีโมจิทั้งหมดในเกมเป็นพิกเซลอาร์ต (กระเป๋า ฯลฯ) + ซ่อนอวาตาร์ที่หายไปเกิน 30 วัน + ท่าโจมตีไม่ยืด sprite ขยับทีละพิกเซล
- PATCH 67 ปุ่ม ⚙️ Settings + Manual รวมที่เดียว ลดปุ่มบนจอ (หน้าแรก 3 ปุ่ม, แถบหมู่บ้าน 3 ปุ่ม)
- PATCH 66 แก้แล่กตอนสู้มอนในป่า
- PATCH 65 ดวลสดกับเพื่อน (โค้ดห้อง) + เอา Pick a Buff ออกหลัง PvP
- PATCH 64 สีการ์ดยูนิตตรงกับสีบล็อกในเกม
- PATCH 63 PvP อวาตาร์ใช้ sprite ใหม่ + บาลานซ์
