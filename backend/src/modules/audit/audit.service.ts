import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';

export interface AuditEntryInput {
  action: string;
  actorId?: string | null;
  actorUsername: string;
  entityType: string;
  entityId: string;
  details?: Record<string, unknown>;
  ipAddress?: string | null;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Writes an immutable audit log entry. Pass `tx` from an interactive Prisma transaction
   * so sensitive domain mutations and their audit trail commit atomically.
   */
  async record(
    entry: AuditEntryInput,
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    const db = tx ?? this.prisma;
    await db.auditLog.create({
      data: {
        action: entry.action,
        actorId: entry.actorId ?? null,
        actorUsername: entry.actorUsername,
        entityType: entry.entityType,
        entityId: entry.entityId,
        detailsJson: JSON.stringify(entry.details ?? {}),
        ipAddress: entry.ipAddress ?? null,
      },
    });
  }

  async findAll(params: {
    action?: string;
    actor?: string;
    entityType?: string;
    page?: number;
    pageSize?: number;
  }) {
    const page = Math.max(1, params.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 25));

    const where: Prisma.AuditLogWhereInput = {
      ...(params.action ? { action: { contains: params.action, mode: 'insensitive' } } : {}),
      ...(params.actor ? { actorUsername: { contains: params.actor, mode: 'insensitive' } } : {}),
      ...(params.entityType
        ? { entityType: { equals: params.entityType, mode: 'insensitive' } }
        : {}),
    };

    const [items, totalCount] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return {
      items: items.map((item) => ({
        id: item.id,
        action: item.action,
        actorId: item.actorId,
        actorUsername: item.actorUsername,
        entityType: item.entityType,
        entityId: item.entityId,
        details: safeParseJson(item.detailsJson),
        ipAddress: item.ipAddress,
        createdAt: item.createdAt.toISOString(),
      })),
      page,
      pageSize,
      totalCount,
      totalPages: Math.ceil(totalCount / pageSize),
    };
  }
}

function safeParseJson(raw: string): Record<string, unknown> {
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return {};
  }
}
