# 🔥 GerakQuest — Latihan Jadi Petualangan

Website panduan workout berbahasa Indonesia dengan gamifikasi. Situs statis (HTML/CSS/JS murni, tanpa build). Cukup buka `index.html`, atau host di GitHub Pages.

## Isi latihan
- **121 gerakan** di Pustaka, masing-masing ada langkah, tips, kesalahan umum, otot yang dilatih, alat, dan tingkat kesulitan.
- **33 workout** dalam 8 kategori: Di Rumah, Gym (mesin), Kalistenik, Angkat Beban, HIIT, Lari, Bersepeda, Mobilitas & Yoga.
- Setiap workout punya 3 fase: **Pemanasan → Latihan Inti → Pendinginan** (13 rutinitas pemanasan/pendinginan khusus).
- **6 program multi-minggu**: Nol ke 5K, Tantangan 30 Hari di Rumah, Kekuatan Dasar 5×5, Jalan Menuju Pull-up Pertama, Gym Push/Pull/Legs, Persiapan Gowes Jarak Jauh.
- **Panduan**: pemanasan, progressive overload, RPE, set/rep sesuai tujuan, jadwal mingguan, nutrisi, teknik lari & sepeda, keamanan, membangun kebiasaan.
- **Pembuat workout kustom** (format set atau sirkuit).
- **Pencatat kardio** untuk lari, sepeda, jalan, dan renang (pace, kecepatan, kalori).

## Player workout berpemandu
- **Animasi stick-figure** untuk semua 121 gerakan (`js/anim.js`, SVG, tanpa gambar eksternal)
- **Countdown** dengan bunyi "tik" tiap detik, beep 3-2-1, dan bunyi selesai. Target waktu bisa diubah ±5 detik
- **Mode Auto / Manual**: Auto langsung lanjut saat waktu habis. Manual terus menghitung waktu ekstra ("lebih lama!") sampai kamu tekan **Selesai**
- **Hasil tercatat** per set (detik bertahan, repetisi, beban kg), tampil di ringkasan & riwayat, dan masuk rekor pribadi (termasuk "tahan terlama")
- **Latihan satu gerakan**: dari Pustaka, atur sendiri set × detik/repetisi + istirahat lalu langsung mulai
- Aba-aba suara (opsional), istirahat bisa ditambah atau dilewati, preview gerakan berikutnya, dan layar tetap menyala

## Gamifikasi
- XP & **level** dengan 9 pangkat (Pemula sampai Titan)
- **Streak** harian dengan bonus XP, plus **Streak Freeze** 🧊 (didapat tiap streak 7 hari)
- **3 quest harian** acak dan bonus sapu bersih
- **45 lencana** pencapaian
- **Atribut karakter** gaya RPG: Kekuatan, Daya Tahan, Kelenturan, Kelincahan
- **Rekor pribadi** (beban terberat dan repetisi terbanyak)
- Target hari latihan per minggu, kalender aktivitas (heatmap), dan grafik 7 hari

Semua data tersimpan di `localStorage` browser. Bisa diekspor dan diimpor lewat menu Saya → Pengaturan.

> Panduan latihan umum, bukan nasihat medis.
