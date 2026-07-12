# 🏆 NumberStore011 - Premium VIP Telefon Nömrəsi Mağazası

## 📋 Layihə Haqqında

**NumberStore011** — Azərbaycanda premium VIP telefon nömrələrinin satışı üçün tam funksional veb sayt.

## 🌟 Xüsusiyyətlər

### Frontend (Static)
- ⚡ Çox sürətli, tam static sayt (HTML/CSS/JS)
- 🔍 Ağıllı nömrə axtarışı (X ilə wildcard, hər X eyni rəqəm olmalıdır)
- 💎 Kateqoriya filtrləri: VIP, Gold, Platinum, Büdcə
- 💰 Qiymət filtri (min/max AZN)
- 🛒 Səbət sistemi (LocalStorage)
- ❤️ Seçilmişlər sistemi
- 💳 Kredit hesablayıcı (15% ilkin + aylıq bölmə)
- 📱 WhatsApp ilə avtomatik sifariş mesajı
- 📱 Tam responsiv dizayn

### Kredit Sistemi
- ≤ 500 AZN → 5 aya bölmə
- ≤ 1000 AZN → 10 aya bölmə
- > 1000 AZN → 15 aya bölmə
- **15% ilkin ödəniş** mütləqdir
- Qalan məbləğ aylıq bölünür

### Backend (Node.js/Express)
- 🗄️ PostgreSQL (Render Database)
- 🔐 JWT Authentication
- 👨‍💼 Admin Panel
- 📊 Dashboard statistikaları
- 📤 Excel/CSV import (UPSERT)
- 📥 Excel export
- 🔒 bcrypt şifrə hash
- 🛡️ Helmet, CORS, Rate Limiting
- 🔍 Sürətli axtarış (GIN index)
- 📄 Pagination (max 100 nəticə/sorğu)

## 🚀 Deploy - Render.com

### 1. Database Qurulumu
Database artıq hazırdır:
```
Host: dpg-d8prg26gvqtc739fitcg-a.virginia-postgres.render.com
DB: salam_data
User: salam_data_user
```

### 2. Web Service Deploy

**Render.com → New → Web Service → GitHub repo seçin**

Settings:
- **Name**: numberstore011
- **Region**: Oregon
- **Build Command**: `cd backend && npm install`
- **Start Command**: `cd backend && node database/migrate.js && node server.js`

**Environment Variables əlavə edin:**
```
DATABASE_URL = postgresql://salam_data_user:En9e1I5Z0yzUrln6j8LaxLeZaEWjztzI@dpg-d8prg26gvqtc739fitcg-a.virginia-postgres.render.com/salam_data
JWT_SECRET = numberstore011_super_secret_jwt_key_change_in_production_2024
NODE_ENV = production
PORT = 5000
```

**Deploy** düyməsinə basın! ✅

## 🔐 Admin Panel

URL: `https://your-app.onrender.com/admin`

Default credentials:
- **İstifadəçi adı**: `admin`
- **Şifrə**: `Admin123!`

> ⚠️ Deploy-dan sonra mütləq şifrəni dəyişin!

## 📁 Layihə Strukturu

```
numberstore/
├── backend/
│   ├── config/
│   │   └── database.js          # PostgreSQL connection
│   ├── controllers/
│   │   ├── authController.js    # Login/JWT
│   │   └── numbersController.js # CRUD + Import/Export
│   ├── middleware/
│   │   ├── auth.js              # JWT middleware
│   │   └── rateLimiter.js       # Rate limiting
│   ├── routes/
│   │   ├── numbers.js           # Public API routes
│   │   └── admin.js             # Admin API routes
│   ├── database/
│   │   └── migrate.js           # DB migration runner
│   ├── server.js                # Express app entry
│   └── package.json
├── frontend/
│   ├── index.html               # Main store page
│   ├── admin.html               # Admin panel
│   ├── css/
│   │   ├── style.css            # Store styles
│   │   └── admin.css            # Admin styles
│   └── js/
│       ├── app.js               # Store JavaScript
│       └── admin.js             # Admin JavaScript
├── migrations/
│   └── schema.sql               # Database schema + sample data
├── render.yaml                  # Render.com config
├── .env.example                 # Environment template
└── README.md
```

## 🛠️ API Endpoints

### Public
```
GET /api/numbers              - Bütün aktiv nömrələr (pagination)
GET /api/numbers/search?q=    - Pattern axtarışı (X = wildcard)
GET /api/numbers/:id          - Tək nömrə
```

### Admin (JWT tələb olunur)
```
POST /api/admin/login         - Giriş
GET  /api/admin/verify        - Token yoxlama
GET  /api/admin/dashboard     - Statistikalar
GET  /api/admin/numbers       - Admin nömrə siyahısı
POST /api/admin/numbers       - Yeni nömrə
PUT  /api/admin/numbers/:id   - Nömrəni yenilə
DELETE /api/admin/numbers/:id - Nömrəni sil
PATCH /api/admin/numbers/:id/status - Statusu dəyiş
POST /api/admin/import        - Excel/CSV import
GET  /api/admin/export        - Excel export
```

## 📊 Database Schema

```sql
numbers (
  id SERIAL PRIMARY KEY,
  phone VARCHAR(20) UNIQUE,
  price DECIMAL(10,2),
  operator VARCHAR(50),
  category VARCHAR(50),
  status VARCHAR(20) CHECK ('active','reserved','sold'),
  created_at, updated_at
)
```

## 🔒 Təhlükəsizlik
- SQL Injection: Prepared Statements
- Auth: bcrypt + JWT (24h)
- DDoS: Rate Limiting (Express Rate Limit)
- Headers: Helmet.js
- CORS: Konfiqurasiya olunmuş

## 📱 WhatsApp Əlaqə
Nömrə: **+994 55 940 60 18**

---
© 2024 NumberStore011. Bütün hüquqlar qorunur.
