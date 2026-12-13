import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Logger, OnModuleDestroy } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import Redis from 'ioredis';
import { RedisService } from '../../common/redis/redis.service';
import { CommentsService } from './comments.service';

interface SocketUserData {
  userId?: string;
  username?: string;
  displayName?: string;
}

@WebSocketGateway({
  namespace: '/comments',
  cors: { origin: true, credentials: true },
})
export class CommentsGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect, OnModuleDestroy
{
  private readonly logger = new Logger(CommentsGateway.name);
  private pubClient?: Redis;
  private subClient?: Redis;

  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly commentsService: CommentsService,
    private readonly redis: RedisService,
  ) {}

  afterInit(server: Server): void {
    try {
      this.pubClient = this.redis.client.duplicate();
      this.subClient = this.redis.client.duplicate();
      this.pubClient.on('error', (err) => this.logger.warn(`Socket.IO Redis pub error: ${err.message}`));
      this.subClient.on('error', (err) => this.logger.warn(`Socket.IO Redis sub error: ${err.message}`));
      // Bind Redis adapter to root Socket.IO server for multi-instance broadcast parity
      const io = (server as unknown as { server?: Server }).server ?? server;
      io.adapter(createAdapter(this.pubClient, this.subClient));
      this.logger.log('Socket.IO /comments gateway configured with Redis Adapter');
    } catch (err) {
      this.logger.warn(`Socket.IO Redis adapter skipped: ${(err as Error).message}`);
    }
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.allSettled([this.pubClient?.quit(), this.subClient?.quit()]);
  }

  async handleConnection(client: Socket): Promise<void> {
    const ticket =
      (client.handshake.auth?.ticket as string | undefined) ||
      (client.handshake.query?.ticket as string | undefined);
    const activityId = client.handshake.query?.activityId as string | undefined;

    if (ticket) {
      const identity = await this.redis.redeemRealtimeTicket<SocketUserData>('comments', ticket);
      if (identity?.userId) {
        client.data = identity;
      }
    }

    if (activityId) {
      await client.join(`activity:${activityId}`);
      const history = await this.commentsService.listComments(activityId);
      client.emit('LoadComments', history);
    }
  }

  handleDisconnect(client: Socket): void {
    this.logger.debug(`Socket ${client.id} disconnected from /comments`);
  }

  @SubscribeMessage('JoinActivity')
  async handleJoinActivity(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { activityId: string },
  ) {
    if (!payload?.activityId) return;
    await client.join(`activity:${payload.activityId}`);
    const history = await this.commentsService.listComments(payload.activityId);
    client.emit('LoadComments', history);
  }

  @SubscribeMessage('SendComment')
  async handleSendComment(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { activityId: string; body: string },
  ) {
    const user = client.data as SocketUserData | undefined;
    if (!user?.userId) {
      client.emit('CommentError', { message: 'Authentication required to post comments' });
      return;
    }

    const cleanBody = payload?.body?.trim();
    if (!payload?.activityId || !cleanBody || cleanBody.length > 2000) {
      client.emit('CommentError', { message: 'Comment must be between 1 and 2000 characters' });
      return;
    }

    const comment = await this.commentsService.createComment(
      payload.activityId,
      user.userId,
      cleanBody,
    );

    this.server.to(`activity:${payload.activityId}`).emit('ReceiveComment', comment);
  }

  broadcastComment(activityId: string, comment: unknown): void {
    this.server?.to(`activity:${activityId}`).emit('ReceiveComment', comment);
  }
}
