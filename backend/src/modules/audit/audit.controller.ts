import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '../../common/decorators/auth.decorators';
import { ApiResponseDto } from '../../common/dto/api-response.dto';
import { AuditService } from './audit.service';

@ApiTags('Admin — Audit Logs')
@ApiBearerAuth()
@Controller('api/admin/audit-logs')
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get()
  @Roles(Role.Admin)
  @ApiOperation({ summary: 'List immutable audit logs (Admin only)' })
  @ApiQuery({ name: 'action', required: false })
  @ApiQuery({ name: 'actor', required: false })
  @ApiQuery({ name: 'entityType', required: false })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, type: Number })
  async getAuditLogs(
    @Query('action') action?: string,
    @Query('actor') actor?: string,
    @Query('entityType') entityType?: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    const result = await this.auditService.findAll({
      action,
      actor,
      entityType,
      page: page ? Number(page) : 1,
      pageSize: pageSize ? Number(pageSize) : 25,
    });
    return ApiResponseDto.ok(result);
  }
}
