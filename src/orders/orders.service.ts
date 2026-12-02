import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, FindOptionsWhere, Repository } from 'typeorm';
import { Book } from '../book/book.entity.js';
import { Customer } from '../customers/entities/customer.entity.js';
import { OrderItem } from '../order_items/entities/order-item.entity.js';
import {
  CreateOrderDto,
  FindOrdersQueryDto,
  UpdateOrderStatusDto,
} from './dto/order.dto.js';
import { Order } from './entities/order.entity.js';

// alur status pesanan yang diperbolehkan
const ORDER_FLOW: Record<string, string[]> = {
  pending: ['paid', 'cancelled'],
  paid: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['completed'],
  completed: [],
  cancelled: [],
};

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,
    private readonly dataSource: DataSource,
  ) {}

  // mencari semua pesanan (filter opsional: customerId, status)
  async findAll(query: FindOrdersQueryDto): Promise<Order[]> {
    const where: FindOptionsWhere<Order> = {};
    if (query.customerId) where.customer = { id: query.customerId };
    if (query.status) where.status = query.status;

    return this.orderRepository.find({
      where,
      relations: { customer: true },
      order: { createdAt: 'DESC' },
    });
  }

  // detail pesanan: pelanggan, item (beserta buku), pembayaran, pengiriman
  async findOne(id: string): Promise<Order> {
    const order = await this.orderRepository.findOne({
      where: { id },
      relations: {
        customer: true,
        items: { book: true },
        payment: true,
        shipment: true,
      },
      withDeleted: true, // pelanggan/buku yang di-soft delete tetap tampil di riwayat
    });

    if (!order) {
      throw new NotFoundException(`Order dengan id ${id} tidak ditemukan`);
    }

    return order;
  }

  /**
   * Checkout buku dalam SATU transaksi database (Atomicity).
   *
   * Semua operasi memakai `manager` dari DataSource.transaction(), bukan
   * repository global, sehingga bila satu langkah gagal (misalnya stok habis)
   * seluruh perubahan di-rollback dan tidak ada data setengah jadi.
   */
  async create(orderData: CreateOrderDto): Promise<Order> {
    const orderId = await this.dataSource.transaction(async (manager) => {
      // 1. pastikan pelanggan valid
      const customer = await manager.findOne(Customer, {
        where: { id: orderData.customerId },
      });
      if (!customer) {
        throw new NotFoundException(
          `Customer dengan id ${orderData.customerId} tidak ditemukan`,
        );
      }

      // 2. buat order baru
      const order = manager.create(Order, {
        customer,
        orderNumber: this.generateOrderNumber(),
        status: 'pending',
        totalAmount: 0,
      });
      const savedOrder = await manager.save(order);

      // 3. proses setiap buku yang dibeli
      let totalAmount = 0;

      for (const item of orderData.items) {
        const book = await manager.findOne(Book, {
          where: { id: item.bookId },
        });
        if (!book) {
          throw new NotFoundException(
            `Buku dengan id ${item.bookId} tidak ditemukan`,
          );
        }

        // Atomic update: kurangi stok hanya jika stok masih mencukupi.
        // Ini mencegah race condition ketika dua pembeli membeli stok terakhir.
        const stockResult = await manager
          .createQueryBuilder()
          .update(Book)
          .set({
            stock: () => '"stock" - :quantity',
            isAvailable: () => '("stock" - :quantity) > 0',
          })
          .where('id = :bookId', { bookId: item.bookId })
          .andWhere('stock >= :quantity', { quantity: item.quantity })
          .setParameters({ quantity: item.quantity })
          .execute();

        if (stockResult.affected !== 1) {
          throw new BadRequestException(
            `Stok buku "${book.title}" tidak mencukupi`,
          );
        }

        const price = Number(book.price);
        const subtotal = Math.round(price * item.quantity * 100) / 100;
        totalAmount += subtotal;

        // 4. simpan detail pesanan (snapshot harga saat checkout)
        const orderItem = manager.create(OrderItem, {
          order: savedOrder,
          book,
          quantity: item.quantity,
          price,
          subtotal,
        });
        await manager.save(orderItem);
      }

      // 5. update total pesanan
      savedOrder.totalAmount = Math.round(totalAmount * 100) / 100;
      await manager.save(savedOrder);

      return savedOrder.id;
    });

    return this.findOne(orderId);
  }

  async updateStatus(id: string, dto: UpdateOrderStatusDto): Promise<Order> {
    const order = await this.findOne(id);

    // cek alur status
    if (!ORDER_FLOW[order.status]?.includes(dto.status)) {
      throw new BadRequestException(
        `Status pesanan tidak dapat diubah dari "${order.status}" ke "${dto.status}"`,
      );
    }

    // status pesanan harus sesuai dengan pembayaran & pengiriman
    if (dto.status === 'paid' && order.payment?.status !== 'paid') {
      throw new BadRequestException(
        'Pesanan belum dapat berstatus paid: pembayaran belum berhasil',
      );
    }
    if (dto.status === 'shipped' && order.shipment?.status !== 'shipped') {
      throw new BadRequestException(
        'Pesanan belum dapat berstatus shipped: pengiriman belum dikirim',
      );
    }
    if (dto.status === 'completed' && order.shipment?.status !== 'delivered') {
      throw new BadRequestException(
        'Pesanan belum dapat berstatus completed: pesanan belum diterima',
      );
    }

    await this.dataSource.transaction(async (manager) => {
      // pesanan dibatalkan -> kembalikan stok setiap buku secara atomik
      if (dto.status === 'cancelled') {
        for (const item of order.items) {
          await manager
            .createQueryBuilder()
            .update(Book)
            .set({
              stock: () => '"stock" + :quantity',
              isAvailable: () => '("stock" + :quantity) > 0',
            })
            .where('id = :bookId', { bookId: item.book.id })
            .setParameters({ quantity: item.quantity })
            .execute();
        }
      }

      await manager.update(Order, { id }, { status: dto.status });
    });

    return this.findOne(id);
  }

  // ---------- helper ----------

  private generateOrderNumber(): string {
    const date = new Date().toISOString().slice(0, 10).replaceAll('-', '');
    const random = Math.floor(100000 + Math.random() * 900000);
    return `ORD-${date}-${random}`;
  }
}
