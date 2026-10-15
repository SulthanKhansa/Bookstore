import { Injectable, NotFoundException } from '@nestjs/common';
import { Book } from './book.entity.js';
import { CreateBookDto } from './dto/create-book-dto.js';

@Injectable()
export class BookService {
  private books: Book[] = [];
  private nextId = 1;

  //mencari semua data buku
  findAll(): Book[] {
    return this.books;
  }

  //mencari data buku berdasarkan id
  findOne(id: number): Book {
    const book = this.books.find((b) => b.id === id);
    if (!book) {
      throw new NotFoundException(`Book #${id} not found`);
    }
    return book;
  }

  //menyimpan data buku baru
  create(data: Partial<CreateBookDto>): string {
    const book: Book = {
      id: this.nextId++,
      title: data.title ?? '',
      author: data.author ?? '',
      isbn: data.isbn ?? '',
      publishedYear: data.publishedYear ?? 0,
      isAvailable: data.isAvailable ?? true,
    };
    this.books.push(book);
    return 'buku berhasil ditambahkan';
  }

  update(id: number, data: Partial<CreateBookDto>): Book {
    const book = this.findOne(id);
    Object.assign(book, data, { id });
    return book;
  }

  remove(id: number): void {
    const index = this.books.findIndex((b) => b.id === id);
    if (index === -1) {
      throw new NotFoundException(`Book #${id} not found`);
    }
    this.books.splice(index, 1);
  }
}
