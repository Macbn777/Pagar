const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const multer = require('multer');
const fs = require('fs');
const app = express();
const PORT = 3000;
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static('uploads'));
if (!fs.existsSync('uploads')) fs.mkdirSync('uploads');
const storage = multer.diskStorage({
  destination: function (req, file, cb) { cb(null, 'uploads/') },
  filename: function (req, file, cb) { cb(null, Date.now() + '-' + file.originalname) }
});
const upload = multer({ storage: storage });
const db = new sqlite3.Database('pagaar.db');
db.run(`CREATE TABLE IF NOT EXISTS attendance (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, timestamp TEXT, lat REAL, lng REAL, photoPath TEXT)`);
app.post('/attendance', upload.single('photo'), (req, res) => {
  const { name, lat, lng, timestamp } = req.body;
  const photoPath = req.file ? req.file.path : null;
  db.run('INSERT INTO attendance (name, timestamp, lat, lng, photoPath) VALUES (?,?,?,?,?)', [name, timestamp, lat, lng, photoPath], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ id: this.lastID, status: 'saved' });
  });
});
app.get('/attendance', (req, res) => {
  db.all('SELECT * FROM attendance ORDER BY id DESC', [], (err, rows) => res.json(rows));
});
app.listen(PORT, () => console.log(`Backend running on http://0.0.0.0:${PORT}`));