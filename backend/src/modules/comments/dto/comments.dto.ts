import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class PostCommentDto {
  @ApiProperty({ example: 'Will the slides and benchmark repo be shared after the talk?' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  body!: string;
}
