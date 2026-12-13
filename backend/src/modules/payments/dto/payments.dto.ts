import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CheckInTicketDto {
  @ApiProperty({ example: 'GATHERLY-DEMO-2026' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  checkInCode!: string;
}
