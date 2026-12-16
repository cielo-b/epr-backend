import { UsersModule } from '../users/users.module';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Parish } from '../entities/parish.entity';
import { Community } from '../entities/community.entity';
import { Member } from '../entities/member.entity';
import { Sacrament } from '../entities/sacrament.entity';
import { PresbyteriesService } from './presbyteries.service';
import { PresbyteriesController } from './presbyteries.controller';
import { Presbytery } from '../entities/presbytery.entity';

@Module({
    imports: [TypeOrmModule.forFeature([Presbytery, Parish, Community, Member, Sacrament]), UsersModule],
    controllers: [PresbyteriesController],
    providers: [PresbyteriesService],
    exports: [PresbyteriesService],
})
export class PresbyteriesModule { }
