Lakukan redesign UI/UX menyeluruh pada aplikasi EVORA agar tampilannya konsisten dengan slide PDF yang kulampirkan. JANGAN ubah logika bisnis, struktur data, aturan izin, atau alur fitur yang sudah berjalan. Ini murni perbaikan visual dan pengalaman pengguna. Semua teks UI tetap dalam Bahasa Indonesia.

## 1. Design tokens (satu file terpusat, dipakai semua komponen)
- Navy #111827 (teks utama, sidebar), Ungu #6D5DFB (aksi utama, state aktif, link), Mint #21C7A8 (sukses, Selesai).
- Merah untuk Kritis/Terblokir, amber untuk Sedang/Peringatan, abu untuk Belum Mulai.
- Tint lembut ungu 8% dan mint 10% untuk latar badge dan ikon. Latar halaman #F7F8FC, bukan putih polos.
- Font Poppins. Judul halaman 28px/600, judul kartu 18px/600, isi 14px/400, caption 12px abu #6B7280.
- Radius 16px kartu, 12px input dan tombol, badge berbentuk pill. Bayangan lembut berlapis, bukan hanya border tipis. Spasi kelipatan 8px.

## 2. Layout dan navigasi
- Desktop: sidebar kiri navy dengan logo EVORA (Connected Network ungu+mint), ikon lucide + label, item aktif berlatar ungu. Header bersih: judul halaman, tanggal, lonceng, avatar.
- Mobile: sidebar jadi drawer, plus bottom navigation. Event Day Mode dirancang mobile-first.

## 3. Komponen
- Kartu: latar putih, bayangan lembut, padding 24px, judul tebal + deskripsi satu baris abu.
- Kartu peran (Event Leader, Admin, Division Coord., Treasurer, Member): ikon dalam lingkaran tint, badge peran berwarna, avatar inisial, hak akses sebagai chip pendek ("Tugas", "Anggaran", "Shift") dengan ikon centang mint atau kunci abu, bukan paragraf panjang. Tambahkan matriks akses seperti heatmap di slide 5 (baris peran, kolom fitur, sel penuh / terbatas / tidak ada).
- Tombol: primer ungu solid, sekunder outline ungu, bahaya merah; ada hover, focus ring, loading, disabled.
- Badge status tugas: Belum Mulai (abu), Sedang Dikerjakan (ungu), Selesai (mint), Terblokir (merah), selalu dengan ikon kecil.
- Tabel dan daftar: header lengket, hover tint, di mobile jadi kartu bertumpuk.
- Form: label di atas input, teks bantuan, error inline merah.
- Avatar inisial dengan warna konsisten; nama panjang di header dipotong (truncate) dengan tooltip.
- Empty state ramah (ikon + satu kalimat + satu tombol), skeleton loading, toast sukses/gagal.

## 4. Urutan pengerjaan halaman
1. Pengaturan: bagi jadi bagian jelas (Informasi Event Room, Peran dan Izin, Room Link, Divisi); kurangi teks, perkuat hierarki.
2. Dashboard: kartu statistik (progres tugas, rundown berikutnya, shift saya, laporan mendesak, saldo anggaran hanya untuk yang berizin keuangan) dengan angka besar dan ikon tint.
3. Tugas (daftar + papan status), Rundown (timeline vertikal dengan penanda "sekarang" dan "berikutnya"), Shift, Anggaran (ringkasan pemasukan, pengeluaran, saldo di atas tabel).
4. Komunikasi: tiga kanal terpisah dengan warna dan ikon berbeda: Update Operasional ("apa yang berubah"), Papan Pengumuman ("yang wajib diketahui semua"), Laporan Mendesak ("perlu tindakan sekarang").
5. Event Day Mode: satu kolom ala ponsel dengan enam blok (Info Acara, Rundown sekarang/berikutnya, Shift Saya, Sorotan Tugas, Update Operasional, Pengumuman dan Mendesak), huruf besar, tombol minimal 44px. Ini layar paling penting dan paling rapi.

## 5. Aksesibilitas dan kualitas
- Kontras minimal WCAG AA, focus ring terlihat, semua input berlabel, status tidak hanya dengan warna.
- Animasi halus 150-250ms, hormati prefers-reduced-motion.
- Responsif di 360px, 768px, 1280px tanpa scroll horizontal.
- Perbaiki error dan peringatan konsol yang terkait tampilan.

## 6. Cara kerja
Tulis dulu ringkasan token dan komponen yang akan diubah. Kerjakan halaman satu per satu sesuai urutan, dan setelah tiap halaman jalankan lint dan build. Jangan menambah fitur baru dan jangan mengubah aturan PRD.
