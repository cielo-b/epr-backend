import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SacramentsService } from './sacraments.service';
import { SacramentsController } from './sacraments.controller';
import { Sacrament } from '../entities/sacrament.entity';
import { Member } from '../entities/member.entity';
import { Clergy } from '../entities/clergy.entity';
import { Parish } from '../entities/parish.entity';

@Module({
    imports: [TypeOrmModule.forFeature([Sacrament, Member, Clergy, Parish])],
    controllers: [SacramentsController],
    providers: [SacramentsService],
    exports: [SacramentsService],
})
export class SacramentsModule { }
