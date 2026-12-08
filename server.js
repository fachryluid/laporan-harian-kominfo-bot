require('dotenv').config();
const express = require('express');
const path = require('path');
const db = require('./models');
const apiRoutes = require('./routes');
const { storageUrl } = require('./config/keys');
const { getLatestGitTag } = require('./utils/helpers');
const { getS3Store, serveFromS3 } = require('./utils/uploads');

const app = express();

// Jumlah reverse proxy di depan aplikasi, agar req.ip berisi IP asli pemanggil.
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY));

// Set EJS as view engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use('/api', apiRoutes(db, {
  adminToken: process.env.ADMIN_API_TOKEN,
  adminAllowedIps: process.env.ADMIN_API_ALLOWED_IPS,
  storageUrl,
}));

// File lokal didahulukan, sehingga tetap terbaca selama masa migrasi ke S3.
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
const s3Store = getS3Store();
if (s3Store) app.get('/uploads/:name', serveFromS3(s3Store));
app.use('/assets', express.static(path.join(__dirname, 'assets')));
app.use('/src', express.static(path.join(__dirname, 'src')));

app.get('/', (req, res) => {
  const version = getLatestGitTag();
  res.render('index', { version });
});

app.get('/dokumentasi', (req, res) => {
  // Alamat publik aplikasi diambil dari STORAGE_URL (tanpa akhiran /uploads).
  res.render('dokumentasi', { baseUrl: storageUrl.replace(/\/uploads\/?$/, '') });
});

app.use((req, res) => {
  res.redirect('/');
});

// Start server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Server berjalan di http://localhost:${PORT}`);
});