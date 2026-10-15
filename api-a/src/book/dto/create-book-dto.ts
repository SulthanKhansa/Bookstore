import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from "class-validator";

export class CreateBookDto {
  @IsNotEmpty({ message: "Title harus diisi" })
  @IsString({ message: "Title harus berupa teks" })
  @MaxLength(200, { message: "Title maksimal 200 karakter" })
  title: string;

  @IsNotEmpty({ message: "Author harus diisi" })
  @IsString({ message: "Author harus berupa teks" })
  @MaxLength(100, { message: "Author maksimal 100 karakter" })
  author: string;

  @IsNotEmpty({ message: "ISBN harus diisi" })
  @IsString({ message: "ISBN harus berupa teks" })
  @Matches(/^(?:\d[- ]?){9}[\dX]$|^(?:\d[- ]?){13}$/, {
    message: "ISBN tidak valid (harus 10 atau 13 digit)",
  })
  isbn: string;

  @IsInt({ message: "Published year harus berupa angka bulat" })
  @Min(1450, { message: "Published year minimal 1450" })
  @Max(new Date().getFullYear(), {
    message: "Published year tidak boleh melebihi tahun sekarang",
  })
  publishedYear: number;

  @IsBoolean({ message: "Is available harus true/false" })
  isAvailable: boolean;
}
