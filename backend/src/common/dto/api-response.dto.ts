import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ApiResponseDto<T> {
  @ApiProperty({ example: true })
  success!: boolean;

  @ApiPropertyOptional()
  data?: T;

  @ApiPropertyOptional({ example: 'Operation completed successfully' })
  message?: string;

  @ApiPropertyOptional({ type: [String] })
  errors?: string[];

  static ok<T>(data: T, message?: string): ApiResponseDto<T> {
    return { success: true, data, ...(message ? { message } : {}) };
  }

  static fail(message: string, errors?: string[]): ApiResponseDto<never> {
    return { success: false, message, ...(errors?.length ? { errors } : {}) };
  }
}
