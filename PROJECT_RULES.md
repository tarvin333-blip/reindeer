# XMAS MERGE RPG — Project Rules & Art Direction

## 1. Visual & Color Direction (Strict)
- **Theme:** Cozy Winter Pastel Minimal Pixel Art.
- **No Pure White / No Pure Black:** ห้ามใช้ `#FFFFFF` หรือ `#000000` เป็นพื้นหลังหรือเส้นขอบ ให้ใช้โทนครีมอบอุ่น (`#e8dfd0`, `#ddd2bf`), สีฟ้าหม่นสำหรับแท่นตัวละคร (`#9eb2c0`), และสีพลัมเข้ม (`#43394f`) สำหรับข้อความ/กรอบ UI
- **Lineless Shaded Sprites:** สไปรต์ตัวละคร ยูนิต และไอเทมให้ใช้การไล่แสง-เงา (Highlight / Midtone / Shadow) แทนการตัดเส้นขอบดำ 1px เพื่อให้มินิมอลและมีพื้นที่เก็บรายละเอียด
- **True Pixel UI:** กรอบหน้าต่าง ปุ่ม และหลอดเลือดต้องเป็นสไตล์พิกเซลสันคม (`border-radius: 0`, `image-rendering: pixelated`) ไม่มีเงาเบลอ ไม่มี CSS Gradient และไม่ใช้อีโมจิแทนไอคอน

## 2. Character, Race & Equipment Rules
- **Character Creation (Step 1):** แสดงตัวละครสวมชุดลำลองเปล่าๆ (ยังไม่มีหมวกและอาวุธ) เลือกชื่อ, สีผม, สีขอบชุด, เผ่า/เพศ (Human M/F, Reindeer M/F) และมีทรงผมเฉพาะ 4 แบบต่อเผ่า/เพศ
- **Distinct Silhouettes:** เผ่ามนุษย์โครงร่างสมดุล ส่วนเผ่ากวางช่วงบนสง่า ช่วงล่าง/ขาเพรียวเล็กกว่า มีกีบเท้า หูกวาง และเขากวางยาวแตกแขนงชัดเจน
- **Permanent Class Lock (Step 2):** เลือกคลาสครั้งเดียว (Striker, Vanguard, Frost Mage, Cleric) และล็อกคลาสถาวรในหน้าแคมป์เพื่อป้องกันการปั๊มของฟรี
- **3-Slot Paper Doll System:** แยกเลเยอร์อุปกรณ์แค่ 3 ช่องหลักคือ **หัว (Head)**, **มือ (Weapon)**, **ตัว (Outfit)** รองรับระบบ Drag & Drop จากกระเป๋าที่มีแท็บกรองแยกหมวด

## 3. Core Gameplay & Game Feel
- **Flow:** Cinematic Bottom-to-Top Panning Intro (Final Fantasy Style Logo + Parallax Snow) -> Title -> Char Creation -> Class Selection -> Lobby Hub (Hero / Stage / Craft / Deck) -> Battle.
- **Turn-Based Drop & Merge:** เฟสพัซเซิลหย่อน 4 ลูก/เทิร์น พร้อมแรงดูดคอมโบ + Fever Blast ทุก 3 คอมโบ -> สลับเป็นเฟสต่อสู้ Spotlight
- **Visual Mechanic Feedback:** เวลายูนิตแตก/รวมร่าง ต้องมีลูกพลังแยกสีลอยเข้าเกจเป้าหมาย (ส้มแดง=ATK, เขียว=HP, ฟ้า=DEF/Freeze, ม่วง=Skill)
- **Combat Pacing & Juice:** แยกจังหวะ Wind-up -> Strike -> Hit-Stop -> Recoil, มีระบบ Critical Hit พร้อมตัวเลขลอยหลายขนาด, เอฟเฟกต์เลือดพิกเซลสาดติดหน้าจอ/UI ค้าง 5–6 วินาทีก่อนค่อยๆ เฟดออก, และระบบ Pixel Cut-In Time สำหรับสกิลประจำคลาสและช็อต Armor Break

## 4. Director QA Gate (Mandatory Before Every Delivery)
- ทุกครั้งที่แก้ UI หรือเพิ่มสไปรต์ Agent ต้องรันเกมบนเบราว์เซอร์ในตัว ตรวจสอบด้วยสายตาผ่าน Screenshot Artifact ว่า:
  1. ไม่มีชิ้นส่วนหมวก/อาวุธลอย หรือคอ/หัวขาด
  2. ไม่มีพิกเซลเบี้ยวจาก Non-Integer Scaling
  3. พื้นหลังไม่กลืนกับตัวละคร และ layout เต็มจอมือถือ (`100dvh`) ไม่มีพื้นที่ว่างด้านล่าง
