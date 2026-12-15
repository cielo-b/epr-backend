import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateClergyDto } from './create-clergy.dto';

export class UpdateClergyDto extends PartialType(OmitType(CreateClergyDto, ['clergyNumber'] as const)) { }
