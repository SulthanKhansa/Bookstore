import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Book } from '../book/book.entity.js';
import { Customer } from '../customers/entities/customer.entity.js';
import { OrderItem } from '../order_items/entities/order-item.entity.js';
import { Payment } from '../payments/entities/payment.entity.js';
import { Shipment } from '../shipments/entities/shipment.entity.js';
import { Order } from './entities/order.entity.js';
import { OrdersController } from './orders.controller.js';
import { OrdersService } from './orders.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Order,
      Customer,
      Book,
      OrderItem,
      Payment,
      Shipment,
    ]),
  ],
  controllers: [OrdersController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}
