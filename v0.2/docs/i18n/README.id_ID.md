<div align="center">

# HOLLOWMERE
**Seberangi jalan lintas yang terendam, tangkis serangan Barrow Knight, lalu turun ke ruang tulang dalam action RPG ringkas yang berjalan di browser.**

[![License](https://img.shields.io/badge/Code-Apache_2.0-blue.svg)](../../LICENSE)
[![Three.js](https://img.shields.io/badge/Three.js-0.169.0-black.svg)](../../package-lock.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9.3-3178C6.svg)](../../package-lock.json)
[![Vite](https://img.shields.io/badge/Vite-6.4.3-646CFF.svg)](../../package-lock.json)
[![Tests](https://img.shields.io/badge/tests-54%20passed-brightgreen.svg)](#pengembangan)

[English](../../README.md) · [한국어](README.ko_KR.md) · [日本語](README.ja_JP.md) · [简体中文](README.zh_CN.md) · [繁體中文](README.zh_TW.md) · [Español](README.es.md) · [Deutsch](README.de_DE.md) · [Français](README.fr_FR.md) · [Português (Brasil)](README.pt_BR.md) · [Русский](README.ru_RU.md) · [Italiano](README.it_IT.md) · **Bahasa Indonesia** · [Türkçe](README.tr_TR.md)

[Mainkan sekarang](https://hollowmere-two.vercel.app/) · [Mulai cepat](#mulai-cepat) · [Arsitektur](#arsitektur) · [Kredit](../../CREDITS.md)

![Hollowmere — The Drowned Ossuary](../screenshots/hero.png)
</div>

> Dokumen ini adalah terjemahan dari [naskah asli berbahasa Inggris](../../README.md). Jika keduanya berbeda, versi Inggris yang berlaku.

> [!IMPORTANT]
> Apache-2.0 hanya mencakup kode sumber. Aset media diatur oleh tingkatan dan catatan sumber di [CREDITS.md](../../CREDITS.md), yang berlaku lebih dahulu untuk berkas-berkas tersebut. Aset yang tidak terdaftar berarti belum tercatat, bukan berarti bebas dipakai ulang.

## Apa ini

Hollowmere adalah vertical slice action RPG isometrik bernuansa gelap yang berjalan di browser. Pilih Reaver jarak dekat atau Vessel jarak jauh, bersihkan tiga kantong pertempuran, patahkan Barrow Knight dua fase, lalu turun melewati Drowned Ossuary. Pertempuran, progres, checkpoint, parry, dan sistem perlengkapan empat relic semuanya berjalan di dalam simulasi deterministik berlangkah tetap; Three.js merender keadaan itu tanpa memilikinya. Ini slice ringkas yang bisa diselesaikan, bukan game komersial yang lengkap — ada dua zona, satu bos, dan tidak ada meta-progres selain relic yang Anda pilih untuk dipakai.

## Poin utama

- Simulasi deterministik 60 Hz dengan RNG ber-seed dan bot terskrip yang menuntaskan permainan penuh untuk kedua kelas.
- 54 tes Vitest lulus di dua berkas tes, diukur pada snapshot publik ini.
- Tiga kantong pertempuran, empat jenis musuh termasuk bos, dan empat relic dengan hadiah bos yang deterministik.
- Parry diskret (`F`) dengan jendela 0,22 s, waktu jeda 0,9 s, dan stagger 0,55 s pada penyerang — tanpa meter posture, jadi satu bacaan yang tepat bernilai tepat satu serangan.
- Data simpanan lokal berversi: skema v1 dan v2 dimuat lalu dimigrasikan ke v3 yang sekarang.
- Kontrol papan tik/tetikus dan sentuh coarse-pointer, jeda otomatis saat fokus hilang, mute, zoom, serta rendering yang menghormati pengaturan pengurangan gerak.
- 10 fixture browser kanonik yang ditangkap oleh gate tangkapan layar tanpa satu pun galat konsol atau halaman, plus probe liveness yang gagal jika simulasi berhenti berjalan.
- 62 berkas payload media pihak ketiga yang dikapalkan — 15 karakter, 27 lingkungan, 11 audio, dan 9 tekstur partikel — masing-masing tercatat sebagai CC0 dengan digest SHA-256 di [CREDITS.md](../../CREDITS.md).
- Geometri prosedural, VFX, dan audio sintetis tetap tersedia sebagai fallback di samping model, tekstur, dan sampel CC0 pilihan, sehingga slice ini masih berjalan bila sebuah payload gagal dimuat.

## Tangkapan layar

| Vessel melawan Barrow Knight | Telegraf hentakan Barrow Knight |
|---|---|
| ![Vessel merapal di Hollowmere Causeway saat Barrow Knight mendekat](../screenshots/causeway-vessel.png) | ![Barrow Knight menyiapkan hentakan bertelegraf di jalan lintas](../screenshots/barrow-knight.png) |

| Parry sempurna | Relics of the Mere |
|---|---|
| ![Reaver berhasil melakukan parry sempurna terhadap Barrow Knight](../screenshots/perfect-parry.png) | ![Layar perlengkapan empat relic dengan Barrow Heart terpasang](../screenshots/relic-inventory.png) |

Kelima gambar adalah tangkapan tanpa suntingan dari `npm run shots` dan `npm run relic-qa`, diperkecil ke lebar 1280 px dan di-hash di [CREDITS.md](../../CREDITS.md).

## Cara memainkannya

Mainkan build web terkini di [hollowmere-two.vercel.app](https://hollowmere-two.vercel.app/). Progres disimpan di `localStorage` browser; memilih perjalanan baru akan menimpa slot simpanan yang dipilih.

Kontrol desktop:

| Masukan | Aksi |
|---|---|
| `WASD` / tombol panah | Bergerak relatif terhadap kamera |
| Tetikus | Membidik |
| Tombol kiri tetikus | Serangan utama |
| `Q` | Cleave / Frost Nova |
| `F` | Parry |
| `Space` | Berguling menghindar |
| `1` atau `R` | Flask |
| `E` | Nyalakan shrine |
| `Tab` | Buka perlengkapan relic |
| `Esc` | Jeda / tutup panel |
| `M` / `V` / roda | Mute / overlay FPS / zoom |

Perangkat sentuh mendapat stik gerak mengapung plus tombol bidik-serang, skill, parry, dodge, flask, shrine, pause, dan relic.

## Mulai cepat

Prasyarat: Node.js dan npm. Perintah di bawah diverifikasi dengan Node.js `v26.3.1` dan npm `11.16.0`.

```bash
git clone <your-fork-url> hollowmere
cd hollowmere
npm ci
npm run dev
```

Buka URL lokal yang dicetak Vite. Tidak perlu akun, basis data, atau berkas environment.

## Arsitektur

```mermaid
flowchart LR
  I[Papan tik, tetikus, sentuh, atau bot] --> S[Simulasi deterministik 60 Hz]
  C[Kontrak data dan RNG ber-seed] --> S
  S --> E[Keadaan dan event]
  E --> R[Renderer Three.js dan HUD]
  E --> A[Audio sampel dan synth]
  S <--> V[Simpanan lokal berversi]
  F[Parameter query fixture] --> S
  F --> R
```

Pemisahan inilah keputusan yang menopang segalanya. `src/sim/` bebas DOM dan memegang pertempuran, tumbukan, pertemuan, progres, simpanan, item, dan keputusan bot; ia tidak pernah meng-import Three.js. `src/render/` mengonsumsi keadaan simulasi serta daftar event per tick untuk model, interpolasi, VFX, HUD, dan audio, dan tidak pernah menulis balik. Shell di `src/main.ts` memegang masukan, loop akumulator berlangkah tetap, menu, slot simpanan, dan fixture QA.

Dua akibatnya membuat slice ini dapat diuji. Pertama, resolusi pertahanan adalah satu fungsi otoritatif yang mengembalikan `evade | parry | hit`, sehingga i-frame berguling, jendela parry, dan kebalan setelah terkena tidak mungkin berbeda antara renderer dan aturan. Kedua, RNG khusus visual menggerakkan percik dan serpihan dan tidak pernah kembali memengaruhi keadaan otoritatif, jadi seed yang sama terputar ulang identik sementara presentasinya tetap hidup. Parameter query fixture menanam simulasi langsung ke salah satu dari sepuluh keadaan bernama, dan itulah yang memungkinkan browser headless memotret fase kedua bos tanpa harus memainkannya sampai ke sana.

## Struktur proyek

```text
src/
  sim/                 aturan deterministik, konten, RNG, bot, item
    sim.ts             tick berlangkah tetap, resolusi pertahanan, event
    content.ts         kontrak penyetelan, musuh, kantong, penghalang
    items.ts           empat relic dan efek perlengkapan
    bot.ts             kebijakan keputusan terskrip untuk permainan penuh
    rng.ts             generator ber-seed yang dipakai simulasi
  render/              scene Three.js, model, HUD, VFX, audio
  main.ts              shell browser, masukan, simpanan, fixture
public/
  models/              payload CC0 pilihan untuk karakter dan lingkungan
  textures/fx/         tekstur partikel CC0 pilihan untuk skill dan benturan
  audio/               lapisan ambient dan SFX CC0 pilihan
tests/                 tes simulasi deterministik dan siklus hidup VFX
tools/                 probe browser shot.mjs, relic-qa.mjs, mobile-qa.mjs
docs/
  screenshots/         tangkapan terverifikasi yang dipakai README ini
  i18n/                himpunan README terjemahan dan indeksnya
index.html             UI game dan shell kontrol sentuh
```

## Bagaimana ini dibangun

Slice ini dihasilkan lewat alur kerja pemilik yang diperkuat AI, bukan dikerjakan seluruhnya dengan tangan maupun lewat satu prompt, dan prosesnya terlihat di dalam repositori.

- **Relai agen.** Pekerjaan bergerak melalui relai Codex ↔ Claude: satu agen mengimplementasikan atau mengaudit satu jalur berbatas, agen kedua memeriksa silang perilaku dan buktinya, dan pemilik memberi penilaian dari playtest. Hasil audit relai itu disimpan di [`docs/CODEX_AUX_REVIEW_2026-07-28.md`](../CODEX_AUX_REVIEW_2026-07-28.md) dan [`docs/CODEX_ASSET_RESEARCH_2026-07-28.md`](../CODEX_ASSET_RESEARCH_2026-07-28.md), bukan diringkas lalu dibuang.
- **Gate deterministik sebelum opini.** Karena `src/sim/` bebas DOM, 54 tes dapat menegaskan hasil pertempuran, migrasi, dan pertemuan secara persis dalam hitungan milidetik. Agen hanya boleh mengubah penyetelan melalui kontrak data di `src/sim/content.ts`, sehingga regresi muncul sebagai asersi yang gagal, bukan sebagai perdebatan soal rasa.
- **Probe QA tangkapan layar.** `tools/shot.mjs` menjalankan browser headless melewati 10 fixture, gagal pada galat konsol atau halaman apa pun, lalu menjalankan probe liveness bergaya pemanasan-dan-pencuplikan yang gagal jika pencacah tick berhenti naik. Probe itulah yang menangkap mode kegagalan yang tak terlihat oleh tes: adegan yang merender satu frame beku sementara simulasinya sudah mati. `tools/relic-qa.mjs` dan `tools/mobile-qa.mjs` menutup perjalanan perlengkapan, simpanan, papan tik, dan sentuh dengan cara yang sama.
- **Gate lisensi aset.** Pemasukan media bersifat fail-closed. URL sumber, teks lisensi, commit upstream yang dibekukan bila sumbernya repositori Git, dan digest SHA-256 harus tercatat sebelum sebuah berkas boleh dikapalkan; berkas `PROVENANCE.md` per direktori dan [`docs/CODEX_ASSET_SHA256_2026-07-28.txt`](../CODEX_ASSET_SHA256_2026-07-28.txt) adalah catatan mentahnya, sedangkan [CREDITS.md](../../CREDITS.md) adalah register efektif yang dibangun darinya.
- **Gate publikasi.** README ini bukan prosa yang dirawat manual. Setiap klaim kuantitatif di halaman ini diturunkan ulang oleh sebuah perintah di gate klaim publikasi — jumlah aset per direktori, jumlah berkas tes, jumlah baris register, jumlah terjemahan, jumlah bagian — dan publikasi dibatalkan jika salah satunya berhenti cocok dengan pohon berkas.

## Pengembangan

```bash
npm run test       # 54 tes deterministik dan VFX
npm run build      # pemeriksaan TypeScript + build produksi Vite
npm run shots      # 10 tangkapan kanonik + probe galat browser dan liveness
npm run relic-qa   # perjalanan browser relic/save/keyboard/parry
npm run gate       # test + build + kedua suite QA browser
```

`npm run shots` menuntut build lebih dulu, karena ia menyajikan `dist/` dengan `vite preview`. `npm run gate` sudah mengurutkannya dengan benar.

Suite browser menjalankan server preview dengan port ketat. Jika port `4179` atau `4181` sudah terpakai, jalankan gate dengan penggantian port yang bebas seperti `SHOT_PORT=4192 RELIC_QA_PORT=4193 npm run gate`. Hindari port pada [daftar port terblokir WHATWG](https://fetch.spec.whatwg.org/#port-blocking) — `4190` (ManageSieve) diblokir, sehingga browser headless tidak dapat menjangkau server preview yang terikat di sana.

Parameter query QA adalah `?seed=N`, `?save=slot`, `?fresh=1`, `?bot=1`, `?class=reaver|vessel`, `?fixture=p1|p2|p3|boss|bossrush|bossp2|inventory|victory|death|z2`, `?mute=1`, `?nofps=1`, dan `?touch=1`. `window.__hm` memaparkan simulasi, mode, FPS, dan version saat ini untuk probe berbatas.

Kontribusi sebaiknya menjaga penyetelan tetap di dalam kontrak data bila memungkinkan, menambahkan tes regresi deterministik untuk perubahan perilaku, menjalankan `npm run gate`, serta memperbarui [CREDITS.md](../../CREDITS.md) beserta ledger hash untuk setiap perubahan media.

## Pelokalan

README bahasa Inggris adalah acuan resmi. Terjemahan berada di [`docs/i18n/`](./) dan terindeks di [`README-INDEX.md`](README-INDEX.md). Jaga perintah, jalur, nama diri, angka, tautan, dan klaim terukur tetap sinkron dengan berkas itu; bila dokumen berbeda, versi Inggris yang menang.

## Kredit

Lihat [CREDITS.md](../../CREDITS.md) untuk ledger media empat tingkat yang berlaku beserta dokumen sumber yang dirujuknya. Ketentuan khusus per aset di sana berlaku lebih dahulu daripada lisensi kode untuk gambar, audio, tekstur, dan model.

## Lisensi

Kode sumber dilisensikan di bawah [Apache License 2.0](../../LICENSE); catatan modifikasi terekam di [NOTICE](../../NOTICE). Berkas media tidak dilisensikan oleh Apache-2.0 dan tetap diatur oleh [CREDITS.md](../../CREDITS.md).
