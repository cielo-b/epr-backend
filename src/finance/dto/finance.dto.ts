import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsDateString, IsEnum, IsIn, IsInt, IsNumber, IsOptional, IsString, IsUUID, Max, MaxLength, Min, ValidateNested } from 'class-validator';
import { BudgetDirection } from '../../entities/budget.entity';
import { PaymentMethod } from '../../entities/contribution.entity';

export class BudgetLineDto {
  @ApiProperty({ enum: BudgetDirection }) @IsEnum(BudgetDirection) direction: BudgetDirection;
  @ApiProperty() @IsString() @MaxLength(40) category: string;
  @ApiProperty() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(1e12) amount: number;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) note?: string;
}

export class SaveBudgetDto {
  @ApiProperty() @IsInt() @Min(2000) @Max(2100) year: number;
  @ApiPropertyOptional() @IsOptional() @IsUUID() parishId?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() presbyteryId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(2000) notes?: string;
  @ApiProperty({ type: [BudgetLineDto] }) @IsArray() @ArrayMaxSize(100) @ValidateNested({ each: true }) @Type(() => BudgetLineDto) lines: BudgetLineDto[];
}

export class SendRemittanceDto {
  @ApiPropertyOptional({ description: 'Sending parish' }) @IsOptional() @IsUUID() parishId?: string;
  @ApiPropertyOptional({ description: 'Sending presbytery (to the Synod)' }) @IsOptional() @IsUUID() presbyteryId?: string;
  @ApiProperty() @IsInt() @Min(2000) @Max(2100) year: number;
  @ApiProperty() @IsInt() @Min(1) @Max(12) month: number;
  @ApiProperty() @IsNumber({ maxDecimalPlaces: 2 }) @Min(1) @Max(1e12) amount: number;
  @ApiProperty({ enum: PaymentMethod }) @IsEnum(PaymentMethod) method: PaymentMethod;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(100) reference?: string;
  @ApiProperty() @IsDateString() sentDate: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500) note?: string;
}

export class DisputeDto {
  @ApiProperty() @IsString() @MaxLength(500) note: string;
}

export class RatesDto {
  @ApiProperty() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(100) parishRate: number;
  @ApiProperty() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(100) presbyteryRate: number;
  @ApiProperty() @IsArray() @ArrayMaxSize(20) @IsString({ each: true }) kinds: string[];
}

