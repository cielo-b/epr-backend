import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEmail, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

/** What members may correct themselves. Names, dates and church records stay with the parish. */
export class UpdateMyContactDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(40) phone?: string;
  @ApiPropertyOptional() @IsOptional() @IsEmail() @MaxLength(160) email?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) address?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(120) sector?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(120) cell?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(120) village?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(120) occupation?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(160) employer?: string;
  @ApiPropertyOptional({ description: 'Stop text messages from the church' }) @IsOptional() @IsBoolean() smsOptOut?: boolean;
}

export class MemberAccountDto {
  @ApiPropertyOptional({ enum: ['en', 'fr', 'rw'] })
  @IsOptional()
  @IsIn(['en', 'fr', 'rw'])
  preferredLanguage?: 'en' | 'fr' | 'rw';
}
