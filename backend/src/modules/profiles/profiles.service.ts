import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../../common/prisma/prisma.service';
import { DOMAIN_EVENTS } from '../../common/constants/queues.constants';
import { PhotoStorageService } from './photo-storage.service';
import { EditProfileDto } from './dto/profiles.dto';

@Injectable()
export class ProfilesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly photoStorage: PhotoStorageService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async getProfile(username: string, currentUserId?: string) {
    const user = await this.prisma.user.findUnique({
      where: { username: username.toLowerCase() },
      include: {
        photos: { orderBy: { createdAt: 'desc' } },
        _count: {
          select: {
            followers: true,
            following: true,
            hostedActivities: true,
            attendances: true,
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException(`Profile '${username}' not found`);
    }

    let isFollowing = false;
    if (currentUserId && currentUserId !== user.id) {
      const follow = await this.prisma.userFollowing.findUnique({
        where: { observerId_targetId: { observerId: currentUserId, targetId: user.id } },
      });
      isFollowing = Boolean(follow);
    }

    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      bio: user.bio,
      imageUrl: user.imageUrl,
      roles: user.roles,
      followersCount: user._count.followers,
      followingCount: user._count.following,
      hostedCount: user._count.hostedActivities,
      attendingCount: user._count.attendances,
      isFollowing,
      photos: user.photos.map((p) => ({
        id: p.id,
        url: p.url,
        isMain: p.isMain,
      })),
    };
  }

  async editProfile(userId: string, dto: EditProfileDto) {
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        displayName: dto.displayName.trim(),
        bio: dto.bio?.trim() ?? null,
      },
    });
    return this.getProfile(updated.username, userId);
  }

  async toggleFollow(targetUsername: string, observerId: string) {
    const target = await this.prisma.user.findUnique({
      where: { username: targetUsername.toLowerCase() },
    });
    if (!target) throw new NotFoundException(`User '${targetUsername}' not found`);
    if (target.id === observerId) {
      throw new BadRequestException('You cannot follow yourself');
    }

    const observer = await this.prisma.user.findUnique({
      where: { id: observerId },
      select: { username: true, displayName: true },
    });

    const existing = await this.prisma.userFollowing.findUnique({
      where: { observerId_targetId: { observerId, targetId: target.id } },
    });

    if (existing) {
      await this.prisma.userFollowing.delete({
        where: { observerId_targetId: { observerId, targetId: target.id } },
      });
      return { following: false };
    }

    await this.prisma.userFollowing.create({
      data: { observerId, targetId: target.id },
    });

    this.eventEmitter.emit(DOMAIN_EVENTS.USER_FOLLOWED, {
      targetUserId: target.id,
      observerUsername: observer?.username || 'member',
      observerDisplayName: observer?.displayName || 'A community member',
    });

    return { following: true };
  }

  async getFollowList(username: string, predicate: 'followers' | 'following', currentUserId?: string) {
    const user = await this.prisma.user.findUnique({
      where: { username: username.toLowerCase() },
      select: { id: true },
    });
    if (!user) throw new NotFoundException(`User '${username}' not found`);

    const rows =
      predicate === 'followers'
        ? await this.prisma.userFollowing.findMany({
            where: { targetId: user.id },
            include: {
              observer: {
                include: { _count: { select: { followers: true, following: true } } },
              },
            },
          })
        : await this.prisma.userFollowing.findMany({
            where: { observerId: user.id },
            include: {
              target: {
                include: { _count: { select: { followers: true, following: true } } },
              },
            },
          });

    const myFollowingIds = currentUserId
      ? new Set(
          (
            await this.prisma.userFollowing.findMany({
              where: { observerId: currentUserId },
              select: { targetId: true },
            })
          ).map((f) => f.targetId),
        )
      : new Set<string>();

    return rows.map((row) => {
      const person = 'observer' in row ? row.observer : row.target;
      return {
        id: person.id,
        username: person.username,
        displayName: person.displayName,
        bio: person.bio,
        imageUrl: person.imageUrl,
        followersCount: person._count.followers,
        followingCount: person._count.following,
        isFollowing: myFollowingIds.has(person.id),
      };
    });
  }

  async getUserActivities(username: string, filter: 'future' | 'past' | 'hosting' = 'future') {
    const user = await this.prisma.user.findUnique({
      where: { username: username.toLowerCase() },
      select: { id: true },
    });
    if (!user) throw new NotFoundException(`User '${username}' not found`);

    const now = new Date();
    const attendances = await this.prisma.activityAttendee.findMany({
      where: {
        userId: user.id,
        ...(filter === 'hosting'
          ? { isHost: true }
          : filter === 'past'
            ? { activity: { date: { lt: now } } }
            : { activity: { date: { gte: now } } }),
      },
      include: { activity: true },
      orderBy: { activity: { date: filter === 'past' ? 'desc' : 'asc' } },
    });

    return attendances.map((a) => ({
      id: a.activity.id,
      slug: a.activity.slug,
      title: a.activity.title,
      category: a.activity.category,
      date: a.activity.date.toISOString(),
      city: a.activity.city,
      venue: a.activity.venue,
      coverImageUrl: a.activity.coverImageUrl,
      priceCents: a.activity.priceCents,
      isCancelled: a.activity.isCancelled,
      isHost: a.isHost,
    }));
  }

  async addPhoto(userId: string, file: Express.Multer.File) {
    if (!file?.buffer) throw new BadRequestException('No image file uploaded');
    const uploaded = await this.photoStorage.uploadImage(file.buffer, 'avatars');

    const existingCount = await this.prisma.photo.count({ where: { userId } });
    const isMain = existingCount === 0;

    const photo = await this.prisma.$transaction(async (tx) => {
      const created = await tx.photo.create({
        data: {
          userId,
          url: uploaded.url,
          publicId: uploaded.publicId,
          isMain,
        },
      });
      if (isMain) {
        await tx.user.update({
          where: { id: userId },
          data: { imageUrl: uploaded.url },
        });
      }
      return created;
    });

    return { id: photo.id, url: photo.url, isMain: photo.isMain };
  }

  async setMainPhoto(userId: string, photoId: string) {
    const photo = await this.prisma.photo.findUnique({ where: { id: photoId } });
    if (!photo) throw new NotFoundException('Photo not found');
    if (photo.userId !== userId) throw new ForbiddenException('Not your photo');

    await this.prisma.$transaction(async (tx) => {
      await tx.photo.updateMany({
        where: { userId, isMain: true },
        data: { isMain: false },
      });
      await tx.photo.update({
        where: { id: photo.id },
        data: { isMain: true },
      });
      await tx.user.update({
        where: { id: userId },
        data: { imageUrl: photo.url },
      });
    });

    return { id: photo.id, url: photo.url, isMain: true };
  }

  async deletePhoto(userId: string, photoId: string) {
    const photo = await this.prisma.photo.findUnique({ where: { id: photoId } });
    if (!photo) throw new NotFoundException('Photo not found');
    if (photo.userId !== userId) throw new ForbiddenException('Not your photo');
    if (photo.isMain) {
      throw new BadRequestException('Cannot delete your main profile photo');
    }

    await this.photoStorage.deleteImage(photo.publicId);
    await this.prisma.photo.delete({ where: { id: photo.id } });
    return { deleted: true };
  }

  async getStoredPhoto(photoId: string) {
    const stored = await this.prisma.storedPhoto.findUnique({ where: { id: photoId } });
    if (!stored) throw new NotFoundException('Image not found');
    return stored;
  }
}
