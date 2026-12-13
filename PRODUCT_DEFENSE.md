# Product Defense

Dokumen ini menjawab empat kasus operasional. Setiap kasus memisahkan **yang sudah jalan di prototype** dari **rancangan yang belum dibangun**. Semua data contoh bersifat sintetis.

## Prinsip yang dipakai

1. **Produk palsu atau tidak jelas asalnya adalah risiko pasien, bukan hanya kebocoran omzet.** Untuk produk nutrisi yang dikonsumsi orang dengan masalah gula darah, unit karantina tidak boleh pernah tampil "Asli".
2. **Sinyal bukan vonis.** Sistem menunjukkan apa yang perlu dicek; sanksi ke mitra atau konsumen diputuskan manusia.
3. **Kejadian fisik menang atas catatan server.** Barang yang sudah dibawa pulang tidak bisa ditolak belakangan.
4. **Satu scan konsumen dipakai berkali-kali:** verifikasi keaslian, loyalty, deteksi kebocoran, dan atribusi. Karena itu insentif scan adalah investasi data, bukan sekadar promo.

## Kasus 1: Kebocoran wilayah (gray market)

**Masalah.** Distributor daerah membeli dengan harga subsidi lalu menjual ke marketplace kota besar. Laporan sell-in hanya menunjukkan barang dikirim, bukan di mana barang akhirnya muncul.

**Cara membuktikan tanpa inspeksi fisik.**

1. Saat pengiriman, pallet dicatat ke satu distributor dan satu wilayah. Karton dan satuan mewarisinya lewat hubungan induk-anak (`parent_code`).
2. Setiap scan konsumen membawa lokasi. Kalau unit di-scan di luar wilayah alokasi, muncul sinyal.
3. Sinyal dinaikkan dari satuan ke karton, pallet, lalu distributor. Satu unit di luar wilayah bisa saja pelancong. **Banyak unit dari karton atau pallet yang sama, muncul di kota yang sama dalam waktu berdekatan**, adalah pola pengalihan, dan langsung menunjuk pengiriman mana yang bocor.
4. Kasus dibuka dengan bukti: daftar serial, waktu scan, nomor pengiriman. Sebelum sanksi, satu pembelian uji dari penjual marketplace memastikan serialnya.

**Sudah ada di prototype:** hierarki pallet → karton → satuan, wilayah alokasi per serial, sinyal beda wilayah dan perjalanan mustahil (> 900 km/jam), daftar anomali di Command Center.

**Belum dibangun:** pewarisan alokasi otomatis saat pengiriman (di data contoh diisi langsung per serial), scan penerimaan di mitra, pengelompokan sinyal per distributor dan karton.

**Trade-off.** Kebocoran hanya terlihat kalau ada yang scan, dan lokasi dari perangkat bisa dipalsukan. Karena itu dipakai pola banyak unit, bukan satu scan. Distributor yang membuka karton dan menyebar satuannya memperlambat deteksi, tetapi tidak menghapus jejak karena tiap satuan tetap punya induk.

**Metrik.**
- Persentase serial unik di-scan di luar wilayah, per distributor, per minggu.
- Scan coverage (serial di-scan ÷ serial dikirim). Tanpa ini, angka kebocoran rendah bisa berarti "tidak ada yang scan".
- Waktu dari sinyal pertama sampai kasus diputuskan.

## Kasus 2: Loyalty dan scan curang di rak

**Masalah.** Kasir atau perantara memindai QR kemasan di rak sebelum produk terjual, lalu mengambil poinnya. Kode yang sama juga bisa diklaim berulang.

**Dua kode dengan fungsi berbeda.**

| Kode | Letak | Boleh dilakukan |
| --- | --- | --- |
| QR publik | Luar kemasan | Cek keaslian saja, **tidak pernah memberi poin** |
| Kode klaim | Di dalam kemasan, di bawah segel | Klaim poin, sekali per unit |

**Siklus aktivasi poin.**

`Terkunci` (belum terjual) → `Aktif` (tercatat terjual) → `Diklaim` → `Ditukar`, dengan jalur `Dibatalkan` untuk retur atau fraud.

**Menutup celah kasir nakal.**

- Memindai QR luar di rak tidak menghasilkan apa-apa.
- Untuk mendapat kode klaim, segel harus dibuka, sehingga produknya tidak bisa dijual.
- Di toko sendiri, klaim ditolak selama unit belum tercatat terjual, dan percobaannya dicatat sebagai anomali.

**Mitra tanpa data penjualan (misalnya Indomaret).** Status "terjual" tidak diketahui, jadi aturan di atas tidak bisa dipakai. Rancangannya: poin masuk sebagai `Tertunda`, terikat ke akun, dan aktif setelah foto struk (memuat toko dan waktu) cocok dengan wilayah alokasi unit. Penukaran reward ditahan beberapa hari untuk peninjauan.

**Kepemilikan dan multi-claim.** Satu unit satu klaim. Akun terverifikasi nomor ponsel, dengan batas klaim per hari. Banyak klaim dari satu akun di sekitar satu toko adalah pola yang diperiksa. Poin disimpan sebagai ledger yang bisa dibalik, bukan angka saldo.

**Sudah ada di prototype:** kode klaim terpisah yang disimpan sebagai hash, klaim hanya setelah unit terjual, percobaan sebelum terjual ditandai, satu klaim per unit walau dikirim bersamaan (row lock).

**Belum dibangun:** akun, ledger poin, alur `Tertunda` untuk mitra, dan batas percobaan. Akibatnya, di prototype ini unit yang berada di mitra belum bisa diklaim sama sekali.

**Trade-off.** Syarat "sudah terjual" bisa menolak pembeli asli kalau kasir offline belum sinkron. Pesan penolakan memintanya mencoba lagi, dan kodenya tidak hangus. Alur foto struk menambah gesekan, jadi dipakai hanya di channel yang datanya tidak kita miliki.

**Metrik.** Klaim valid per 100 unit terjual; percobaan klaim sebelum terjual per toko; rasio klaim yang dibatalkan; tingkat pembelian ulang pengklaim dibanding bukan pengklaim.

**Privasi.** Data scan dan akun menyangkut kesehatan secara tidak langsung, jadi perlu persetujuan eksplisit, penyimpanan seminimal mungkin, dan kepatuhan pada UU Pelindungan Data Pribadi.

## Kasus 3: Iklan Instagram/TikTok ke penjualan Indomaret

**Masalah.** POS Indomaret tertutup. Tidak ada cara pasti untuk mengatakan "pembeli ini datang karena iklan itu".

**Pendekatan hibrida: dua lapis bukti.**

*Lapis 1, jejak per orang (hanya untuk yang mau ikut).* Iklan membawa voucher dinamis per kampanye. Setelah membeli, konsumen memindai kode di dalam kemasan dan mengunggah struk untuk mencairkannya. Hasilnya funnel: tayang → klik → ambil voucher → scan setelah beli → beli ulang. Promo berbasis lokasi hanya ditampilkan di sekitar gerai yang stoknya tersedia.

*Lapis 2, bukti kenaikan penjualan.* Peserta voucher hanya sebagian pembeli, jadi dampak iklan diukur dengan eksperimen wilayah:

1. Pasangkan rayon dengan penjualan dasar yang mirip.
2. Nyalakan iklan di satu rayon tiap pasangan, matikan di pasangannya.
3. Jalankan 4 sampai 6 minggu, lalu bandingkan perubahan sebelum dan sesudah antara keduanya.
4. Data penjualan dari kiriman ke gudang distribusi Indomaret per wilayah, ditambah volume scan setelah beli per rayon.

**Aturan keputusan.** Anggaran diperbesar hanya kalau biaya iklan per unit tambahan lebih kecil dari margin per unit.

**Sudah ada di prototype:** fondasi scan dengan wilayah. **Voucher, unggah struk, dan penugasan rayon belum dibangun.** Kasus ini tidak termasuk alur inti yang diminta.

**Trade-off.** Lapis 1 bias ke konsumen yang rajin digital. Lapis 2 bisa tercemar promo lain, stok kosong, dan orang yang belanja lintas rayon; data kiriman juga tertinggal dari penjualan di rak. Hasilnya perkiraan kenaikan dengan rentang ketidakpastian, bukan bukti per orang.

**Metrik.** Unit tambahan per toko per minggu; biaya per unit tambahan; persentase voucher yang berakhir di scan; ketersediaan stok di rayon uji.

## Kasus 4: POS offline dan split-brain stok

**Masalah.** Toko offline menjual unit terakhir. Pada saat yang sama server menerima order online untuk unit itu.

**Aturan saat sinkron.**

1. **Penjualan toko diterima.** Barang sudah di tangan pelanggan.
2. Order online hanya diganggu **kalau memang tidak ada unit bebas tersisa**.
3. Yang dialihkan adalah **order terbaru yang belum dibayar**; kalau semua sudah dibayar, yang terbaru. Order yang lebih awal dan yang sudah membayar dilindungi.
4. Order itu ditandai `needs_reallocation` dan dicatat sebagai konflik untuk ditangani operator.

**Adil untuk dua pelanggan.** Pelanggan toko tidak pernah dirugikan. Pelanggan online ditawari, berurutan: kirim dari gudang pusat dengan ongkir ekspres ditanggung, atau pembatalan dengan refund penuh dan voucher. Ia diberi tahu sebelum tanggal janji kirim, bukan setelahnya.

**Mencegah lebih murah daripada memperbaiki.** Sisakan buffer unit di tiap toko yang tidak bisa dijual online, dan hentikan alokasi online ke toko yang tidak mengirim heartbeat beberapa menit.

**Anti dobel.** Tiap transaksi POS punya ID unik dari perangkat kasir. Kiriman ulang mengembalikan hasil yang tersimpan tanpa memotong stok lagi. Tiap penjualan diproses sendiri, jadi satu yang bermasalah tidak menahan yang lain; yang ditolak tetap tersimpan di perangkat kasir untuk dicek.

**Sudah ada di prototype:** poin 1 sampai 4, anti dobel, pemrosesan per penjualan, pembatalan order yang dialihkan.

**Belum dibangun:** buffer per channel, heartbeat, alokasi ulang otomatis ke gudang, notifikasi, refund.

**Trade-off.** Seluruh order dialihkan walau hanya kurang satu unit; pemenuhan sebagian lebih ramah tetapi menambah ongkir dan kerumitan. Buffer mengurangi konflik tetapi menahan sebagian stok dari penjualan online. Urutan memakai waktu order di server, bukan jam perangkat kasir yang bisa meleset.

**Metrik.** Konflik per 10.000 penjualan offline; persentase order terdampak yang berhasil dikirim dari lokasi lain; waktu dari sinkron sampai pelanggan diberi tahu; penjualan online yang hilang akibat buffer.

## Urutan peluncuran

1. **Serialisasi dan verifikasi.** Semua kasus lain bergantung pada data ini.
2. **Loyalty.** Menaikkan jumlah scan, yang membuat kasus 1 dan 3 bermakna.
3. **Dashboard kebocoran per distributor,** setelah scan coverage cukup.
4. **Eksperimen atribusi** di beberapa pasang rayon sebelum diperluas.
