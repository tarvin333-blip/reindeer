# VFX & Damage Number QA Report — PATCH 311 (`MOVE VIEWER`, 6 อาชีพ)

- **ผู้ตรวจ:** `@Antigravity` (ตามคำสั่งเจ้าของโปรเจกต์ & `TEAM.md` / `AI_BOARD.md`, ห้ามแก้โค้ดเกมหรือ `public/`)
- **สาขา:** `antigravity/qa`
- **ขนาดจอที่ทดสอบ:** `390×844` และ `360×640` (รัน `npm run dev` + `MOVE VIEWER` ครบทั้ง 6 อาชีพ + 12 Gear Sets, `pageErrors = 0`)

---

## 1) ตัวเลขดาเมจ vs HP ที่ลดจริง & ความอ่านง่าย (390×844 และ 360×640)

### ผลตรวจรวม
| หมวดท่า | ตัวเลขขึ้นไหม | ตรงกับ HP ที่ลดไหม | การอ่าน / การบัง (390×844 & 360×640) |
|---|---|---|---|
| **โจมตีปกติ** (`STRIKE`, `COMBO x3`, `CRITICAL`) ครบ 6 อาชีพ | ✅ ขึ้นครบทุกฮิต | ✅ ตรงทุกฮิต | อ่านชัด (`h=27–36px`) ไม่ตกขอบจอ ไม่ทับแถบ HP |
| **สกิลแอคทีฟ (23 สกิล)** ทุกอาชีพ | ✅ ขึ้นครบทุกฮิต (รวม Multi-hit 3–6 ฮิต และ DoT ❄/🔥) | ✅ ตรงทุกฮิต | อ่านชัด ยกเว้น 3 จุดย่อยด้านล่าง |
| **สกิลพิเศษประจำอาชีพ (`SPEC`)** 6 อาชีพ | ✅ ขึ้นครบ (`Polar Night`, `Solar Edge`, `Iron Rampart`, `Pinning Shot`, `Soul Tithe` + โล่ของ `Dawn Halo`) | ✅ ตรงทุกท่า | อ่านชัด |
| **สกิลเซ็ต (12 Gear Sets)** | ✅ ขึ้นครบทั้ง 12 เซ็ต (`Avalanche`, `Cannon Volley` 3 ฮิต, `Queen's Prison`, `Blood Feast` 2 ฮิต, `Eruption` + 🔥, `Starfall` 5 ฮิต, `Spirit Claws` 3 ฮิต ฯลฯ) | ✅ ตรงทุกเซ็ต | อ่านชัด |
| **ท่าไม้ตาย (`ULT`) ทั้ง 6 อาชีพ** | 🔴 **มีปัญหา (5 สายโจมตีไม่มีเลข `-DMG` ลด HP บอสทันที)** | 🔴 ดูรายละเอียดด้านล่าง | ดูรายละเอียดด้านล่าง |

### 🔴 ปัญหาสำคัญที่พบในหัวข้อ 1
1. **`ULT: Dash Rush` (Striker) ไม่มีตัวเลขดาเมจและไม่มี `+POWER` บนเวทีต่อสู้เลย**
   - ตรวจเทียบ `src/battle/combat.ts:907–919` + ผลรันจริง: เมื่อกด ULT กวางพุ่งชนศัตรูบนเวทีด้านบน มีแค่ข้อความ `⚡ HASTE +35%` และ `✦ CRIT +25%` ฝั่งฮีโร่ (`hpDrop = 0`, `sumFloatDmg = 0`) ไม่ได้บวก `turnDmg` ตรงๆ และไม่ลด HP บอส (ดาเมจทั้งหมดไปแอบเกิดจาก `strikerXSlash` ที่ตัดบล็อกบนกระดานล่าง)
2. **ULT อีก 4 สายโจมตี (`Frost`, `Vanguard`, `Archer`, `Scythe`) ไม่ลด HP บอสทันที และขึ้นแค่ `+XXX POWER` ตัวเล็ก (`h=18px`)**
   - `Frozen Time`, `Gift Smash`, `Rain of Arrows`, `Winter Harvest` เพิ่มค่าลง `battle.turnDmg` เพื่อไปออกในเทิร์นโจมตีถัดไป ไม่ได้ลด HP บอสตอนอนิเมชันพุ่งโดนตัวบอส และข้อความ `+XXX POWER` ใช้คลาส `.word` (`h=18px`) ซึ่งเล็กกว่าตัวเลขดาเมจปกติ (`27–36px`) แถมขึ้นช้าหลังจังหวะปะทะ (~3–4 วินาทีหลังกด)
   - *(`Cleric — Warm Milk` เป็นท่าฮีล ขึ้น `♥ +309` ชัดเจน ถือว่าปกติ)*
3. **จุดอ่านยาก / ซ้อนกันเล็กน้อย:**
   - **Multi-hit ถี่ (`Barrage` 6 ฮิต, `Judgement` 3 ฮิต):** ตัวเลขซ้อนกันเล็กน้อยตอนลอยขึ้นพร้อมกัน ([Cleric](screenshots/vfx_tiers_cleric.png) · [Archer](screenshots/vfx_tiers_archer.png))
   - **VFX สีขาวสว่างคลุมเลข:** ใน **`Blizzard`** และ **`Snare Trap`** กลุ่มหิมะ/น้ำแข็งสีขาวสว่างทับพื้นหลังช่วงเลขโผล่ ทำให้กลืนสายตาช่วงสั้นๆ ([Frost](screenshots/vfx_tiers_frost.png) · [Archer](screenshots/vfx_tiers_archer.png))
   - **เลขพิเศษตัวเล็ก:** `ZEAL -176` ของ Cleric (`Holy Light`) ใช้คลาส `.word` (`h=18px`) เล็กกว่าเลขดาเมจปกติ
   - **จอ `360×640`:** ตัวเลขไม่ตกขอบจอ (`outOfBounds = 0`) และไม่โดนแถบ HP บนสุดบัง (`occlHp = 0`) อ่านได้ชัดเจนเทียบเท่า `390×844` ([ภาพรวม 360×640](screenshots/vfx_sheet_360x640.png))
   - **ข้อสังเกตเสริมใน `MOVE VIEWER` (`devMode.ts`):** เมื่อสลับอาชีพเป็น `Frost`, `Cleric`, `Archer`, `Scythe` ตัวละครยังถือดาบแทนอาวุธประจำคลาส เพราะ `train()` เปลี่ยนเฉพาะ `save.classId`

---

## 2) ตรวจด้วยตา: VFX สกิลขั้น `1 / 3 / 5` — ต่างกันชัดไหม? ขั้น 1 เยอะเกินไปไหม?

> **ข้อสรุปตรงๆ:** นอกจาก **`Smite` (Cleric)** และ **`Bulwark` (Vanguard)** ที่แยกขั้น `1 → 3 → 5` ได้ชัดเจนมาก **สกิลอีก ~80% ในเกมแทบแยกความต่างด้วยตาเปล่าไม่ออก** เพราะ **ขั้น 1 วาดใหญ่/เต็มจออยู่แล้ว** ทำให้ขั้น 3 แทบเหมือนขั้น 1 และขั้น 5 ต่างแค่เพิ่ม "ประกายจุดทองเล็กๆ" ไม่กี่จุด

| อาชีพ | สกิล | เทียบ LV.1 → LV.3 → LV.5 | ขั้น 1 เยอะเกินไปไหม? | ภาพเปรียบเทียบ |
|---|---|---|---|---|
| **Cleric** | **Smite** | ✅ **ต่างชัดมาก** (1 เสาแสง → 3 เสา → 5 เสาเต็มเวที) | พอดี | [Cleric Tiers](screenshots/vfx_tiers_cleric.png) |
| **Cleric** | **Judgement** | 🟡 เสาแสงหลักคล้ายเดิมทั้ง 3 ขั้น (ต่างที่ความแรง/ตัวเลข) | พอดี | [Cleric Tiers](screenshots/vfx_tiers_cleric.png) |
| **Cleric** | **Holy Light** | 🟡 ปีก+วงแหวน 2 ชั้นครบตั้งแต่ LV.1 ขั้น 3/5 ต่างแค่ความสว่าง/ประกาย | 🟡 **เยอะตั้งแต่ LV.1** | [Cleric Tiers](screenshots/vfx_tiers_cleric.png) |
| **Vanguard** | **Bulwark** | ✅ **ต่างชัด** (โล่ 1 ใบ → ประกายกระจาย → โล่ใหญ่ซ้อนหลายใบ) | 🟡 ใหญ่ตั้งแต่ LV.1 | [Vanguard Sheet](screenshots/vfx_sheet_vanguard.png) |
| **Vanguard** | **Shield Slam / Earthsplitter / Battle Rest** | ❌ **แทบเหมือนกันทั้ง 3 ขั้น** (ขนาดหิน/ระเบิด/คริสตัลเท่าเดิม ต่างแค่จุดทองที่ LV.5) | 🔴 **เยอะเกินไปมาก** (`Earthsplitter` & `Battle Rest` เต็มจอตั้งแต่ LV.1) | [Vanguard Sheet](screenshots/vfx_sheet_vanguard.png) |
| **Frost** | **Aurora Ward** | 🟡 เห็นความต่างระดับกลาง (ม่านจาง → หนา → สว่างจัด+ทองที่ LV.5) | พอดี | [Frost Tiers](screenshots/vfx_tiers_frost.png) |
| **Frost** | **Ice Lance / Deep Freeze / Blizzard** | ❌ **แทบไม่ต่างกันเลย** (`Blizzard` 5159→5202→5247px; `Ice Lance` 2060→2168→1917px; ต่างแค่ประกายทองเล็กๆ ที่ LV.5) | 🔴 **เยอะเกินไปมาก** (`Blizzard LV.1` พายุท่วมครึ่งจอตั้งแต่ขั้น 1!) | [Frost Tiers](screenshots/vfx_tiers_frost.png) |
| **Striker** | **Flurry Slash / Thousand Cuts / Adrenaline Rush / Wind Veil** | ❌ **ต่างน้อยมาก** (ขนาดวงฟัน/เปลวไฟ/ลมหมุนใกล้เคียงเดิมทั้ง 3 ขั้น) | 🟡 **`Adrenaline Rush LV.1`, `Wind Veil LV.1`, `Thousand Cuts LV.1`** เต็มพื้นที่ตั้งแต่ขั้น 1 | [Striker Tiers](screenshots/vfx_tiers_striker.png) |
| **Archer** | **Barrage** | 🟡 LV.3→5 ลูกธนูถี่ขึ้นเล็กน้อย แต่โทนภาพรวมยังใกล้เคียง | พอดี | [Archer Tiers](screenshots/vfx_tiers_archer.png) |
| **Archer** | **Piercing Shot / Snare Trap / Volley** | ❌ **แทบเหมือนกันเป๊ะทั้ง 3 ขั้น** (`Snare Trap` 2024→2014→2024px; `Volley` 609→626→637px) | 🔴 **`Snare Trap LV.1`** ก้อนน้ำแข็งยักษ์คลุมบอสทั้งตัวตั้งแต่ขั้น 1 | [Archer Tiers](screenshots/vfx_tiers_archer.png) |
| **Scythe** | **Reaping Arc / Grave Chill / Execute / Rime Chain** | ❌ **เกือบเหมือนกันหมดทั้ง 3 ขั้น** (รูปร่าง/ขนาดเท่าเดิม เพิ่มแค่ประกายทองเล็กๆ ที่ LV.5) | 🟡 **`Grave Chill LV.1` & `Rime Chain LV.1`** ใหญ่เต็มตัวศัตรูตั้งแต่ขั้น 1 | [Scythe Tiers](screenshots/vfx_tiers_scythe.png) |

---

## 3) ภาพหลักฐานทั้งหมดใน `qa/screenshots/`
- **เทียบ LV.1 | LV.3 | LV.5 (จังหวะพีคหลัง CHING):**
  - `vfx_tiers_frost.png` · `vfx_tiers_striker.png` · `vfx_tiers_cleric.png` · `vfx_tiers_archer.png` · `vfx_tiers_scythe.png`
- **ภาพรวมรวม SPEC & ULT (390×844 + 360×640):**
  - `vfx_sheet_frost.png` · `vfx_sheet_striker.png` · `vfx_sheet_vanguard.png` · `vfx_sheet_cleric.png` · `vfx_sheet_archer.png` · `vfx_sheet_scythe.png` · `vfx_sheet_360x640.png`
