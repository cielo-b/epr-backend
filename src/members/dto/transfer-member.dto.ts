import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsOptional, IsUUID } from 'class-validator';

export class TransferMemberDto {
  @ApiProperty()
  @IsUUID()
  newParishId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  newCommunityId?: string;
}

export class MarkDeceasedDto {
  @ApiProperty()
  @IsDateString()
  deceasedDate: string;
}
