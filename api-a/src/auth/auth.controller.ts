import { Body, Controller, Post } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import {
  ForgotPasswordDto,
  LoginDto,
  PasswordRecoveryDto,
  RegisterDto,
} from './dto/auth-dto.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  register(@Body() data: RegisterDto) {
    return this.authService.register(data);
  }

  @Post('login')
  login(@Body() data: LoginDto) {
    return this.authService.login(data);
  }

  @Post('forgot-password')
  forgotPassword(@Body() data: ForgotPasswordDto) {
    return this.authService.forgotPassword(data);
  }

  @Post('password-recovery')
  passwordRecovery(@Body() data: PasswordRecoveryDto) {
    return this.authService.passwordRecovery(data);
  }
}
