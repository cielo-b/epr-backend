import { IsString, IsOptional, IsEnum, IsNumber, IsDateString, IsBoolean, IsUUID, IsPositive, Length, Matches } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ContributionType, PaymentMethod } from '../../entities/contribution.entity';

export class CreateContributionDto {
    @ApiPropertyOptional({ description: 'Receipt number (unique; generated if omitted)' })
    @IsOptional()
    @IsString()
    receiptNumber?: string;

    @ApiProperty({ description: 'Contribution type', enum: ContributionType })
    @IsEnum(ContributionType)
    type: ContributionType;

    @ApiProperty({ description: 'Amount' })
    @IsNumber({ maxDecimalPlaces: 2 })
    @IsPositive()
    amount: number;

    @ApiProperty({ description: 'Date of contribution' })
    @IsDateString()
    date: string;

    @ApiPropertyOptional({ description: 'Parish ID' })
    @IsOptional()
    @IsUUID()
    parishId?: string;

    @ApiPropertyOptional({ description: 'Presbytery ID' })
    @IsOptional()
    @IsUUID()
    presbyteryId?: string;

    @ApiPropertyOptional({ description: 'Member ID' })
    @IsOptional()
    @IsUUID()
    memberId?: string;

    @ApiPropertyOptional({ description: 'Contributor name' })
    @IsOptional()
    @IsString()
    contributorName?: string;

    @ApiPropertyOptional({ description: 'Contributor phone' })
    @IsOptional()
    @IsString()
    contributorPhone?: string;

    @ApiProperty({ description: 'Payment method', enum: PaymentMethod })
    @IsEnum(PaymentMethod)
    paymentMethod: PaymentMethod;

    @ApiPropertyOptional({ description: 'Transaction reference' })
    @IsOptional()
    @IsString()
    transactionReference?: string;

    @ApiPropertyOptional({ description: 'Purpose or project' })
    @IsOptional()
    @IsString()
    purpose?: string;

    @ApiPropertyOptional({ description: 'Notes' })
    @IsOptional()
    @IsString()
    notes?: string;

    @ApiPropertyOptional({ description: 'Is anonymous', default: false })
    @IsOptional()
    @IsBoolean()
    isAnonymous?: boolean;

    @ApiPropertyOptional({ description: 'Receipt issued', default: true })
    @IsOptional()
    @IsBoolean()
    receiptIssued?: boolean;

    @ApiPropertyOptional({ description: 'Fund / project (default "general")' })
    @IsOptional()
    @IsString()
    fund?: string;

    @ApiPropertyOptional({ description: 'ISO currency code (default RWF)' })
    @IsOptional()
    @Matches(/^[A-Z]{3}$/)
    currency?: string;
}
