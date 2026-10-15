import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import {
  ForgotPasswordDto,
  LoginDto,
  PasswordRecoveryDto,
  RegisterDto,
} from './dto/auth-dto.js';
import { User } from './entities/users-entity.js';

@Injectable()
export class AuthService {
  private users: User[] = [];
  private resetTokens = new Map<string, number>();
  private nextId = 1;

  register(data: RegisterDto): string {
    if (this.users.some((u) => u.username === data.username)) {
      throw new ConflictException('Username sudah terdaftar');
    }
    this.users.push({
      id: this.nextId++,
      name: data.name,
      username: data.username,
      password: data.password,
    });
    return 'user berhasil didaftarkan';
  }

  login(data: LoginDto): { accessToken: string } {
    const user = this.users.find((u) => u.username === data.username);
    if (!user || user.password !== data.password) {
      throw new UnauthorizedException('Username atau password salah');
    }
    return { accessToken: `token-${user.id}` };
  }

  forgotPassword(data: ForgotPasswordDto): { message: string; token: string } {
    const user = this.users.find((u) => u.username === data.username);
    if (!user) {
      return { message: 'Jika email terdaftar, link reset dikirim', token: '' };
    }
    const token = `reset-${user.id}-${Date.now()}`;
    this.resetTokens.set(token, user.id);
    return { message: 'Link reset password dikirim', token };
  }

  passwordRecovery(data: PasswordRecoveryDto): { message: string } {
    const userId = this.resetTokens.get(data.token);
    if (userId === undefined) {
      throw new BadRequestException('Token tidak valid atau kedaluwarsa');
    }
    const user = this.users.find((u) => u.id === userId);
    if (!user) {
      throw new BadRequestException('Token tidak valid atau kedaluwarsa');
    }
    user.password = data.newPassword;
    this.resetTokens.delete(data.token);
    return { message: 'Password berhasil diubah' };
  }
}
