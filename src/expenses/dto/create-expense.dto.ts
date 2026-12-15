import { IsString, IsEnum, IsNumber, IsDateString, IsOptional, IsUUID, IsPositive, Matches } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ExpenseCategory } from '../../entities/expense.entity';

export class CreateExpenseDto {
    @ApiPropertyOptional({ description: 'Generated if omitted' })
    @IsOptional()
    @IsString()
    voucherNumber?: string;

    @ApiProperty({ enum: ExpenseCategory })
    @IsEnum(ExpenseCategory)
    category: ExpenseCategory;

    @ApiProperty()
    @IsString()
    description: string;

    @ApiProperty()
    @IsNumber({ maxDecimalPlaces: 2 })
    @IsPositive()
    amount: number;

    @ApiProperty()
    @IsDateString()
    date: string;

    @ApiPropertyOptional()
    @IsUUID()
    @IsOptional()
    parishId?: string;

    @ApiPropertyOptional()
    @IsUUID()
    @IsOptional()
    presbyteryId?: string;

    @ApiPropertyOptional()
    @IsString()
    @IsOptional()
    payeeName?: string;

    @ApiPropertyOptional()
    @IsString()
    @IsOptional()
    payeePhone?: string;

    @ApiPropertyOptional()
    @IsString()
    @IsOptional()
    payeeAccount?: string;

    @ApiPropertyOptional()
    @IsString()
    @IsOptional()
    paymentMethod?: string;

    @ApiPropertyOptional()
    @IsString()
    @IsOptional()
    notes?: string;

    @ApiPropertyOptional({ description: 'Fund / project (default "general")' })
    @IsOptional()
    @IsString()
    fund?: string;

    @ApiPropertyOptional({ description: 'ISO currency code (default RWF)' })
    @IsOptional()
    @Matches(/^[A-Z]{3}$/)
    currency?: string;
}
