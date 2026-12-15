import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateContributionDto } from './create-contribution.dto';

export class UpdateContributionDto extends PartialType(OmitType(CreateContributionDto, ['receiptNumber'] as const)) { }
