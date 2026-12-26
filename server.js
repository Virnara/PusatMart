const express = require("express");
const { MongoClient, ObjectId } = require("mongodb");
const path = require("path");

const app = express();
const PORT = 3000;
const MONGO_URI = "mongodb://127.0.0.1:27017";

app.use(express.json({ limit: "10mb" }));
app.use(express.static(path.join(__dirname, "public")));

let client;

// Konfigurasi langsung mengarah ke 6 database asli milik anggota Kelompok 2
const KONFIGURASI_TOKO = [
  {
    kode_toko: "TK-K2-01",
    pemilik_anggota: "Anisa",
    asal_kelompok: "Kelompok 2",
    sub_tim: "Sub-Tim 3B",
    kategori_usaha: "Minimarket & Jajanan",
    nama_database: "db_serbaserbi",
    kandidat_collection: ["products", "produk", "Products"],
    nama_toko: "Serba Serbi",
    tema_warna: "emerald"
  },
  {
    kode_toko: "TK-K2-02",
    pemilik_anggota: "Abrar",
    asal_kelompok: "Kelompok 2",
    sub_tim: "Sub-Tim 3B",
    kategori_usaha: "Sembako & Gas Galon",
    nama_database: "db_sembako_teung",
    kandidat_collection: ["Products", "products", "produk"],
    nama_toko: "Toko Sembako Teung",
    tema_warna: "amber"
  },
  {
    kode_toko: "TK-K2-03",
    pemilik_anggota: "Azza",
    asal_kelompok: "Kelompok 2",
    sub_tim: "Sub-Tim 3B",
    kategori_usaha: "Bahan Pokok & Dapur",
    nama_database: "db_lumora_mart",
    kandidat_collection: ["produk", "products", "Products"],
    nama_toko: "Lumora Mart",
    tema_warna: "sky"
  },
  {
    kode_toko: "TK-K2-04",
    pemilik_anggota: "Ridwan",
    asal_kelompok: "Kelompok 2",
    sub_tim: "Sub-Tim 3B",
    kategori_usaha: "Sembako & Harian",
    nama_database: "db_toko_sembako_makyun",
    kandidat_collection: ["Products", "products", "produk"],
    nama_toko: "Toko Sembako Makyun",
    tema_warna: "violet"
  },
  {
    kode_toko: "TK-K2-05",
    pemilik_anggota: "April",
    asal_kelompok: "Kelompok 2",
    sub_tim: "Sub-Tim 3B",
    kategori_usaha: "Sembako & Kebutuhan Pokok",
    nama_database: "db_april_mart",
    kandidat_collection: ["produk", "products", "Products"],
    nama_toko: "April Mart",
    tema_warna: "rose"
  },
  {
    kode_toko: "TK-K2-06",
    pemilik_anggota: "Farid",
    asal_kelompok: "Kelompok 2",
    sub_tim: "Sub-Tim 3B",
    kategori_usaha: "Grosir Sembako & Bahan Dapur",
    nama_database: "db_sinaloa",
    kandidat_collection: ["SINALOA_Produk", "produk", "Produk", "products", "Products"],
    nama_toko: "Sinaloa",
    tema_warna: "cyan"
  }
];

const MAP_KATEGORI_APRIL = {
  "KAT-01": "Beras",
  "KAT-02": "Minyak Goreng",
  "KAT-03": "Gula & Tepung",
  "KAT-04": "Telur",
  "KAT-05": "Mie Instan",
  "KAT-06": "Bumbu & Kecap",
  "KAT-07": "Minuman & Kopi",
  "KAT-08": "Perlengkapan Mandi"
};

function ekstrakObjectIdHex(idField) {
  if (!idField) return null;
  if (typeof idField === "string") return idField;
  if (idField.$oid) return String(idField.$oid);
  if (typeof idField.toHexString === "function") return idField.toHexString();
  return String(idField);
}

function normalisasiDokumenCompass(doc) {
  const hasil = { ...doc };
  if (hasil._id && typeof hasil._id === "object" && hasil._id.$oid) {
    if (ObjectId.isValid(hasil._id.$oid)) {
      hasil._id = new ObjectId(hasil._id.$oid);
    } else {
      delete hasil._id;
    }
  }
  for (const [k, v] of Object.entries(hasil)) {
    if (v && typeof v === "object" && v.$date) {
      hasil[k] = new Date(v.$date);
    }
  }
  return hasil;
}

// Deteksi otomatis nama collection produk di dalam setiap database anggota
async function deteksiCollectionProduk(dbSumber, kandidatList = []) {
  const cols = await dbSumber.listCollections().toArray();
  const namaCols = cols.map((c) => c.name);

  for (const kandidat of kandidatList) {
    if (namaCols.includes(kandidat)) return kandidat;
  }
  const nonSystem = namaCols.filter(
    (n) => !n.startsWith("system.") && !n.toLowerCase().includes("transak") && !n.toLowerCase().includes("transaction")
  );
  if (nonSystem.length >= 1) return nonSystem[0];
  if (namaCols.length >= 1) return namaCols[0];
  return kandidatList[0] || "produk";
}

function transformasiSchemaProduk(item, toko, namaCollectionAktual) {
  let fieldKodeAsli = "sku";
  let kodeAsliTipe = "string";
  let kodeVal = "";
  const isCustomStringId = typeof item._id === "string";
  const rawOid = ekstrakObjectIdHex(item._id);

  if (item.kode_barang !== undefined) {
    fieldKodeAsli = "kode_barang";
    kodeAsliTipe = typeof item.kode_barang;
    kodeVal = String(item.kode_barang);
  } else if (item.sku !== undefined) {
    fieldKodeAsli = "sku";
    kodeAsliTipe = typeof item.sku;
    kodeVal = String(item.sku);
  } else if (item.id_produk !== undefined) {
    fieldKodeAsli = "id_produk";
    kodeAsliTipe = typeof item.id_produk;
    kodeVal = String(item.id_produk);
  } else if (item.kode_produk !== undefined) {
    fieldKodeAsli = "kode_produk";
    kodeAsliTipe = typeof item.kode_produk;
    kodeVal = String(item.kode_produk);
  } else if (item.id !== undefined) {
    fieldKodeAsli = "id";
    kodeAsliTipe = typeof item.id;
    kodeVal = String(item.id);
  } else if (isCustomStringId) {
    fieldKodeAsli = "_id";
    kodeAsliTipe = "string";
    kodeVal = item._id;
  } else if (rawOid) {
    fieldKodeAsli = "_id";
    kodeAsliTipe = "oid";
    kodeVal = `OID-${rawOid.slice(-6).toUpperCase()}`;
  }

  let fieldStokAsli = "stok";
  if (item.stok !== undefined) fieldStokAsli = "stok";
  else if (item.stock !== undefined) fieldStokAsli = "stock";
  else if (item.qty !== undefined) fieldStokAsli = "qty";
  else if (item.jumlah_stok !== undefined) fieldStokAsli = "jumlah_stok";

  const namaProdukVal = item.nama_produk || item.nama_barang || item.nama_item || item.name;
  const hargaRaw = item.harga ?? item.harga_satuan ?? item.harga_jual ?? item.price ?? 0;
  const stokRaw = item.stok ?? item.stock ?? item.qty ?? item.jumlah_stok ?? 0;

  let kategoriTerbaca = item.kategori || item.category;
  if (!kategoriTerbaca && item.kategori_id) {
    kategoriTerbaca = MAP_KATEGORI_APRIL[item.kategori_id]
      ? `${MAP_KATEGORI_APRIL[item.kategori_id]} (${item.kategori_id})`
      : item.kategori_id;
  }
  if (!kategoriTerbaca) kategoriTerbaca = toko.kategori_usaha;

  let satuanTerbaca = item.satuan || item.unit || "pcs";
  if (item.ukuran_kemasan) {
    satuanTerbaca = `${satuanTerbaca} (${item.ukuran_kemasan})`;
  }

  return {
    kode_produk: String(kodeVal || "").trim(),
    kode_toko: toko.kode_toko,
    kategori_kelompok: `${toko.asal_kelompok} - ${toko.kategori_usaha}`,
    kategori_item: kategoriTerbaca,
    satuan: satuanTerbaca,
    asal_kelompok: toko.asal_kelompok,
    sub_tim_integrator: toko.sub_tim,
    nama_toko: item.nama_toko || item.asal_toko || toko.nama_toko,
    tema_warna: toko.tema_warna || "emerald",
    nama_produk: String(namaProdukVal || "").trim(),
    harga: Number(String(hargaRaw).replace(/[^0-9.-]/g, "")) || 0,
    stok: Number(stokRaw) || 0,
    is_dijual: item.is_dijual !== undefined ? Boolean(item.is_dijual) : true,
    penitip: item.penitip || null,
    gambar_url: item.gambar_url || "",
    sumber_db: toko.nama_database,
    sumber_collection: namaCollectionAktual,
    field_kode_asli: fieldKodeAsli,
    kode_asli_tipe: kodeAsliTipe,
    raw_oid: rawOid || "",
    field_stok_asli: fieldStokAsli,
    raw_asli: item
  };
}

function buatFilterDokumenSumber(item) {
  if (item.field_kode_asli === "_id") {
    if (item.kode_asli_tipe === "oid" && item.raw_oid && ObjectId.isValid(item.raw_oid)) {
      return { _id: new ObjectId(item.raw_oid) };
    }
    return { _id: item.kode_produk };
  }
  const nilaiKode =
    item.kode_asli_tipe === "number" ? Number(item.kode_produk) : item.kode_produk;
  return { [item.field_kode_asli || "sku"]: nilaiKode };
}

// Hapus database dummy db_k1_* dan db_k2_* jika masih ada (6 database asli tetap aman)
async function hapusDatabaseDummyK1K2() {
  const adminDb = client.db().admin();
  const dbList = await adminDb.listDatabases();
  const target = dbList.databases.filter(
    (d) => d.name.startsWith("db_k1_") || d.name.startsWith("db_k2_")
  );
  for (const d of target) {
    await client.db(d.name).dropDatabase();
    console.log(`Database dummy ${d.name} dihapus.`);
  }
}

// Tarik seluruh data real dari 6 database toko ke db_database_center
async function sinkronkanDatabaseCenter() {
  const dbCenter = client.db("db_database_center");
  const daftarTokoDocs = [];
  const semuaKatalog = [];

  for (const toko of KONFIGURASI_TOKO) {
    const dbSumber = client.db(toko.nama_database);
    const colAktual = await deteksiCollectionProduk(dbSumber, toko.kandidat_collection);
    const items = await dbSumber.collection(colAktual).find().toArray();

    daftarTokoDocs.push({
      kode_toko: toko.kode_toko,
      nama_toko: toko.nama_toko,
      pemilik_anggota: toko.pemilik_anggota,
      asal_kelompok: toko.asal_kelompok,
      sub_tim_integrator: toko.sub_tim,
      kategori_usaha: toko.kategori_usaha,
      nama_database: toko.nama_database,
      nama_collection: colAktual,
      tema_warna: toko.tema_warna,
      jumlah_item: items.length,
      status_aktif: true
    });

    for (const item of items) {
      const mapped = transformasiSchemaProduk(item, toko, colAktual);
      if (mapped.kode_produk && mapped.nama_produk) {
        semuaKatalog.push(mapped);
      }
    }
  }

  await dbCenter.collection("daftar_toko").deleteMany({});
  await dbCenter.collection("daftar_toko").insertMany(daftarTokoDocs);

  await dbCenter.collection("katalog_terintegrasi").deleteMany({});
  if (semuaKatalog.length > 0) {
    await dbCenter.collection("katalog_terintegrasi").insertMany(semuaKatalog);
  }

  return { totalToko: daftarTokoDocs.length, totalProduk: semuaKatalog.length };
}

app.get("/api/center-data", async (req, res) => {
  try {
    const dbCenter = client.db("db_database_center");
    const katalog = await dbCenter.collection("katalog_terintegrasi").find().toArray();
    const toko = await dbCenter.collection("daftar_toko").find().toArray();
    const transaksi = await dbCenter.collection("transaksi_pusat").find().sort({ _id: -1 }).toArray();

    // MongoDB Native Aggregation ($group per Toko & Database Sumber)
    const agregasiToko = await dbCenter
      .collection("katalog_terintegrasi")
      .aggregate([
        {
          $group: {
            _id: {
              nama_toko: "$nama_toko",
              sumber_db: "$sumber_db",
              sub_tim: "$sub_tim_integrator"
            },
            jumlah_produk: { $sum: 1 },
            total_stok: { $sum: { $max: ["$stok", 0] } },
            rata_harga: { $avg: "$harga" },
            nilai_aset: {
              $sum: {
                $multiply: ["$harga", { $max: ["$stok", 0] }]
              }
            }
          }
        },
        { $sort: { "_id.nama_toko": 1 } }
      ])
      .toArray();

    const dbAktifList = ["db_database_center", ...KONFIGURASI_TOKO.map((t) => t.nama_database)];
    const infoServer = {
      uri: MONGO_URI,
      total_db_aktif: dbAktifList.length,
      daftar_db: dbAktifList
    };

    res.json({
      sukses: true,
      katalog,
      toko,
      transaksi,
      agregasiToko,
      infoServer
    });
  } catch (err) {
    res.status(500).json({ sukses: false, pesan: err.message });
  }
});

app.post("/api/integrasi", async (req, res) => {
  try {
    const hasil = await sinkronkanDatabaseCenter();
    res.json({
      sukses: true,
      pesan: `Sinkronisasi selesai: ${hasil.totalToko} toko & ${hasil.totalProduk} produk asli masuk ke db_database_center.`
    });
  } catch (err) {
    res.status(500).json({ sukses: false, pesan: err.message });
  }
});

app.post("/api/seed-16-db", async (req, res) => {
  try {
    await hapusDatabaseDummyK1K2();
    const hasil = await sinkronkanDatabaseCenter();
    res.json({
      sukses: true,
      pesan: `Sinkronisasi ulang berhasil: ${hasil.totalProduk} produk dari ${hasil.totalToko} database toko terintegrasi.`
    });
  } catch (err) {
    res.status(500).json({ sukses: false, pesan: err.message });
  }
});

app.post("/api/produk", async (req, res) => {
  try {
    const { nama_database, kode, nama_produk, kategori, satuan, harga, stok, gambar_url } = req.body;
    const toko = KONFIGURASI_TOKO.find((t) => t.nama_database === nama_database);
    if (!toko) return res.status(400).json({ sukses: false, pesan: "Database toko tidak ditemukan." });

    const dbAnggota = client.db(toko.nama_database);
    const colAktual = await deteksiCollectionProduk(dbAnggota, toko.kandidat_collection);
    const katFinal = (kategori || "Sembako").trim();
    const satFinal = (satuan || "pcs").trim();

    if (toko.nama_database === "db_serbaserbi") {
      await dbAnggota.collection(colAktual).insertOne({
        nama_produk: nama_produk.trim(),
        kategori: katFinal,
        jenis_kepemilikan: "milik_toko",
        penitip: null,
        harga_jual: Number(harga),
        hpp: Math.round(Number(harga) * 0.75),
        stok: Number(stok),
        satuan: satFinal.toLowerCase(),
        is_dijual: true,
        status_persetujuan: "approved",
        updated_at: new Date(),
        ...(gambar_url ? { gambar_url: gambar_url.trim() } : {})
      });
    } else if (toko.nama_database === "db_sembako_teung" || toko.nama_database === "db_toko_sembako_makyun") {
      const idAngka = Number(String(kode).replace(/\D/g, "")) || Date.now();
      await dbAnggota.collection(colAktual).insertOne({
        id: idAngka,
        name: nama_produk.trim(),
        category: katFinal,
        price: Number(harga),
        stock: Number(stok),
        unit: satFinal,
        ...(gambar_url ? { gambar_url: gambar_url.trim() } : {})
      });
    } else if (toko.nama_database === "db_lumora_mart") {
      await dbAnggota.collection(colAktual).insertOne({
        id_produk: kode.trim(),
        nama_produk: nama_produk.trim(),
        kategori: katFinal,
        harga: Number(harga),
        stok: Number(stok),
        satuan: satFinal,
        ...(gambar_url ? { gambar_url: gambar_url.trim() } : {})
      });
    } else if (toko.nama_database === "db_april_mart") {
      await dbAnggota.collection(colAktual).insertOne({
        _id: kode.trim() || `PRD-K2-${Date.now().toString().slice(-3)}`,
        store_id: "APRIL-MART-K2",
        nama_produk: nama_produk.trim(),
        kategori_id: katFinal.startsWith("KAT-") ? katFinal : "KAT-01",
        satuan: satFinal,
        harga: Number(harga),
        stok: Number(stok),
        ...(gambar_url ? { gambar_url: gambar_url.trim() } : {})
      });
    } else if (toko.nama_database === "db_sinaloa") {
      await dbAnggota.collection(colAktual).insertOne({
        nama_barang: nama_produk.trim(),
        kategori: katFinal,
        id_toko: "SNL",
        satuan: satFinal.toLowerCase(),
        ukuran_kemasan: "-",
        harga: Number(harga),
        stok: Number(stok),
        ...(gambar_url ? { gambar_url: gambar_url.trim() } : {})
      });
    }

    await sinkronkanDatabaseCenter();
    res.json({ sukses: true, pesan: `Produk masuk ke ${toko.nama_toko} (${toko.nama_database}.${colAktual}) & tersinkron ke pusat!` });
  } catch (err) {
    res.status(500).json({ sukses: false, pesan: err.message });
  }
});

app.post("/api/import-member-json", async (req, res) => {
  try {
    const { nama_database, mode_replace, dokumen_json } = req.body;
    const toko = KONFIGURASI_TOKO.find((t) => t.nama_database === nama_database);
    if (!toko) return res.status(400).json({ sukses: false, pesan: "Database toko tujuan tidak valid." });

    const listDokumen = Array.isArray(dokumen_json) ? dokumen_json : [dokumen_json];
    if (listDokumen.length === 0) {
      return res.status(400).json({ sukses: false, pesan: "Data JSON kosong." });
    }

    const dbAnggota = client.db(toko.nama_database);
    const colAktual = await deteksiCollectionProduk(dbAnggota, toko.kandidat_collection);

    const dokumenValid = [];
    for (const doc of listDokumen) {
      const mapped = transformasiSchemaProduk(doc, toko, colAktual);
      if (!mapped.nama_produk || isNaN(mapped.harga) || mapped.harga < 0) {
        return res.status(400).json({
          sukses: false,
          pesan: `Kontrak Data gagal: pastikan setiap item memiliki nama produk dan harga numerik.`
        });
      }
      dokumenValid.push(normalisasiDokumenCompass(doc));
    }

    const col = dbAnggota.collection(colAktual);
    if (mode_replace) {
      await col.deleteMany({});
    }
    await col.insertMany(dokumenValid);

    const hasilSync = await sinkronkanDatabaseCenter();
    res.json({
      sukses: true,
      pesan: `${dokumenValid.length} dokumen diimpor ke ${toko.nama_toko} (${toko.nama_database}.${colAktual}) & tersinkron (${hasilSync.totalProduk} total produk).`
    });
  } catch (err) {
    res.status(500).json({ sukses: false, pesan: err.message });
  }
});

app.post("/api/restock", async (req, res) => {
  try {
    const { kode_produk, sumber_db, jumlah } = req.body;
    const tambah = Number(jumlah) || 10;
    const dbCenter = client.db("db_database_center");
    const colKatalog = dbCenter.collection("katalog_terintegrasi");

    const item = await colKatalog.findOne({ kode_produk, sumber_db });
    if (!item) return res.status(404).json({ sukses: false, pesan: "Produk tidak ditemukan." });

    await colKatalog.updateOne({ kode_produk, sumber_db }, { $inc: { stok: tambah } });

    const dbSumber = client.db(item.sumber_db);
    const filterSumber = buatFilterDokumenSumber(item);
    const fieldStok = item.field_stok_asli || "stok";

    await dbSumber.collection(item.sumber_collection).updateOne(
      filterSumber,
      { $inc: { [fieldStok]: tambah } }
    );

    res.json({ sukses: true, pesan: `Stok ${item.nama_produk} (+${tambah}) diperbarui di Pusat & ${item.nama_toko}.` });
  } catch (err) {
    res.status(500).json({ sukses: false, pesan: err.message });
  }
});

app.post("/api/checkout", async (req, res) => {
  try {
    const { items, metode_pembayaran } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ sukses: false, pesan: "Keranjang belanja kosong." });
    }

    const dbCenter = client.db("db_database_center");
    const colKatalog = dbCenter.collection("katalog_terintegrasi");

    for (const item of items) {
      const dbItem = await colKatalog.findOne({ kode_produk: item.kode_produk, sumber_db: item.sumber_db });
      if (!dbItem || dbItem.stok < item.qty) {
        return res.status(400).json({
          sukses: false,
          pesan: `Stok "${item.nama_produk}" tidak mencukupi (tersisa ${dbItem ? dbItem.stok : 0}).`
        });
      }
    }

    let totalBelanja = 0;
    const writebackLog = [];

    for (const item of items) {
      const dbItem = await colKatalog.findOne({ kode_produk: item.kode_produk, sumber_db: item.sumber_db });
      totalBelanja += item.harga * item.qty;

      await colKatalog.updateOne(
        { kode_produk: item.kode_produk, sumber_db: item.sumber_db },
        { $inc: { stok: -item.qty } }
      );

      const dbSumber = client.db(dbItem.sumber_db);
      const filterSumber = buatFilterDokumenSumber(dbItem);
      const fieldStok = dbItem.field_stok_asli || "stok";

      await dbSumber.collection(dbItem.sumber_collection).updateOne(
        filterSumber,
        { $inc: { [fieldStok]: -item.qty } }
      );

      writebackLog.push({
        sumber_db: dbItem.sumber_db,
        nama_toko: dbItem.nama_toko,
        collection: dbItem.sumber_collection,
        filter: filterSumber,
        operasi: `{ $inc: { ${fieldStok}: -${item.qty} } }`
      });
    }

    const buktiTransaksi = {
      kode_transaksi: "TRX-" + Date.now(),
      tanggal: new Date().toISOString(),
      metode_pembayaran: metode_pembayaran || "QRIS Instan",
      total_pembayaran: totalBelanja,
      detail_item: items,
      writeback_log: writebackLog
    };

    await dbCenter.collection("transaksi_pusat").insertOne(buktiTransaksi);
    res.json({ sukses: true, transaksi: buktiTransaksi });
  } catch (err) {
    res.status(500).json({ sukses: false, pesan: err.message });
  }
});

async function startServer() {
  try {
    client = new MongoClient(MONGO_URI);
    await client.connect();
    console.log("Terhubung ke MongoDB Lokal (127.0.0.1:27017)");

    await hapusDatabaseDummyK1K2();
    const hasil = await sinkronkanDatabaseCenter();
    console.log(`Tersinkron: ${hasil.totalToko} toko asli (${hasil.totalProduk} produk) ke db_database_center.`);

    app.listen(PORT, () => {
      console.log(`Server PusatMart berjalan di http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error("Gagal terhubung ke MongoDB:", err.message);
  }
}

startServer();
