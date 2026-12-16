import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsString, MinLength, IsEnum, IsOptional, IsBoolean, ValidateNested, IsUUID } from 'class-validator';
import { IsIn, Matches } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '../../entities/user.entity';
import { CreatePermissionDto } from './create-permission.dto';

export class CreateUserDto {
  @ApiProperty({ example: 'john.doe@epr.rw' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'a-long-passphrase', minLength: 8, required: false })
  @IsOptional()
  @IsString()
  @MinLength(8)
  password?: string;

  @ApiProperty({ example: 'John' })
  @IsString()
  firstName: string;

  @ApiProperty({ example: 'Doe' })
  @IsString()
  lastName: string;

  @ApiProperty({ enum: UserRole, example: UserRole.MEMBER })
  @IsEnum(UserRole)
  role: UserRole;

  @ApiProperty({ required: false, default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiProperty({ type: [CreatePermissionDto], required: false })
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => CreatePermissionDto)
  permissions?: CreatePermissionDto[];

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  avatarUrl?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  customRoleId?: string;

  @ApiProperty({ required: false, description: 'Presbytery the user works in' })
  @IsOptional()
  @IsUUID()
  presbyteryId?: string;

  @ApiProperty({ required: false, description: 'Parish the user works in' })
  @IsOptional()
  @IsUUID()
  parishId?: string;

  @ApiProperty({ required: false, description: 'Community the user leads or belongs to' })
  @IsOptional()
  @IsUUID()
  communityId?: string;

  @ApiPropertyOptional({ description: 'Mobile number, for SMS' })
  @IsOptional()
  @Matches(/^\+?[0-9 ]{9,16}$/, { message: 'Enter a valid phone number' })
  phone?: string;

  @ApiPropertyOptional({ description: 'Member record of this person, for the self-service page' })
  @IsOptional()
  @IsUUID()
  memberId?: string | null;

  @ApiPropertyOptional({ enum: ['en', 'fr', 'rw'], description: 'Language of the invitation email and notifications' })
  @IsOptional()
  @IsIn(['en', 'fr', 'rw'])
  preferredLanguage?: 'en' | 'fr' | 'rw';
}
