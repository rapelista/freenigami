# Rancangan: Komiku sebagai sumber kedua di Freenigami

Tanggal: 2026-12-07 · Status: mockup dibangun (dev), menunggu review

## 1. Tujuan dan alasan

Freenigami sekarang hanya membaca data Shinigami. Komiku (lewat API Komiku+ di
`index.komikid.org` / `content.komikid.org`) ditambahkan sebagai sumber kedua,
supaya judul yang tidak ada atau terlambat di Shinigami tetap bisa dibaca di
aplikasi yang sama. Fetcher-nya sudah ada (`src/services/komiku/client.ts`) dan
sudah terbukti jalan dari Vercel (`iad1`, semua langkah sukses).

Pengguna memilih sumber lewat tab `[ikon] Shinigami` `[ikon] Komiku` di
**Beranda** dan **Komik (explore)**, bentuknya pil seperti sub-nav anime.

### Sasaran
- Beranda Komiku: seksi-seksi yang ada di komiku.org **dan** tersedia di API.
- Explore Komiku: pencarian, filter, urutan, dan "Muat lebih banyak".
- Halaman detail series Komiku dan pembaca chapter Komiku.
- Tampilan 100% gaya Freenigami (warna amber, kartu, pill tabs, carousel).

- Bookmark series dan chapter Komiku (keputusan pemilik), plus tab sumber
  di halaman Bookmark.

### Bukan sasaran (tahap ini)
- Riwayat baca lintas halaman ("Lanjut Baca"); penanda "Sudah dibaca"
  memakai history reader yang ada dengan kunci `komiku:<id>`.
- Hasil Komiku di dialog pencarian Ctrl+K.
- Katalog A–Z (`?content=mangalist`), komentar, peringkat harian/mingguan.

### Anti-sasaran
- Meniru tampilan atau branding komiku.org (selain nama + favicon di tab sumber).
- Mengubah perilaku tab Freenigami yang sudah ada: tanpa `?source=komiku`,
  beranda dan explore harus tampil persis seperti sekarang.

## 2. Pemetaan: UI komiku.org → endpoint → bisa dibangun?

Diambil dari HTML komiku.org (2026-12-07) dan dicek ke API live.

| Seksi di komiku.org | Endpoint | Status |
|---|---|---|
| Trending (atas) | `homepage.trending` (16) | ✅ |
| Lanjut Baca / History | lokal di browser | ⛔ butuh riwayat, di luar tahap ini |
| Peringkat Komiku (Harian/Mingguan) | — tidak ada di API | ⚠️ diganti "Populer" (`manga/?orderby=popular`); dipastikan: tidak ada `?content=` atau `orderby` untuk peringkat, dan HTML komiku.org hanya memuat slug, bukan id API |
| Komiku Translate "Wajib Dibaca" | `homepage.recommendation` (8) | ✅ |
| HOT | `homepage.hot` (8) | ✅ |
| Baca Komik Terbaru | `manga/?orderby=modified` (15/hal) | ✅ dengan load more |
| Baru Ditambahkan (Semua/Manga/Manhwa/Manhua) | `manga/?orderby=date&tipe=…` | ⛔ `date` tidak benar-benar mengurutkan; hanya 8 item dari `homepage.status.baru` |
| Baris genre (Isekai, Fantasy, …) | `homepage.genre` (key dinamis) | ✅ lewati yang `data` kosong (live: `isekai` kosong) |
| Tamat / Baru | `homepage.status` (`end`, `baru`) | ✅ |
| Daftar Komik A–Z | `?content=mangalist` | ⏸ tersedia, ditunda |
| Detail: info, sinopsis, daftar chapter, Komik Serupa | `?content=manga&id=` | ✅ (`related` 12 item) |
| Pembaca chapter | `?content=chapter&id=` | ✅ |

Hasil probe API yang membentuk rancangan:
- `orderby` yang benar-benar ada: `modified` (= default tanpa param, sama
  dengan "Chapter Terbaru" di komiku.org/pustaka) dan `popular`.
  **Jangan pakai `orderby=update`**: server tidak mengenalnya dan menyajikan
  salinan ter-cache yang basi (berjam-jam). `date` dan nilai lain jatuh ke
  `modified`, jadi urutan "baru ditambahkan" tidak tersedia; baris "Baru" di
  beranda tetap tampil, tanpa "Lihat semua".
- `statusmanga` yang berisi data: `ongoing`, `end`, `completed`, `hiatus`
  (`on-going` hanya 2 judul, `berjalan` kosong). Tampilkan empat itu saja.
- Pencarian `?s=` **mengabaikan semua filter**. Explore harus menonaktifkan
  filter saat ada kata kunci.
- `genre=a,b` tidak terbukti jadi AND/OR. Genre dibuat **single-select**.
  `other=hot,rekomendasi` dipakai server sendiri, tapi juga single-select dulu.
- Item list sudah membawa `genreutama`, `tipe`, `statusmanga`, `latest_chapter`.
  Kartu bisa menampilkan "Fantasi · Chapter 113" tanpa request tambahan.
- Kualitas data: `score` kadang angka, kadang string, kadang `"-"`. Teks bisa
  mengandung entity HTML (`Chapter &gt;100`). `date` bisa diawali spasi.
  `previous`/`next` di chapter memakai id bertipe string.

## 3. Pendekatan

| | Pendekatan | Untung | Rugi |
|---|---|---|---|
| **A (dipilih)** | Rute dan komponen Komiku sendiri (`/komiku/...`), memakai ulang primitif UI Freenigami (PillTabs, Carousel, LoadMore, gaya kartu, reader store) | Tidak menyentuh alur Shinigami; tipe data jujur; cepat dibangun | Sebagian markup kartu/detail tergandakan |
| B | Adapter yang mengubah data Komiku ke skema Shinigami agar halaman lama merender keduanya | Satu set halaman | ID angka vs UUID, chapter Komiku datang sekaligus (bukan berhalaman), banyak field kosong. Halaman lama jadi penuh cabang |
| C | `?source=komiku` di rute lama (`/series/[id]?source=komiku`) | URL mirip | Link mudah rusak, bookmark lama ikut bingung, semua query di halaman lama harus bercabang |

A dipilih karena B dan C memaksa alur Shinigami yang sudah stabil ikut berubah.
Duplikasi markup dikurangi dengan mengekstrak satu komponen kartu bersama
bila ternyata identik (keputusan pembangun).

## 4. Tab sumber

```
Beranda                                    Komik
┌──────────────────────────────────┐       ┌──────────────────────────────────┐
│ [▣ Freenigami] [◆ Komiku]        │       │ Daftar Komik                     │
│                                  │       │ [▣ Freenigami] [◆ Komiku]        │
│ (isi sumber yang dipilih)        │       │ (toolbar + grid sumber terpilih) │
└──────────────────────────────────┘       └──────────────────────────────────┘
```

- Komponen baru `SourceTabs`: `<Link>` berbentuk pil, gaya sama dengan
  `anime-beta/sub-nav.tsx` (aktif = `accent-gradient`, lainnya
  `bg-amber-soft/60`), `aria-current="page"`. Ikon 16px di kiri label.
- State di URL: `?source=komiku`. Tanpa param = Freenigami. Pindah tab
  menghapus filter sumber lain (filter Shinigami dan Komiku berbeda).
- Ikon: favicon asli kedua situs, **disalin ke repo** supaya tidak
  bergantung pada aset berhash mereka: `public/sources/shinigami.png`
  (dari `s1.shinigami.mx`) dan `public/sources/komiku.ico` (dari komiku.org).
- Tab yang sama dipasang di Beranda, Komik (explore), dan Bookmark.
- Header utama tidak berubah. "Komik" tetap aktif di `/explore?source=komiku`.

## 5. Beranda Komiku (`/?source=komiku`)

Satu request `homepage` (cache 5 menit) mengisi sebagian besar seksi. Dua seksi
memakai list endpoint.

```
[▣ Freenigami] [◆ Komiku]

┌─ Hero cover-flow: Trending (16) ───────────────────────┐
│   ▯ ▯ ▯ [ ▮ One Piece ] ▯ ▯ ▯       autoplay, swipe    │
└────────────────────────────────────────────────────────┘

Populer                       [Manga] [Manhwa] [Manhua]
 1▮  2▮  3▮  4▮  5▮ →      (carousel bernomor, gaya Recommendation)
                            manga/?orderby=popular&tipe=…

HOT                                          Lihat semua →
 ▮ ▮ ▮ ▮ ▮ ▮ ▮ ▮ →          homepage.hot

Wajib Dibaca                                 Lihat semua →
 ▮ ▮ ▮ ▮ ▮ ▮ ▮ ▮ →          homepage.recommendation

Update Terbaru         [Semua] [Manga] [Manhwa] [Manhua]
 ┌──┐┌──┐┌──┐┌──┐┌──┐┌──┐  grid 2/3/4/6 kolom, gaya Latest
 │▮ ││▮ ││▮ ││▮ ││▮ ││▮ │  kartu: judul, "Fantasi", tombol
 └──┘└──┘└──┘└──┘└──┘└──┘  "Chapter 113 · 3 jam lalu" → reader
        [ Muat lebih banyak ]  manga/?orderby=modified&tipe=…

Fantasi · Petualangan · Tamat · Baru         (satu carousel per key
 ▮ ▮ ▮ ▮ ▮ ▮ ▮ ▮ →                            dari genre{} + status{},
                                              lewati yang kosong)
```

- "Baru Ditambahkan" sengaja tidak dibuat sebagai seksi tersendiri.
  Isinya sama dengan baris `status.baru` (`orderby=date`), jadi cukup satu.
- Update Terbaru ditampilkan per **24 kartu** (habis dibagi 2/3/4/6 kolom).
  API memakai 15 per halaman dan tidak bisa diubah (dicoba `per_page`,
  `posts_per_page`, `limit`, `showposts`, `number`, `count`, dll.), jadi
  klien mengambil halaman API secukupnya dan menahan sisanya.
- Thumbnail diminta lewat `?resize=W,H` di `thumbnail.komiku.org`
  (~0,85 MB → ~43 KB); permintaan pertama per ukuran lambat sampai CDN
  menyimpannya.
- "Lihat semua" membuka `/explore?source=komiku&…`. Query diambil dari field
  `more` (mis. `?other=hot`, `?genre=fantasy`, `?orderby=date`), path-nya
  dibuang.
- Kartu carousel: thumbnail 3:4, judul 2 baris, baris kecil
  `genreutama · tipe`, badge skor bila ada.

## 6. Explore Komiku (`/explore?source=komiku`)

```
Daftar Komik
[▣ Freenigami] [◆ Komiku]
┌──────────────────────────────┐ [Filter ②] [Urutkan: Update ▾]
│ 🔍 Cari judul komik...        │
└──────────────────────────────┘
(chip filter aktif: Manhwa ✕  Fantasi ✕)

grid 15/halaman, kartu sama dengan "Update Terbaru"
[ Muat lebih banyak ]
```

- **Pencarian** (`q`) → `?s=`. Bila `q` terisi, tombol Filter dan Urutkan
  dinonaktifkan dengan keterangan "Filter tidak berlaku saat mencari".
- **Urutkan** (`orderby`): Update terbaru (`modified`), Populer (`popular`).
- **Filter** (sheet yang sama gayanya dengan toolbar sekarang), nilai dari
  `categorylist` (cache 1 hari), kecuali status yang dikurasi:
  - Tipe: Manga, Manhwa, Manhua (`chapter` dibuang)
  - Status: Ongoing, Tamat (`end`), Completed, Hiatus
  - Konsep (`genreutama`, 21), single-select
  - Genre (`genre`, 214), single-select dengan kotak cari di dalam sheet
  - Tambahan (`other`): Berwarna, Hot, Rekomendasi, Chapter >100, Project,
    Crazy Update
- State filter memakai nuqs, sama seperti explore sekarang, dengan nama param
  persis seperti di API (`tipe`, `genre`, …) supaya `more` bisa diteruskan
  apa adanya.

## 7. Detail series Komiku (`/komiku/series/[id]`)

Mengikuti tata letak `series/[seriesId]/detail.tsx` (kolom 220px + konten).

```
← Kembali
┌────────┐  One Piece
│ thumb  │  One Piece (title_alt)
│  3:4   │  [Manga] [Ongoing] [13+]  ★ 9  👁 61,5 jt
└────────┘  Eiichiro Oda · Terbit 19 Juli 1997
            [▶ Baca Chapter 1]  [🚀 Chapter 1201]
            Aksi · Action · Adventure · Comedy …  (chip → explore filter)

Sinopsis      (synopsis, "Selengkapnya" bila panjang)
Ringkasan     • summary[] sebagai poin (jika ada)
Pratinjau     ▭ ▭ ▭ ▭  (previews, 4 gambar, opsional)

Daftar Chapter (1220)   [🔍 nomor chapter] [⇅ urutan]
 Chapter 1201 ................. 4 Des 2026
 Chapter 1200 ................. 27 Nov 2026
 …                       [ Muat lebih banyak ] (50 per klik, di klien)

Komik Serupa  ▮ ▮ ▮ ▮ ▮ ▮ →   (related, 12)
```

- Satu request memberi semua data. Daftar chapter (didekripsi di server)
  dikirim utuh, lalu dipotong per 50 di klien. Pencarian nomor dan urutan juga
  di klien.
- `cover` (landscape) bisa dipakai sebagai latar kabur di belakang header
  (keputusan pembangun, boleh dilewati).

## 8. Pembaca Komiku (`/komiku/read/[seriesId]/[chapterId]`)

Mengikuti `app/read/[seriesId]/[chapterId]/layout.tsx`: bar atas (judul
series → detail, nama chapter, menu), gambar vertikal, navigasi
prev/next di bawah, sheet daftar chapter dan sheet pengaturan (store `reader`
yang sama).

- Gambar: `images[]` hasil dekripsi, langsung dari `img.komiku.org` dengan
  `<img loading="lazy">` (tanpa proxy; tidak ada proteksi referer, terverifikasi).
  Bila `chapter.server` punya lebih dari satu key, sediakan fallback ganti host
  saat gambar gagal.
- Prev/next dari `chapter.previous` / `chapter.next` (id string → number).
- Sheet daftar chapter memakai query detail series (sudah ter-cache bila
  datang dari halaman detail).
- Prefetch chapter berikutnya seperti reader sekarang.

## 9. Server

Router tRPC baru `komiku` di `src/trpc/router/komiku.ts`, didaftarkan di
`router/index.ts`:

| Prosedur | Input | Client fn | Cache (`next.revalidate`) |
|---|---|---|---|
| `home` | — | `getHomepage` | 300 dtk |
| `categories` | — | `getCategoryList` | 86 400 dtk |
| `list` | filter + `orderby` + cursor (halaman) | `getSeriesList` | 120 dtk |
| `search` | `q` + cursor | `searchSeries` | 120 dtk |
| `series` | `id` | `getSeries` | 300 dtk |
| `chapter` | `id` | `getChapter` | 86 400 dtk |

- Router menormalkan data ke tipe kartu milik Freenigami
  (`KomikuCard { id, title, thumbnail, cover, score: number|null, type, concept, latestChapter, updatedAgo }`):
  unescape entity HTML, `trim()` tanggal, `score` jadi angka atau `null`.
- `getJson` menerima `next: { revalidate }` lewat `init` yang sudah ada.
- Route uji `/api/komiku/check` dihapus setelah fitur ini rilis.

## 10. Diputuskan pembangun

- Apakah kartu Komiku dan Shinigami diekstrak jadi satu komponen bersama.
- Latar `cover` kabur di detail, dan galeri pratinjau.
- Teks kosong/galat, mengikuti pola `ErrorState` yang ada.
- Ikon "F" Freenigami (bentuk akhir).

## 11. Keputusan pemilik

1. Bookmark Komiku masuk tahap ini. Disimpan di store terpisah
   (`freenigami-komiku-bookmarks`) dengan cuplikan judul/cover, jadi
   bookmark Shinigami tidak perlu dimigrasi.
2. Peringkat Harian/Mingguan: dipastikan tidak ada di API → pakai Populer.
3. Tab sumber bernama Shinigami (bukan Freenigami), dengan favicon dari web
   Shinigami.
