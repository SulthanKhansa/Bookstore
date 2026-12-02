# Implementasi Data Transaction dan ACID pada Harkat BookStore API

Dokumen ini menghubungkan materi perkuliahan
`Materi Perkuliahan_ Data Transaksi dan ACID pada NestJS.pdf` dengan kode yang
ada di repository ini.

Studi kasus: pelanggan melakukan checkout beberapa buku. Satu request harus
membuat pesanan, menyimpan item, mengurangi stok, dan menghitung total. Semua
operasi tersebut harus berhasil bersama atau dibatalkan bersama.

## 1. Peta implementasi

| Konsep materi                 | Implementasi di repository                                |
| ----------------------------- | --------------------------------------------------------- |
| Database transaction          | `src/orders/orders.service.ts`                            |
| Commit otomatis saat berhasil | `DataSource.transaction()`                                |
| Rollback saat exception       | Exception dilempar dari callback transaksi                |
| Atomic stock update           | `UPDATE books SET stock = stock - qty WHERE stock >= qty` |
| Konsistensi stok saat batal   | `OrdersService.updateStatus()` mengembalikan stok         |
| Perubahan item + stok         | `src/order_items/order_items.service.ts`                  |
| Transaksi lintas tabel        | Pembayaran dan pengiriman memperbarui dua tabel sekaligus |
| Decimal sebagai number        | `src/common/decimal.transformer.ts`                       |
| QueryRunner                   | Dijelaskan sebagai alternatif di bagian 8                 |
| Pessimistic lock              | Dijelaskan sebagai alternatif di bagian 9                 |
| Deadlock                      | Dijelaskan di bagian 11                                   |
| Skenario pengujian            | Bagian 12                                                 |

Alur checkout:

```text
Client
  |
  v
POST /orders
  |
  v
OrdersController
  |
  v
OrdersService.create()
  |
  v
DataSource.transaction()
  |
  +--> validasi customer
  +--> INSERT orders
  +--> untuk setiap item:
  |      UPDATE books ... WHERE stock >= quantity
  |      INSERT order_items
  +--> UPDATE orders.total_amount
  |
  +--> semua berhasil --> COMMIT
  |
  +--> satu gagal ------> ROLLBACK
```

## 2. Atomicity

Atomicity berarti **all or nothing**. Semua operasi di dalam transaksi harus
berhasil, atau seluruh perubahannya dibatalkan.

Implementasi utama ada di `OrdersService.create()`:

```ts
const orderId = await this.dataSource.transaction(async (manager) => {
  const customer = await manager.findOne(Customer, {
    where: { id: orderData.customerId },
  });
  if (!customer) {
    throw new NotFoundException(/* ... */);
  }

  const savedOrder = await manager.save(
    manager.create(Order, {
      customer,
      orderNumber: this.generateOrderNumber(),
      status: 'pending',
      totalAmount: 0,
    }),
  );

  for (const item of orderData.items) {
    const book = await manager.findOne(Book, {
      where: { id: item.bookId },
    });
    if (!book) {
      throw new NotFoundException(/* ... */);
    }

    const stockResult = await manager
      .createQueryBuilder()
      .update(Book)
      .set({ stock: () => '"stock" - :quantity' })
      .where('id = :bookId', { bookId: item.bookId })
      .andWhere('stock >= :quantity', { quantity: item.quantity })
      .setParameters({ quantity: item.quantity })
      .execute();

    if (stockResult.affected !== 1) {
      throw new BadRequestException(/* stok tidak mencukupi */);
    }

    // simpan order item dengan snapshot harga
  }

  savedOrder.totalAmount = totalAmount;
  await manager.save(savedOrder);

  return savedOrder.id;
});
```

Hal penting:

1. Semua operasi memakai `manager` dari callback transaksi.
2. Repository global yang di-inject tidak dipakai di dalam blok transaksi.
3. Jika stok buku kedua tidak mencukupi, `BadRequestException` dilempar.
4. Exception menyebabkan TypeORM melakukan rollback.
5. Order, order item, dan perubahan stok buku pertama ikut dibatalkan.
6. `findOne(orderId)` baru dipanggil setelah transaksi commit.

Contoh kegagalan:

| Langkah             | Hasil                                           |
| ------------------- | ----------------------------------------------- |
| Buat order          | Berhasil di dalam transaksi                     |
| Simpan item buku A  | Berhasil di dalam transaksi                     |
| Kurangi stok buku A | Berhasil di dalam transaksi                     |
| Proses buku B       | Stok tidak mencukupi                            |
| Lempar exception    | Transaksi di-rollback                           |
| Kondisi akhir       | Tidak ada order, tidak ada item, stok A kembali |

## 3. Consistency

Consistency berarti transaksi membawa database dari satu kondisi valid ke
kondisi valid berikutnya. Transaction saja tidak cukup; aturan bisnis tetap
harus divalidasi.

Aturan yang diterapkan:

| Aturan                                 | Lokasi                                         |
| -------------------------------------- | ---------------------------------------------- |
| Customer harus ada                     | `OrdersService.create()`                       |
| Buku harus ada                         | `OrdersService.create()`                       |
| Quantity minimal 1                     | `OrderItemInputDto`, `CreateOrderItemDto`      |
| Minimal satu item checkout             | `CreateOrderDto`                               |
| Stok tidak boleh minus                 | Kondisi `stock >= quantity` pada atomic update |
| Harga tidak boleh negatif              | `CreateBookDto`                                |
| ISBN harus valid dan unik              | `CreateBookDto`, `BookService`                 |
| Email customer unik                    | `CustomersService`                             |
| Total pembayaran = total pesanan       | `PaymentsService.create()`                     |
| Resi wajib sebelum shipped             | `ShipmentsService.updateStatus()`              |
| Alur status tidak boleh melompat       | `ORDER_FLOW`, `PAYMENT_FLOW`, `SHIPMENT_FLOW`  |
| Item hanya berubah saat pending        | `OrderItemsService.checkOrderEditable()`       |
| Riwayat tetap utuh setelah soft delete | `@DeleteDateColumn`, `withDeleted`             |

### Stok dan ketersediaan

Pengurangan stok tidak dilakukan dengan pola berbahaya berikut:

```ts
// Jangan lakukan ini untuk stok yang bisa diakses bersamaan.
const book = await repository.findOne({ where: { id } });
if (book.stock >= quantity) {
  book.stock -= quantity;
  await repository.save(book);
}
```

Pola tersebut memiliki **lost update**: dua transaksi dapat membaca stok yang
sama sebelum salah satunya menyimpan perubahan.

Kode ini menggunakan satu perintah SQL bersyarat:

```sql
UPDATE books
SET stock = stock - $1,
    is_available = (stock - $1) > 0
WHERE id = $2
  AND stock >= $1;
```

Database yang memutuskan apakah pengurangan boleh dilakukan. Jika
`affected !== 1`, stok dianggap tidak mencukupi.

### Snapshot harga

Harga disimpan pada `order_items.price` saat checkout. Jika harga buku berubah
setelahnya, total pesanan lama tidak ikut berubah.

```ts
const price = Number(book.price);
const subtotal = Math.round(price * item.quantity * 100) / 100;
```

`decimalTransformer` membuat kolom `decimal` PostgreSQL dikembalikan sebagai
`number`, bukan string. Database tetap menyimpan presisi desimal.

### Konsistensi lintas tabel

Beberapa proses lain juga menggunakan transaksi karena mengubah lebih dari satu
tabel:

- Pembayaran `paid`: memperbarui `payments` dan `orders`.
- Pembuatan pengiriman: membuat `shipments` dan mengubah order menjadi
  `processing`.
- Pengiriman `shipped`: memperbarui `shipments` dan order menjadi `shipped`.
- Pengiriman `delivered`: memperbarui `shipments` dan order menjadi `completed`.
- Pembatalan pesanan: mengembalikan `books.stock` dan mengubah `orders.status`.

## 4. Isolation

Isolation mencegah transaksi yang berjalan bersamaan saling merusak data.

Kasus utama: stok terakhir hanya satu, lalu dua pembeli melakukan checkout
hampir bersamaan.

Atomic update membuat PostgreSQL mengunci baris buku saat `UPDATE` dijalankan.
Transaksi kedua menunggu sampai transaksi pertama selesai. Setelah transaksi
pertama commit, kondisi `stock >= quantity` dievaluasi ulang terhadap nilai
terbaru.

Hasil yang diharapkan:

| Waktu | Transaksi A             | Transaksi B              | Stok |
| ----- | ----------------------- | ------------------------ | ---- |
| t1    | Mulai transaksi         | Mulai transaksi          | 1    |
| t2    | `UPDATE ... stock >= 1` | Menunggu lock baris      | 1    |
| t3    | Stok menjadi 0, commit  | Lanjut setelah lock      | 0    |
| t4    | Sukses                  | `affected = 0`, rollback | 0    |

Dengan demikian hanya satu pembeli yang berhasil. Pembeli kedua menerima
`400 Bad Request` karena stok tidak mencukupi, bukan membuat stok menjadi `-1`.

Pengujian manual pada repository ini menunjukkan:

- Dua request checkout simultan untuk stok terakhir.
- Tepat satu request berhasil.
- Request lainnya gagal dengan pesan stok tidak mencukupi.
- Stok akhir `0`.
- Hanya satu order dan satu order item yang tersimpan.

Kode tidak melakukan `SELECT` lalu `SAVE` untuk stok. Perhitungan dilakukan di
database dalam satu `UPDATE`, sehingga tidak ada jendela race condition antara
pengecekan dan pengurangan.

Isolation tidak menghilangkan kebutuhan validasi. Ia hanya melindungi operasi
database yang dijalankan secara benar dan bersamaan.

## 5. Durability

Durability berarti data yang sudah di-commit tetap tersimpan meskipun aplikasi
berhenti atau restart.

Dalam implementasi ini:

- Commit ditangani oleh PostgreSQL setelah callback `DataSource.transaction()`
  selesai tanpa exception.
- PostgreSQL menulis perubahan ke write-ahead log dan storage sebelum commit
  dianggap selesai.
- Response HTTP baru dikirim setelah transaksi commit dan data dibaca kembali.
- Docker Compose memakai named volume `postgre_data_volume` agar data tidak
  hilang saat container dibuat ulang.

Durability bergantung pada konfigurasi database, media penyimpanan, dan strategi
backup. Transaction di aplikasi tidak menggantikan backup database.

## 6. Commit dan rollback

Pada pendekatan callback, commit dan rollback dikelola otomatis oleh TypeORM.

```ts
await this.dataSource.transaction(async (manager) => {
  await manager.save(order);
  await manager.save(orderItem);
  await manager.save(book);
  // callback selesai tanpa error -> COMMIT
});
```

Jika callback melempar exception:

```ts
await this.dataSource.transaction(async (manager) => {
  await manager.save(order);
  throw new BadRequestException('Stok tidak mencukupi');
  // exception -> ROLLBACK
});
```

Tidak ada pemanggilan manual `commitTransaction()` atau
`rollbackTransaction()` pada pendekatan ini.

Kesalahan yang harus dihindari:

```ts
// SALAH: repository global dapat memakai koneksi di luar transaksi.
await this.dataSource.transaction(async (manager) => {
  await this.orderRepository.save(order);
  await this.bookRepository.decrement(/* ... */);
});
```

Gunakan `manager` yang diberikan callback:

```ts
// BENAR
await this.dataSource.transaction(async (manager) => {
  await manager.save(order);
  await manager.decrement(Book, { id }, 'stock', quantity);
});
```

## 7. Mengapa tidak memakai QueryRunner di kode utama?

Materi menjelaskan dua pendekatan:

| Pendekatan                 | Commit/rollback | Cocok untuk                                        |
| -------------------------- | --------------- | -------------------------------------------------- |
| `DataSource.transaction()` | Otomatis        | Sebagian besar transaksi bisnis                    |
| `QueryRunner`              | Manual          | Kontrol koneksi dan tahapan transaksi lebih detail |

Kode utama memakai `DataSource.transaction()` karena lebih sederhana dan
mengurangi risiko lupa commit, rollback, atau release koneksi.

Bentuk QueryRunner yang setara:

```ts
const queryRunner = this.dataSource.createQueryRunner();

await queryRunner.connect();
await queryRunner.startTransaction();

try {
  await queryRunner.manager.save(order);
  await queryRunner.manager.save(orderItem);
  await queryRunner.manager.save(book);

  await queryRunner.commitTransaction();
} catch (error) {
  await queryRunner.rollbackTransaction();
  throw error;
} finally {
  await queryRunner.release();
}
```

Urutan `connect -> startTransaction -> commit/rollback -> release` harus dijaga.
`release()` wajib dipanggil di `finally` agar koneksi kembali ke pool.

## 8. Alternatif pessimistic lock

Atomic update lebih sederhana untuk pengurangan stok. Alternatif lain adalah
mengunci baris terlebih dahulu:

```ts
const book = await manager
  .getRepository(Book)
  .createQueryBuilder('book')
  .setLock('pessimistic_write')
  .where('book.id = :id', { id: bookId })
  .getOne();

if (!book || book.stock < quantity) {
  throw new BadRequestException('Stok buku tidak mencukupi');
}

book.stock -= quantity;
book.isAvailable = book.stock > 0;
await manager.save(book);
```

Perbandingan:

| Atomic update                          | Pessimistic lock                                          |
| -------------------------------------- | --------------------------------------------------------- |
| Satu perintah `UPDATE` bersyarat       | `SELECT ... FOR UPDATE`, lalu `UPDATE`                    |
| Tidak perlu membaca stok lebih dulu    | Membaca data setelah lock didapat                         |
| Cocok untuk pengurangan stok sederhana | Cocok jika ada banyak keputusan berdasarkan data terkunci |
| Implementasi saat ini                  | Alternatif yang dijelaskan materi                         |

`pessimistic_write` membutuhkan dukungan locking dari database. PostgreSQL
mendukungnya, tetapi transaksi yang menunggu lock lebih lama dapat menurunkan
throughput.

## 9. Isolation level

TypeORM memungkinkan isolation level ditentukan pada transaksi:

```ts
await this.dataSource.transaction('SERIALIZABLE', async (manager) => {
  // operasi database
});
```

Level yang umum tersedia:

- `READ UNCOMMITTED`
- `READ COMMITTED`
- `REPEATABLE READ`
- `SERIALIZABLE`

Catatan:

- PostgreSQL memperlakukan `READ UNCOMMITTED` seperti `READ COMMITTED`.
- Semakin ketat level isolasi, semakin besar kemungkinan konflik, penantian, dan
  transaksi yang harus diulang.
- `SERIALIZABLE` bukan otomatis pilihan terbaik. Untuk kasus stok ini, atomic
  update pada `READ COMMITTED` sudah cukup.
- Isolasi yang lebih ketat tidak menggantikan validasi bisnis dan constraint.

Kode saat ini memakai isolation level default PostgreSQL. Pengamanan stok
utama berasal dari kondisi `stock >= quantity` pada perintah `UPDATE`.

## 10. Fenomena isolation

| Fenomena              | Arti sederhana                                              |
| --------------------- | ----------------------------------------------------------- |
| Dirty read            | Membaca data yang belum di-commit transaksi lain            |
| Non-repeatable read   | Baris yang sama dibaca dua kali dengan nilai berbeda        |
| Phantom read          | Query yang sama menghasilkan kumpulan baris berbeda         |
| Serialization anomaly | Hasil transaksi bersamaan tidak setara dengan urutan serial |

Atomic update mencegah lost update pada stok, tetapi tidak otomatis mencegah
semua anomali pada semua alur bisnis. Setiap proses yang membaca beberapa baris
lalu mengambil keputusan berdasarkan hasil bacaan perlu dianalisis terpisah.

## 11. Deadlock

Deadlock terjadi ketika dua transaksi saling menunggu lock yang dipegang satu
sama lain.

Contoh:

```text
Transaksi A: lock buku 1 -> menunggu buku 2
Transaksi B: lock buku 2 -> menunggu buku 1
```

PostgreSQL mendeteksi deadlock dan membatalkan salah satu transaksi. Aplikasi
harus siap menerima error tersebut.

Cara mengurangi risiko:

1. Proses item dengan urutan ID yang konsisten, misalnya urutkan `bookId`
   sebelum loop checkout.
2. Jaga transaksi tetap pendek.
3. Jangan memanggil API eksternal di tengah transaksi.
4. Pastikan query memakai index yang sesuai.
5. Tambahkan retry terbatas untuk error deadlock.

Contoh pengurutan yang disarankan:

```ts
const items = [...orderData.items].sort((a, b) => a.bookId - b.bookId);

for (const item of items) {
  // update stok dan simpan item
}
```

Retry harus dibatasi dan hanya untuk error yang memang dapat dicoba ulang.
Jangan mengulang transaksi yang sudah memiliki efek samping eksternal tanpa
idempotency key.

## 12. Skenario pengujian

| No. | Skenario                           | Hasil yang diharapkan                       |
| --- | ---------------------------------- | ------------------------------------------- |
| 1   | Semua buku tersedia                | Order berhasil, stok berkurang, total benar |
| 2   | Salah satu buku tidak ditemukan    | Rollback seluruh order                      |
| 3   | Salah satu buku stoknya habis      | Rollback seluruh order                      |
| 4   | Quantity `0`                       | Validasi gagal, `400`                       |
| 5   | Quantity negatif                   | Validasi gagal, `400`                       |
| 6   | Dua pembeli membeli stok terakhir  | Hanya satu berhasil                         |
| 7   | Customer tidak ditemukan           | Rollback, `404`                             |
| 8   | Pembatalan pesanan                 | Stok semua item kembali                     |
| 9   | Pembayaran lunas                   | Status order menjadi `paid`                 |
| 10  | Pengiriman delivered               | Status order menjadi `completed`            |
| 11  | Pembayaran tidak sama dengan total | Ditolak, `400`                              |
| 12  | Pengiriman shipped tanpa resi      | Ditolak, `400`                              |

### Membuktikan rollback

Sebelum pengujian, catat kondisi database:

```sql
SELECT count(*) FROM orders;
SELECT count(*) FROM order_items;
SELECT id, title, stock FROM books ORDER BY id;
```

Lakukan checkout yang sengaja gagal, misalnya buku pertama tersedia dan buku
kedua stoknya `0`. Setelah response error, jalankan query yang sama.

Rollback berhasil jika:

- Jumlah order tidak bertambah.
- Jumlah order item tidak bertambah.
- Stok buku pertama tidak berubah.
- Tidak ada total pesanan setengah jadi.

### Membuktikan concurrency

1. Siapkan satu buku dengan `stock = 1`.
2. Kirim dua request `POST /orders` secara bersamaan untuk buku tersebut.
3. Periksa response:
   - Satu request `201`.
   - Satu request `400`.
4. Periksa database:
   - `books.stock = 0`.
   - Hanya satu order baru.
   - Hanya satu order item baru.

Contoh PowerShell untuk mengirim dua request bersamaan:

```powershell
$body = @{
  customerId = "<customer-uuid>"
  items = @(@{ bookId = 1; quantity = 1 })
} | ConvertTo-Json -Depth 5

$job1 = Start-Job {
  param($body)
  Invoke-RestMethod -Method Post -Uri http://localhost:3000/orders `
    -ContentType "application/json" -Body $body
} -ArgumentList $body

$job2 = Start-Job {
  param($body)
  Invoke-RestMethod -Method Post -Uri http://localhost:3000/orders `
    -ContentType "application/json" -Body $body
} -ArgumentList $body

Receive-Job -Job $job1, $job2 -Wait
Remove-Job -Job $job1, $job2
```

Jika salah satu request gagal, periksa juga bahwa rollback tidak meninggalkan
order parsial.

## 13. Checklist production

- [ ] Gunakan migration, bukan `synchronize: true`.
- [ ] Tambahkan constraint database `CHECK (stock >= 0)`.
- [ ] Pertimbangkan `CHECK (quantity > 0)` pada `order_items`.
- [ ] Gunakan idempotency key untuk request checkout agar retry tidak membuat
      order ganda.
- [ ] Tambahkan retry terbatas untuk deadlock atau serialization failure.
- [ ] Batasi lama transaksi dan hindari I/O eksternal di dalamnya.
- [ ] Gunakan queue/outbox untuk email, payment gateway, atau proses eksternal.
- [ ] Tambahkan index pada kolom foreign key dan kolom filter yang sering
      dipakai.
- [ ] Siapkan backup dan strategi recovery PostgreSQL.
- [ ] Gunakan auth persisten dan guard pada endpoint bisnis.
- [ ] Audit alur pembatalan pembayaran/refund secara terpisah dari restock.
