import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { Book } from '../book/book.entity.js';
import { Order } from '../orders/entities/order.entity.js';
import { Payment } from '../payments/entities/payment.entity.js';
import {
  CreateOrderItemDto,
  FindOrderItemsQueryDto,
  UpdateOrderItemDto,
} from './dto/order-item.dto.js';
import { OrderItem } from './entities/order-item.entity.js';

@Injectable()
export class OrderItemsService {
  constructor(
    @InjectRepository(OrderItem)
    private readonly orderItemRepository: Repository<OrderItem>,
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,
    @InjectRepository(Book)
    private readonly bookRepository: Repository<Book>,
    @InjectRepository(Payment)
    private readonly paymentRepository: Repository<Payment>,
    private readonly dataSource: DataSource,
  ) {}

  // mencari item pesanan (filter opsional: orderId)
  async findAll(query: FindOrderItemsQueryDto): Promise<OrderItem[]> {
    return this.orderItemRepository.find({
      where: query.orderId ? { order: { id: query.orderId } } : {},
      relations: { book: true },
      withDeleted: true,
    });
  }

  async findOne(id: string): Promise<OrderItem> {
    const item = await this.orderItemRepository.findOne({
      where: { id },
      relations: { order: true, book: true },
      withDeleted: true,
    });

    if (!item) {
      throw new NotFoundException(`Order item dengan id ${id} tidak ditemukan`);
    }

    return item;
  }

  // menambah buku ke pesanan yang masih pending
  async create(dto: CreateOrderItemDto): Promise<OrderItem> {
    await this.checkOrderEditable(dto.orderId);

    const book = await this.bookRepository.findOne({
      where: { id: dto.bookId },
    });
    if (!book) {
      throw new NotFoundException(`Book dengan id ${dto.bookId} tidak ditemukan`);
    }
    if (!book.isAvailable) {
      throw new BadRequestException(`Buku "${book.title}" tidak tersedia`);
    }
    if (book.stock < dto.quantity) {
      throw new BadRequestException(
        `Stok buku "${book.title}" tidak mencukupi (tersisa ${book.stock})`,
      );
    }

    const itemId = await this.dataSource.transaction(async (manager) => {
      // buku yang sama tidak boleh dobel dalam satu pesanan
      const duplicate = await manager.findOne(OrderItem, {
        where: { order: { id: dto.orderId }, book: { id: dto.bookId } },
      });
      if (duplicate) {
        throw new ConflictException(
          'Buku sudah ada di pesanan ini, ubah jumlahnya dengan PATCH /order-items/:id',
        );
      }

      await this.decreaseStock(manager, book.id, dto.quantity);

      const price = Number(book.price); // snapshot harga saat ini
      const saved = await manager.save(
        manager.create(OrderItem, {
          order: { id: dto.orderId },
          book,
          quantity: dto.quantity,
          price,
          subtotal: Math.round(price * dto.quantity * 100) / 100,
        }),
      );
      await this.updateOrderTotal(manager, dto.orderId);
      return saved.id;
    });

    return this.findOne(itemId);
  }

  // mengubah jumlah buku; harga tetap memakai snapshot saat item dibuat
  async update(id: string, dto: UpdateOrderItemDto): Promise<OrderItem> {
    const item = await this.findOne(id);
    await this.checkOrderEditable(item.order.id);

    const diff = dto.quantity - item.quantity;

    await this.dataSource.transaction(async (manager) => {
      if (diff > 0) {
        // jumlah ditambah -> stok harus cukup
        await this.decreaseStock(manager, item.book.id, diff);
      } else if (diff < 0) {
        // jumlah dikurangi -> stok dikembalikan
        await this.increaseStock(manager, item.book.id, -diff);
      }

      await manager.update(
        OrderItem,
        { id },
        {
          quantity: dto.quantity,
          subtotal: Math.round(Number(item.price) * dto.quantity * 100) / 100,
        },
      );
      await this.updateOrderTotal(manager, item.order.id);
    });

    return this.findOne(id);
  }

  // menghapus buku dari pesanan pending, stok dikembalikan
  async remove(id: string): Promise<{ message: string }> {
    const item = await this.findOne(id);
    await this.checkOrderEditable(item.order.id);

    const totalItems = await this.orderItemRepository.count({
      where: { order: { id: item.order.id } },
    });
    if (totalItems <= 1) {
      throw new BadRequestException(
        'Pesanan harus memiliki minimal 1 item. Batalkan pesanan jika tidak jadi membeli',
      );
    }

    await this.dataSource.transaction(async (manager) => {
      await this.increaseStock(manager, item.book.id, item.quantity);
      await manager.delete(OrderItem, { id });
      await this.updateOrderTotal(manager, item.order.id);
    });

    return { message: 'Item pesanan berhasil dihapus' };
  }

  // ---------- helper ----------

  // item hanya boleh diubah selama pesanan pending dan belum ada pembayaran
  private async checkOrderEditable(orderId: string): Promise<void> {
    const order = await this.orderRepository.findOne({
      where: { id: orderId },
    });
    if (!order) {
      throw new NotFoundException(`Order dengan id ${orderId} tidak ditemukan`);
    }
    if (order.status !== 'pending') {
      throw new BadRequestException(
        `Item hanya dapat diubah pada pesanan berstatus pending (status saat ini: ${order.status})`,
      );
    }

    const payment = await this.paymentRepository.findOne({
      where: { order: { id: orderId } },
    });
    if (payment) {
      throw new ConflictException(
        'Pesanan sudah memiliki catatan pembayaran sehingga itemnya tidak dapat diubah',
      );
    }
  }

  // Atomic update: stok hanya berkurang jika masih mencukupi.
  private async decreaseStock(
    manager: EntityManager,
    bookId: number,
    quantity: number,
  ): Promise<void> {
    const result = await manager
      .createQueryBuilder()
      .update(Book)
      .set({
        stock: () => '"stock" - :quantity',
        isAvailable: () => '("stock" - :quantity) > 0',
      })
      .where('id = :bookId', { bookId })
      .andWhere('stock >= :quantity', { quantity })
      .setParameters({ quantity })
      .execute();

    if (result.affected !== 1) {
      throw new BadRequestException('Stok buku tidak mencukupi');
    }
  }

  private async increaseStock(
    manager: EntityManager,
    bookId: number,
    quantity: number,
  ): Promise<void> {
    await manager
      .createQueryBuilder()
      .update(Book)
      .set({
        stock: () => '"stock" + :quantity',
        isAvailable: () => '("stock" + :quantity) > 0',
      })
      .where('id = :bookId', { bookId })
      .setParameters({ quantity })
      .execute();
  }

  // menghitung ulang total pesanan dari jumlah subtotal semua item
  private async updateOrderTotal(
    manager: EntityManager,
    orderId: string,
  ): Promise<void> {
    const items = await manager.find(OrderItem, {
      where: { order: { id: orderId } },
    });
    const total = items.reduce((sum, item) => sum + Number(item.subtotal), 0);

    await manager.update(
      Order,
      { id: orderId },
      { totalAmount: Math.round(total * 100) / 100 },
    );
  }
}
