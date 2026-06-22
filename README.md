# 🔰 ToPB Criminal Database — Full Stack System

**Sasaram Post | GRP Railway Police**

---

## 📦 What's Included

```
topb-backend/
├── server.js          ← Express.js backend (all API logic)
├── package.json       ← Node.js dependencies
├── public/
│   └── index.html     ← Frontend (hacker-themed, connects to backend)
├── data/              ← Auto-created on first run
│   ├── db.json        ← All criminal records (JSON database)
│   └── users.json     ← User accounts (passwords hashed)
└── uploads/           ← Auto-created: stores accused photos
```

---

## ⚡ Quick Start (5 Minutes)

### 1. Install Node.js
Download from: https://nodejs.org (version 18 or higher)

### 2. Install dependencies
```bash
cd topb-backend
npm install
```

### 3. Start the server
```bash
node server.js
```

### 4. Open in browser
```
http://localhost:3000
```

### 5. Login
```
Username: admin
Password: admin123
```
> ⚠️ Change the admin password immediately after first login!

---

## 🌐 API Endpoints

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/login` | Login, returns JWT token |
| GET | `/api/auth/me` | Get current user info |

### Records
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/records` | List all records (with filters) |
| GET | `/api/records?search=X&year=2024&mo=Mobile&dist=Rohtas` | Filtered search |
| GET | `/api/records/stats` | Stats (total, by year, by M.O.) |
| GET | `/api/records/:id` | Get single record |
| POST | `/api/records` | Add new record |
| PUT | `/api/records/:id` | Update record |
| DELETE | `/api/records/:id` | Delete record |
| POST | `/api/records/:id/photo` | Upload photo (multipart/form-data) |

### Users (Admin only)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/users` | List all users |
| POST | `/api/users` | Create new user |
| DELETE | `/api/users/:id` | Delete user |
| PATCH | `/api/users/:id/password` | Change user password |

### Backup
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/export` | Download full JSON backup |
| POST | `/api/import` | Restore from backup |

---

## 👥 User Roles

| Role | Add | Edit | Delete | Users | Export |
|------|-----|------|--------|-------|--------|
| **Admin** | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Editor** | ✅ | ✅ | ✅ | ❌ | ✅ |
| **Viewer** | ❌ | ❌ | ❌ | ❌ | ✅ |

---

## 🔐 JWT Authentication

Every API request (except login) requires:
```
Authorization: Bearer <token>
```

Tokens expire after **12 hours**. Login again to get a new token.

---

## 📸 Photo Storage

- Photos uploaded via the form are stored in `/uploads/`
- Served at `http://localhost:3000/uploads/filename.jpg`
- Max size: 10MB per photo
- Supported formats: JPG, PNG, WebP, GIF

---

## 🌐 Deploy on a Server (LAN/Internet)

### Option A: Local Network (LAN)
```bash
# Find your IP address
ipconfig   # Windows
ifconfig   # Linux/Mac

# Access from other devices on same WiFi:
# http://192.168.x.x:3000
```

### Option B: Change Port
```bash
PORT=8080 node server.js
# or
set PORT=8080 && node server.js   # Windows
```

### Option C: Deploy to VPS (e.g. DigitalOcean, AWS)
```bash
# Install PM2 for production
npm install -g pm2
pm2 start server.js --name topb
pm2 save
pm2 startup
```

### Option D: Keep running in background (Windows)
```bash
npm install -g pm2
pm2 start server.js --name topb
```

---

## 🔧 Configuration

Edit `server.js` line 12 to set a strong JWT secret:
```javascript
const JWT_SECRET = 'your-super-secret-key-here-change-this!';
```

Or use environment variable:
```bash
JWT_SECRET=mySecretKey node server.js
```

---

## 📂 Data Location

- **Records:** `data/db.json`
- **Users:** `data/users.json`
- **Photos:** `uploads/`

**To backup:** Copy the entire `data/` and `uploads/` folders.

---

## 🔄 Offline Mode

If the backend server is not reachable, the frontend automatically:
1. Shows "OFFLINE" status in the header
2. Falls back to browser localStorage cache
3. Reads cached records (no add/edit in offline mode)
4. Shows a warning bar at the top

---

## 📊 Import Old Data

If you have old data from the previous HTML-only version:
1. Open the old HTML file in browser
2. Click **Backup** → saves a `.json` file
3. Open new system → click **Restore** → select the `.json` file
4. All records are imported into the database

---

## 🛡️ Security Notes

- All passwords are **bcrypt hashed** (never stored in plain text)
- JWT tokens are signed and expire after 12 hours
- Photo uploads are validated (type + size)
- Role-based access prevents unauthorized writes
- For production: use HTTPS (SSL certificate)

---

## 🚀 Tech Stack

| Component | Technology |
|-----------|------------|
| Backend | Node.js + Express.js |
| Database | JSON file (no install needed!) |
| Auth | JWT (jsonwebtoken) + bcryptjs |
| File Upload | Multer |
| Frontend | Vanilla HTML/CSS/JS |
| PDF Export | jsPDF + jsPDF-AutoTable |
| Excel Export | SheetJS (xlsx) |

---

*ToPB Criminal Database — Sasaram Post · Built for GRP Railway Police*
