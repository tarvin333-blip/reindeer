# AGENTS.md — อ่านก่อนแก้โค้ด (สำหรับ AI/Agent ทุกตัว: Codex, ChatGPT, Claude)

เกมนี้คือ pixel-art Christmas puzzle-RPG (Vite 6 + TypeScript + vanilla canvas). เจ้าของโปรเจกต์เป็นสถาปนิก ใช้ they/them ตอบเป็น **ภาษาไทย** กระชับ เป็นกันเอง.

**ไฟล์ที่ต้องอ่านก่อน:** `CLAUDE.md` (คู่มือวิศวกรรม + ประวัติทุก PATCH) · `TODO.md` (งานค้าง ภาษาไทย) · `HANDOFF.md` (สถานะ ณ ตอนส่งต่อ + prompt เริ่มงาน)

## กฎที่ห้ามพลาด
1. ตอบผู้ใช้เป็นภาษาไทยเท่านั้น. ข้อความในเกมทั้งหมดเป็นภาษาอังกฤษ.
2. แย้งอย่างตรงไปตรงมาถ้าไอเดียทำให้จังหวะเกม/ประสิทธิภาพ/UX แย่ อย่าเออออทุกอย่าง.
3. **ทุกคำขอ/ไอเดียของผู้ใช้ แม้ "ไว้ก่อน" ต้องลง `TODO.md` ในเทิร์นเดียวกัน.** ท้ายทุกคำตอบสรุปงานค้างจาก `TODO.md` (เรียงความสำคัญ) + ลิงก์เล่น https://tarvin333-blip.github.io/reindeer/
4. ก่อน commit: `npx tsc --noEmit && npm run build` ต้องผ่าน แล้ว `git checkout package-lock.json`.
5. ผู้ใช้อนุมัติล่วงหน้าให้ merge งานที่สั่งใน Reindeer เข้า `main` เมื่อทำเสร็จและผ่านการตรวจตามข้อ 4 โดยไม่ต้องถามซ้ำ เว้นแต่ผู้ใช้สั่งให้รอเฉพาะงานนั้น แล้วตรวจผล deploy ของ GitHub Pages ทุกครั้ง. **เพิ่มเลข `PATCH` ใน `src/version.ts` ทุกครั้งที่โค้ดเปลี่ยน** และเพิ่มบูลเล็ตในหัวข้อ PATCH ของ `CLAUDE.md`.
6. เมื่อเปลี่ยนเกมเพลย์ ให้อัปเดตข้อความสอนในชุดเดียวกัน: `TUTORIAL_STEPS`/`CONTEXT_HINTS` (battleController.ts), `LOADING_TIPS` (src/ui/loadingScreen.ts), `MANUAL` (src/ui/settingsModal.ts).
7. อีโมจิใหม่ในข้อความ UI ต้องมีกริดพิกเซลใน `src/ui/pixelIconsExtra.ts`.
8. **ห้ามใส่ความลับใน git** (PixelLab key, token). Firebase web apiKey เป็นค่าสาธารณะ ไม่เป็นไร.
9. UI ทุกหน้า: จบในจอเดียว ปุ่ม/แท็บอยู่กับที่ เลื่อนได้แค่รายการ ไอเทมเป็นกริดไอคอนพิกเซล + ช่องรายละเอียดพร้อมปุ่ม (กฎ PATCH 114).
10. ระบบที่ล็อกแล้ว: ห้ามหมุนบล็อก · 18+/SFW ผ่าน `isAdultMode()` · ท่าโจมตีเคลื่อนที่เป็นสเต็ป 4px ไม่ยืดหด/หมุน · VFX ห้ามมีขอบดำและเอฟเฟกต์ชั่วคราวบังแถบ HP ได้ ให้หน่วงจังหวะสกิลด้วย ease-in/ease-out · พอร์ตเทรตบทพูดเป็นครึ่งตัว · ทุกระบบใหม่ควรมีเควสสอน (`src/data/quests.ts`).
11. ห้ามเปิด PR เว้นแต่ผู้ใช้สั่ง.

## คำสั่ง
```bash
npm install
npm run dev          # dev server
npx tsc --noEmit     # เช็กชนิด
npm run build        # build production (dist/)
```
ดีบั๊กในเบราว์เซอร์: `window.__battleDbg / __physDbg / __dropDbg / __stageDbg / __forceWin`.
