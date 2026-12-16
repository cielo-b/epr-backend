import { UsersModule } from '../users/users.module';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LocalChurch } from '../entities/local-church.entity';
import { Parish } from '../entities/parish.entity';
import { Community } from '../entities/community.entity';
import { LocalChurchesController } from './local-churches.controller';
import { LocalChurchesService } from './local-churches.service';

@Module({
  imports: [TypeOrmModule.forFeature([LocalChurch, Parish, Community]), UsersModule],
  controllers: [LocalChurchesController],
  providers: [LocalChurchesService],
})
export class LocalChurchesModule {}
