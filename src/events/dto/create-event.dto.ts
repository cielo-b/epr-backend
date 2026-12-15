import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsDateString, IsEnum, IsInt, IsNumber, IsOptional, IsString, IsUUID, Min } from 'class-validator';
import { EventStatus, EventType } from '../../entities/event.entity';

export { EventStatus, EventType };

/** Field names match the ChurchEvent entity. */
export class CreateEventDto {
  @ApiProperty() @IsString() title: string;
  @ApiPropertyOptional() @IsOptional() @IsString() description?: string;
  @ApiProperty({ enum: EventType }) @IsEnum(EventType) type: EventType;
  @ApiProperty() @IsDateString() startDate: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() endDate?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() location?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() venue?: string;

  @ApiPropertyOptional({ description: 'Leave all three empty for a church-wide (Synod) event' })
  @IsOptional() @IsUUID() parishId?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() presbyteryId?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() communityId?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isGeneralSynod?: boolean;

  @ApiPropertyOptional() @IsOptional() @IsString() organizerName?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() organizerContact?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() speakerName?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() speakerTitle?: string;
  @ApiPropertyOptional() @IsOptional() @IsArray() @IsString({ each: true }) speakers?: string[];

  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) expectedAttendance?: number;
  @ApiPropertyOptional({ enum: EventStatus }) @IsOptional() @IsEnum(EventStatus) status?: EventStatus;
  @ApiPropertyOptional() @IsOptional() @IsNumber() @Min(0) budget?: number;
  @ApiPropertyOptional() @IsOptional() @IsNumber() @Min(0) actualCost?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() agenda?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() requiresRegistration?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isRecurring?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsString() recurrencePattern?: string;
}

export class RecordAttendanceDto {
  @ApiProperty() @IsInt() @Min(0) actualAttendance: number;
  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string;
}
