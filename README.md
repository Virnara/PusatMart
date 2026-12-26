# PusatMart — Database Center Multi-Toko MongoDB (Kelompok 3)

Aplikasi middleware & marketplace terpadu untuk mengkonsolidasikan **16 database toko anggota** (`db_k1_*` untuk Kelompok 1 Fashion & `db_k2_*` untuk Kelompok 2 Alat Rumah Tangga) ke dalam **`db_database_center`**.

## Cara Menjalankan
1. Pastikan **MongoDB Server** lokal berjalan di `127.0.0.1:27017` (buka MongoDB Compass lalu klik *Connect* untuk memastikan).
2. Buka terminal di folder `pusatmart-integrasi`, lalu jalankan:
   ```bash
   npm start
   ```
3. Buka browser ke `http://localhost:3000`.
4. *(Opsional)* Jika sebelumnya sudah ada data lama (16 produk), klik tombol **"Reset & Seed 32 Produk (16 DB)"** di footer bawah halaman untuk memuat katalog lengkap 32 produk.
