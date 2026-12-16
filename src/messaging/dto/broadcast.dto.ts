import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { BroadcastAudience, BroadcastTarget } from '../../entities/broadcast.entity';

export class AudienceDto {
  @ApiProperty({ enum: BroadcastTarget }) @IsEnum(BroadcastTarget) targetType: BroadcastTarget;
  @ApiPropertyOptional() @IsOptional() @IsUUID() targetId?: string;
  @ApiProperty({ enum: BroadcastAudience }) @IsEnum(BroadcastAudience) audience: BroadcastAudience;
}

export class PreviewDto extends AudienceDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(459) text?: string;
}

export class SendBroadcastDto extends AudienceDto {
  /** Three text messages at most. */
  @ApiProperty() @IsString() @MinLength(2) @MaxLength(459) text: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() sms?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() inApp?: boolean;
}
