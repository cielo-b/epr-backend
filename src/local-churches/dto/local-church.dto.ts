import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, IsString, IsUUID, MaxLength, Min } from 'class-validator';

export class CreateLocalChurchDto {
  @ApiProperty() @IsString() @MaxLength(160) name: string;
  @ApiProperty() @IsUUID() parishId: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(120) sector?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(120) cell?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(120) village?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() leaderId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(160) leaderName?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(40) leaderPhone?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(80) worshipTime?: string;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(0) seats?: number;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isActive?: boolean;
}

export class UpdateLocalChurchDto extends PartialType(CreateLocalChurchDto) {}
