import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Book } from '../book/book.entity.js';
import { Publisher } from './entities/publisher.entity.js';
import { PublishersController } from './publishers.controller.js';
import { PublishersService } from './publishers.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Publisher, Book])],
  controllers: [PublishersController],
  providers: [PublishersService],
  exports: [PublishersService],
})
export class PublishersModule {}
