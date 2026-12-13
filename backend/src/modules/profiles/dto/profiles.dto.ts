import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class EditProfileDto {
  @ApiProperty({ example: 'Maya Lin' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  displayName!: string;

  @ApiPropertyOptional({ example: 'Principal Systems Engineer & NestJS enthusiast.' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  bio?: string;
}
