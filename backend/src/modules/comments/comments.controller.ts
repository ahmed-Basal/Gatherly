import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthenticatedUser, CurrentUser, Public } from '../../common/decorators/auth.decorators';
import { ApiResponseDto } from '../../common/dto/api-response.dto';
import { PostCommentDto } from './dto/comments.dto';
import { CommentsService } from './comments.service';
import { CommentsGateway } from './comments.gateway';

@ApiTags('Comments & Real-Time Q&A')
@Controller('api')
export class CommentsController {
  constructor(
    private readonly commentsService: CommentsService,
    private readonly commentsGateway: CommentsGateway,
  ) {}

  @Public()
  @Get('activities/:activityId/comments')
  @ApiOperation({ summary: 'List Q&A comments for an event' })
  async list(@Param('activityId') activityId: string) {
    const comments = await this.commentsService.listComments(activityId);
    return ApiResponseDto.ok(comments);
  }

  @ApiBearerAuth()
  @Post('activities/:activityId/comments')
  @ApiOperation({ summary: 'Post a Q&A comment (also broadcasts over Socket.IO)' })
  async postComment(
    @Param('activityId') activityId: string,
    @Body() dto: PostCommentDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const comment = await this.commentsService.createComment(activityId, user.userId, dto.body);
    this.commentsGateway.broadcastComment(activityId, comment);
    return ApiResponseDto.ok(comment, 'Comment posted');
  }

  @ApiBearerAuth()
  @Post('comments/ticket')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Issue 30s single-use opaque ticket for Socket.IO /comments' })
  async issueTicket(@CurrentUser() user: AuthenticatedUser) {
    const ticket = await this.commentsService.issueTicket(user);
    return ApiResponseDto.ok(ticket);
  }
}
