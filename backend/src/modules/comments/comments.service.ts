import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { RedisService } from '../../common/redis/redis.service';
import { AuthenticatedUser } from '../../common/decorators/auth.decorators';

@Injectable()
export class CommentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async listComments(activityId: string) {
    const comments = await this.prisma.comment.findMany({
      where: { activityId },
      include: {
        author: {
          select: {
            id: true,
            username: true,
            displayName: true,
            imageUrl: true,
            roles: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    return comments.map((c) => ({
      id: c.id,
      body: c.body,
      activityId: c.activityId,
      createdAt: c.createdAt.toISOString(),
      authorId: c.author.id,
      username: c.author.username,
      displayName: c.author.displayName,
      imageUrl: c.author.imageUrl,
      roles: c.author.roles,
    }));
  }

  async createComment(activityId: string, authorId: string, body: string) {
    const exists = await this.prisma.activity.findUnique({
      where: { id: activityId },
      select: { id: true },
    });
    if (!exists) throw new NotFoundException('Event not found');

    const created = await this.prisma.comment.create({
      data: {
        activityId,
        authorId,
        body: body.trim(),
      },
      include: {
        author: {
          select: {
            id: true,
            username: true,
            displayName: true,
            imageUrl: true,
            roles: true,
          },
        },
      },
    });

    return {
      id: created.id,
      body: created.body,
      activityId: created.activityId,
      createdAt: created.createdAt.toISOString(),
      authorId: created.author.id,
      username: created.author.username,
      displayName: created.author.displayName,
      imageUrl: created.author.imageUrl,
      roles: created.author.roles,
    };
  }

  async issueTicket(user: AuthenticatedUser): Promise<{ ticket: string; expiresInSeconds: number }> {
    const ticket = await this.redis.issueRealtimeTicket(
      'comments',
      {
        userId: user.userId,
        username: user.username,
        displayName: user.displayName,
      },
      30,
    );
    return { ticket, expiresInSeconds: 30 };
  }
}
