import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export enum ExpensePaymentMethod {
  CASH = 'cash',
  MOBILE_MONEY = 'mobile_money',
  BANK_TRANSFER = 'bank_transfer',
  CHEQUE = 'cheque',
}

export class RejectExpenseDto {
  @ApiProperty()
  @IsString()
  @MinLength(3)
  @MaxLength(1000)
  reason: string;
}

export class PayExpenseDto {
  @ApiProperty({ enum: ExpensePaymentMethod })
  @IsEnum(ExpensePaymentMethod)
  method: ExpensePaymentMethod;

  @ApiPropertyOptional({ description: 'Bank / mobile-money transaction reference' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  reference?: string;
}
