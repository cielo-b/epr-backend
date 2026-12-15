import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsOptional, IsString, IsUUID } from 'class-validator';

export class TransferClergyDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  newParishId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  newPresbyteryId?: string;

  @ApiProperty({ example: 'Parish Pastor' })
  @IsString()
  newAssignment: string;

  @ApiProperty()
  @IsDateString()
  transferDate: string;
}
