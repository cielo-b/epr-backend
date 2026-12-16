import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize, IsArray, IsBoolean, IsDateString, IsEnum, IsInt, IsOptional, IsString, IsUUID, Matches,
  MaxLength, Min, ValidateNested,
} from 'class-validator';
import { WebEntryKind } from '../../entities/web-entry.entity';

/** Our own uploads, or an https address. */
export const SAFE_URL = /^(\/uploads\/[\w./-]+|https:\/\/[^\s<>"']+)$/;
const SAFE_LINK = /^(\/[^\s<>"']*|https?:\/\/[^\s<>"']+|mailto:[^\s<>"']+|tel:[+\d ]+)$/;

export class WebTextDto {
  @IsOptional() @IsString() @MaxLength(100_000)
  en?: string;

  @IsOptional() @IsString() @MaxLength(100_000)
  fr?: string;

  @IsOptional() @IsString() @MaxLength(100_000)
  rw?: string;
}

export class CreateWebEntryDto {
  @ApiProperty({ enum: WebEntryKind })
  @IsEnum(WebEntryKind)
  kind: WebEntryKind;

  @ApiProperty({ type: WebTextDto })
  @ValidateNested() @Type(() => WebTextDto)
  title: WebTextDto;

  @ApiPropertyOptional({ type: WebTextDto })
  @IsOptional() @ValidateNested() @Type(() => WebTextDto)
  summary?: WebTextDto;

  @ApiPropertyOptional({ type: WebTextDto, description: 'Markdown' })
  @IsOptional() @ValidateNested() @Type(() => WebTextDto)
  body?: WebTextDto;

  @ApiPropertyOptional()
  @IsOptional() @Matches(SAFE_URL, { message: 'Use an uploaded picture or an https address' })
  imageUrl?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional() @IsArray() @ArrayMaxSize(200) @Matches(SAFE_URL, { each: true, message: 'Use an uploaded picture or an https address' })
  images?: string[];

  @ApiPropertyOptional()
  @IsOptional() @Matches(SAFE_LINK, { message: 'Enter a web address that starts with https://' })
  linkUrl?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString() @MaxLength(120)
  section?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsUUID()
  presbyteryId?: string;

  @ApiPropertyOptional()
  @IsOptional() @Type(() => Number) @IsInt() @Min(0)
  sortOrder?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsBoolean()
  published?: boolean;

  @ApiPropertyOptional()
  @IsOptional() @IsDateString()
  publishedAt?: string;

  @ApiPropertyOptional({ description: 'Address on the old site (importer only)' })
  @IsOptional() @IsString() @MaxLength(500)
  sourceUrl?: string;
}

export class UpdateWebEntryDto extends PartialType(CreateWebEntryDto) {}

export class SiteSocialDto {
  @IsOptional() @Matches(SAFE_LINK) facebook?: string;
  @IsOptional() @Matches(SAFE_LINK) twitter?: string;
  @IsOptional() @Matches(SAFE_LINK) youtube?: string;
  @IsOptional() @Matches(SAFE_LINK) instagram?: string;
}

/** Texts and contact details shown on every page of the website. */
export class SiteSettingsDto {
  @IsOptional() @ValidateNested() @Type(() => WebTextDto) tagline?: WebTextDto;
  @IsOptional() @ValidateNested() @Type(() => WebTextDto) heroTitle?: WebTextDto;
  @IsOptional() @ValidateNested() @Type(() => WebTextDto) heroText?: WebTextDto;
  @IsOptional() @ValidateNested() @Type(() => WebTextDto) footerText?: WebTextDto;
  @IsOptional() @IsString() @MaxLength(300) address?: string;
  @IsOptional() @IsString() @MaxLength(60) phone?: string;
  @IsOptional() @IsString() @MaxLength(120) email?: string;
  @IsOptional() @IsString() @MaxLength(300) postalAddress?: string;
  @IsOptional() @Matches(SAFE_URL) heroImageUrl?: string;
  @IsOptional() @Matches(SAFE_URL) logoUrl?: string;
  @IsOptional() @IsBoolean() showLiveFigures?: boolean;
  @IsOptional() @ValidateNested() @Type(() => SiteSocialDto) social?: SiteSocialDto;
}

export class ContactMessageDto {
  @IsString() @MaxLength(120) name: string;
  @Matches(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, { message: 'Enter a valid email address' }) @MaxLength(160) email: string;
  @IsOptional() @IsString() @MaxLength(40) phone?: string;
  @IsOptional() @IsString() @MaxLength(200) subject?: string;
  @IsString() @MaxLength(5000) message: string;
  /** Left empty by people; bots fill it in. */
  @IsOptional() @IsString() @MaxLength(200) website?: string;
}

export class NewsletterDto {
  @Matches(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, { message: 'Enter a valid email address' }) @MaxLength(160) email: string;
  @IsOptional() @IsString() @MaxLength(200) website?: string;
}

export class MarkHandledDto {
  @IsBoolean() handled: boolean;
}
