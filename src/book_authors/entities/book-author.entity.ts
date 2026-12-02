import { Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { Author } from '../../author/entities/author.entity.js';
import { Book } from '../../book/book.entity.js';

@Entity({ name: 'book_authors' })
export class BookAuthor {
  @PrimaryColumn({ type: 'int', name: 'book_id' })
  bookId: number;

  @PrimaryColumn({ type: 'int', name: 'author_id' })
  authorId: number;

  @ManyToOne(() => Book, (book) => book.bookAuthors, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'book_id' })
  book: Relation<Book>;

  @ManyToOne(() => Author, (author) => author.bookAuthors, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'author_id' })
  author: Relation<Author>;
}
