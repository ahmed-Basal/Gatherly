import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Role } from '@prisma/client';
import { Request } from 'express';
import { AuthenticatedUser, CurrentUser, Public, Roles } from '../../common/decorators/auth.decorators';
import { ApiResponseDto } from '../../common/dto/api-response.dto';
import { AuthService } from './auth.service';
import {
  ForgotPasswordDto,
  LoginDto,
  RefreshTokenDto,
  RegisterDto,
  ResetPasswordDto,
  UpdateUserRolesDto,
  VerifyEmailDto,
} from './dto/auth.dto';

@ApiTags('Authentication & Identity')
@Controller('api')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  @Post('auth/register')
  @ApiOperation({ summary: 'Register a new user account' })
  async register(@Body() dto: RegisterDto, @Req() req: Request) {
    const tokens = await this.authService.register(dto, req.ip, req.headers['user-agent']);
    return ApiResponseDto.ok(tokens, 'Account created successfully');
  }

  @Public()
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @Post('auth/login')
  @ApiOperation({ summary: 'Sign in with email or username and password' })
  async login(@Body() dto: LoginDto, @Req() req: Request) {
    const tokens = await this.authService.login(dto, req.ip, req.headers['user-agent']);
    return ApiResponseDto.ok(tokens);
  }

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @Post('auth/refresh')
  @ApiOperation({ summary: 'Rotate refresh token and obtain fresh access token' })
  async refresh(@Body() dto: RefreshTokenDto, @Req() req: Request) {
    const tokens = await this.authService.refresh(
      dto.refreshToken,
      req.ip,
      req.headers['user-agent'],
    );
    return ApiResponseDto.ok(tokens);
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('auth/logout')
  @ApiOperation({ summary: 'Revoke refresh token session' })
  async logout(@Body() dto: Partial<RefreshTokenDto>) {
    await this.authService.logout(dto.refreshToken);
    return ApiResponseDto.ok({ loggedOut: true });
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('auth/verify-email')
  @ApiOperation({ summary: 'Verify account email via single-use token' })
  async verifyEmail(@Body() dto: VerifyEmailDto) {
    const result = await this.authService.verifyEmail(dto.token);
    return ApiResponseDto.ok(result, 'Email verified successfully');
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @Post('auth/forgot-password')
  @ApiOperation({ summary: 'Request a password reset email' })
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    const result = await this.authService.forgotPassword(dto);
    return ApiResponseDto.ok(result, 'If an account matches that email, a reset link has been sent');
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @Post('auth/reset-password')
  @ApiOperation({ summary: 'Complete password reset and revoke existing sessions' })
  async resetPassword(@Body() dto: ResetPasswordDto) {
    const result = await this.authService.resetPassword(dto);
    return ApiResponseDto.ok(result, 'Password has been reset');
  }

  @ApiBearerAuth()
  @Get('account')
  @ApiOperation({ summary: 'Get authenticated user account details' })
  async getAccount(@CurrentUser() user: AuthenticatedUser) {
    const account = await this.authService.getCurrentAccount(user.userId);
    return ApiResponseDto.ok(account);
  }

  @ApiBearerAuth()
  @Roles(Role.Admin)
  @Get('admin/users')
  @ApiOperation({ summary: 'List all users with roles (Admin only)' })
  @ApiQuery({ name: 'search', required: false })
  async getUsersWithRoles(@Query('search') search?: string) {
    const users = await this.authService.listUsersWithRoles(search);
    return ApiResponseDto.ok(users);
  }

  @ApiBearerAuth()
  @Roles(Role.Admin)
  @Post('admin/users/:username/roles')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update user RBAC roles with protected-owner & self-demotion guards (Admin only)' })
  async updateUserRoles(
    @Param('username') username: string,
    @Body() dto: UpdateUserRolesDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ) {
    const updated = await this.authService.updateUserRoles(username, dto, actor, req.ip);
    return ApiResponseDto.ok(updated, 'User roles updated');
  }
}
