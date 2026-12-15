import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateSacramentDto } from './create-sacrament.dto';

export class UpdateSacramentDto extends PartialType(OmitType(CreateSacramentDto, ['certificateNumber'] as const)) { }
