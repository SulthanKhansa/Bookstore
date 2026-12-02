import { Type } from 'class-transformer';
import { IsInt, IsOptional } from 'class-validator';

export class CreateBookAuthorDto {
  @IsInt()
  bookId: number;

  @IsInt()
  authorId: number;
}

export class FindBookAuthorsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  bookId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  authorId?: number;
}
