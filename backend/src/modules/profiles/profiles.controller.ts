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
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { AuthenticatedUser, CurrentUser, Public } from '../../common/decorators/auth.decorators';
import { ApiResponseDto } from '../../common/dto/api-response.dto';
import { MAX_IMAGE_BYTES } from '../../common/utils/magic-bytes.util';
import { EditProfileDto } from './dto/profiles.dto';
import { ProfilesService } from './profiles.service';

@ApiTags('Profiles & Media')
@Controller('api/profiles')
export class ProfilesController {
  constructor(private readonly profilesService: ProfilesService) {}

  @Public()
  @Get('photos/:id/image')
  @ApiOperation({ summary: 'Serve database-stored fallback photo image' })
  async getStoredPhotoImage(@Param('id') id: string, @Res() res: Response) {
    const stored = await this.profilesService.getStoredPhoto(id);
    res.setHeader('Content-Type', stored.contentType);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.send(Buffer.from(stored.data));
  }

  @Public()
  @Get(':username')
  @ApiOperation({ summary: 'Get developer profile by username' })
  async getProfile(
    @Param('username') username: string,
    @CurrentUser() user?: AuthenticatedUser,
  ) {
    const profile = await this.profilesService.getProfile(username, user?.userId);
    return ApiResponseDto.ok(profile);
  }

  @ApiBearerAuth()
  @Put()
  @ApiOperation({ summary: 'Update current user profile display name & bio' })
  async editProfile(@CurrentUser() user: AuthenticatedUser, @Body() dto: EditProfileDto) {
    const profile = await this.profilesService.editProfile(user.userId, dto);
    return ApiResponseDto.ok(profile, 'Profile updated');
  }

  @ApiBearerAuth()
  @Post(':username/follow')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Toggle follow/unfollow for a user' })
  async toggleFollow(
    @Param('username') username: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const result = await this.profilesService.toggleFollow(username, user.userId);
    return ApiResponseDto.ok(result);
  }

  @Public()
  @Get(':username/follow-list')
  @ApiOperation({ summary: 'Get followers or following list for a profile' })
  @ApiQuery({ name: 'predicate', enum: ['followers', 'following'], required: false })
  async getFollowList(
    @Param('username') username: string,
    @Query('predicate') predicate: 'followers' | 'following' = 'followers',
    @CurrentUser() user?: AuthenticatedUser,
  ) {
    const safePredicate = predicate === 'following' ? 'following' : 'followers';
    const list = await this.profilesService.getFollowList(username, safePredicate, user?.userId);
    return ApiResponseDto.ok(list);
  }

  @Public()
  @Get(':username/activities')
  @ApiOperation({ summary: 'Get upcoming, past, or hosted events for a profile' })
  @ApiQuery({ name: 'filter', enum: ['future', 'past', 'hosting'], required: false })
  async getUserActivities(
    @Param('username') username: string,
    @Query('filter') filter: 'future' | 'past' | 'hosting' = 'future',
  ) {
    const validFilter = filter === 'past' || filter === 'hosting' ? filter : 'future';
    const items = await this.profilesService.getUserActivities(username, validFilter);
    return ApiResponseDto.ok(items);
  }

  @ApiBearerAuth()
  @Post('add-photo')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_IMAGE_BYTES } }))
  @ApiOperation({ summary: 'Upload a profile photo (Cloudinary or PostgreSQL fallback)' })
  async addPhoto(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: Express.Multer.File,
  ) {
    const photo = await this.profilesService.addPhoto(user.userId, file);
    return ApiResponseDto.ok(photo, 'Photo uploaded');
  }

  @ApiBearerAuth()
  @Put(':photoId/setMain')
  @ApiOperation({ summary: 'Set main profile photo' })
  async setMainPhoto(
    @CurrentUser() user: AuthenticatedUser,
    @Param('photoId') photoId: string,
  ) {
    const photo = await this.profilesService.setMainPhoto(user.userId, photoId);
    return ApiResponseDto.ok(photo, 'Main photo updated');
  }

  @ApiBearerAuth()
  @Delete(':photoId/photos')
  @ApiOperation({ summary: 'Delete a non-main profile photo' })
  async deletePhoto(
    @CurrentUser() user: AuthenticatedUser,
    @Param('photoId') photoId: string,
  ) {
    const result = await this.profilesService.deletePhoto(user.userId, photoId);
    return ApiResponseDto.ok(result, 'Photo deleted');
  }
}
