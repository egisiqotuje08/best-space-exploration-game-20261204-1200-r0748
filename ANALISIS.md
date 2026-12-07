# Analisis Konsep — best-space-exploration-game-20261204-1200 (build r0748)

Model penulis desain: openai-gpt6-astra (Multos :18091). Model juri kompetisi: z-ai/glm-5.3-flash.
Kriteria juri (berurutan): 1) game eksplorasi lengkap terlihat di screenshot (kapal di peta, planet/situs, angka resource, log temuan);
2) fun & depth (fuel+waktu membuat rute jadi keputusan, discovery mengubah langkah berikut, peta menghargai pergi lebih jauh);
3) feel & polish (thrust+drift terlihat, scan menjawab, discovery mendarat);
4) look & originalitas (planet terbaca sebagai tempat dalam satu frame, siluet kapal dikenal, antarmuka cocok fiksi);
5) struktur (source terpisah per tugas, nama jelas).

## 8 konsep, skor 1–5 per kriteria

### 1. The Quiet Choir — 5/5/4/5/5
Kapal survei tunggal melintasi sistem bintang yang dunia-dunianya menyimpan resonansi; scan mengungkap nada
(harmonic) yang membuka jalur gema dan mengubah rute. Cover: peta sistem terang terbaca, kapal melayang,
situs-situs berbeda, meter fuel+deadline, log temuan terbaru. Kuat di semua kriteria; fiksi musik memberi
identitas visual (cincin nada per planet, kapal garpu tala) tanpa simulasi rumit.

### 2. The Lanternwake Survey — 5/5/5/5/4
Di nebula tanpa cahaya, pilot memetakan planet tersembunyi dengan membakar fuel untuk pulsa scan.
Cover: cahaya lentera kapal menerangi peta ringkas, tujuan terlihat di tepi cahaya, angka fuel + jam flare,
log situs baru. Feel thrust terbaik, tapi peta gelap berisiko mengecilkan keterbacaan situs saat screenshot menyusut.

### 3. Brineward Atlas — 5/5/4/5/4
Rantai bulan air asin; discovery membuka arus pasang yang membantu atau merusak penyeberangan.
Cover: bulan-bulan biru berlapis + pita arus membingkai kapal, pelabuhan tercapai, gauge fuel+pasang, log.
Arus membuat peta sendiri berbahaya/berguna; risiko: arus sulit terbaca dalam frame diam.

### 4. The Relic Orchard — 5/5/4/5/4
Kapal menumbuhkan rute antar planet biji fosil sebelum bintang padam.
Cover: peta bercabang planet biji + tautan yang baru tumbuh, fuel + timer bintang, log biji.
Pertumbuhan terlihat jelas; mekanik tumbuh lebih sulit dibuat terasa "scan menjawab".

### 5. Glassreef Pilgrim — 5/4/5/5/4
Menembus terumbu asteroid kristal; scan mengungkap gerbang refraksi yang membengkokkan rute aman.
Cover: kapal menenun terumbu kristal cerah, gerbang, meter fuel+bahaya, log serpihan.
Drift jadi tontonan; depth rute sedikit lebih dangkal dari konsep resonansi.

### 6. Cinderline Courier — 5/4/4/4/5
Mengantar kapsul biji rapuh antar pos terakhir sistem yang runtuh; pilih pengiriman, plot rute hemat fuel.
Cover: peta rute menghubungkan pos, kurir, hitungan kapsul, fuel + timer runtuh, log pengiriman.
Misi sangat terbaca; eksplorasi terasa lebih seperti tugas antar daripada penemuan.

### 7. Morrow's Wake — 5/5/4/5/4
Mengikuti gema masa depan kapal: penanda hantu sementara memberi petunjuk discovery berikutnya.
Cover: situs kini + penanda masa depan berbagi satu peta, fuel, sisa waktu gema, log prediksi terkonfirmasi.
Rute digerakkan petunjuk; konsep waktu-ganda berisiko membingungkan dalam satu frame.

### 8. Last Post of Asterion — 5/4/4/4/5
Menjaga rantai suar terbengkalai tetap hidup dengan memulung suku cadang dari dunia dingin.
Cover: kapal + rantai suar jelas di peta gelap, daya/fuel/deadline, log perbaikan+temuan ringkas.
Struktur file paling rapi; trade-off salvage kurang mengubah rute dibanding resonansi.

## 3 terbaik + poles

1. **The Quiet Choir** — hubungan scan→discovery→pilihan rute terkuat. Poles: tiap nada punya pulsa visual
   berbeda warna + hasil scan terbaca tegas di panel.
2. **The Lanternwake Survey** — cahaya kapal membuat eksplorasi langsung terbaca. Poles: situs baru ditemukan
   berpendar sesaat agar perubahan peta terasa.
3. **Brineward Atlas** — arus membuat peta terasa berbahaya sekaligus berguna. Poles: panah arus beranimasi
   dan drift terbantu terlihat membengkokkan jalur kapal.

## Pemenang: The Quiet Choir

- Kriteria 1 (5): cover menampilkan kapal, situs, fuel, deadline, log dalam satu frame — lengkap tanpa perlu klik.
- Kriteria 2 (5): fuel+waktu membuat perjalanan mahal; tiap harmonic membuka jalan pintas, bahaya, atau situs
  berguna — discovery benar-benar mengubah langkah berikutnya; situs jauh (Kestrel, Aster Veil) menghargai
  pergi lebih jauh.
- Kriteria 3 (4): thrust keyboard memberi akselerasi+drift terlihat (plume ganda + jejak kecepatan), scan
  menjawab dengan cincin + progres + hasil tertulis, discovery mendarat dengan cincin nada berwarna + partikel.
- Kriteria 4 (5): dunia terbaca sebagai tempat mendengar yang berbeda (lautan, cincin, vulkanik, kristal),
  kapal garpu tala tak tertukar, antarmuka sonar cocok fiksi.
- Kriteria 5 (5): file kecil bernama jelas memisahkan flight, peta, scan, rute, front, HUD, render, audio.

Spesifikasi implementasi (astra, dipoles koordinator build): canvas 1280×720 (peta 900 + panel 380),
10 situs bernama (Nacre, Bellwether, Cinderwake, Thorn, Lumen, Morrow, Vesper, Kestrel, Aster Veil, Quietus),
rekam 5 harmonic lalu dok di Home Beacon sebelum front Dissonance mencapai beacon. Fuel 100 (thrust 1,6/dtk,
scan 6, cache +30), scan 2,4 dtk dalam 170 px, echo lane memotong burn 50% + menaikkan cap kecepatan,
gravity well membengkokkan lintasan, front bergerak 2,2 px/dtk dari timur (mulai x=975), hull 100 (mine 25, band noise 12/dtk,
tabrakan situs 20). Menang: 5 harmonic + dok. Kalah: hull 0, front mencapai Home, atau terdampar (fuel 0 dan
kecepatan ~0 jauh dari situs/cache).
