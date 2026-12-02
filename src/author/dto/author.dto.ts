import { PartialType } from '@nestjs/mapped-types';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateAuthorDto {
  @IsString()
  @IsNotEmpty({ message: 'Nama penulis tidak boleh kosong' })
  @MaxLength(150)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  foto?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  alamat?: string;
}

export class UpdateAuthorDto extends PartialType(CreateAuthorDto) {}
