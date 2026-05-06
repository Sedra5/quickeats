import { Controller, Post, Get, Patch, Body, UseGuards, Request, Inject } from '@nestjs/common';
import type { IAuthService } from './interfaces/auth_service.interface';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { ChangePasswordDto } from './dto/change_password.dto';
import { JwtAuthGuard } from './guards/jwt_auth.guard';
import { INJECTION_TOKENS } from '../common/constants/injection_token';

@Controller('auth')
export class AuthController {
  constructor(
    @Inject(INJECTION_TOKENS.AUTH_SERVICE)
    private readonly authService: IAuthService,
  ) {}

  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Post('refresh')
  refresh(@Body('refreshToken') refreshToken: string) {
    return this.authService.refresh(refreshToken);
  }

  @Post('logout')
  @UseGuards(JwtAuthGuard)
  logout(@Body('refreshToken') refreshToken: string) {
    return this.authService.logout(refreshToken);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  getProfile(@Request() req: any) {
    return this.authService.getProfile(req.user.userId);
  }

  @Patch('change-password')
  @UseGuards(JwtAuthGuard)                           
  changePassword(@Request() req: any, @Body() dto: ChangePasswordDto) {
    return this.authService.changePassword(req.user.userId, dto);
  }
}