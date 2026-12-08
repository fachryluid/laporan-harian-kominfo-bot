# API Integrasi

Dilayani oleh `server.js` di bawah `/api`. Wajib diakses lewat HTTPS.

Panduan untuk developer pihak lain tersedia di halaman `/dokumentasi` (`views/dokumentasi.ejs`). Perbarui halaman itu setiap kali API data berubah.

## Dua jenis kredensial
| Kredensial | Dipegang oleh | Untuk |
|---|---|---|
| `ADMIN_API_TOKEN` (env) | backend website admin (`diskominfo.buolkab.go.id`) | seluruh API admin: API key, pantauan, pegawai, unit kerja, log |
| API key (`lhk_...`) | sistem lain yang membaca data | `GET /api/v1/laporan` |

Keduanya dikirim lewat header `Authorization: Bearer <nilai>`.

## Mengapa tidak "tanpa key, khusus domain tertentu"
Pembatasan domain (CORS, header `Origin`/`Referer`) hanya dipatuhi browser. Pemanggil di luar browser bebas memalsukannya, sehingga siapa pun bisa membuat API key dan membaca data pegawai.

## Aturan pemakaian dari website admin
- Panggil API admin **dari backend** website, jangan dari JavaScript di browser. API sengaja tidak mengaktifkan CORS.
- Simpan token di konfigurasi server, jangan di repository.
- Halaman pengelolaan key di website wajib berada di balik login admin; siapa pun yang bisa membukanya setara pemegang token.
- Isi `ADMIN_API_ALLOWED_IPS` dengan IP keluar server website sebagai lapisan tambahan. Di belakang reverse proxy, set juga `TRUST_PROXY`, dan pastikan port aplikasi tidak bisa diakses langsung.
- Jika token bocor: ganti `ADMIN_API_TOKEN`, restart `web`, lalu periksa daftar key.

## API admin
Spesifikasi lengkap (OpenAPI 3.0): [openapi-admin.yaml](./openapi-admin.yaml).

| Method | Path | Keterangan |
|---|---|---|
| GET | `/api/admin/keys` | daftar key (tanpa nilai asli) |
| POST | `/api/admin/keys` | body `{"name": "SIMPEG", "expires_at": "2027-12-31T00:00:00+08:00"}`; `expires_at` opsional |
| DELETE | `/api/admin/keys/:id` | cabut key |

Endpoint lain (rinciannya di OpenAPI):

| Path | Fungsi |
|---|---|
| `/api/admin/rekap`, `/belum-melapor` | pantauan |
| `/api/admin/pegawai` | daftar, detail, laporan, Excel, koreksi profil, status |
| `/api/admin/units` | daftar baku unit kerja |
| `/api/admin/logs` | catatan aktivitas admin |

### Status pegawai
- `REQUIRE_APPROVAL=false` (default): pengguna baru langsung bisa melapor; admin tetap bisa menonaktifkan.
- `REQUIRE_APPROVAL=true`: pengguna yang belum pernah ditetapkan admin berstatus `menunggu`, termasuk yang mendaftar saat pengaturan masih `false`. Pengguna yang sudah ada saat migrasi 007 dianggap `aktif`.
- Aktifkan setelah halaman persetujuan di website siap. Isi variabel ini untuk `bot` dan `web` (keduanya membaca `.env`).
- Yang tidak aktif masih bisa mengubah profil dan mengunduh laporannya sendiri.

Kirim header `X-Admin-User` agar log mencatat pelakunya.

Nilai `data.key` hanya muncul sekali pada respons pembuatan. Database hanya menyimpan hash-nya.

## API data
`GET /api/v1/laporan`

| Parameter | Contoh | Keterangan |
|---|---|---|
| `dari`, `sampai` | `2026-12-01` | rentang tanggal laporan (inklusif) |
| `nip` | `199001012020121001` | harus sama persis dengan NIP di profil |
| `diperbarui_sejak` | `2026-12-08T00:00:00+08:00` | untuk sinkronisasi berkala; encode `+` sebagai `%2B` |
| `page`, `limit` | `1`, `100` | `limit` maksimal 500 |

Respons: `{ "data": [...], "meta": { "page", "limit", "total" } }`. Tiap item berisi `id`, `waktu`, `diperbarui`, `deskripsi`, `deskripsi_asli`, `deskripsi_ai`, `lampiran`, dan `pegawai`.

## Keterbatasan
- Setiap API key membaca seluruh data semua pegawai (belum ada pembatasan per unit kerja).
- Laporan yang dihapus hilang permanen, sehingga `diperbarui_sejak` tidak memberi tahu penghapusan. Sistem penerima perlu menarik ulang periode terkait.
- `lampiran.url` dapat dibuka tanpa API key oleh siapa pun yang mengetahui URL-nya.
- Belum ada rate limit; pasang di reverse proxy bila perlu.
