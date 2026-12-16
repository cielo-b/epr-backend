import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, IsUUID, Matches, MaxLength, MinLength } from 'class-validator';
import { ShareRole, ShareTarget } from '../../entities/drive-share.entity';

/** No slashes or control characters: names are shown, never used as paths. */
const NAME = /^[^\\/\u0000-\u001f]+$/;

export class CreateFolderDto {
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(200) @Matches(NAME, { message: 'Names cannot contain slashes' }) name: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() parentId?: string | null;
}

export class UpdateItemDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(1) @MaxLength(200) @Matches(NAME, { message: 'Names cannot contain slashes' }) name?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() parentId?: string | null;
}

export class ShareDto {
  @ApiProperty({ enum: ShareTarget }) @IsEnum(ShareTarget) targetType: ShareTarget;
  @ApiProperty() @IsUUID() targetId: string;
  @ApiPropertyOptional({ enum: ShareRole }) @IsOptional() @IsEnum(ShareRole) role?: ShareRole;
}
