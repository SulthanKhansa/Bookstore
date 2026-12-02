# Harkat BookStore API

REST API toko buku dengan alur e-commerce lengkap: katalog buku, penulis,
kategori, penerbit, pelanggan, alamat, checkout pesanan, pembayaran, dan
pengiriman.

Dibangun dengan [NestJS](https://nestjs.com), TypeORM, PostgreSQL, dan
TypeScript. Proses checkout menggunakan **database transaction** dan
**atomic stock update** agar aman terhadap pembelian bersamaan.

Panduan konsep dan implementasi ACID tersedia di [ACID.md](./ACID.md).

## Fitur

- CRUD buku, penulis, kategori, penerbit, dan relasi buku-penulis.
- Pencarian buku berdasarkan judul/ISBN, filter kategori, penerbit, dan
  ketersediaan.
- CRUD pelanggan dan alamat pengiriman.
- Checkout multi-item dalam satu transaksi database.
- Pengurangan stok atomik: stok tidak boleh minus dan dua pembeli tidak dapat
  membeli stok terakhir bersamaan.
- Rollback otomatis jika salah satu item gagal, buku tidak ditemukan, atau stok
  tidak mencukupi.
- Pembatalan pesanan mengembalikan stok secara atomik.
- Manajemen item pesanan untuk pesanan yang masih `pending`.
- Siklus pembayaran dan pengiriman yang tersinkron dengan status pesanan.
- Soft delete buku dan pelanggan agar riwayat pesanan tetap utuh.
- Validasi DTO dengan `class-validator`.
- Response sukses dan format error yang konsisten.
- Logging request melalui middleware.
- Unit test dengan Vitest.
- Docker Compose untuk PostgreSQL + API.

## Stack

| Komponen    | Versi / keterangan |
| ----------- | ------------------ |
| Node.js     | 24+                |
| NestJS      | 12                 |
| TypeORM     | 1.x                |
| PostgreSQL  | 16+                |
| Test runner | Vitest             |

## Setup Lokal

### 1. Install dependency

```bash
npm install
```

### 2. Siapkan environment

```bash
cp .env.example .env
```

Di PowerShell, `cp` juga tersedia sebagai alias. Isi `.env`:

```dotenv
PORT=3000
NODE_ENV=development

DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=supersecretpassword
DB_DATABASE=harkat_bookstore
```

### 3. Jalankan PostgreSQL

```bash
docker compose up -d postgres
```

Service `postgres` membuat database `harkat_bookstore` pada volume baru.

Jika container PostgreSQL sudah pernah dibuat dengan database lama, buat
database baru secara manual:

```bash
docker exec -it bookstore_postgres psql -U postgres \
  -c "CREATE DATABASE harkat_bookstore;"
```

### 4. Jalankan aplikasi

```bash
npm run start:dev
```

API tersedia di `http://localhost:3000`.

Saat `NODE_ENV=development`, TypeORM menjalankan `synchronize: true` sehingga
tabel dibuat otomatis. Untuk production, gunakan migration dan set
`synchronize: false`.

## Menjalankan dengan Docker

```bash
docker compose up --build
```

- API: `http://localhost:3000`
- PostgreSQL: `localhost:5432`
- Database: `harkat_bookstore`

## Scripts

| Script               | Deskripsi                                |
| -------------------- | ---------------------------------------- |
| `npm run start`      | Menjalankan aplikasi                     |
| `npm run start:dev`  | Menjalankan dengan watch mode            |
| `npm run start:prod` | Menjalankan hasil build (`dist/main.js`) |
| `npm run build`      | Build ke folder `dist`                   |
| `npm run lint`       | Cek lint dengan oxlint                   |
| `npm run format`     | Format kode dengan Prettier              |
| `npm test`           | Menjalankan unit test                    |
| `npm run test:watch` | Unit test mode watch                     |
| `npm run test:cov`   | Unit test dengan coverage                |
| `npm run test:e2e`   | Menjalankan e2e test                     |

## Format Response

Semua response sukses dibungkus oleh `TransformResponseInterceptor`.

```json
{
  "success": true,
  "message": "Data berhasil dibuat",
  "statusCode": 201,
  "data": {
    "id": 1,
    "title": "Clean Code"
  },
  "timestamp": "2026-12-02T08:00:00.000Z"
}
```

Response error dibungkus oleh `HttpExceptionFilter`.

```json
{
  "success": false,
  "message": "Book #99 not found",
  "error": "Not Found",
  "statusCode": 404,
  "path": "/books/99",
  "timestamp": "2026-12-02T08:00:00.000Z"
}
```

Validasi DTO dapat menghasilkan `message` berupa array.

## Endpoint

Base URL: `http://localhost:3000`

### Health dan autentikasi

| Method | Endpoint                  | Deskripsi                    |
| ------ | ------------------------- | ---------------------------- |
| `GET`  | `/`                       | Health check                 |
| `POST` | `/auth/register`          | Registrasi user demo         |
| `POST` | `/auth/login`             | Login user demo              |
| `POST` | `/auth/forgot-password`   | Membuat token reset password |
| `POST` | `/auth/password-recovery` | Reset password dengan token  |

> Catatan: modul auth saat ini merupakan implementasi demo in-memory. User dan
> token tidak disimpan ke database, dan endpoint bisnis belum dilindungi guard
> JWT. Gunakan implementasi auth persisten sebelum production.

### Buku dan master data

| Method   | Endpoint                          | Deskripsi                                                                |
| -------- | --------------------------------- | ------------------------------------------------------------------------ |
| `GET`    | `/books`                          | Daftar buku; query: `search`, `categoryId`, `publisherId`, `isAvailable` |
| `GET`    | `/books/:id`                      | Detail buku beserta relasinya                                            |
| `POST`   | `/books`                          | Tambah buku                                                              |
| `PUT`    | `/books/:id`                      | Ubah seluruh data buku                                                   |
| `PATCH`  | `/books/:id`                      | Ubah sebagian data buku                                                  |
| `DELETE` | `/books/:id`                      | Soft delete buku                                                         |
| `GET`    | `/authors`                        | Daftar penulis                                                           |
| `GET`    | `/authors/:id`                    | Detail penulis                                                           |
| `POST`   | `/authors`                        | Tambah penulis                                                           |
| `PATCH`  | `/authors/:id`                    | Ubah penulis                                                             |
| `DELETE` | `/authors/:id`                    | Hapus penulis                                                            |
| `GET`    | `/categories`                     | Daftar kategori                                                          |
| `GET`    | `/categories/:id`                 | Detail kategori beserta buku                                             |
| `POST`   | `/categories`                     | Tambah kategori                                                          |
| `PATCH`  | `/categories/:id`                 | Ubah kategori                                                            |
| `DELETE` | `/categories/:id`                 | Hapus kategori jika belum dipakai buku                                   |
| `GET`    | `/publishers`                     | Daftar penerbit                                                          |
| `GET`    | `/publishers/:id`                 | Detail penerbit                                                          |
| `POST`   | `/publishers`                     | Tambah penerbit                                                          |
| `PATCH`  | `/publishers/:id`                 | Ubah penerbit                                                            |
| `DELETE` | `/publishers/:id`                 | Hapus penerbit jika belum dipakai buku                                   |
| `GET`    | `/book-authors`                   | Daftar relasi; query: `bookId`, `authorId`                               |
| `GET`    | `/book-authors/:bookId/:authorId` | Detail relasi                                                            |
| `POST`   | `/book-authors`                   | Hubungkan buku dan penulis                                               |
| `DELETE` | `/book-authors/:bookId/:authorId` | Lepas relasi                                                             |

Field utama `POST/PATCH /books`:

| Field           | Wajib | Keterangan                                               |
| --------------- | ----- | -------------------------------------------------------- |
| `title`         | Ya    | Maksimal 200 karakter                                    |
| `isbn`          | Ya    | ISBN-10 atau ISBN-13, unik                               |
| `author`        | Tidak | Nama penulis dalam bentuk teks (kompatibilitas API lama) |
| `publishedYear` | Tidak | 1450 sampai tahun berjalan                               |
| `price`         | Tidak | Decimal, minimal 0                                       |
| `stock`         | Tidak | Bilangan bulat, minimal 0                                |
| `isAvailable`   | Tidak | Default mengikuti stok                                   |
| `categoryId`    | Tidak | UUID kategori                                            |
| `publisherId`   | Tidak | UUID penerbit                                            |
| `authorIds`     | Tidak | Array ID numerik penulis                                 |

### Pelanggan dan alamat

| Method   | Endpoint                  | Deskripsi                          |
| -------- | ------------------------- | ---------------------------------- |
| `GET`    | `/customers`              | Daftar pelanggan aktif             |
| `GET`    | `/customers/:id`          | Detail pelanggan beserta alamat    |
| `GET`    | `/customers/:id/orders`   | Riwayat pesanan pelanggan          |
| `POST`   | `/customers`              | Tambah pelanggan                   |
| `PATCH`  | `/customers/:id`          | Ubah pelanggan                     |
| `DELETE` | `/customers/:id`          | Soft delete pelanggan              |
| `GET`    | `/customer-addresses`     | Daftar alamat; query: `customerId` |
| `GET`    | `/customer-addresses/:id` | Detail alamat                      |
| `POST`   | `/customer-addresses`     | Tambah alamat                      |
| `PATCH`  | `/customer-addresses/:id` | Ubah alamat                        |
| `DELETE` | `/customer-addresses/:id` | Hapus alamat                       |

Field pelanggan: `name`, `email` (unik), dan `phone`.
Field alamat: `customerId`, `recipientName`, `phone`, `address`, `city`, dan
`postalCode`.

### Pesanan dan item

| Method   | Endpoint             | Deskripsi                                        |
| -------- | -------------------- | ------------------------------------------------ |
| `GET`    | `/orders`            | Daftar pesanan; query: `customerId`, `status`    |
| `GET`    | `/orders/:id`        | Detail pesanan, item, pembayaran, dan pengiriman |
| `POST`   | `/orders`            | Checkout dalam satu transaksi                    |
| `PATCH`  | `/orders/:id`        | Ubah status pesanan                              |
| `PATCH`  | `/orders/:id/status` | Alias ubah status pesanan                        |
| `GET`    | `/order-items`       | Daftar item; query: `orderId`                    |
| `GET`    | `/order-items/:id`   | Detail item                                      |
| `POST`   | `/order-items`       | Tambah buku ke pesanan `pending`                 |
| `PATCH`  | `/order-items/:id`   | Ubah jumlah item                                 |
| `DELETE` | `/order-items/:id`   | Hapus item dan kembalikan stok                   |

Body checkout:

```json
{
  "customerId": "8c1f2d9e-7a4b-4c3d-9e2f-1a2b3c4d5e6f",
  "items": [
    { "bookId": 1, "quantity": 2 },
    { "bookId": 2, "quantity": 1 }
  ]
}
```

Aturan penting:

- `items` minimal berisi satu buku dan `quantity` minimal 1.
- Harga item disimpan sebagai snapshot saat checkout.
- `totalAmount` dihitung dari subtotal seluruh item.
- Jika salah satu item gagal, seluruh pesanan di-rollback.
- Item hanya dapat diubah selama pesanan `pending` dan belum memiliki
  pembayaran.
- Buku yang sama tidak boleh muncul dua kali dalam satu pesanan.
- Menghapus item terakhir ditolak; batalkan pesanan jika batal membeli.

Alur status pesanan:

```text
pending -> paid -> processing -> shipped -> completed
   |         |          |
   +---------+----------+----> cancelled
```

Pembatalan dari `pending`, `paid`, atau `processing` mengembalikan stok semua
item. Pesanan `shipped` tidak dapat dibatalkan.

### Pembayaran dan pengiriman

| Method   | Endpoint                | Deskripsi                                        |
| -------- | ----------------------- | ------------------------------------------------ |
| `GET`    | `/payments`             | Daftar pembayaran; query: `orderId`, `status`    |
| `GET`    | `/payments/:id`         | Detail pembayaran                                |
| `POST`   | `/payments`             | Buat pembayaran untuk pesanan `pending`          |
| `PATCH`  | `/payments/:id`         | Ubah metode/status pembayaran                    |
| `PATCH`  | `/payments/:id/status`  | Ubah status pembayaran                           |
| `DELETE` | `/payments/:id`         | Hapus pembayaran yang belum lunas                |
| `GET`    | `/shipments`            | Daftar pengiriman; query: `orderId`, `status`    |
| `GET`    | `/shipments/:id`        | Detail pengiriman                                |
| `POST`   | `/shipments`            | Buat pengiriman untuk pesanan yang sudah dibayar |
| `PATCH`  | `/shipments/:id`        | Ubah kurir/resi/status                           |
| `PATCH`  | `/shipments/:id/status` | Ubah status pengiriman                           |
| `DELETE` | `/shipments/:id`        | Hapus pengiriman yang masih `pending`            |

Alur pembayaran: `pending -> paid` atau `pending -> failed`, dan `failed ->
pending` untuk percobaan ulang. Status `paid` bersifat final.

Alur pengiriman: `pending -> shipped -> delivered`. Nomor resi wajib diisi
sebelum status berubah menjadi `shipped`.

Sinkronisasi otomatis:

| Aksi                           | Perubahan status pesanan |
| ------------------------------ | ------------------------ |
| Pembayaran menjadi `paid`      | `pending -> paid`        |
| Pengiriman dibuat              | `paid -> processing`     |
| Pengiriman menjadi `shipped`   | `processing -> shipped`  |
| Pengiriman menjadi `delivered` | `shipped -> completed`   |
| Pengiriman `pending` dihapus   | `processing -> paid`     |

## Contoh Alur Checkout

### 1. Buat kategori, penerbit, dan penulis

```bash
curl -X POST http://localhost:3000/categories \
  -H "Content-Type: application/json" \
  -d '{"name":"Programming"}'

curl -X POST http://localhost:3000/publishers \
  -H "Content-Type: application/json" \
  -d '{"name":"Prentice Hall"}'

curl -X POST http://localhost:3000/authors \
  -H "Content-Type: application/json" \
  -d '{"name":"Robert C. Martin"}'
```

Simpan `id` kategori/penerbit (UUID) dan `id` penulis (number) dari response.

### 2. Buat buku

```bash
curl -X POST http://localhost:3000/books \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Clean Code",
    "isbn": "9780132350884",
    "publishedYear": 2008,
    "price": 150000,
    "stock": 10,
    "categoryId": "<category-uuid>",
    "publisherId": "<publisher-uuid>",
    "authorIds": [1]
  }'
```

### 3. Buat pelanggan

```bash
curl -X POST http://localhost:3000/customers \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Budi Santoso",
    "email": "budi@example.com",
    "phone": "081234567890"
  }'
```

### 4. Checkout

```bash
curl -X POST http://localhost:3000/orders \
  -H "Content-Type: application/json" \
  -d '{
    "customerId": "<customer-uuid>",
    "items": [
      { "bookId": 1, "quantity": 2 }
    ]
  }'
```

Response `201` berisi pesanan dengan `status: "pending"` dan `totalAmount`
sesuai harga snapshot.

### 5. Bayar dan kirim

```bash
# Buat pembayaran
curl -X POST http://localhost:3000/payments \
  -H "Content-Type: application/json" \
  -d '{
    "orderId": "<order-uuid>",
    "paymentMethod": "bank_transfer"
  }'

# Tandai pembayaran lunas; pesanan otomatis menjadi paid
curl -X PATCH http://localhost:3000/payments/<payment-uuid>/status \
  -H "Content-Type: application/json" \
  -d '{"status":"paid"}'

# Buat pengiriman; pesanan otomatis menjadi processing
curl -X POST http://localhost:3000/shipments \
  -H "Content-Type: application/json" \
  -d '{
    "orderId": "<order-uuid>",
    "courier": "JNE",
    "trackingNumber": "JNE123456789"
  }'

# Kirim; pesanan otomatis menjadi shipped
curl -X PATCH http://localhost:3000/shipments/<shipment-uuid>/status \
  -H "Content-Type: application/json" \
  -d '{"status":"shipped"}'

# Diterima; pesanan otomatis menjadi completed
curl -X PATCH http://localhost:3000/shipments/<shipment-uuid>/status \
  -H "Content-Type: application/json" \
  -d '{"status":"delivered"}'
```

## Model Data

| Entitas              | ID                               | Relasi utama                                               |
| -------------------- | -------------------------------- | ---------------------------------------------------------- |
| `books`              | number                           | category, publisher, authorDetail, bookAuthors, orderItems |
| `authors`            | number                           | bookAuthors                                                |
| `book_authors`       | composite `(book_id, author_id)` | books, authors                                             |
| `categories`         | UUID                             | books                                                      |
| `publishers`         | UUID                             | books                                                      |
| `customers`          | UUID                             | addresses, orders                                          |
| `customer_addresses` | UUID                             | customer                                                   |
| `orders`             | UUID                             | customer, items, payment, shipment                         |
| `order_items`        | UUID                             | order, book                                                |
| `payments`           | UUID                             | order (one-to-one)                                         |
| `shipments`          | UUID                             | order (one-to-one)                                         |

Buku dan pelanggan memakai soft delete (`deleted_at`). Data historis pesanan
tetap dapat menampilkan buku/pelanggan yang sudah dihapus.

## Transaksi dan ACID

Inti implementasi berada di:

- `src/orders/orders.service.ts` — checkout, rollback, pembatalan, dan
  pengembalian stok.
- `src/order_items/order_items.service.ts` — perubahan item dengan penyesuaian
  stok.
- `src/payments/payments.service.ts` — sinkronisasi pembayaran dan pesanan.
- `src/shipments/shipments.service.ts` — sinkronisasi pengiriman dan pesanan.

Penjelasan lengkap, termasuk contoh `QueryRunner`, pessimistic lock, isolation
level, deadlock, dan skenario pengujian ada di [ACID.md](./ACID.md).

## Struktur Folder

```text
src/
├── auth/                   # auth demo + entity user
├── author/                 # master penulis
├── book/                   # buku, DTO, filter pencarian
├── book_authors/           # pivot buku-penulis
├── categories/             # master kategori
├── common/                 # decimal transformer
├── customer_addresses/     # alamat pelanggan
├── customers/              # pelanggan
├── filter/                 # exception filter global
├── interceptor/            # response wrapper
├── middleware/             # request logger
├── order_items/            # item pesanan
├── orders/                 # checkout dan transaksi ACID
├── payments/               # pembayaran
├── publishers/             # master penerbit
├── shipments/              # pengiriman
├── users/                  # module user (scaffold)
├── app.module.ts
├── data-source.ts          # konfigurasi TypeORM CLI
└── main.ts
```

## Testing

```bash
# Unit test
npm test

# Build TypeScript
npm run build

# E2E test (memerlukan database dan environment yang valid)
npm run test:e2e
```

E2E test saat ini hanya memeriksa endpoint health `GET /`. Pengujian alur
endpoint lengkap dilakukan secara manual terhadap database terpisah agar data
development tidak berubah.

Untuk pengujian manual yang aman, gunakan database terpisah:

```bash
docker exec -it bookstore_postgres psql -U postgres \
  -c "CREATE DATABASE harkat_bookstore_test;"
```

Lalu jalankan aplikasi dengan override environment:

```powershell
$env:PORT = "3001"
$env:DB_DATABASE = "harkat_bookstore_test"
npm run start:prod
```

## Troubleshooting

### `column "isbn" of relation "books" contains null values`

Database lama berisi tabel `books`/`authors` dengan skema sebelumnya. TypeORM
`synchronize` mencoba menambahkan kolom baru yang wajib diisi, tetapi data lama
tidak memilikinya.

Solusi yang aman: gunakan database baru.

```bash
docker exec -it bookstore_postgres psql -U postgres \
  -c "CREATE DATABASE harkat_bookstore;"
```

Lalu set `DB_DATABASE=harkat_bookstore` di `.env`.

Alternatif untuk lingkungan development yang datanya boleh hilang:

```bash
docker compose down -v
docker compose up -d postgres
```

Perintah `down -v` menghapus volume database. Jangan gunakan jika data lama
masih dibutuhkan.

### `password authentication failed for user "postgres"`

Samakan `DB_USERNAME`, `DB_PASSWORD`, dan `DB_DATABASE` di `.env` dengan
konfigurasi container PostgreSQL. Contoh pada `docker-compose.yml` memakai
password `supersecretpassword`.

### Port 3000 sudah dipakai

Jika container API lama masih berjalan, hentikan container tersebut:

```bash
docker stop bookstore_api
```

Atau jalankan aplikasi lokal dengan port lain:

```powershell
$env:PORT = "3001"
npm run start:dev
```

## Lisensi

UNLICENSED — proyek pembelajaran/internal.
