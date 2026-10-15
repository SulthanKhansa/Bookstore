import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { BookController } from './book/book.controller.js';
import { BookService } from './book/book.service.js';
import { AuthModule } from './auth/auth.module.js';

@Module({
  imports: [AuthModule],
  controllers: [AppController, BookController],
  providers: [AppService, BookService],
})
export class AppModule {}
