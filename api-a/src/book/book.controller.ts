import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { Book } from './book.entity.js';
import { BookService } from './book.service.js';
import { CreateBookDto } from './dto/create-book-dto.js';

@Controller('books')
export class BookController {
  constructor(private readonly bookService: BookService) {}

  @Get()
  findAll(): Book[] {
    return this.bookService.findAll();
  }

  @Post()
  create(@Body() data: CreateBookDto): string {
    return this.bookService.create(data);
  }

  @Put(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() data: CreateBookDto,
  ): Book {
    return this.bookService.update(id, data);
  }

  @Patch(':id')
  updatePartial(
    @Param('id', ParseIntPipe) id: number,
    @Body() data: Partial<CreateBookDto>,
  ): Book {
    return this.bookService.update(id, data);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number): void {
    this.bookService.remove(id);
  }
}
