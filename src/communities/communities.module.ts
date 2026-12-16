import { UsersModule } from '../users/users.module';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Presbytery } from '../entities/presbytery.entity';
import { Parish } from '../entities/parish.entity';
import { Member } from '../entities/member.entity';
import { Sacrament } from '../entities/sacrament.entity';
import { CommunitiesService } from './communities.service';
import { CommunitiesController } from './communities.controller';
import { Community } from '../entities/community.entity';
import { LocalChurch } from '../entities/local-church.entity';

@Module({
    imports: [TypeOrmModule.forFeature([Presbytery, Parish, Community, Member, Sacrament, LocalChurch]), UsersModule],
    controllers: [CommunitiesController],
    providers: [CommunitiesService],
    exports: [CommunitiesService],
})
export class CommunitiesModule { }
