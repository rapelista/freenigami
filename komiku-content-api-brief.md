# Brief: Komiku+ Content API (verifikasi live, 2026-12-07)

> Untuk: agent lain yang akan implementasi endpoint konten Komiku+.
> Sumber: decompile `Komiku+_v2.3.0` (package `id.komiku.plus`) **+ verifikasi live** terhadap `index.komikid.org` / `content.komikid.org` pada 2026-12-07.
> Status: **endpoint, schema, dan dekripsi sudah diverifikasi dengan request nyata.** Contoh respons asli tersimpan di `/tmp/manga6426.json`, `/tmp/chapter637104.json` (sesi pengecekan; buat ulang dengan perintah di bawah bila hilang).

## 1. Base URL (verifikasi live)

| Nama | URL | Dipakai untuk |
|---|---|---|
| `base_index_url` | `https://index.komikid.org/` | homepage, genre, katalog, daftar/filter, pencarian, favorit |
| `base_content_url` | `https://content.komikid.org/` | detail series, isi chapter |
| image host | `https://img.komiku.org/` | file halaman chapter (dari field `image` yang didekripsi) |
| thumbnail host | `https://thumbnail.komiku.org/` | thumbnail/cover/preview |

Kedua host konten **tidak meminta header khusus** (lihat §5). Mekanisme `api_config_json` (RC/FCM) tetap ada di app, tapi nilai live Remote Config saat pengecekan hanya berisi `app_name`; `config/init` versi mobile mengembalikan `base_content_url: ""` → app jatuh ke default di tabel ini. Jadikan nilai ini default, dan tetap baca `api_config_json` bila mengimplementasikan klien yang meniru app.

## 2. Bentuk URL & quirk redirect

- `content` host: `GET https://content.komikid.org/?content=manga&id={seriesId}` menjawab **308 redirect** ke `https://content.komikid.org/mangaid/{id}/`. Kedua bentuk valid; klien HTTP harus **follow redirect** (curl `-L`, Python `urlopen` default mengikuti).
- Paginasi path: halaman 1 **tanpa** sisipan `page/`, halaman ≥2 dengan sisipan:
  - daftar: `/manga/` → `/manga/page/2/`
  - pencarian: `/?s=one+piece` → `/page/2/?s=one+piece`
- Query pencarian: spasi dikirim sebagai `+`.

## 3. Endpoint & schema respons (semua GET, semua terverifikasi)

### 3.1 `{index}/?content=homepage` — `ContentIndexResponse`
Top-level: `success: bool` + section. Section standar: `{title, more, data[]}`, `more` = URL "lihat lainnya" (nullable). Section:
- `trending.data` (16 item), `hot.data` (8), `terbaru.data` (20), `recommendation.data` (8)
- `genre`: **object dinamis** — key = id genre (contoh live: `fantasy`, `adventure`, `isekai`), value = section standar. Jangan hardcode key-nya.
- `status`: object dinamis (`end`, `baru` saat pengecekan).
- Item series di semua section memakai bentuk `SeriesItem` (lihat 3.5).

### 3.2 `{index}/?content=categorylist` — `ContentGenresResponse`
```json
{ "success": true, "data": [ { "category": {"id": "genre", "name": "Genre"}, "data": [{"name": "Action", "id": "action"}, ...] } ] }
```
Ini **sumber kanonik nilai valid semua filter** (tabel lengkap di §6). Kategori yang ada: `berwarna`, `blacklist`, `cache`, `genre` (214 item), `genreutama` (21), `notif`, `check`, `ratemanga` (4), `series`, `statusmanga` (6), `other` (6), `tipe` (4), `update`. Kategori non-filter (`blacklist`, `cache`, `notif`, `check`, `update`) abaikan.

### 3.3 `{index}/?content=mangalist` — `ContentCatalogueResponse` (string mentah)
Respons JSON valid: `{success, message, data}` di mana `data` adalah **object grouped by huruf**:
```json
{ "success": true, "message": "Anime list retrieved successfully",
  "data": { "#": [SeriesItem, ...], "A": [...], "B": [...], ... } }
```
Klien app mem-parse sebagai string lalu decode ulang; implementasi langsung tinggal `json.loads` satu kali.

### 3.4 `{index}manga/` (+ `page/{n}/`) — daftar/filter/favorit — `ContentNewsResponse`
Query (semua opsional): `orderby`, `tipe`, `genre`, `genreutama`, `statusmanga`, `other`; **atau** `id=id1,id2` (favorit bulk, tanpa filter lain).
```json
{ "success": true,
  "pages": {"next_link": "...", "prev_link": "...", "current_link": "..."},
  "series": [SeriesItem, ...] }   // 15 item/halaman
```
⚠️ Link di `pages` **cacat** (host ditulis `https:/index.komiku.org` — satu slash). Jangan di-follow mentah; rebuild URL dari path-nya (`/manga/page/{n}/?...`).
Filter bisa dikombinasikan: `?orderby=popular&tipe=manhwa&statusmanga=ongoing`.
`orderby`: `popular` terverifikasi mengubah urutan (item teratas = series terpopuler); nilai lain yang tidak dikenal **tidak error** — server diam-diam pakai default (`update`).

### 3.5 `SeriesItem` (dipakai di homepage/list/search/catalogue)
```json
{ "id": 6426, "title": "One Piece", "title_alt": "One Piece",
  "score": "9", "date": "19 Juli 1997", "update_date": "4 hari lalu",
  "author": "Eiichiro Oda", "total_views": "61569843",
  "thumbnail": "https://thumbnail.komiku.org/...jpg", "cover": "https://thumbnail.komiku.org/...jpg" }
```
Semua field kecuali `id` bertipe string (score/view bisa `"-"`); `id` integer.

### 3.6 `{index}` (+ `page/{n}/`) `?s={query}` — pencarian — `ContentNewsResponse`
Bentuk respons sama seperti 3.4, tapi array-nya bernama **`manga`** (bukan `series`): `{success, pages, manga: [SeriesItem]}`. `pages` bisa `null` bila hasil 1 halaman.

### 3.7 `{content}/?content=manga&id={seriesId}` — detail series — `ContentSeriesResponse`
```json
{ "series": { "id": 6426, "title": "...", "title_alt": "...", "score": "9",
    "date": "19 Juli 1997", "author": "...", "total_views": "...",
    "thumbnail": "https://...", "cover": "https://...", "previews": ["https://...", x4],
    "synopsis": "...(panjang)...", "summary": "...", "background": "...",
    "daily_views": "...", "weekly_views": "...",
    "genre":     [{"name": "Action", "id": "action"}, ...],
    "genreutama": [{"name": "Aksi", "id": "aksi"}, ...],
    "ratemanga": [{"name": "10", "id": "10"}],
    "statusmanga": [{"name": "Ongoing", "id": "ongoing"}],
    "other": [{"name": "Hot", "id": "hot"}, ...],
    "tipe": [{"name": "Manga", "id": "manga"}],
    "first_chapter": [ChapterItem], "latest_chapter": [ChapterItem] },
  "chapter": "<BASE64 TERENKRIPSI — daftar chapter lengkap, lihat §4>",
  "related": [SeriesItem x12] }
```
- `first_chapter`/`latest_chapter` = array berisi **satu** `ChapterItem`.
- Field daftar chapter **bukan** di `series.chapter` — dia field top-level `chapter` (string terenkripsi).
- Nilai teks bisa mengandung entity HTML (contoh: `"Chapter &gt;100"`) — unescape saat render.

`ChapterItem` (plaintext hasil dekripsi):
```json
{ "name": "Chapter 1201", "id": 637104, "number": "1201", "date": " 4 December 2026" }
```
Urutan menurun (terbaru duluan). `id` integer di JSON hasil dekripsi.

### 3.8 `{content}/?content=chapter&id={chapterId}` — isi chapter — `ContentChapterResponse`
```json
{ "chapter": { "name": "Chapter 1201", "id": 637104, "number": "1201",
    "synopsis": null, "views": "-", "date": " 4 December 2026",
    "image": "<BASE64 TERENKRIPSI — lihat §4>",
    "thumbnail": null,
    "previous": {"name": "Chapter 1200", "id": "631038", "number": "1200", "date": "..."} | null,
    "next": {...} | null,
    "server": {"server-1": "https://img.komiku.org"} },
  "series": { ...SeriesItem ringkas + summary... },
  "related": null,
  "tes": {"<chapterId>": false} }
```
- `previous`/`next` di sini bertipe **string** untuk semua field (beda dengan `ChapterItem`). `next: null` = chapter terakhir.
- `server` = map prefix image; key bisa lebih dari satu (`server-1`, ...) — key untuk iterasi, value = base URL gambar.
- `tes` = artefak server, abaikan.

## 4. Field terenkripsi (`series.chapter`, `chapter.image`) — ALGORITMA LENGKAP

Kedua field = **base64 → AES-256-CBC → plaintext JSON**, kunci **statis global** (sama untuk semua series/chapter — dibuktikan: block pertama ciphertext identik antar series).

| Parameter | Nilai |
|---|---|
| Algoritma | `AES/CBC/PKCS5Padding` (256-bit key) |
| Key derivation | PBKDF2WithHmacSHA1, **password** `org.komiku.qyGjx5V46Tkhh7Bs`, **salt** `179` (string), **iterasi** 65536, dkLen 32 |
| IV | bytes `00 01 02 03 04 05 06 07 08 09 0a 0b 0c 0d 0e 0f` (statis) |
| Key hasil derivasi (hex, siap pakai) | `339c654fc0cb448d3ea8da9ee05d1af4bca0b18c790e33070fabb211ab3cba64` |
| Input | `base64.b64decode(<field>)` |
| Output | string UTF-8 JSON |

Plaintext `series.chapter` = array `ChapterItem` (lihat 3.7).
Plaintext `chapter.image` = array URL string:
```json
["https://img.komiku.org/upload5/one-piece/1201/2026-12-03/1.webp", ".../2.webp", ...]
```

Sumber nilai di DEX: `id.komiku.plus.utils.SecurityUtil` (AES + PBKDF2) dan `id.komiku.plus.utils.Utility.s()/e()` (perakitan password: `base64("cXlHang1aDdCcw==")="qyGjx5h7Bs"` → `"qyGjx5" + "V46Tkh" + "h7B"` → `"org.komiku." + itu + "s"`).

Referensi implementasi teruji (dipakai untuk dekripsi live One Piece ch.1201): `/Users/gmt-mac03/Oek/komiku_decrypt.py`. Inti:
```python
import base64, hashlib
KEY = hashlib.pbkdf2_hmac("sha1", b"org.komiku.qyGjx5V46Tkhh7Bs", b"179", 65536, 32)
IV  = bytes(range(16))
# AES-256-CBC decrypt(base64decode(field), KEY, IV), strip PKCS7 -> UTF-8 JSON
```

Sertifikasi: password di atas sudah cocok dengan dua field berbeda (daftar chapter & daftar image) pada chapter live — bukan tebakan.

## 5. Header (terverifikasi)

- `index.komikid.org` / `content.komikid.org`: **tanpa header khusus**. `curl` polos (UA default) diterima. `x-secure-seeds`, `x-package-name`, dsb. tidak diperiksa host konten.
- `img.komiku.org` / `thumbnail.komiku.org`: file WebP/JPG di-fetch bebas, **tanpa proteksi referer** (terverifikasi dengan & tanpa `Referer`).
- Jika klien juga menyentuh `plus.komiku.org/api/mobile/v1.0/*` (di luar scope brief ini): wajib User-Agent mirip browser + `x-package-name: id.komiku.plus` (Cloudflare menolak UA non-browser dengan error 1010; tanpa `x-package-name` route mobile jatuh ke 404). Header `x-secure-seeds` milik app **tidak divalidasi server**.

## 6. Nilai valid filter (dari `categorylist` live)

| Param | Kategori sumber | Contoh nilai (bukan lengkap) |
|---|---|---|
| `genre` | `genre` (214 item) | `action`, `adventure`, `4-koma`, `academy`, `adaptation`, `adult`, `advanture`… |
| `genreutama` | `genreutama` / "Konsep" (21) | `aksi`, `cooking`, `drama`, `fantasi`, `fiksi-sains`, `harem`… |
| `statusmanga` | `statusmanga` (6) | `berjalan`, `completed`, `end`, `hiatus`, `on-going`, `ongoing` |
| `tipe` | `tipe` (4) | `chapter`, `manga`, `manhua`, `manhwa` |
| `other` | `other` / "Tambahan" (6) | `berwarna`, `chapter-100`, `crazy-update`, `hot`, `project`, `rekomendasi` |
| `ratemanga` (info series) | `ratemanga` (4) | `10`, `13`, `15`, `17` |
| `orderby` | tidak ada di categorylist | `popular` (terverifikasi mengubah urutan); nilai tak dikenal fallback ke default `update` |

Ambil daftar lengkap saat runtime dari `?content=categorylist` — jangan hardcode.

## 7. Resep klien minimal (urutan implementasi)

1. `GET {index}?content=homepage` → render section + simpan id series.
2. `GET {index}?content=categorylist` → cache nilai filter.
3. `GET {index}manga/page/{n}/?<filter>` → list per halaman; pagination dari `pages` **rebuild** `/manga/page/{n}/?...` (jangan follow link mentah).
4. `GET {content}?content=manga&id={id}` (follow redirect) → detail; decrypt top-level `chapter` → daftar chapter.
5. `GET {content}?content=chapter&id={chapterId}` → decrypt `image` → array URL; ambil file dari `img.komiku.org` (atau `chapter.server` value) tanpa header.
6. Cache dekripsi key statis (PBKDF2 65536 iterasi itu ~0.1–0.5 detik — hitung sekali, jangan per request).

Catatan beban: file gambar besar (halaman ~0.5 MB/thumbnail ~0.85 MB). Request serial + jeda antar halaman bila membangun mirror; host konten tidak terlihat rate-limit pada pengujian normal.

## 8. Batasan

- Brief ini untuk riset/interoperabilitas. Hormati ToS Komiku dan hak cipta konten — jangan redistribusi.
- Jangan memakai kredensial/token milik orang lain. Endpoint konten tidak butuh kredensial, jadi tidak ada alasannya.
- `tes`, kategori `blacklist`/`cache`/`notif`/`check`/`update` di categorylist = artefak internal server, jangan dipakai.
- Skema diambil dari sampel terbatas (2 series, 1 chapter, halaman 1–2). Nullability field (`synopsis`, `thumbnail`, `next`, `pages`) sudah diobservasi bervariasi — handle `null` di semua field kecuali `success` dan id.

## 9. Sisa pertanyaan terbuka

- Apakah ada endpoint `related` terpisah? (field `related` kadang `null` di respons chapter; di detail series berisi 12 item).
- Nilai `orderby` lain yang benar-benar berpengaruh (selain `popular`) belum terpetakan — server menerima nilai apa pun.
- `chapter.server` multi-key (`server-2`, dst.) belum terobservasi; kode harus iterasi semua key.
