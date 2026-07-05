# คู่มือการเปิด-ปิด Service โปรเจกต์ QR Code Generator

โปรเจกต์นี้เป็นแอป Next.js (เวอร์ชัน 16.2.10) รันด้วย Node.js บนเครื่อง Windows
คู่มือนี้ครอบคลุม 2 แนวทาง:

1. **การรันแบบพื้นฐาน** — เปิด/ปิดด้วยคำสั่งตรง ๆ ผ่าน terminal (เหมาะกับการพัฒนา/ทดสอบ)
2. **การติดตั้งเป็น Windows Service** — รันเป็นบริการเบื้องหลังของ Windows เปิดเครื่องแล้วรันอัตโนมัติ ปิด terminal แล้วไม่หยุดทำงาน (เหมาะกับ production)

---

## ข้อมูลพื้นฐานของโปรเจกต์

| รายการ | ค่า |
|---|---|
| ชื่อโปรเจกต์ | qrcodegen |
| เฟรมเวิร์ก | Next.js 16.2.10 |
| คำสั่งรันโหมด Dev | `npm run dev` → รันที่พอร์ต **3001** |
| คำสั่ง Build | `npm run build` |
| คำสั่งรันโหมด Production | `npm run start` → รันที่พอร์ตค่าเริ่มต้น **3000** (ไม่ได้ระบุ `--port` ไว้ใน script) |
| ไฟล์ script | [package.json](package.json) |

> หมายเหตุ: `dev` ถูกกำหนดพอร์ตไว้ที่ 3001 แต่ `start` ยังไม่ได้กำหนดพอร์ต จึงรันที่ 3000 โดยปริยาย ถ้าต้องการให้ตรงกันให้แก้ script `start` เป็น `next start --port 3001`

---

## ส่วนที่ 1: การเปิด-ปิดแบบพื้นฐาน (Terminal)

### 1.1 โหมด Development (สำหรับพัฒนา/แก้โค้ด)

**เปิด:**
```powershell
cd d:\PrjectDSD\qrcodegen
npm run dev
```
เมื่อรันสำเร็จจะเห็นข้อความประมาณ `Local: http://localhost:3001` ให้เปิดเบราว์เซอร์ไปที่ URL นั้น

**ปิด:**
- กด `Ctrl + C` ใน terminal ที่รันอยู่ แล้วยืนยัน (ถ้าถาม) ด้วย `Y`

### 1.2 โหมด Production (จำลองการใช้งานจริง)

**เปิด (ต้อง build ก่อนครั้งแรก หรือทุกครั้งที่แก้โค้ด):**
```powershell
cd d:\PrjectDSD\qrcodegen
npm run build
npm run start
```
เข้าใช้งานที่ `http://localhost:3000`

**ปิด:**
- กด `Ctrl + C` ใน terminal ที่รันอยู่

### 1.3 กรณี Ctrl+C ไม่ได้ผล หรือปิด terminal ไปแล้วแต่ยังค้างพอร์ตอยู่

ตรวจสอบว่ามีโปรเซสใดถือพอร์ตอยู่ (ตัวอย่างพอร์ต 3001):
```powershell
netstat -ano | findstr :3001
```
จะได้ผลลัพธ์คอลัมน์สุดท้ายเป็น PID เช่น `1234` จากนั้นสั่งปิดโปรเซสนั้น:
```powershell
taskkill /PID 1234 /F
```

---

## ส่วนที่ 2: รันแบบ Background โดยไม่ผูกกับหน้าต่าง Terminal

ถ้าต้องการให้แอปรันต่อแม้ปิดหน้าต่าง PowerShell (แต่ยังไม่ใช่ Windows Service เต็มรูปแบบ):

**เปิด:**
```powershell
Start-Process -FilePath "npm" -ArgumentList "run start" -WorkingDirectory "d:\PrjectDSD\qrcodegen" -WindowStyle Hidden
```

**ปิด:** ต้องหา process node ที่เกิดขึ้นแล้ว kill ด้วย `taskkill` ตามวิธีในข้อ 1.3 (เพราะไม่มีชื่อ service ให้สั่งปิดตรง ๆ)

> วิธีนี้เหมาะกับการทดสอบชั่วคราวเท่านั้น สำหรับใช้งานจริงแนะนำให้ตั้งเป็น Windows Service ตามส่วนที่ 3

---

## ส่วนที่ 3: ติดตั้งเป็น Windows Service (แนะนำสำหรับ Production)

การตั้งเป็น Windows Service ทำให้:
- เปิดเครื่อง Windows แล้ว **แอปรันอัตโนมัติ** โดยไม่ต้อง login เข้าเครื่อง
- ปิดหน้าต่าง terminal / RDP ไม่ทำให้แอปหยุดทำงาน
- เปิด-ปิดผ่าน `services.msc` หรือคำสั่ง `net start` / `net stop` ได้เหมือนบริการอื่น ๆ ของ Windows

มี 2 วิธีหลักที่นิยมใช้ เลือกวิธีใดวิธีหนึ่ง

### วิธีที่ 1: ใช้ NSSM (Non-Sucking Service Manager)

NSSM คือเครื่องมือฟรีที่ใช้ห่อโปรแกรม console ทั่วไป (เช่น node.exe) ให้กลายเป็น Windows Service

**ขั้นตอนติดตั้ง (ทำครั้งเดียว, ต้องรัน PowerShell แบบ Administrator):**

1. Build โปรเจกต์ก่อน:
   ```powershell
   cd d:\PrjectDSD\qrcodegen
   npm run build
   ```
2. ดาวน์โหลด NSSM จาก https://nssm.cc/download แล้วแตกไฟล์ เช่นไว้ที่ `C:\nssm\nssm.exe`
3. เปิด PowerShell แบบ **Run as Administrator** แล้วติดตั้ง service:
   ```powershell
   C:\nssm\nssm.exe install QRCodeGenService
   ```
4. หน้าต่าง GUI ของ NSSM จะเปิดขึ้นมา ให้กรอก:
   - **Path**: ตำแหน่งของ `node.exe` เช่น `C:\Program Files\nodejs\node.exe` (หาได้จาก `where node`)
   - **Startup directory**: `d:\PrjectDSD\qrcodegen`
   - **Arguments**: `node_modules\next\dist\bin\next start --port 3001`
   - แท็บ **Details**: ตั้งชื่อ Display name เช่น "QR Code Generator Service"
   - แท็บ **I/O**: (ไม่บังคับ) กำหนด path ไฟล์ log stdout/stderr เช่น `d:\PrjectDSD\qrcodegen\logs\service.log`
5. กด **Install service**

**เปิด Service:**
```powershell
nssm start QRCodeGenService
```
หรือ
```powershell
net start QRCodeGenService
```
หรือเปิดผ่าน GUI: กด `Win + R` → พิมพ์ `services.msc` → หา "QR Code Generator Service" → คลิกขวา → Start

**ปิด Service:**
```powershell
nssm stop QRCodeGenService
```
หรือ
```powershell
net stop QRCodeGenService
```
หรือผ่าน `services.msc` → คลิกขวา → Stop

**ถอนการติดตั้ง Service (ถ้าไม่ต้องการแล้ว):**
```powershell
nssm stop QRCodeGenService
nssm remove QRCodeGenService confirm
```

---

### วิธีที่ 2: ใช้ PM2 + pm2-windows-service

PM2 เป็น process manager ยอดนิยมของ Node.js สามารถผูกกับ Windows Service ได้ผ่านแพ็กเกจเสริม

**ขั้นตอนติดตั้ง (ทำครั้งเดียว, ต้องรัน PowerShell แบบ Administrator):**

1. ติดตั้ง PM2 และตัวเชื่อม Windows Service แบบ global:
   ```powershell
   npm install -g pm2 pm2-windows-service
   ```
2. ตั้งค่า PM2 ให้ทำงานเป็น Windows Service:
   ```powershell
   pm2-service-install
   ```
   (ระหว่างติดตั้งจะมีคำถามยืนยันหลายข้อ ตอบ `y` ตามค่าเริ่มต้นได้)
3. Build โปรเจกต์:
   ```powershell
   cd d:\PrjectDSD\qrcodegen
   npm run build
   ```
4. สั่งให้ PM2 รันแอป และบันทึกรายการโปรเซสไว้:
   ```powershell
   pm2 start npm --name "qrcodegen" -- run start
   pm2 save
   ```
   ขั้นตอน `pm2 save` สำคัญมาก เพราะทำให้ Windows Service ของ PM2 รู้ว่าต้อง auto-start แอปตัวไหนบ้างเมื่อเครื่องรีสตาร์ท

**เปิด Service (กรณี service ของ PM2 หยุดอยู่):**
```powershell
net start PM2
```
**เปิดเฉพาะแอปตัวนี้ (ถ้า PM2 service รันอยู่แล้ว):**
```powershell
pm2 start qrcodegen
```

**ปิดเฉพาะแอปตัวนี้ (แต่ PM2 service ยังรันอยู่):**
```powershell
pm2 stop qrcodegen
```

**ปิด PM2 service ทั้งระบบ (หยุดทุกแอปที่ PM2 ดูแล):**
```powershell
net stop PM2
```

**ดูสถานะ/log:**
```powershell
pm2 list
pm2 logs qrcodegen
```

---

## ส่วนที่ 4: สรุปคำสั่งแบบเร็ว (Quick Reference)

| สถานการณ์ | เปิด | ปิด |
|---|---|---|
| Dev รันตรงใน terminal | `npm run dev` | `Ctrl + C` |
| Production รันตรงใน terminal | `npm run build` แล้ว `npm run start` | `Ctrl + C` |
| ค้างพอร์ตหลังปิดไม่สนิท | - | `netstat -ano \| findstr :3001` แล้ว `taskkill /PID <PID> /F` |
| Windows Service (NSSM) | `nssm start QRCodeGenService` หรือ `net start QRCodeGenService` | `nssm stop QRCodeGenService` หรือ `net stop QRCodeGenService` |
| Windows Service (PM2) | `pm2 start qrcodegen` (หรือ `net start PM2`) | `pm2 stop qrcodegen` (หรือ `net stop PM2`) |

---

## ส่วนที่ 5: แก้ปัญหาที่พบบ่อย

**1. ขึ้น error "port already in use" ตอนสั่ง `npm run dev`/`npm run start`**
- มีโปรเซสเก่าค้างพอร์ตอยู่ ให้ทำตามข้อ 1.3 เพื่อหาและปิดโปรเซสนั้นก่อน

**2. สั่ง `nssm start` หรือ `net start` แล้วขึ้น "Access is denied"**
- ต้องเปิด PowerShell/Command Prompt แบบ **Run as Administrator** ก่อนสั่งคำสั่งเกี่ยวกับ service เสมอ

**3. Service ขึ้นสถานะ Running แต่เข้าเว็บไม่ได้**
- ตรวจสอบว่า build ล่าสุดตรงกับโค้ดปัจจุบันหรือยัง (`npm run build` ใหม่หลังแก้โค้ด)
- ตรวจสอบ path/arguments ที่ตั้งไว้ใน NSSM หรือคำสั่งที่ PM2 ใช้รันว่าถูกต้อง (ดูจาก log ที่ตั้งไว้ในแท็บ I/O ของ NSSM หรือ `pm2 logs`)
- ตรวจสอบว่า Windows Firewall ไม่ได้บล็อกพอร์ตที่ใช้งาน

**4. ต้องการเปลี่ยนพอร์ตที่ใช้รัน Production**
- แก้ script `start` ใน [package.json](package.json) เป็น `next start --port <เลขพอร์ต>` แล้ว build/รันใหม่ หรือแก้ Arguments ใน NSSM / คำสั่ง PM2 ให้ตรงกัน
