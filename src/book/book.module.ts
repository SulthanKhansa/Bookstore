import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Author } from '../author/entities/author.entity.js';
import { Category } from '../categories/entities/category.entity.js';
import { Publisher } from '../publishers/entities/publisher.entity.js';
import { BookController } from './book.controller.js';
import { Book } from './book.entity.js';
import { BookService } from './book.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Book, Category, Publisher, Author])],
  controllers: [BookController],
  providers: [BookService],
  exports: [BookService],
})
export class BookModule {}
