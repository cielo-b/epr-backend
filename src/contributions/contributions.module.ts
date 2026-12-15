import { Member } from '../entities/member.entity';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ContributionsService } from './contributions.service';
import { ContributionsController } from './contributions.controller';
import { Contribution } from '../entities/contribution.entity';

@Module({
    imports: [TypeOrmModule.forFeature([Contribution, Member])],
    controllers: [ContributionsController],
    providers: [ContributionsService],
    exports: [ContributionsService],
})
export class ContributionsModule { }
