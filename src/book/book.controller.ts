import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { Book } from './book.entity.js';
import { BookService } from './book.service.js';
import { CreateBookDto } from './dto/create-book.dto.js';
import { FindBooksQueryDto } from './dto/find-books-query.dto.js';
import { UpdateBookDto } from './dto/update-book.dto.js';

@Controller('books')
export class BookController {
  constructor(private readonly bookService: BookService) {}

  // GET /books?search=&categoryId=&publisherId=&isAvailable=
  @Get()
  findAll(@Query() query: FindBooksQueryDto): Promise<Book[]> {
    return this.bookService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number): Promise<Book> {
    return this.bookService.findOne(id);
  }

  @Post()
  create(@Body() data: CreateBookDto): Promise<Book> {
    return this.bookService.create(data);
  }

  @Put(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() data: CreateBookDto,
  ): Promise<Book> {
    return this.bookService.update(id, data);
  }

  @Patch(':id')
  updatePartial(
    @Param('id', ParseIntPipe) id: number,
    @Body() data: UpdateBookDto,
  ): Promise<Book> {
    return this.bookService.update(id, data);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.bookService.remove(id);
  }
}
