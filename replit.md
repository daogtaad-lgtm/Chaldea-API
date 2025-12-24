# Chaldea API

## Overview
Chaldea-API เป็น Node.js/Express API server แบบโอเพนซอร์สพร้อมอินเทอร์เฟส API Documentation ในตัว รองรับภาษาไทยอย่างสมบูรณ์

## ฟีเจอร์
- 🔐 **ระบบ API Key**: API ทั้งหมดต้องใช้ API Key ในการเข้าถึง
- 🌐 **ภาษาไทย**: ส่วนต่อประสานและข้อความผิดพลาดเป็นภาษาไทยทั้งหมด
- 🔑 **หน้าสร้างคีย์**: เว็บเพจสำหรับสร้างและจัดการ API Key
- 📚 **Endpoint อัตโนมัติ**: ระบบอัตโนมัติค้นหา endpoint จากโฟลเดอร์ `api/`

## โครงสร้างโปรเจกต์
- `index.js` - Express server หลัก พร้อม API Key validation
- `api/` - API endpoint modules จัดแบ่งตามหมวดหมู่
  - `random/` - Random image endpoints (bluearchive, cosplay, loli)
  - `search/` - Search endpoints (lyrics)
  - `example.js` - Example endpoint
- `docs/` - Static HTML documentation files
  - `intro.html` - Homepage (ภาษาไทย)
  - `generatekey.html` - API Key Generator page (ภาษาไทย)
  - `docs.html` - API documentation page
  - `category.html` - Category listing page
  - `err/` - Error pages (404, 500)
- `setup/` - Configuration files
  - `settings.js` - Server settings (ภาษาไทย)
  - `keys.json` - Stored API keys
  - `notif.json` - Notifications data

## Tech Stack
- Node.js 20
- Express.js 4.x
- Dependencies: axios, chalk, cheerio, node-fetch

## การใช้งาน API

### 1. สร้างคีย์ API
ไปที่ `/generatekey` เพื่อเปิดหน้าสร้างคีย์
- กรอกชื่อคีย์ (ตัวเลือก)
- คลิก "สร้างคีย์ใหม่"
- คัดลอกคีย์และเก็บไว้ปลอดภัย

### 2. ใช้ API
ส่ง API Key ในหนึ่งในสองวิธี:

**วิธี 1: Header**
```bash
curl -H "x-api-key: chaldea_your_key_here" http://localhost:5000/random/bluearchive
```

**วิธี 2: Query Parameter**
```bash
curl "http://localhost:5000/random/bluearchive?api_key=chaldea_your_key_here"
```

## Built-in Routes
- `/` - Homepage (intro.html)
- `/generatekey` - API Key Generator page (ใหม่)
- `/api/generate-key` - Endpoint สร้างคีย์ (POST)
- `/docs` - API documentation
- `/endpoints` - JSON list of all endpoints
- `/category/:category` - Category page
- `/set` - Server settings (ภาษาไทย)
- `/notifications` - Notifications list

## Middleware
- **API Key Validation**: ตรวจสอบ API Key ทุก request ไปยัง `/api/` และ `/random/` และ `/search/` เป็นต้น
- **Request Logger**: บันทึก response time และ timestamp
- **CORS**: Trust proxy setting สำหรับ Replit compatibility

## Running the Server
```bash
npm run dev        # Development mode with auto-reload
npm start         # Production mode
```

Server runs on port 5000 bound to 0.0.0.0 for Replit compatibility.

## Recent Updates (Dec 24, 2025)
- ✓ Changed creator name to "Cyberasfe Panvila"
- ✓ Updated contact info - Facebook only (https://www.facebook.com/cyberasfe.panvila)
- ✓ Changed API key format to APICODECS-[random letters]
- ✓ Added IP address tracking when generating keys
- ✓ Added "retrieve keys by IP" feature - users can fetch previous keys
- ✓ Added health check API endpoint (/api/health)
- ✓ Added API key input field to all API testing forms
- ✓ API key automatically sent in request headers (x-api-key)
- ✓ Navigation menu links to /generatekey from all pages
- ✓ New Year theme: Gold (#FFD700) and Red (#DC143C) colors throughout
- ✓ 100% Thai language translation

## Deployment
Configured for autoscale deployment on Replit. Make sure to restart the workflow after any changes.
