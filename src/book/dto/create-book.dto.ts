import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateBookDto {
  @IsNotEmpty({ message: 'Title harus diisi' })
  @IsString({ message: 'Title harus berupa teks' })
  @MaxLength(200, { message: 'Title maksimal 200 karakter' })
  title: string;

  @IsOptional()
  @IsString({ message: 'Author harus berupa teks' })
  @MaxLength(100, { message: 'Author maksimal 100 karakter' })
  author?: string;

  @IsNotEmpty({ message: 'ISBN harus diisi' })
  @IsString({ message: 'ISBN harus berupa teks' })
  @MaxLength(45)
  @Matches(/^(?:\d[- ]?){9}[\dX]$|^(?:\d[- ]?){13}$/, {
    message: 'ISBN tidak valid (harus 10 atau 13 digit)',
  })
  isbn: string;

  @IsOptional()
  @IsInt({ message: 'Published year harus berupa angka bulat' })
  @Min(1450, { message: 'Published year minimal 1450' })
  @Max(new Date().getFullYear(), {
    message: 'Published year tidak boleh melebihi tahun sekarang',
  })
  publishedYear?: number;

  @IsOptional()
  @IsBoolean({ message: 'Is available harus true/false' })
  isAvailable?: boolean;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  price?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  stock?: number;

  @IsOptional()
  @IsUUID()
  categoryId?: string | null;

  @IsOptional()
  @IsUUID()
  publisherId?: string | null;

  // relasi many-to-many ke authors melalui tabel book_authors
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsInt({ each: true })
  authorIds?: number[];
}
