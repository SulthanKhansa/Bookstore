export class RegisterDto {
  email: string;
  password: string;
  name?: string;
}

export class LoginDto {
  email: string;
  password: string;
}

export class ForgotPasswordDto {
  email: string;
}

export class PasswordRecoveryDto {
  token: string;
  newPassword: string;
}
