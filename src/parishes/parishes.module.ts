import { UsersModule } from '../users/users.module';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Presbytery } from '../entities/presbytery.entity';
import { Community } from '../entities/community.entity';
import { Member } from '../entities/member.entity';
import { Sacrament } from '../entities/sacrament.entity';
import { ParishesService } from './parishes.service';
import { ParishesController } from './parishes.controller';
import { Parish } from '../entities/parish.entity';

@Module({
    imports: [TypeOrmModule.forFeature([Presbytery, Parish, Community, Member, Sacrament]), UsersModule],
    controllers: [ParishesController],
    providers: [ParishesService],
    exports: [ParishesService],
})
export class ParishesModule { }
