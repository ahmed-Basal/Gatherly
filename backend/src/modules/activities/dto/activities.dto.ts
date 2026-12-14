import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsInt,
  IsLatitude,
  IsLongitude,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateActivityDto {
  @ApiProperty({ example: 'NestJS Production Architecture & Distributed Queues' })
  @IsString()
  @MinLength(3)
  @MaxLength(140)
  title!: string;

  @ApiProperty({ example: 'Deep dive into modular NestJS, Prisma advisory locks, and BullMQ.' })
  @IsString()
  @MinLength(10)
  @MaxLength(4000)
  description!: string;

  @ApiProperty({ example: 'Backend' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  category!: string;

  @ApiProperty({ example: '2027-02-15T18:00:00.000Z' })
  @IsDateString()
  date!: string;

  @ApiProperty({ example: 'London' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  city!: string;

  @ApiProperty({ example: 'Shoreditch Exchange, 35 Kingsland Rd' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  venue!: string;

  @ApiProperty({ example: 51.5273 })
  @Type(() => Number)
  @IsLatitude()
  latitude!: number;

  @ApiProperty({ example: -0.0777 })
  @Type(() => Number)
  @IsLongitude()
  longitude!: number;

  @ApiProperty({ example: 80, minimum: 1, maximum: 50000 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50000)
  maxCapacity!: number;

  @ApiProperty({ example: 0, description: 'Ticket price in cents (0 = free)' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(10000000)
  priceCents!: number;

  @ApiPropertyOptional({ example: 'USD' })
  @IsOptional()
  @IsString()
  @MaxLength(8)
  currency?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  coverImageUrl?: string;
}

export class UpdateActivityDto extends CreateActivityDto {}

export class ActivityListQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  city?: string;

  @ApiPropertyOptional({ enum: ['all', 'free', 'paid'] })
  @IsOptional()
  @IsString()
  pricing?: 'all' | 'free' | 'paid';

  @ApiPropertyOptional({ enum: ['all', 'isGoing', 'isHost'] })
  @IsOptional()
  @IsString()
  filter?: 'all' | 'isGoing' | 'isHost';

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ enum: ['trending', 'soonest', 'price_asc', 'newest'] })
  @IsOptional()
  @IsString()
  sortBy?: 'trending' | 'soonest' | 'price_asc' | 'newest';

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 12 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  pageSize?: number;
}
