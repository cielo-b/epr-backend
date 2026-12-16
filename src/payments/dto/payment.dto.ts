import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsNumber, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min } from 'class-validator';
import { ContributionType } from '../../entities/contribution.entity';

/** Rwandan mobile numbers: 07XXXXXXXX, 2507XXXXXXXX or +2507XXXXXXXX (spaces allowed). */
export const RW_MOBILE = /^(\+?250|0)7[2389]\d{7}$/;
export const normalisePhone = (v: unknown) => (typeof v === 'string' ? v.replace(/[\s-]/g, '') : v);
export const toE164 = (p: string) => `+250${p.replace(/^(\+?250|0)/, '')}`;

export class GiveDto {
  @ApiProperty() @IsNumber({ maxDecimalPlaces: 0 }) @Min(100) @Max(5_000_000) amount: number;
  @ApiProperty({ enum: ContributionType }) @IsEnum(ContributionType) type: ContributionType;
  @ApiProperty({ example: '0788123456' })
  @Transform(({ value }) => normalisePhone(value))
  @Matches(RW_MOBILE, { message: 'Enter an MTN or Airtel number, such as 0788 123 456' })
  phone: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(60) fund?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) purpose?: string;
}

/** A treasurer asks a member (or any giver) to pay from their phone. */
export class RequestPaymentDto extends GiveDto {
  @ApiPropertyOptional() @IsOptional() @IsUUID() memberId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(120) payerName?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() parishId?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() presbyteryId?: string;
}
