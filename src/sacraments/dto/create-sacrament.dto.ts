import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { SacramentType } from '../../entities/sacrament.entity';

export { SacramentType };

/** Field names match the Sacrament entity (the register). */
export class CreateSacramentDto {
  @ApiProperty({ enum: SacramentType })
  @IsEnum(SacramentType)
  type: SacramentType;

  @ApiProperty({ description: 'Date of the service' })
  @IsDateString()
  date: string;

  @ApiPropertyOptional({ description: 'Defaults to the member’s parish, or your own' })
  @IsOptional()
  @IsUUID()
  parishId?: string;

  @ApiPropertyOptional({ description: 'Registered member; leave empty for non-members' })
  @IsOptional()
  @IsUUID()
  memberId?: string;

  @ApiPropertyOptional({ description: 'Required when memberId is not given' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  memberName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  memberDateOfBirth?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional({ description: 'Officiating clergy (fills clergyName and clergyRank)' })
  @IsOptional()
  @IsUUID()
  clergyId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  clergyName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  clergyRank?: string;

  @ApiPropertyOptional({ description: 'Generated if omitted' })
  @IsOptional()
  @IsString()
  certificateNumber?: string;

  // Baptism
  @ApiPropertyOptional() @IsOptional() @IsString() fatherName?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() motherName?: string;
  @ApiPropertyOptional({ description: 'Comma-separated' }) @IsOptional() @IsString() godparentNames?: string;

  // Confirmation
  @ApiPropertyOptional() @IsOptional() @IsString() sponsorName?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() confirmationName?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() baptismDate?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() baptismParish?: string;

  // Marriage
  @ApiPropertyOptional() @IsOptional() @IsUUID() spouseId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() spouseName?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() spouseDateOfBirth?: string;
  @ApiPropertyOptional({ description: 'Comma-separated' }) @IsOptional() @IsString() witnessNames?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() civilMarriageNumber?: string;

  // Funeral
  @ApiPropertyOptional() @IsOptional() @IsDateString() deathDate?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() burialPlace?: string;

  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string;
}
