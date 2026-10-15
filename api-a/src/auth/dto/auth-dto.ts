import {
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from "class-validator";

export class RegisterDto {
  @IsNotEmpty({ message: "username harus diisi" })
  @IsString({ message: "username harus berupa teks" })
  @MaxLength(20, { message: "username maksimal 20 karakter" })
  username: string;

  @IsNotEmpty({ message: "password harus diisi" })
  @IsString({ message: "password harus berupa teks" })
  @MaxLength(12, { message: "password maksimal 12 karakter" })
  @MinLength(5, { message: "password minimal 5 karakter" })
  password: string;

  @IsOptional()
  @IsString({ message: "name harus berupa teks" })
  @MaxLength(50, { message: "name maksimal 50 karakter" })
  name?: string;
}

export class LoginDto {
  @IsNotEmpty({ message: "username harus diisi" })
  @IsString({ message: "username harus berupa teks" })
  username: string;

  @IsNotEmpty({ message: "password harus diisi" })
  @IsString({ message: "password harus berupa teks" })
  @MaxLength(12, { message: "password maksimal 12 karakter" })
  @MinLength(5, { message: "password minimal 5 karakter" })
  password: string;
}

export class ForgotPasswordDto {
  @IsNotEmpty({ message: "username harus diisi" })
  @IsString({ message: "username harus berupa teks" })
  username: string;
}

export class PasswordRecoveryDto {
  @IsNotEmpty({ message: "token harus diisi" })
  @IsString({ message: "token harus berupa teks" })
  token: string;

  @IsNotEmpty({ message: "new password harus diisi" })
  @IsString({ message: "new password harus berupa teks" })
  @MaxLength(12, { message: "new password maksimal 12 karakter" })
  @MinLength(5, { message: "new password minimal 5 karakter" })
  newPassword: string;
}
