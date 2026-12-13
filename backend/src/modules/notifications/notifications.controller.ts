import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  MessageEvent,
  Param,
  Post,
  Query,
  Sse,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Observable } from 'rxjs';
import { AuthenticatedUser, CurrentUser, Public } from '../../common/decorators/auth.decorators';
import { ApiResponseDto } from '../../common/dto/api-response.dto';
import { NotificationsService } from './notifications.service';

@ApiTags('Notifications & Real-Time SSE')
@Controller('api/notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @ApiBearerAuth()
  @Get()
  @ApiOperation({ summary: 'List notifications for current user' })
  @ApiQuery({ name: 'unreadOnly', required: false, type: Boolean })
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('unreadOnly') unreadOnly?: string,
  ) {
    const data = await this.notificationsService.listForUser(user.userId, unreadOnly === 'true');
    return ApiResponseDto.ok(data);
  }

  @ApiBearerAuth()
  @Post('ticket')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mint 30-second single-use opaque ticket for SSE notifications stream' })
  async issueTicket(@CurrentUser() user: AuthenticatedUser) {
    const ticket = await this.notificationsService.issueSseTicket(user.userId);
    return ApiResponseDto.ok(ticket);
  }

  @Public()
  @Sse('stream')
  @ApiOperation({ summary: 'Server-Sent Events live notification stream (ticket-authenticated)' })
  async stream(@Query('ticket') ticket: string): Promise<Observable<MessageEvent>> {
    const stream = await this.notificationsService.createUserStream(ticket);
    if (!stream) {
      throw new UnauthorizedException('Invalid or expired SSE ticket');
    }
    return stream;
  }

  @ApiBearerAuth()
  @Post(':id/read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark a notification as read' })
  async markRead(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    const res = await this.notificationsService.markRead(user.userId, id);
    return ApiResponseDto.ok(res);
  }

  @ApiBearerAuth()
  @Post('read-all')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark all notifications as read' })
  async markAllRead(@CurrentUser() user: AuthenticatedUser) {
    const res = await this.notificationsService.markAllRead(user.userId);
    return ApiResponseDto.ok(res);
  }
}
