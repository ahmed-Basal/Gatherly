import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Request } from 'express';
import { AuthenticatedUser, CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { ApiResponseDto } from '../../common/dto/api-response.dto';
import { AdminService } from './admin.service';
import { SendTestEmailDto } from './dto/admin.dto';

@ApiTags('Admin Command Center')
@ApiBearerAuth()
@Roles(Role.Admin)
@Controller('api/admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Get executive KPIs, city breakdown, recent orders, and events (Admin)' })
  async getDashboard() {
    const data = await this.adminService.getDashboard();
    return ApiResponseDto.ok(data);
  }

  @Post('activities/:id/toggle-cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel or reactivate an event with atomic audit log (Admin)' })
  async toggleCancel(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ) {
    const res = await this.adminService.toggleCancelActivity(id, actor, req.ip);
    return ApiResponseDto.ok(res, res.isCancelled ? 'Event cancelled' : 'Event reactivated');
  }

  @Delete('activities/:id')
  @ApiOperation({ summary: 'Permanently delete an event with atomic audit log (Admin)' })
  async deleteActivity(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ) {
    const res = await this.adminService.deleteActivityAsAdmin(id, actor, req.ip);
    return ApiResponseDto.ok(res, 'Event deleted');
  }

  @Post('email/test')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send a live test email through Brevo or Mailpit SMTP (Admin)' })
  async sendTestEmail(
    @Body() dto: SendTestEmailDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ) {
    const res = await this.adminService.sendTestEmail(dto.to, actor, req.ip);
    return ApiResponseDto.ok(res, 'Test email dispatched');
  }
}
