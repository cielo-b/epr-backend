import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { DataRequestStatus, DataRequestType } from '../../entities/data-request.entity';

export class CreateDataRequestDto {
  @ApiProperty({ enum: DataRequestType }) @IsEnum(DataRequestType) type: DataRequestType;
  @ApiProperty() @IsString() @MinLength(5) @MaxLength(2000) details: string;
}

export class HandleDataRequestDto {
  @ApiProperty({ enum: DataRequestStatus }) @IsEnum(DataRequestStatus) status: DataRequestStatus;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(4000) response?: string;
}
