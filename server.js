// ToPB Criminal Database — Backend v2
// New: Activity Logs, Self password change, Admin password reset, LAN IP display

const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'topb_super_secret_key_change_in_production';

const UPLOADS_DIR = path.join(__dirname, 'uploads');
const DATA_DIR = path.join(__dirname, 'data');
[UPLOADS_DIR, DATA_DIR].forEach(d => { if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true }); });

const DB_FILE = path.join(DATA_DIR, 'db.json');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const LOGS_FILE = path.join(DATA_DIR, 'activity_logs.json');

function readDB() {
  if (!fs.existsSync(DB_FILE)) return { records: [], nextId: 1 };
  try { return JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch { return { records: [], nextId: 1 }; }
}
function writeDB(data) { fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2)); }

function readUsers() {
  if (!fs.existsSync(USERS_FILE)) return { users: [] };
  try { return JSON.parse(fs.readFileSync(USERS_FILE, 'utf8')); } catch { return { users: [] }; }
}
function writeUsers(data) { fs.writeFileSync(USERS_FILE, JSON.stringify(data, null, 2)); }

function writeLog(entry) {
  let db = { logs: [] };
  if (fs.existsSync(LOGS_FILE)) { try { db = JSON.parse(fs.readFileSync(LOGS_FILE, 'utf8')); } catch {} }
  db.logs.unshift({ id: uuidv4(), ...entry, at: new Date().toISOString() });
  if (db.logs.length > 2000) db.logs = db.logs.slice(0, 2000);
  fs.writeFileSync(LOGS_FILE, JSON.stringify(db, null, 2));
}

// Seed default admin
(async () => {
  const { users } = readUsers();
  if (users.length === 0) {
    const hashed = await bcrypt.hash('admin123', 10);
    writeUsers({ users: [{ id: uuidv4(), username: 'admin', password: hashed, role: 'admin', name: 'Administrator', createdAt: new Date().toISOString() }] });
    console.log('Default admin created: username=admin password=admin123');
  }
})();

// Multer
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => { const ext = path.extname(file.originalname).toLowerCase(); cb(null, 'photo_' + Date.now() + '_' + uuidv4().slice(0,8) + ext); }
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 }, fileFilter: (req, file, cb) => { if (/^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)) cb(null, true); else cb(new Error('Only images allowed')); } });

app.use(cors());
app.use(express.json({ limit: '20mb' }));
app.use('/uploads', express.static(UPLOADS_DIR));
app.use(express.static(path.join(__dirname, 'public')));

function authRequired(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
  try { req.user = jwt.verify(header.slice(7), JWT_SECRET); next(); }
  catch { res.status(401).json({ error: 'Invalid or expired token' }); }
}
function adminRequired(req, res, next) {
  authRequired(req, res, () => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    next();
  });
}

// ── AUTH ──────────────────────────────────────────────────────────
app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Username and password required' });
  const { users } = readUsers();
  const user = users.find(u => u.username.toLowerCase() === username.toLowerCase());
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });
  const valid = await bcrypt.compare(password, user.password);
  if (!valid) return res.status(401).json({ error: 'Invalid credentials' });
  const token = jwt.sign({ id: user.id, username: user.username, role: user.role, name: user.name }, JWT_SECRET, { expiresIn: '24h' });
  writeLog({ action: 'LOGIN', by: user.username, detail: 'User "' + user.username + '" logged in' });
  res.json({ token, user: { id: user.id, username: user.username, role: user.role, name: user.name } });
});

app.get('/api/auth/me', authRequired, (req, res) => res.json({ user: req.user }));

// Self: change own password (any user)
app.patch('/api/auth/change-password', authRequired, async (req, res) => {
  const { oldPassword, newPassword } = req.body;
  if (!oldPassword || !newPassword) return res.status(400).json({ error: 'Both old and new password required' });
  if (newPassword.length < 6) return res.status(400).json({ error: 'New password must be at least 6 characters' });
  const db = readUsers();
  const user = db.users.find(u => u.id === req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  const valid = await bcrypt.compare(oldPassword, user.password);
  if (!valid) return res.status(401).json({ error: 'Current password is incorrect' });
  user.password = await bcrypt.hash(newPassword, 10);
  writeUsers(db);
  writeLog({ action: 'CHANGE_PASSWORD', by: req.user.username, detail: '"' + req.user.username + '" changed their own password' });
  res.json({ success: true });
});

// ── USERS ─────────────────────────────────────────────────────────
app.get('/api/users', adminRequired, (req, res) => {
  const { users } = readUsers();
  res.json(users.map(u => ({ id: u.id, username: u.username, role: u.role, name: u.name, createdAt: u.createdAt })));
});

app.post('/api/users', adminRequired, async (req, res) => {
  const { username, password, role, name } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Username and password required' });
  if (!['admin','editor','viewer'].includes(role||'viewer')) return res.status(400).json({ error: 'Invalid role' });
  const db = readUsers();
  if (db.users.find(u => u.username.toLowerCase() === username.toLowerCase()))
    return res.status(409).json({ error: 'Username already exists' });
  const hashed = await bcrypt.hash(password, 10);
  const newUser = { id: uuidv4(), username, password: hashed, role: role||'viewer', name: name||username, createdAt: new Date().toISOString() };
  db.users.push(newUser);
  writeUsers(db);
  writeLog({ action: 'CREATE_USER', by: req.user.username, detail: 'Admin "' + req.user.username + '" created user "' + username + '" [' + (role||'viewer') + ']' });
  res.status(201).json({ id: newUser.id, username: newUser.username, role: newUser.role, name: newUser.name });
});

// Admin: reset any user's password (no old password needed)
app.patch('/api/users/:id/reset-password', adminRequired, async (req, res) => {
  const { newPassword } = req.body;
  if (!newPassword || newPassword.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });
  const db = readUsers();
  const user = db.users.find(u => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  user.password = await bcrypt.hash(newPassword, 10);
  writeUsers(db);
  writeLog({ action: 'RESET_PASSWORD', by: req.user.username, detail: 'Admin "' + req.user.username + '" reset password for "' + user.username + '"' });
  res.json({ success: true });
});

// Admin: change user role
app.patch('/api/users/:id/role', adminRequired, async (req, res) => {
  const { role } = req.body;
  if (!['admin','editor','viewer'].includes(role)) return res.status(400).json({ error: 'Invalid role' });
  const db = readUsers();
  const user = db.users.find(u => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  const oldRole = user.role;
  user.role = role;
  writeUsers(db);
  writeLog({ action: 'CHANGE_ROLE', by: req.user.username, detail: 'Admin "' + req.user.username + '" changed "' + user.username + '" role: ' + oldRole + ' to ' + role });
  res.json({ success: true });
});

app.delete('/api/users/:id', adminRequired, (req, res) => {
  if (req.user.id === req.params.id) return res.status(400).json({ error: 'Cannot delete yourself' });
  const db = readUsers();
  const idx = db.users.findIndex(u => u.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'User not found' });
  const username = db.users[idx].username;
  db.users.splice(idx, 1);
  writeUsers(db);
  writeLog({ action: 'DELETE_USER', by: req.user.username, detail: 'Admin "' + req.user.username + '" deleted user "' + username + '"' });
  res.json({ success: true });
});

// ── LOGS (Admin only) ─────────────────────────────────────────────
app.get('/api/logs', adminRequired, (req, res) => {
  let db = { logs: [] };
  if (fs.existsSync(LOGS_FILE)) { try { db = JSON.parse(fs.readFileSync(LOGS_FILE, 'utf8')); } catch {} }
  const { page = 1, limit = 100, user: fu, action: fa } = req.query;
  let logs = db.logs;
  if (fu) logs = logs.filter(l => l.by === fu);
  if (fa) logs = logs.filter(l => l.action === fa);
  const total = logs.length;
  const p = parseInt(page), l = parseInt(limit);
  res.json({ logs: logs.slice((p-1)*l, p*l), total, page: p, pages: Math.ceil(total/l) });
});

// ── RECORDS ───────────────────────────────────────────────────────
app.get('/api/records', authRequired, (req, res) => {
  const { search, year, mo, dist, page = 1, limit = 1000 } = req.query;
  let { records } = readDB();
  if (search) {
    const q = search.toLowerCase();
    records = records.filter(r =>
      (r.name||'').toLowerCase().includes(q) ||
      (r.case||'').toLowerCase().includes(q) ||
      (r.vill||'').toLowerCase().includes(q) ||
      (r.dist||'').toLowerCase().includes(q) ||
      (r.ipc||'').toLowerCase().includes(q) ||
      (r.accusedList||[]).some(a => (a.name||'').toLowerCase().includes(q))
    );
  }
  if (year) records = records.filter(r => r.year === year);
  if (mo) records = records.filter(r => r.mo && r.mo.includes(mo));
  if (dist) records = records.filter(r => (r.dist||'').toLowerCase() === dist.toLowerCase());
  const total = records.length;
  const p = parseInt(page), l = parseInt(limit);
  res.json({ records: records.slice((p-1)*l, p*l), total, page: p, pages: Math.ceil(total/l) });
});

app.get('/api/records/stats', authRequired, (req, res) => {
  const { records } = readDB();
  const byYear = {}, byMO = {};
  records.forEach(r => {
    byYear[r.year] = (byYear[r.year]||0) + 1;
    if (r.mo) byMO[r.mo] = (byMO[r.mo]||0) + 1;
  });
  res.json({ total: records.length, byYear, byMO });
});

app.get('/api/records/:id', authRequired, (req, res) => {
  const { records } = readDB();
  const r = records.find(x => x.id === parseInt(req.params.id));
  if (!r) return res.status(404).json({ error: 'Record not found' });
  res.json(r);
});

app.post('/api/records', authRequired, (req, res) => {
  if (req.user.role === 'viewer') return res.status(403).json({ error: 'Viewers cannot add records' });
  const db = readDB();
  const newRecord = { id: db.nextId++, ...req.body, createdBy: req.user.username, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  db.records.push(newRecord);
  writeDB(db);
  writeLog({ action: 'ADD_RECORD', by: req.user.username, recordId: newRecord.id, detail: '"' + req.user.username + '" added record #' + newRecord.id + ': ' + (newRecord.name||'Unknown') + ' | Case: ' + (newRecord.case||'-') + ' | Dist: ' + (newRecord.dist||'-') });
  res.status(201).json(newRecord);
});

app.put('/api/records/:id', authRequired, (req, res) => {
  if (req.user.role === 'viewer') return res.status(403).json({ error: 'Viewers cannot edit records' });
  const db = readDB();
  const idx = db.records.findIndex(r => r.id === parseInt(req.params.id));
  if (idx === -1) return res.status(404).json({ error: 'Record not found' });
  const before = db.records[idx];
  db.records[idx] = { ...before, ...req.body, id: before.id, updatedAt: new Date().toISOString(), updatedBy: req.user.username };
  writeDB(db);
  writeLog({ action: 'EDIT_RECORD', by: req.user.username, recordId: before.id, detail: '"' + req.user.username + '" edited record #' + before.id + ': ' + (before.name||'Unknown') + ' | Case: ' + (before.case||'-') });
  res.json(db.records[idx]);
});

app.delete('/api/records/:id', authRequired, (req, res) => {
  if (req.user.role === 'viewer') return res.status(403).json({ error: 'Viewers cannot delete records' });
  const db = readDB();
  const idx = db.records.findIndex(r => r.id === parseInt(req.params.id));
  if (idx === -1) return res.status(404).json({ error: 'Record not found' });
  const record = db.records[idx];
  if (record.photoPath) { const fp = path.join(UPLOADS_DIR, path.basename(record.photoPath)); if (fs.existsSync(fp)) fs.unlinkSync(fp); }
  db.records.splice(idx, 1);
  writeDB(db);
  writeLog({ action: 'DELETE_RECORD', by: req.user.username, recordId: record.id, detail: '"' + req.user.username + '" DELETED record #' + record.id + ': ' + (record.name||'Unknown') + ' | Case: ' + (record.case||'-') + ' | Dist: ' + (record.dist||'-') });
  res.json({ success: true });
});

app.post('/api/records/:id/photo', authRequired, upload.single('photo'), (req, res) => {
  if (req.user.role === 'viewer') return res.status(403).json({ error: 'Viewers cannot upload photos' });
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  const db = readDB();
  const idx = db.records.findIndex(r => r.id === parseInt(req.params.id));
  if (idx === -1) return res.status(404).json({ error: 'Record not found' });
  if (db.records[idx].photoPath) { const old = path.join(UPLOADS_DIR, path.basename(db.records[idx].photoPath)); if (fs.existsSync(old)) fs.unlinkSync(old); }
  const photoUrl = '/uploads/' + req.file.filename;
  db.records[idx].photoPath = photoUrl;
  db.records[idx].updatedAt = new Date().toISOString();
  writeDB(db);
  writeLog({ action: 'UPLOAD_PHOTO', by: req.user.username, recordId: db.records[idx].id, detail: '"' + req.user.username + '" uploaded photo for record #' + db.records[idx].id });
  res.json({ photoUrl });
});

app.post('/api/import', adminRequired, (req, res) => {
  const { records, nextId } = req.body;
  if (!Array.isArray(records)) return res.status(400).json({ error: 'Invalid backup format' });
  writeDB({ records, nextId: nextId || (Math.max(...records.map(r => r.id), 0) + 1) });
  writeLog({ action: 'IMPORT', by: req.user.username, detail: '"' + req.user.username + '" imported ' + records.length + ' records from backup' });
  res.json({ success: true, count: records.length });
});

app.get('/api/export', authRequired, (req, res) => {
  const db = readDB();
  writeLog({ action: 'EXPORT', by: req.user.username, detail: '"' + req.user.username + '" exported backup (' + db.records.length + ' records)' });
  res.setHeader('Content-Disposition', 'attachment; filename=ToPB_Backup_' + new Date().toISOString().slice(0,10) + '.json');
  res.json({ version: 2, exportedAt: new Date().toISOString(), exportedBy: req.user.username, ...db });
});

app.use((req, res) => res.status(404).json({ error: 'Route not found' }));
app.use((err, req, res, next) => { console.error(err); res.status(500).json({ error: err.message || 'Internal server error' }); });

app.listen(PORT, '0.0.0.0', () => {
  const os = require('os');
  const nets = os.networkInterfaces();
  let lanIP = 'your-ip';
  for (const iface of Object.values(nets)) {
    for (const addr of iface) {
      if (addr.family === 'IPv4' && !addr.internal) { lanIP = addr.address; break; }
    }
    if (lanIP !== 'your-ip') break;
  }
  console.log('\n ToPB Criminal Database Backend v2');
  console.log('=====================================');
  console.log(' Local    : http://localhost:' + PORT);
  console.log(' LAN/Team : http://' + lanIP + ':' + PORT + '  <- Share with team!');
  console.log(' Data     : ' + DATA_DIR);
  console.log(' Logs     : ' + LOGS_FILE + '\n');
});
