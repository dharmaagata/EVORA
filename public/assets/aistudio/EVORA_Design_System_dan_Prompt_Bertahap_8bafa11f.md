# EVORA: Design System + Prompt Bertahap untuk AI Studio

Cara pakai: tempel Bagian A sekali di awal (sebagai aturan tetap), lalu kirim prompt Tahap 1 sampai 5 satu per satu. Tunggu hasil tiap tahap dan cek di Preview sebelum lanjut.

---

# BAGIAN A: Design System (tempel sekali di awal)

Terapkan design system berikut ke seluruh aplikasi EVORA. Jangan ubah logika bisnis, data, atau aturan izin. Semua teks UI berbahasa Indonesia.

## A1. Warna (token terpusat di satu file, dipakai lewat variabel, tidak ada hex tersebar)
Hasil cek kontras: mint #21C7A8 di atas putih hanya 2.1:1 (GAGAL untuk teks), jadi mint terang hanya untuk latar, ikon besar, dan grafik; teks hijau memakai mint gelap.

| Token | Hex | Pakai untuk | Kontras |
| --- | --- | --- | --- |
| navy | #111827 | teks utama, sidebar | sangat tinggi |
| primary | #6D5DFB | tombol utama, latar item aktif, ikon | 4.56:1 dengan teks putih (OK) |
| primary-text | #5B4AE8 | teks atau link ungu di atas putih/tint | 5.85:1 |
| primary-tint | #EFEDFF | latar badge dan ikon ungu | teks #5B4AE8: 5.08:1 |
| mint | #21C7A8 | latar, ikon besar, grafik, indikator | hanya non-teks |
| mint-text | #0B7F6B | teks "Selesai", centang, angka positif | 4.93:1 |
| mint-tint | #E6F8F4 | latar badge sukses | teks #0B7F6B: 4.48:1 (gunakan 600 weight) |
| danger | #DC2626 | Kritis, Terblokir, hapus | 4.83:1 |
| warning-text | #B45309 | Sedang, peringatan | 5.02:1 |
| text-muted | #6B7280 | caption, deskripsi | 4.83:1 di putih, 4.56:1 di latar halaman |
| bg-page | #F7F8FC | latar halaman | |
| surface | #FFFFFF | kartu | |
| border | #E5E7EB | garis pembatas tipis (hanya pelengkap bayangan) | |

Aturan: satu warna utama (ungu) untuk aksi; mint hanya untuk hal positif; merah hanya untuk bahaya. Maksimal 3 warna aksen per layar.

## A2. Tipografi (Poppins)
- Display 32/40 SemiBold (hanya landing), H1 28/36 SemiBold, H2 20/28 SemiBold, H3 16/24 Medium, Body 14/22 Regular, Caption 12/16 Regular.
- Judul navy, isi #374151, caption text-muted. Letter-spacing normal; angka statistik 32/40 Bold dengan tabular-nums.
- Satu H1 per halaman. Jangan pakai lebih dari 3 ukuran font dalam satu kartu.

## A3. Bentuk dan jarak
- Radius: kartu 16px, tombol dan input 12px, badge pill.
- Bayangan: 0 1px 2px rgba(17,24,39,.06), 0 4px 16px rgba(17,24,39,.06). Hover kartu interaktif naik sedikit.
- Spasi kelipatan 8px. Padding kartu 24px (16px di mobile). Lebar konten maksimum 1200px.

## A4. Prinsip UX (berlaku untuk semua layar)
1. Satu tujuan per layar, satu tombol utama yang jelas. Aksi sekunder tampil lebih ringan.
2. Beri tahu pengguna di mana mereka berada (judul + subjudul satu baris) dan apa langkah berikutnya.
3. Bahasa sederhana. Hindari istilah teknis (misal ganti "PIC" menjadi "Penanggung jawab" dan tampilkan singkatan hanya sebagai tooltip).
4. Status selalu dengan ikon + teks + warna, tidak hanya warna.
5. Setiap daftar punya empty state ramah, setiap proses punya loading, setiap kegagalan punya pesan yang menjelaskan cara memperbaikinya.
6. Aksi berisiko (hapus, cabut Room Link) selalu ada dialog konfirmasi yang menyebut dampaknya.
7. Fitur yang tidak boleh diakses peran tertentu disembunyikan, dan bila dibuka lewat URL tampilkan halaman "Akses dibatasi" yang menjelaskan siapa yang bisa memberi izin. Pengecekan tetap di server/data layer.
8. Mobile-first: target sentuh minimal 44px, tombol utama mudah dijangkau jempol.

## A5. Skema navigasi (information architecture)
Sidebar (desktop) atau bottom nav + menu "Lainnya" (mobile), dikelompokkan:
- Utama: Dashboard, Event Day Mode
- Pekerjaan: Tugas, Rundown, Shift, Anggaran (hanya yang berizin)
- Komunikasi: Update Operasional, Pengumuman, Laporan Mendesak (badge angka merah bila ada yang baru)
- Tim: Anggota dan Peran, Divisi, Permintaan Bergabung (badge angka)
- Pengaturan: Event Room, Room Link, Akun
Item di luar izin peran disembunyikan. Logo EVORA di atas sidebar, pemilih Event Room dan profil di bawah.

## A6. Komponen yang harus ada dan konsisten
Button (primary, secondary, ghost, danger, loading, disabled), Card, StatCard, Badge (peran, status, urgensi), Avatar inisial, Input/Select/Textarea/DatePicker dengan label dan error, Modal dan ConfirmDialog, Toast, Tabs, Table (jadi kartu bertumpuk di mobile), EmptyState, Skeleton, Stepper, AccessMatrix, CopyField (kotak teks + tombol Salin).

---

# BAGIAN B: Prompt bertahap

## TAHAP 1: Fondasi visual
Terapkan Bagian A di seluruh aplikasi. Buat file design tokens (warna, font, radius, bayangan, spasi) dan komponen dasar dari A6. Ganti semua warna, font, dan gaya kartu yang ada dengan token tersebut. Buat layout utama: sidebar navy dengan logo EVORA, header (judul halaman, tanggal, notifikasi, avatar dengan nama yang dipotong bila panjang), dan bottom navigation di mobile. Jangan ubah isi halaman dulu. Setelah selesai, jalankan lint dan build, lalu tuliskan daftar komponen yang dibuat.

## TAHAP 2: Alur awal dan Room Link
Bangun alur awal sebagai wizard dengan stepper:
1. Landing: logo, tagline "One Platform. One Team. One Organized Event.", tombol "Buat Event Room" dan "Gabung dengan Room Link".
2. Daftar / Masuk.
3. Buat Event Room: nama acara, tanggal, venue, deskripsi singkat, dengan validasi inline.
4. Sukses: ikon centang mint, Room Link dibuat otomatis (acak dan sulit ditebak) di CopyField dengan tombol Salin, Bagikan (Web Share di ponsel), dan kode QR. Catatan: "Link tidak kedaluwarsa otomatis; Event Leader bisa mencabutnya kapan saja." Tombol "Masuk ke Dashboard".
Di Pengaturan > Room Link: lihat link aktif, Salin, Bagikan, Cabut Link (konfirmasi), Buat Link Baru (link lama tidak berlaku).
Sisi anggota: halaman undangan menampilkan nama acara, login, "Kirim Permintaan Bergabung" (hanya satu pending), lalu status "Menunggu persetujuan".
Sisi Event Leader: halaman Permintaan Bergabung dengan Terima / Tolak (yang ditolak boleh mengajukan lagi, riwayat disimpan). Diterima berarti "Accepted-Unassigned" dengan akses terbatas sampai diberi peran, lalu "Active". Tampilkan status ini sebagai stepper seperti slide 5.

## TAHAP 3: Anggota, peran, Pengaturan, Dashboard
- Anggota dan Peran: daftar anggota dengan avatar, badge peran, status; ubah peran lewat dropdown dengan konfirmasi.
- AccessMatrix seperti slide 5: kolom peran (header navy), baris Tasks, Rundown, Budget, Shifts, Urgent. Warna sel: Full ungu solid, Manage/Report ungu muda, By perm./Review mint muda, View/Update own/View own abu muda, None putih bergaris. Isi: Tasks = Full, Manage, Division, View, Update own; Rundown = Full, Manage, By perm., View, View; Budget = Full, By perm., None, Full, None; Shifts = Full, Manage, By perm., None, View own; Urgent = Full, Review, Review, View, Report. Catatan: "By perm. dan Review hanya berlaku bila Event Leader memberikan izinnya. Ditambah 10 izin terperinci, semuanya dicek di server."
- Pengaturan: pisahkan jadi tab (Event Room, Room Link, Divisi, Akun), kartu peran memakai ikon, badge, dan chip akses pendek, bukan paragraf.
- Dashboard: StatCard (progres tugas, rundown berikutnya, shift saya, laporan mendesak, saldo anggaran hanya untuk yang berizin) di atas, lalu "Hal yang perlu kamu lakukan hari ini" (tugas milikku dan jatuh tempo) dan aktivitas terbaru.

## TAHAP 4: Halaman kerja
- Tugas: tampilan daftar dan papan (Belum Mulai, Sedang Dikerjakan, Selesai, Terblokir), penanggung jawab dengan avatar, filter divisi dan status, Member hanya mengubah tugas miliknya.
- Rundown: timeline vertikal dengan penanda "Sedang berlangsung" dan "Berikutnya"; validasi jam selesai harus setelah jam mulai.
- Shift: daftar atau kalender mingguan; peringatan konflik sebelum menyimpan dengan tombol "Tetap simpan" untuk yang berwenang.
- Anggaran: ringkasan Pemasukan, Pengeluaran, Saldo di atas tabel; hanya yang berizin keuangan.
Semua daftar punya empty state, skeleton, dan filter yang mudah dipakai.

## TAHAP 5: Komunikasi dan Event Day Mode
- Tiga kanal terpisah dan mudah dibedakan lewat warna dan ikon: Update Operasional ("apa yang berubah"), Papan Pengumuman ("yang wajib diketahui semua"), Laporan Mendesak ("perlu tindakan sekarang": kategori, urgensi Rendah/Sedang/Tinggi/Kritis, lokasi teks bebas, status Baru, Diproses, Selesai). Tampilkan disclaimer: "EVORA mendukung koordinasi internal. Dalam keadaan darurat sungguhan, hubungi petugas di lokasi atau layanan darurat secara langsung."
- Event Day Mode: layar satu kolom ala ponsel dengan enam blok: Info Acara, Rundown (sekarang dan berikutnya), Shift Saya, Sorotan Tugas, Update Operasional, Pengumuman dan Mendesak. Huruf lebih besar, tombol minimal 44px, tombol cepat "Laporkan masalah" selalu terlihat. Ini layar paling penting, buat paling rapi.

## TAHAP 6: Polesan akhir dan pengujian
Periksa semua layar di 360px, 768px, dan 1280px tanpa scroll horizontal. Pastikan kontras sesuai tabel A1, focus ring terlihat, semua input berlabel, animasi 150-250ms dan menghormati prefers-reduced-motion. Perbaiki error dan peringatan konsol. Jalankan lint dan build. Uji alur: buat room, bagikan link, gabung sebagai anggota baru, terima, beri peran, lalu masuk ke setiap peran dan pastikan akses sesuai matriks. Laporkan apa yang lolos dan apa yang belum.

---

# Checklist cek manual setelah tiap tahap
- Apakah satu layar punya satu tombol utama yang jelas?
- Apakah pengguna baru paham harus klik apa tanpa penjelasan?
- Apakah teks kecil terbaca di ponsel?
- Apakah ada warna di luar token di Bagian A1?
- Apakah peran Member tidak melihat menu yang bukan haknya?
