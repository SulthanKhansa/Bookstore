import { existsSync } from 'node:fs';
import { DataSource } from 'typeorm';
import { Author } from './author/entities/author.entity.js';
import { BookAuthor } from './book_authors/entities/book-author.entity.js';
import { Book } from './book/book.entity.js';
import { Category } from './categories/entities/category.entity.js';
import { CustomerAddress } from './customer_addresses/entities/customer-address.entity.js';
import { Customer } from './customers/entities/customer.entity.js';
import { OrderItem } from './order_items/entities/order-item.entity.js';
import { Order } from './orders/entities/order.entity.js';
import { Payment } from './payments/entities/payment.entity.js';
import { Publisher } from './publishers/entities/publisher.entity.js';
import { Shipment } from './shipments/entities/shipment.entity.js';
import { User } from './auth/entities/user.entity.js';

if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

export default new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5432),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
  entities: [
    Author,
    Book,
    BookAuthor,
    Category,
    Customer,
    CustomerAddress,
    Order,
    OrderItem,
    Payment,
    Publisher,
    Shipment,
    User,
  ],
  migrations: ['dist/migrations/*.js'],
});
