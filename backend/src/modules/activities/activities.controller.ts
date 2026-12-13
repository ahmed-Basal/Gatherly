import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { AuthenticatedUser, CurrentUser, Public, Roles } from '../../common/decorators/auth.decorators';
import { ApiResponseDto } from '../../common/dto/api-response.dto';
import { MAX_IMAGE_BYTES } from '../../common/utils/magic-bytes.util';
import { ActivitiesService } from './activities.service';
import {
  ActivityListQueryDto,
  CreateActivityDto,
  UpdateActivityDto,
} from './dto/activities.dto';

@ApiTags('Activities & Discovery')
@Controller('api')
export class ActivitiesController {
  constructor(private readonly activitiesService: ActivitiesService) {}

  @Public()
  @Get('home')
  @ApiOperation({ summary: 'Get home showcase stats, featured events, categories, and cities' })
  async getHome(@CurrentUser() user?: AuthenticatedUser) {
    const data = await this.activitiesService.getHomePageData(user?.userId);
    return ApiResponseDto.ok(data);
  }

  @Public()
  @Get('activities')
  @ApiOperation({ summary: 'Discover events with search, category, city, pricing, and pagination' })
  async list(@Query() query: ActivityListQueryDto, @CurrentUser() user?: AuthenticatedUser) {
    const result = await this.activitiesService.list(query, user?.userId);
    return ApiResponseDto.ok(result);
  }

  @Public()
  @Get('activities/:id')
  @ApiOperation({ summary: 'Get event details by UUID or slug' })
  async getDetails(@Param('id') id: string, @CurrentUser() user?: AuthenticatedUser) {
    const activity = await this.activitiesService.getDetails(id, user?.userId);
    return ApiResponseDto.ok(activity);
  }

  @ApiBearerAuth()
  @Roles(Role.Organizer, Role.Admin)
  @Post('activities')
  @ApiOperation({ summary: 'Create a new event (Organizer or Admin)' })
  async create(@Body() dto: CreateActivityDto, @CurrentUser() user: AuthenticatedUser) {
    const created = await this.activitiesService.create(dto, user);
    return ApiResponseDto.ok(created, 'Event created');
  }

  @ApiBearerAuth()
  @Roles(Role.Organizer, Role.Admin)
  @Put('activities/:id')
  @ApiOperation({ summary: 'Update event with advisory-locked capacity validation' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateActivityDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const updated = await this.activitiesService.update(id, dto, user);
    return ApiResponseDto.ok(updated, 'Event updated');
  }

  @ApiBearerAuth()
  @Roles(Role.Organizer, Role.Admin)
  @Delete('activities/:id')
  @ApiOperation({ summary: 'Delete an event (Host or Admin)' })
  async delete(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    const result = await this.activitiesService.delete(id, user);
    return ApiResponseDto.ok(result, 'Event deleted');
  }

  @ApiBearerAuth()
  @Post('activities/:id/attend')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Toggle RSVP / FIFO Waitlist (or cancel/reactivate if Host)' })
  async toggleAttendance(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    const result = await this.activitiesService.toggleAttendance(id, user);
    return ApiResponseDto.ok(result);
  }

  @ApiBearerAuth()
  @Roles(Role.Organizer, Role.Admin)
  @Post('activities/:id/cover')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_IMAGE_BYTES } }))
  @ApiOperation({ summary: 'Upload event cover image (Cloudinary or PostgreSQL fallback)' })
  async uploadCover(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const result = await this.activitiesService.uploadCover(id, file, user);
    return ApiResponseDto.ok(result, 'Event cover updated');
  }
}
