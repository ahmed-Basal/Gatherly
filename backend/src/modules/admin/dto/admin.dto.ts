import { ApiProperty } from '@nestjs/swagger';
import { IsEmail } from 'class-validator';

export class SendTestEmailDto {
  @ApiProperty({ example: 'admin@gatherly.dev' })
  @IsEmail()
  to!: string;
}
